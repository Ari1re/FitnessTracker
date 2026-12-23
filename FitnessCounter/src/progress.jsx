import { useState } from 'preact/hooks'
import { addDays, burned, dayKey, dayTotals, parseAmount, parseDay, sum } from './nutrition.js'
import { day, editBody, state } from './store.js'
import { Choice, Empty, Icon, NumField, Page, Tabs, dateText, fmt, kc, lenIn, lenOut, pop, push, toast, us, weightOut } from './ui.jsx'
import { Weigh } from './today.jsx'

export const BODY = [['weight', 'Weight'], ['waist', 'Waist'], ['hips', 'Hips'], ['chest', 'Chest'], ['thigh', 'Thigh'], ['arm', 'Arm']]
const out = (k, v) => k === 'weight' ? weightOut(v) : lenOut(v)
const unit = k => k === 'weight' ? (us() ? 'lb' : 'kg') : (us() ? 'in' : 'cm')
const W = 340, H = 170, L = 38, R = 8, T = 10, B = 22

export function Progress() {
  const [span, setSpan] = useState(7), [metric, setMetric] = useState('weight'), [pick, setPick] = useState(null), [table, setTable] = useState(false)
  const today = dayKey(), days = Array.from({ length: span }, (_, i) => addDays(today, i - span + 1))
  const rows = days.map(k => ({ k, on: day(k).entries.length > 0, t: dayTotals(day(k)), ex: burned(day(k)) }))
  const logged = rows.filter(r => r.on), g = state.settings.goals
  const avg = logged.length ? sum(logged.map(r => r.t)) : null
  const mean = k => avg[k] / logged.length
  const body = days.filter(k => state.body[k]?.[metric] != null).map(k => ({ k, v: out(metric, state.body[k][metric]) }))
  return <><header class="top"><h1>Progress</h1></header><main>
    <Tabs value={span} onValue={v => { setSpan(v); setPick(null) }} options={[[7, '7 days'], [30, '30 days'], [90, '90 days']]} />
    <h2 class="rule">Calories</h2>
    {logged.length ? <>
      <p class="read">{pick ? <><b class="num">{kc(rows.find(r => r.k === pick)?.t.kcal)}</b> on {dateText(pick)}</> : <><b class="num">{kc(mean('kcal'))}</b> a day on average, across {logged.length} logged {logged.length === 1 ? 'day' : 'days'}</>}</p>
      <Bars rows={rows} goal={g.kcal} pick={pick} onPick={setPick} />
      <button class="text" aria-expanded={table} onClick={() => setTable(!table)}>{table ? 'Hide the list' : 'Show as a list'}</button>
      {table && <table><thead><tr><th>Day</th><th>Cal</th><th>Protein</th><th>Carbs</th><th>Fat</th></tr></thead><tbody>{[...logged].reverse().map(r => <tr><td>{dateText(r.k)}</td><td>{kc(r.t.kcal)}</td><td>{fmt(r.t.protein, 0)} g</td><td>{fmt(r.t.carbs, 0)} g</td><td>{fmt(r.t.fat, 0)} g</td></tr>)}</tbody></table>}
      <h2 class="rule">Daily averages</h2>
      {[['protein', 'Protein', 'g'], ['carbs', 'Carbs', 'g'], ['fat', 'Fat', 'g'], ['fiber', 'Fiber', 'g'], ['sugar', 'Sugars', 'g'], ['sat', 'Saturated fat', 'g'], ['sodium', 'Sodium', 'mg']].map(([k, n, u]) => <div class="lrow"><span>{n}</span><span class="num">{fmt(mean(k))}<em> / {fmt(g[k])} {u}</em></span></div>)}
    </> : <Empty><p>Nothing logged in the last {span} days.</p></Empty>}
    <h2 class="rule">Body</h2>
    <Choice label="Measurement" value={metric} onValue={setMetric} options={BODY} />
    {body.length ? <><p class="read"><b class="num">{fmt(body.at(-1).v)} {unit(metric)}</b> {body.length > 1 ? changeText(body, metric) : `on ${dateText(body[0].k)}`}</p>{body.length > 1 && <Line pts={body} days={days} />}</>
      : <Empty><p>No {metric} recorded in the last {span} days.</p></Empty>}
    <button class="btn quiet wide" onClick={() => metric === 'weight' ? push(Weigh, { date: today }) : push(Measure, { metric, date: today })}><Icon n="plus" />Add {metric}</button>
  </main></>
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
    {rows.map((r, i) => { const h = y(0) - y(r.t.kcal), q = Math.min(4, w / 2, h); return h > 0 && <path class={'mark' + (pick && pick !== r.k ? ' dim' : '')} d={`M${x(i) - w / 2} ${y(0)}v${-(h - q)}q0 ${-q} ${q} ${-q}h${w - 2 * q}q${q} 0 ${q} ${q}v${h - q}z`} /> })}
    <line class="goal" x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} /><text class="glabel" x={W - R} y={y(goal) - 4} text-anchor="end">Goal</text>
    <XLabels days={rows.map(r => r.k)} x={x} />
    {rows.map((r, i) => <rect x={L + bw * i} y={T} width={bw} height={H - T} fill="transparent" onClick={() => onPick(pick === r.k ? null : r.k)} onPointerEnter={e => e.pointerType === 'mouse' && onPick(r.k)} />)}
  </svg>
}
function Line({ pts, days }) {
  const [at, setAt] = useState(null)
  const vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), gap = Math.max(hi - lo, 1) * .15, a = lo - gap, b = hi + gap
  const x = i => L + (W - L - R - 6) * i / (days.length - 1) + 3, y = v => T + (H - T - B) * (1 - (v - a) / (b - a))
  const P = pts.map(p => [x(days.indexOf(p.k)), y(p.v), p]), s = P.find(p => p[2].k === at)
  const near = e => { const r = e.currentTarget.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; setAt(P.reduce((m, p) => Math.abs(p[0] - px) < Math.abs(m[0] - px) ? p : m)[2].k) }
  return <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Measurements over time" onPointerDown={near} onPointerMove={near}>
    {[a, (a + b) / 2, b].map(v => <g><line class="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 5} y={y(v) + 3.5} text-anchor="end">{fmt(v)}</text></g>)}
    <path class="line" d={'M' + P.map(p => p[0] + ' ' + p[1]).join('L')} />{P.length <= 14 && P.map(p => <circle class="dot" cx={p[0]} cy={p[1]} r="4" />)}
    {s && <g><line class="cross" x1={s[0]} x2={s[0]} y1={T} y2={H - B} /><circle class="dot" cx={s[0]} cy={s[1]} r="5" /><text class="tip" x={Math.min(W - 60, Math.max(L + 45, s[0]))} y={T + 4} text-anchor="middle">{fmt(s[2].v)}, {short(s[2].k)}</text></g>}
    <XLabels days={days} x={x} /></svg>
}
function Measure({ metric, date }) {
  const old = state.body[date]?.[metric], [v, set] = useState(old ? String(+lenOut(old).toFixed(1)) : ''), n = parseAmount(v), name = BODY.find(b => b[0] === metric)[1]
  return <Page title={`${name}, today`} foot={<button class="btn wide" disabled={!(n > 0 && lenIn(n) < 300)} onClick={() => { editBody(date, metric, lenIn(n)); pop(); toast(`${name} saved`) }}>Save</button>}><NumField label={name} suffix={unit(metric)} value={v} onValue={set} /></Page>
}
