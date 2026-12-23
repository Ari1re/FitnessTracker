import { useState } from 'preact/hooks'
import { NUTRIENTS, addDays, dayKey, dayTotals, estimateBurn, goalsFor, minGoalKg, parseAmount, parseDay, streak, sum, topSources, trend } from './nutrition.js'
import { day, editBody, mutate, state } from './store.js'
import { Card, Empty, Icon, IconBtn, Meter, NumField, Page, Tabs, dateText, fmt, kc, lenIn, lenOut, nav, pop, push, setSub, toast, us, weightIn, weightOut } from './ui.jsx'
import { Weigh } from './today.jsx'

export const BODY = [['weight', 'Weight'], ['waist', 'Waist'], ['hips', 'Hips'], ['chest', 'Chest'], ['thigh', 'Thigh'], ['arm', 'Arm']]
const out = (k, v) => k === 'weight' ? weightOut(v) : lenOut(v)
const unit = k => k === 'weight' ? (us() ? 'lb' : 'kg') : (us() ? 'in' : 'cm')
const W = 340, H = 170, L = 38, R = 8, T = 10, B = 22

export function Progress() {
  const sub = nav.sub.progress, [span, setSpan] = useState(7), today = dayKey(), days = Array.from({ length: span }, (_, i) => addDays(today, i - span + 1))
  const rows = days.map(k => ({ k, on: day(k).entries.length > 0, t: dayTotals(day(k)), goal: goalsFor(state.settings, k).kcal })), logged = rows.filter(r => r.on)
  return <><header class="top"><h1>Progress</h1></header><main>
    <Tabs value={sub} onValue={v => setSub('progress', v)} options={[['overview', 'Overview'], ['nutrition', 'Nutrition'], ['body', 'Body']]} />
    <div class="chips" role="group" aria-label="Period">{[[7, '7 days'], [30, '30 days'], [90, '90 days']].map(([v, t]) => <button aria-pressed={span === v} onClick={() => setSpan(v)}>{t}</button>)}</div>
    {sub === 'overview' ? <Overview key={span} rows={rows} logged={logged} today={today} span={span} /> : sub === 'nutrition' ? <Nutrition logged={logged} span={span} /> : <Body days={days} span={span} today={today} />}
  </main></>
}

function Overview({ rows, logged, today, span }) {
  const [pick, setPick] = useState(null), [table, setTable] = useState(false)
  const run = streak(state.days, today), burn = estimateBurn(state.days, state.body, today), p = rows.find(r => r.k === pick)
  const close = logged.filter(r => Math.abs(r.t.kcal - r.goal) <= r.goal * .1).length
  return <>
    <div class="stats"><div class="card"><b class="num">{run}</b><span>{run === 1 ? 'day' : 'days'} in a row</span></div><div class="card"><b class="num">{logged.length}</b><span>of {span} days logged</span></div><div class="card"><b class="num">{close}</b><span>within 10% of goal</span></div></div>
    <Card title="Calories">{logged.length ? <>
      <p class="read">{p ? <><b class="num">{kc(p.t.kcal)}</b> on {dateText(pick)}</> : <><b class="num">{kc(logged.reduce((a, r) => a + r.t.kcal, 0) / logged.length)}</b> a day on average</>}</p>
      <Bars rows={rows} goal={state.settings.goals.kcal} pick={pick} onPick={setPick} />
      <button class="text" aria-expanded={table} onClick={() => setTable(!table)}>{table ? 'Hide the list' : 'Show as a list'}</button>
      {table && <table><thead><tr><th>Day</th><th>Cal</th><th>Protein</th><th>Carbs</th><th>Fat</th></tr></thead><tbody>{[...logged].reverse().map(r => <tr><td>{dateText(r.k)}</td><td>{kc(r.t.kcal)}</td><td>{fmt(r.t.protein, 0)} g</td><td>{fmt(r.t.carbs, 0)} g</td><td>{fmt(r.t.fat, 0)} g</td></tr>)}</tbody></table>}
    </> : <p class="mute">Nothing logged in the last {span} days.</p>}</Card>
    <Card title="Your real burn">{burn.kcal ? <><p class="read"><b class="num">{kc(burn.kcal)}</b> calories a day</p><p class="mute">Worked out from {burn.days} logged days and how your weight moved over the last four weeks. Eat about this much to stay the same. Missed food makes it read low.</p></>
      : <p class="mute">Shows how many calories you actually burn, from what you eat and how your weight moves. {[burn.need.days && `${burn.need.days} more full ${burn.need.days === 1 ? 'day' : 'days'} of food`, burn.need.weights && `${burn.need.weights} more weigh-${burn.need.weights === 1 ? 'in' : 'ins'}`].filter(Boolean).join(' and ')} to go, over at least two weeks.</p>}</Card></>
}

function Nutrition({ logged, span }) {
  const [k, setK] = useState('protein')
  if (!logged.length) return <Empty><p>Nothing logged in the last {span} days.</p></Empty>
  const g = state.settings.goals, avg = sum(logged.map(r => r.t)), mean = x => avg[x] / logged.length, es = logged.flatMap(r => day(r.k).entries), N = NUTRIENTS.find(n => n.k === k)
  const e = { protein: mean('protein') * 4, carbs: mean('carbs') * 4, fat: mean('fat') * 9 }, all = e.protein + e.carbs + e.fat || 1
  return <>
    <Card title="Where calories come from"><div class="split tall" aria-hidden="true">{[['protein', 's1'], ['carbs', 's2'], ['fat', 's3']].map(([x, c]) => <i style={{ flex: e[x] / all, background: `var(--${c})` }} />)}</div>
      <div class="trio">{[['protein', 'Protein', 's1'], ['carbs', 'Carbs', 's2'], ['fat', 'Fat', 's3']].map(([x, t, c]) => <div><span><i class="key" style={{ background: `var(--${c})` }} />{t}</span><b class="num">{Math.round(e[x] / all * 100)}%</b><small>{fmt(mean(x), 0)} g a day</small></div>)}</div></Card>
    <Card title="Daily averages">{['protein', 'carbs', 'fat', 'fiber', 'sugar', 'sat', 'sodium'].map(x => { const n = NUTRIENTS.find(y => y.k === x); return <div class="lrow"><span>{n.name}</span><span class="num"><b>{fmt(mean(x))}</b> / {fmt(g[x])} {n.unit}</span></div> })}</Card>
    <Card title="Top foods"><div class="chips scroll" role="group" aria-label="Nutrient">{['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'].map(x => <button aria-pressed={k === x} onClick={() => setK(x)}>{NUTRIENTS.find(n => n.k === x).name}</button>)}</div>
      {topSources(es, k, 8).map(s => <div class="srcbar"><span>{s.name}</span><span class="num">{Math.round(s.share * 100)}%</span><Meter value={s.share} goal={topSources(es, k, 1)[0].share} color="accent" /><small>{fmt(s.amount)} {N.unit || 'calories'} in total</small></div>)}</Card></>
}

function Body({ days, span, today }) {
  const [metric, setMetric] = useState('weight'), P = state.settings.profile
  const at = k => state.body[k]?.[metric], every = Object.keys(state.body).filter(k => at(k) != null).sort().map(k => ({ k, v: at(k) }))
  const seen = new Set(days), body = every.filter(p => seen.has(p.k)).map(p => ({ k: p.k, v: out(metric, p.v) })), tr = metric === 'weight' ? trend(every).filter(p => seen.has(p.k)).map(p => ({ k: p.k, v: out(metric, p.v) })) : null
  const goal = metric === 'weight' && P.goalKg ? weightOut(P.goalKg) : null
  return <><Card><div class="chips scroll" role="group" aria-label="Measurement">{BODY.map(([v, t]) => <button aria-pressed={metric === v} onClick={() => setMetric(v)}>{t}</button>)}</div>
    {body.length ? <><p class="read"><b class="num">{fmt((tr || body).at(-1).v)} {unit(metric)}</b> {tr && body.length > 1 ? 'trend, ' : ''}{body.length > 1 ? changeText(tr || body, metric) : `on ${dateText(body[0].k)}`}</p>{body.length > 1 && <Line pts={body} tr={tr} days={days} />}
      {tr && body.length > 1 && <p class="legend"><span><i class="ln" />Trend</span><span><i class="pt" />Scale</span></p>}</> : <p class="mute">No {metric} recorded in the last {span} days.</p>}
    <button class="btn quiet wide" onClick={() => metric === 'weight' ? push(Weigh, { date: today }) : push(Measure, { metric, date: today })}><Icon n="plus" />Add {metric}</button></Card>
    {metric === 'weight' && <><Card title="Goal weight" side={<IconBtn n="edit" cls="tint" label="Set goal weight" onClick={() => push(GoalWeight)} />}>{goal ? <p class="read"><b class="num">{fmt(goal)} {unit('weight')}</b>{every.length ? ` ${Math.abs(weightOut(trend(every).at(-1).v) - goal) < .5 ? 'You are there.' : `${fmt(Math.abs(weightOut(trend(every).at(-1).v) - goal))} ${unit('weight')} from your trend`}` : ''}</p> : <p class="mute">Optional. Set one to see how far your trend is from it.</p>}</Card>
      <p class="mute">Daily weight jumps around with water and salt. The trend smooths that out, so judge progress by the line.</p></>}</>
}
function GoalWeight() {
  const P = state.settings.profile, [w, setW] = useState(P.goalKg ? String(+weightOut(P.goalKg).toFixed(1)) : ''), [h, setH] = useState(P.cm ? String(+lenOut(P.cm).toFixed(1)) : '')
  const kg = weightIn(parseAmount(w)), cm = lenIn(parseAmount(h)), tall = cm > 90 && cm < 260, low = tall && kg > 0 && kg < minGoalKg(cm)
  return <Page title="Goal weight" foot={<div class="row">{P.goalKg && <button class="btn quiet" onClick={() => { mutate(s => { s.settings.profile.goalKg = null }); pop() }}>Remove</button>}<button class="btn grow" disabled={!(tall && kg > 20 && kg < 400) || low} onClick={() => { mutate(s => { s.settings.profile.goalKg = kg; s.settings.profile.cm = cm }); pop(); toast('Goal weight saved') }}>Save</button></div>}>
    <div class="row"><NumField label="Goal weight" suffix={unit('weight')} value={w} onValue={setW} /><NumField label="Height" suffix={us() ? 'in' : 'cm'} value={h} onValue={setH} /></div>
    {low && <p class="note" role="alert">That is below the healthy range for your height, which starts at about {fmt(Math.ceil(weightOut(minGoalKg(cm))))} {unit('weight')}. Talk to a doctor before aiming lower.</p>}</Page>
}
const changeText = (b, m) => { const d = b.at(-1).v - b[0].v; return Math.abs(d) < 0.05 ? `unchanged since ${dateText(b[0].k)}` : `${d > 0 ? 'up' : 'down'} ${fmt(Math.abs(d))} ${unit(m)} since ${dateText(b[0].k)}` }

const nice = m => { const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= m) }
const short = k => parseDay(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
function XLabels({ days, x }) {
  const at = days.length === 7 ? days.map((_, i) => i) : [0, Math.floor((days.length - 1) / 2), days.length - 1]
  return at.map(i => <text x={x(i)} y={H - 5} text-anchor={days.length === 7 ? 'middle' : i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'}>{days.length === 7 ? parseDay(days[i]).toLocaleDateString('en-US', { weekday: 'short' }) : short(days[i])}</text>)
}
function Bars({ rows, goal, pick, onPick }) {
  const step = nice(Math.max(goal, ...rows.map(r => r.t.kcal)) * 1.05 / 4), max = step * 4
  const bw = (W - L - R) / rows.length, y = v => T + (H - T - B) * (1 - v / max), x = i => L + bw * (i + .5)
  const w = Math.min(24, Math.max(1.5, bw - 2))
  return <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Calories per day against a goal of ${goal}`}>
    {[0, 1, 2, 3, 4].map(i => <g><line class="grid" x1={L} x2={W - R} y1={y(i * step)} y2={y(i * step)} /><text x={L - 5} y={y(i * step) + 3.5} text-anchor="end">{kc(i * step)}</text></g>)}
    {rows.map((r, i) => { const h = y(0) - y(r.t.kcal), q = Math.min(6, w / 2, h); return h > 0 && <path class={'mark' + (pick && pick !== r.k ? ' dim' : '')} d={`M${x(i) - w / 2} ${y(0)}v${-(h - q)}q0 ${-q} ${q} ${-q}h${w - 2 * q}q${q} 0 ${q} ${q}v${h - q}z`} /> })}
    <line class="goal" x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} /><text class="glabel" x={W - R} y={y(goal) - 4} text-anchor="end">Goal</text>
    <XLabels days={rows.map(r => r.k)} x={x} />
    {rows.map((r, i) => <rect x={L + bw * i} y={T} width={bw} height={H - T} fill="transparent" onClick={() => onPick(pick === r.k ? null : r.k)} onPointerEnter={e => e.pointerType === 'mouse' && onPick(r.k)} />)}
  </svg>
}
function Line({ pts, tr, days }) {
  const [at, setAt] = useState(null)
  const vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), gap = Math.max(hi - lo, 1) * .15, a = lo - gap, b = hi + gap
  const x = i => L + (W - L - R - 6) * i / (days.length - 1) + 3, y = v => T + (H - T - B) * (1 - (v - a) / (b - a))
  const at2 = l => l.map(p => [x(days.indexOf(p.k)), y(p.v), p]), P = at2(pts), T2 = tr && at2(tr), s = P.find(p => p[2].k === at)
  const near = e => { const r = e.currentTarget.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; setAt(P.reduce((m, p) => Math.abs(p[0] - px) < Math.abs(m[0] - px) ? p : m)[2].k) }
  return <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Measurements over time" onPointerDown={near} onPointerMove={near}>
    {[a, (a + b) / 2, b].map(v => <g><line class="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 5} y={y(v) + 3.5} text-anchor="end">{fmt(v)}</text></g>)}
    {T2 && P.map(p => <circle class="raw" cx={p[0]} cy={p[1]} r="2.5" />)}<path class="line" d={'M' + (T2 || P).map(p => p[0] + ' ' + p[1]).join('L')} />{!T2 && P.length <= 14 && P.map(p => <circle class="dot" cx={p[0]} cy={p[1]} r="4" />)}
    {s && <g><line class="cross" x1={s[0]} x2={s[0]} y1={T} y2={H - B} /><circle class="dot" cx={s[0]} cy={s[1]} r="5" /><text class="tip" x={Math.min(W - 60, Math.max(L + 45, s[0]))} y={T + 4} text-anchor="middle">{fmt(s[2].v)}, {short(s[2].k)}</text></g>}
    <XLabels days={days} x={x} /></svg>
}
function Measure({ metric, date }) {
  const old = state.body[date]?.[metric], [v, set] = useState(old ? String(+lenOut(old).toFixed(1)) : ''), n = parseAmount(v), name = BODY.find(b => b[0] === metric)[1]
  return <Page title={`${name}, today`} foot={<button class="btn wide" disabled={!(n > 0 && lenIn(n) < 300)} onClick={() => { editBody(date, metric, lenIn(n)); pop(); toast(`${name} saved`) }}>Save</button>}><NumField label={name} suffix={unit(metric)} value={v} onValue={set} /></Page>
}
