import { useState } from 'preact/hooks'
import { ACTIVITIES, LIMITS, NUTRIENTS, addDays, burned, coverage, dayKey, dayTotals, exerciseKcal, goalsFor, parseAmount, parseDay, streak, sum, topSources } from './nutrition.js'
import { addEntry, day, editBody, editDay, latestBody, state, uid } from './store.js'
import { Card, Choice, Empty, Field, Icon, IconBtn, Meter, NumField, Page, Ring, Tabs, amountText, ask, dateText, fmt, kc, nav, pop, push, setDate, setSub, sheet, toast, us, waterText, weightIn, weightOut } from './ui.jsx'
import { CopyDay, QuickAdd, editEntry, mealFromSlot, openAdd } from './food.jsx'
import { UpdateNote } from './update.jsx'
import { GoalCalc } from './settings.jsx'

export function Today() {
  const date = nav.date, sub = nav.sub.today, run = streak(state.days, dayKey())
  return <>
    <header class="top"><label class="date"><h1>{dateText(date)}<Icon n="next" /></h1><input type="date" aria-label="Pick a day" value={date} onChange={e => e.currentTarget.value && setDate(e.currentTarget.value)} /></label>
      <span class="grow" />{run > 1 && <span class="pill"><Icon n="bolt" fill />{run} days</span>}
      {date !== dayKey() && <button class="btn small quiet" onClick={() => setDate(dayKey())}>Today</button>}</header>
    <main>
      <Week date={date} />
      <UpdateNote />
      <Tabs value={sub} onValue={v => setSub('today', v)} options={[['food', 'Diary'], ['nutrients', 'Nutrients'], ['activity', 'Activity']]} />
      {sub === 'food' ? <Diary date={date} /> : sub === 'nutrients' ? <Nutrients date={date} /> : <Activity date={date} />}
    </main></>
}

function Week({ date }) {
  const first = addDays(date, -parseDay(date).getDay()), today = dayKey()
  return <div class="week"><IconBtn n="back" label="Week before" onClick={() => setDate(addDays(date, -7))} />
    {Array.from({ length: 7 }, (_, i) => addDays(first, i)).map(k => { const t = dayTotals(day(k)).kcal, d = parseDay(k)
      return <button class={k === today ? 'now' : ''} aria-current={k === date ? 'date' : undefined} aria-label={`${dateText(k, true)}, ${kc(t)} calories`} onClick={() => setDate(k)}><span>{d.toLocaleDateString('en-US', { weekday: 'narrow' })}</span><Ring parts={[t]} goal={goalsFor(state.settings, k).kcal} size={34} width={3.5}>{d.getDate()}</Ring></button> })}
    <IconBtn n="next" label="Week after" onClick={() => setDate(addDays(date, 7))} /></div>
}

function Diary({ date }) {
  const d = day(date), S = state.settings, g = goalsFor(S, date), t = dayTotals(d), ex = burned(d), budget = g.kcal + (S.eatBack ? ex : 0), left = budget - t.kcal
  return <>
    {!S.goalsSet && <button class="note tap" onClick={() => push(GoalCalc)}><b>Set your goals</b> You are on a general 2,000 calorie day until you do.</button>}
    <section class="card hero" aria-label="Day summary">
      <Ring parts={S.slots.map((_, i) => sum(d.entries.filter(e => e.slot === i).map(e => e.n)).kcal)} goal={budget}><b class="num">{kc(Math.abs(left))}</b><span>{left >= 0 ? 'calories left' : 'calories over'}</span></Ring>
      <div class="macros">{[['protein', 'Protein', 's1'], ['carbs', 'Carbs', 's2'], ['fat', 'Fat', 's3']].map(([k, name, c]) => <div><span>{name}</span><span class="num"><b>{fmt(t[k], 0)}</b> / {fmt(g[k], 0)} g</span><Meter value={t[k]} goal={g[k]} color={c} /></div>)}</div>
      <div class="sums"><span><b class="num">{kc(g.kcal)}</b>Goal</span><span><b class="num">{kc(t.kcal)}</b>Eaten</span><span><b class="num">{kc(ex)}</b>Exercise</span></div>
    </section>
    {S.slots.map((name, i) => <Slot key={i} name={name} i={i} date={date} d={d} />)}
  </>
}

function Slot({ name, i, date, d }) {
  const list = d.entries.filter(e => e.slot === i), n = sum(list.map(e => e.n)), y = addDays(date, -1), prev = day(y).entries.filter(e => e.slot === i), S = state.settings
  const copy = () => { for (const { id, t, ...e } of prev) addEntry(date, structuredClone(e)); toast(`Copied ${prev.length} from ${dateText(y).toLowerCase()}`) }
  const clear = async () => { if (await ask(`Remove everything from ${name.toLowerCase()}?`, 'Remove', true)) { const kept = list.slice(); editDay(date, x => { x.entries = x.entries.filter(e => e.slot !== i) }); toast(`${name} cleared`, { label: 'Undo', run: () => editDay(date, x => { x.entries.push(...kept) }) }) } }
  const menu = () => sheet(name, [
    prev.length && { icon: 'copy', label: `Copy ${dateText(y).toLowerCase()}`, hint: `${prev.length} ${prev.length === 1 ? 'item' : 'items'}`, run: copy },
    { icon: 'today', label: 'Copy from another day', run: () => push(CopyDay, { slot: i, date }) },
    { icon: 'bolt', label: 'Quick add calories', run: () => push(QuickAdd, { slot: i, date }) },
    list.length && { icon: 'bowl', label: 'Save as a meal', hint: 'Keep this combination to log again', run: () => mealFromSlot(date, i) },
    list.length && { icon: 'next', label: 'Move to another meal', run: () => sheet(`Move ${name.toLowerCase()} to`, S.slots.map((s, j) => j !== i && { icon: 'food', label: s, run: () => { editDay(date, x => { x.entries.forEach(e => { if (e.slot === i) e.slot = j }) }); toast(`Moved to ${s.toLowerCase()}`) } })) },
    list.length && { icon: 'trash', label: `Clear ${name.toLowerCase()}`, danger: true, run: clear }])
  return <section class="card slot"><div class="chead"><div><h2>{name}</h2>{list.length > 0 && <small>{fmt(n.protein, 0)} g protein, {fmt(n.carbs, 0)} g carbs, {fmt(n.fat, 0)} g fat</small>}</div>{list.length > 0 && <b class="num">{kc(n.kcal)}</b>}<IconBtn n="more" label={`${name} options`} onClick={menu} /><IconBtn n="plus" cls="tint" label={`Add food to ${name.toLowerCase()}`} onClick={() => openAdd(i)} /></div>
    {list.map(e => <button class="entry" onClick={() => editEntry(date, e)}><span>{e.name}{e.unit && <small>{amountText(e.qty, e.unit)}</small>}</span><span class="num">{kc(e.n.kcal)}</span></button>)}
    {!list.length && prev.length > 0 && <button class="linkrow" onClick={copy}>Copy {dateText(y).toLowerCase()}’s {name.toLowerCase()}</button>}</section>
}

function Nutrients({ date }) {
  const [open, setOpen] = useState(null), d = day(date), t = dayTotals(d), g = goalsFor(state.settings, date), es = d.entries
  if (!es.length) return <Empty><p>Nothing logged yet.</p><p>Add food to see your fiber, sodium, vitamins and minerals for the day.</p></Empty>
  const row = n => { const goal = n.dv || g[n.k], cap = LIMITS.includes(n.k), have = coverage(es, n.k), over = cap && t[n.k] > goal, on = open === n.k
    return <div class="nut"><button aria-expanded={on} onClick={() => setOpen(on ? null : n.k)}><span>{n.name}{over ? <small>Over your limit</small> : have < es.length && <small>{have ? `Known for ${have} of ${es.length} foods` : 'No values in these foods'}</small>}</span><span class="num"><b>{have ? fmt(t[n.k]) : '–'}</b> / {fmt(goal)} {n.unit}</span></button><Meter value={t[n.k]} goal={goal} color={over ? 'bad' : { protein: 's1', carbs: 's2', fat: 's3' }[n.k] || 'accent'} />
      {on && have > 0 && <ul class="src">{topSources(es, n.k).map(s => <li><span>{s.name}</span><span class="num">{fmt(s.amount)} {n.unit}, {Math.round(s.share * 100)}%</span></li>)}</ul>}</div> }
  const pick = ks => NUTRIENTS.filter(n => ks.includes(n.k)).sort((a, b) => ks.indexOf(a.k) - ks.indexOf(b.k)).map(row)
  return <><p class="mute">Tap a nutrient to see which foods it came from.</p>
    <Card title="Reach">{pick(['protein', 'carbs', 'fat', 'fiber'])}</Card>
    <Card title="Keep under">{pick(LIMITS)}</Card>
    <Card title="Vitamins and minerals">{pick(['potassium', 'calcium', 'iron', 'vitd'])}<p class="mute">Compared with FDA Daily Values. Basic foods have no values for these yet, so totals can read low.</p></Card></>
}

const CUP = 236.588
export const addWater = (ml, date = nav.date) => editDay(date, x => { x.water = Math.max(0, (x.water || 0) + ml) })
function Activity({ date }) {
  const d = day(date), g = state.settings.goals, ex = d.exercise || [], w = state.body[date]?.weight
  const recent = []; for (let i = 1; i < 30 && recent.length < 4; i++) for (const e of day(addDays(date, -i)).exercise || []) if (recent.length < 4 && !recent.some(r => r.name === e.name)) recent.push(e)
  const step = us() ? CUP : 250
  return <>
    <section class="card water"><Ring parts={[d.water || 0]} goal={g.water} size={104} width={11} color="s1"><Icon n="drop" /></Ring><div><h2>Water</h2><p class="num">{waterText(d.water || 0)} / {waterText(g.water)}</p>
      <div class="chips">{(us() ? [[CUP, '+ 8 oz'], [CUP * 2, '+ 16 oz']] : [[250, '+ 250 ml'], [500, '+ 500 ml']]).map(([ml, l]) => <button onClick={() => addWater(ml, date)}>{l}</button>)}<button class="mini" disabled={!d.water} aria-label="Take one glass off" onClick={() => addWater(-step, date)}><Icon n="minus" /></button></div></div></section>
    <Card title="Exercise" side={<><b class="num">{kc(burned(d))}</b><IconBtn n="plus" cls="tint" label="Add exercise" onClick={() => push(Exercise, { date })} /></>}>
      {ex.map(e => <div class="entry"><span>{e.name}<small>{e.min ? `${fmt(e.min)} min` : 'Calories entered by you'}</small></span><span class="num">{kc(e.kcal)}</span><IconBtn n="x" label={`Remove ${e.name}`} onClick={() => editDay(date, x => { x.exercise = x.exercise.filter(y => y.id !== e.id) })} /></div>)}
      {!ex.length && !recent.length && <p class="mute">Log a workout to add its calories to your day.</p>}
      {recent.length > 0 && <><p class="mute">Do it again</p><div class="chips">{recent.map(r => <button onClick={() => { editDay(date, x => { x.exercise.push({ ...r, id: uid() }) }); toast(`${r.name} added`) }}>{r.name}{r.min ? `, ${fmt(r.min)} min` : ''}</button>)}</div></>}</Card>
    <Card title="Weight" side={<>{w != null && <b class="num">{fmt(weightOut(w))} {us() ? 'lb' : 'kg'}</b>}<IconBtn n={w != null ? 'edit' : 'plus'} cls="tint" label={w != null ? 'Change weight' : 'Add weight'} onClick={() => push(Weigh, { date })} /></>} />
    <Card title="Note"><textarea rows="3" aria-label="Note for the day" placeholder="How did today go?" value={d.note || ''} onChange={e => { const v = e.currentTarget.value; editDay(date, x => { x.note = v }) }} /></Card></>
}

export function Exercise({ date }) {
  const kg = latestBody('weight')
  const [what, setWhat] = useState(null), [name, setName] = useState(''), [min, setMin] = useState('30'), [cal, setCal] = useState('')
  const m = parseAmount(min), met = ACTIVITIES.find(a => a[0] === what)?.[1]
  const est = met && kg && m > 0 ? exerciseKcal(met, kg, m) : null
  const k = cal.trim() ? parseAmount(cal) : est
  const save = () => { editDay(date, d => { d.exercise.push({ id: uid(), name: name.trim() || what || 'Exercise', min: m > 0 ? m : null, kcal: Math.round(k) }) }); pop(); toast('Exercise added') }
  return <Page title="Add exercise" foot={<button class="btn wide" disabled={!(k > 0)} onClick={save}>{k > 0 ? `Add ${kc(k)} calories` : 'Add exercise'}</button>}>
    <Choice label="Activity" value={what} onValue={setWhat} options={ACTIVITIES.map(a => [a[0], a[0]])} />
    <Field label="Or name your own" value={name} onValue={setName} />
    <div class="row"><NumField label="Minutes" value={min} onValue={setMin} /><NumField label="Calories burned" placeholder={est ? String(est) : ''} value={cal} onValue={setCal} /></div>
    <p class="mute">{kg ? 'Leave calories blank to use the estimate for your weight. A watch or machine reading is usually closer.' : 'Add your weight first to get an estimate, or enter the calories yourself.'}</p></Page>
}

export function Weigh({ date }) {
  const cur = state.body[date]?.weight ?? latestBody('weight')
  const [v, set] = useState(cur ? String(+weightOut(cur).toFixed(1)) : '')
  const n = parseAmount(v), ok = n > 0 && weightIn(n) > 20 && weightIn(n) < 400
  return <Page title={`Weight, ${dateText(date).toLowerCase()}`} foot={<div class="row">{state.body[date]?.weight != null && <button class="btn quiet" onClick={() => { editBody(date, 'weight', null); pop() }}>Remove</button>}<button class="btn grow" disabled={!ok} onClick={() => { editBody(date, 'weight', weightIn(n)); pop(); toast('Weight saved') }}>Save weight</button></div>}>
    <NumField label="Weight" suffix={us() ? 'lb' : 'kg'} value={v} onValue={set} onFocus={e => e.currentTarget.select()} /></Page>
}
