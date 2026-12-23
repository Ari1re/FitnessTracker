import { useState } from 'preact/hooks'
import { ACTIVITIES, NUTRIENTS, addDays, burned, dayTotals, exerciseKcal, parseAmount, streak, sum, dayKey } from './nutrition.js'
import { addEntry, day, editBody, editDay, latestBody, state, uid } from './store.js'
import { Choice, Field, Icon, IconBtn, Meter, NumField, Page, amountText, dateText, fmt, kc, nav, pop, push, setDate, toast, us, waterText, weightIn, weightOut } from './ui.jsx'
import { editEntry, mealFromSlot, openAdd } from './food.jsx'
import { UpdateNote } from './update.jsx'
import { Goals, Settings } from './settings.jsx'

export function Today() {
  const [full, setFull] = useState(false)
  const date = nav.date, d = day(date), S = state.settings, g = S.goals, t = dayTotals(d), ex = burned(d)
  const budget = g.kcal + (S.eatBack ? ex : 0), left = budget - t.kcal, run = streak(state.days, dayKey())
  const water = ml => editDay(date, x => { x.water = Math.max(0, (x.water || 0) + ml) })
  return <>
    <header class="top"><IconBtn n="back" label="Previous day" onClick={() => setDate(addDays(date, -1))} />
      <label class="date"><h1>{dateText(date)}</h1><input type="date" aria-label="Pick a day" value={date} onChange={e => e.currentTarget.value && setDate(e.currentTarget.value)} /></label>
      <IconBtn n="next" label="Next day" onClick={() => setDate(addDays(date, 1))} /><span class="grow" /><IconBtn n="gear" label="Settings" onClick={() => push(Settings)} /></header>
    <main class="sheet">
      <UpdateNote />
      {!S.goalsSet && <button class="note tap" onClick={() => push(Goals)}><b>Set your goals</b> The numbers below use a general 2,000 calorie day until you do.</button>}
      <section aria-label="Day summary">
        <div class="hero"><b class="num">{kc(Math.abs(left))}</b><span>{left >= 0 ? 'calories left' : 'calories over'}</span></div>
        <div class="trio"><span>Eaten <b class="num">{kc(t.kcal)}</b></span><span>Goal <b class="num">{kc(g.kcal)}</b></span><span>Exercise <b class="num">{kc(ex)}</b></span></div>
        {[['protein', 'Protein', 's1'], ['carbs', 'Carbs', 's2'], ['fat', 'Fat', 's3']].map(([k, name, c]) => <div class="macro"><span>{name}</span><span class="num">{fmt(t[k], 0)} <em>/ {fmt(g[k], 0)} g</em></span><Meter value={t[k]} goal={g[k]} color={c} /></div>)}
        {full && NUTRIENTS.filter(n => ['sat', 'fiber', 'sugar', 'sodium'].includes(n.k)).map(n => <div class="lrow"><span>{n.name}</span><span class="num">{fmt(t[n.k])}<em> / {fmt(g[n.k])} {n.unit}</em></span></div>)}
        <button class="linkrow" aria-expanded={full} onClick={() => setFull(!full)}>{full ? 'Show less' : 'Fiber, sugars, sodium and more'}</button>
      </section>
      {S.slots.map((name, i) => <Slot key={i} name={name} i={i} date={date} d={d} />)}
      <section class="slot"><div class="shead"><h2>Water</h2><b class="num">{waterText(d.water || 0)}<em> / {waterText(g.water)}</em></b></div>
        <Meter value={d.water || 0} goal={g.water} color="s1" />
        <div class="chips water">{(us() ? [[236.588, '+ 8 oz'], [354.882, '+ 12 oz'], [473.176, '+ 16 oz']] : [[250, '+ 250 ml'], [350, '+ 350 ml'], [500, '+ 500 ml']]).map(([ml, l], i, a) => <button onClick={() => water(ml)}>{l}</button>)}
          <button disabled={!d.water} aria-label="Take off one small glass" onClick={() => water(us() ? -236.588 : -250)}>Undo a glass</button></div></section>
      <section class="slot"><div class="shead"><h2>Exercise</h2><b class="num">{kc(ex)}</b></div>
        {(d.exercise || []).map(e => <div class="entry"><span>{e.name}<small>{e.min ? `${fmt(e.min)} min` : 'Calories entered by you'}</small></span><span class="num">{kc(e.kcal)}</span><IconBtn n="x" label={`Remove ${e.name}`} onClick={() => editDay(date, x => { x.exercise = x.exercise.filter(y => y.id !== e.id) })} /></div>)}
        <button class="addrow" onClick={() => push(Exercise, { date })}><Icon n="plus" />Add exercise</button></section>
      <section class="slot"><div class="shead"><h2>Weight</h2>{state.body[date]?.weight != null && <b class="num">{fmt(weightOut(state.body[date].weight))} {us() ? 'lb' : 'kg'}</b>}</div>
        <button class="addrow" onClick={() => push(Weigh, { date })}><Icon n="plus" />{state.body[date]?.weight != null ? 'Change weight' : 'Add weight'}</button></section>
      <section class="slot"><label class="field"><span>Note for the day</span><textarea rows="2" value={d.note || ''} onChange={e => { const v = e.currentTarget.value; editDay(date, x => { x.note = v }) }} /></label></section>
      {run > 1 && <p class="mute center">You have logged {run} days in a row.</p>}
    </main></>
}

function Slot({ name, i, date, d }) {
  const list = d.entries.filter(e => e.slot === i), y = addDays(date, -1), prev = day(y).entries.filter(e => e.slot === i)
  const copy = () => { for (const { id, t, ...e } of prev) addEntry(date, structuredClone(e)); toast(`Copied ${prev.length} from ${dateText(y).toLowerCase()}`) }
  return <section class="slot"><div class="shead"><h2>{name}</h2><b class="num">{kc(sum(list.map(e => e.n)).kcal)}</b></div>
    {list.map(e => <button class="entry" onClick={() => editEntry(date, e)}><span>{e.name}{e.unit && <small>{amountText(e.qty, e.unit)}</small>}</span><span class="num">{kc(e.n.kcal)}</span></button>)}
    <div class="row"><button class="addrow grow" onClick={() => openAdd(i)}><Icon n="plus" />Add food</button>
      {!list.length && prev.length > 0 && <button class="text" onClick={copy}>Copy {dateText(y).toLowerCase()}</button>}
      {list.length > 1 && <button class="text" onClick={() => mealFromSlot(date, i)}>Save as meal</button>}</div></section>
}

function Exercise({ date }) {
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
    <p class="mute">{kg ? 'Leave calories blank to use the estimate for your weight. A watch or machine reading is usually closer.' : 'Add your weight on the Today screen to get an estimate, or enter the calories yourself.'}</p></Page>
}

export function Weigh({ date }) {
  const cur = state.body[date]?.weight ?? latestBody('weight')
  const [v, set] = useState(cur ? String(+weightOut(cur).toFixed(1)) : '')
  const n = parseAmount(v), ok = n > 0 && weightIn(n) > 20 && weightIn(n) < 400
  return <Page title={`Weight, ${dateText(date).toLowerCase()}`} foot={<div class="row">{state.body[date]?.weight != null && <button class="btn quiet" onClick={() => { editBody(date, 'weight', null); pop() }}>Remove</button>}<button class="btn grow" disabled={!ok} onClick={() => { editBody(date, 'weight', weightIn(n)); pop(); toast('Weight saved') }}>Save weight</button></div>}>
    <NumField label="Weight" suffix={us() ? 'lb' : 'kg'} value={v} onValue={set} onFocus={e => e.currentTarget.select()} /></Page>
}
