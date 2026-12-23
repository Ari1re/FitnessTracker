import { useEffect, useMemo, useState } from 'preact/hooks'
import { NUTRIENTS, VOLUME, addDays, dayKey, foodNutrition, usual, isMass, mealNutrition, mealTotals, needsCupWeight, parseAmount, resolve, scale, toBase } from './nutrition.js'
import { addEntry, addGroceries, day, editDay, findByCode, mealList, mutate, pantry, putFood, removeFood, round, saveMeal, state, uid } from './store.js'
import { IDEAS, STAPLES, TAGS } from './library.js'
import { lookupBarcode, scanBarcode, searchBuiltIn, searchOnline } from './sources.js'
import { Card, Choice, Empty, Field, Icon, IconBtn, Label, NumField, Page, Tabs, UnitSelect, amountText, ask, busy, dateText, fmt, kc, nav, pop, popTo, push, setSub, sheet, toast } from './ui.jsx'

export const slotNow = () => { const h = new Date().getHours() + new Date().getMinutes() / 60; return Math.min(h < 10.5 ? 0 : h < 15 ? 1 : h < 21 ? 2 : 3, state.settings.slots.length - 1) }
const res = f => f && (resolve(state.foods, f.id) || f)
const nameOf = f => f?.role && state.foods[f.fill] ? `${f.name} (${state.foods[f.fill].name})` : f?.name
const firstAmount = f => f.last && foodNutrition(f, f.last.qty, f.last.unit) ? f.last : f.servings?.[0] ? { qty: 1, unit: f.servings[0].label } : f.role && f.cupG ? { qty: 1, unit: 'cup' } : { qty: 100, unit: f.base }
/** Log straight away with the amount used last time. */
export function quickLog(x, slot, date) {
  if (x.items) addEntry(date, { slot, kind: 'meal', refId: x.id, name: x.name, qty: 1, unit: 'serving', n: mealNutrition(x, state.foods, 1) })
  else {
    x = res(x)
    const l = firstAmount(x)
    addEntry(date, { slot, kind: 'food', refId: x.id, name: nameOf(x), qty: l.qty, unit: l.unit, n: foodNutrition(x, l.qty, l.unit) })
  }
  const e = day(date).entries.at(-1)
  toast(`${x.name}, ${amountText(e.qty, e.unit)}, added`, { label: 'Undo', run: () => editDay(date, d => { d.entries = d.entries.filter(y => y.id !== e.id) }) })
}
const servingKcal = x => { const f = res(x), s = f.servings?.[0]; return s ? `${kc(f.per100.kcal * s.amt / 100)} cal per ${s.label}` : `${kc(f.per100.kcal)} cal per 100 ${f.base}` }

/* ---- scanning ---- */
export async function resolveCode(code, onFood) {
  const known = findByCode(code)
  if (known) { if (!known.inPantry) mutate(() => { known.inPantry = true }); return onFood(known) }
  busy('Looking up this barcode')
  let found = null, note
  try {
    found = await lookupBarcode(code)
    note = found ? 'Some label values are missing online. Fill them in from the package.' : 'Nobody has added this product to Open Food Facts yet. Copy the label once and it stays in your pantry.'
  } catch { note = 'Could not reach Open Food Facts. Copy the label to add it now, or go back and scan again when you are online.' }
  busy(null)
  if (found?.name && found.per100.kcal != null) { const f = putFood(found); toast(`${f.name} saved to your pantry`); return onFood(f) }
  push(FoodEdit, { food: found || { barcode: code }, note, onSaved: onFood })
}
export async function startScan(onFood) {
  try {
    const code = await scanBarcode(busy)
    busy(null)
    if (code) await resolveCode(code, onFood)
  } catch (e) { busy(null); push(TypeCode, { note: e.message, onFood }) }
}
export function TypeCode({ note, onFood }) {
  const [code, setCode] = useState('')
  const ok = /^\d{6,14}$/.test(code.replace(/\s/g, ''))
  return <Page title="Type a barcode" foot={<button class="btn wide" disabled={!ok} onClick={() => { pop(); resolveCode(code.replace(/\s/g, ''), onFood) }}>Look up</button>}>
    {note && <p class="note">{note}</p>}
    <Field label="Number under the barcode" inputMode="numeric" value={code} onValue={setCode} /></Page>
}

/* ---- choosing a food or meal ---- */
export function Picker({ title, meals, onFood, onMeal, extra, quick, noStaples }) {
  const [tab, setTab] = useState('pantry'), [q, setQ] = useState('')
  const [local, setLocal] = useState([]), [online, setOnline] = useState(null)
  useEffect(() => {
    let live = true
    setOnline(null)
    if (tab === 'search' && q.trim().length > 1) { const t = setTimeout(() => searchBuiltIn(q).then(r => live && setLocal(r)).catch(() => live && setLocal([])), 150); return () => { live = false; clearTimeout(t) } }
    setLocal([])
    return () => { live = false }
  }, [q, tab])
  const goOnline = async () => { const asked = q; setOnline('wait'); try { const r = await searchOnline(asked); setOnline(o => o === 'wait' ? r : o) } catch { setOnline('fail') } }
  const match = x => (x.name + ' ' + (x.brand || '')).toLowerCase().includes(q.trim().toLowerCase())
  const mine = pantry().filter(match), ms = mealList().filter(match)
  const often = quick && !q ? usual(state.days, quick.slot, quick.date).map(e => state.foods[e.refId] || state.meals[e.refId]).filter(Boolean) : []
  const add = quick && (x => quickLog(x, quick.slot, quick.date))
  return <Page title={title} foot={<div class="row"><button class="btn grow" onClick={() => startScan(onFood)}><Icon n="scan" />Scan</button>
    <button class="btn quiet grow" onClick={() => push(FoodEdit, { food: { name: tab === 'search' ? q : '' }, onSaved: onFood })}>New food</button></div>}>
    <Tabs value={tab} onValue={setTab} options={[['pantry', 'Pantry'], ...(noStaples ? [] : [['staples', 'Staples']]), ...(meals ? [['meals', 'Meals']] : []), ['search', 'All']]} />
    <input class="search" type="search" aria-label="Search" placeholder={{ pantry: 'Search your pantry', staples: 'Search staples like oats or eggs', meals: 'Search your meals', search: 'Search 7,000 foods' }[tab]} value={q} onInput={e => setQ(e.currentTarget.value)} />
    {tab === 'pantry' && often.length > 0 && <><h2>Usual for {state.settings.slots[quick.slot].toLowerCase()}</h2><FoodRows list={often} onPick={x => x.items ? onMeal(x) : onFood(x)} quick={add} /><h2>Everything in your pantry</h2></>}
    {tab === 'pantry' && (mine.length ? <FoodRows list={mine} onPick={onFood} quick={add} /> : <Empty><p>{q ? 'Nothing in your pantry matches.' : 'Your pantry is empty.'}</p><p>{q ? 'Try All foods, or scan the package.' : 'Scan a package or pick from All foods. Everything you use is kept here.'}</p></Empty>)}
    {tab === 'staples' && <FoodRows list={staples().filter(match)} onPick={onFood} quick={add} />}
    {tab === 'meals' && (ms.length ? <FoodRows list={ms} onPick={onMeal} quick={add} />
      : <Empty><p>{q ? 'No meal matches.' : 'No saved meals yet.'}</p><p>Build one in the Meals tab and it shows up here.</p></Empty>)}
    {tab === 'search' && <>
      {q.trim().length > 1 ? <>
        {Array.isArray(online) && <><h2>Packaged foods</h2>{online.length ? <FoodRows list={online} onPick={f => onFood(findByCode(f.barcode) || putFood({ ...f, inPantry: false }))} /> : <Empty><p>No packaged foods found.</p></Empty>}</>}
        {!Array.isArray(online) && <button class="linkrow" disabled={online === 'wait'} onClick={goOnline}>{online === 'wait' ? 'Searching…' : online === 'fail' ? 'Open Food Facts did not answer. Try again' : `Search packaged foods online for “${q.trim()}”`}</button>}
        <h2>Basic foods</h2>
        {local.length ? <FoodRows list={local} onPick={f => onFood(Object.values(state.foods).find(x => x.source === 'USDA' && x.name === f.name && x.per100.kcal === f.per100.kcal) || putFood({ ...f, inPantry: false }))} /> : <Empty><p>No basic foods match.</p></Empty>}
      </> : <Empty><p>Type what you are eating.</p><p>Basic foods work offline. Packaged foods come from Open Food Facts.</p></Empty>}</>}
    {extra}
  </Page>
}
const mealLine = m => { const n = mealNutrition(m, state.foods, 1); return `${kc(n.kcal)} cal, ${fmt(n.protein || 0, 0)} g protein` }
export const FoodRows = ({ list, onPick, quick }) => <ul class="list card">{list.map(f => <li><button class="item" onClick={() => onPick(f)}><span class={'blob' + (f.items ? ' meal' : '')} aria-hidden="true">{f.items ? <Icon n="bowl" /> : (f.name.trim()[0] || '?').toUpperCase()}</span><span>{f.name}{f.fav && <Icon n="star" fill />}<small>{f.items ? mealLine(f) : f.role ? [state.foods[f.fill]?.name && `Using ${state.foods[f.fill].name}`, servingKcal(f)].filter(Boolean).join(', ') : [f.brand, servingKcal(f)].filter(Boolean).join(', ')}</small></span></button>
  {quick && <IconBtn n="plus" cls="tint" label={`Add ${f.name} now`} onClick={() => quick(f)} />}</li>)}</ul>

/* ---- amount ---- */
function CupPrompt({ food, unit, onSet }) {
  const [v, set] = useState('')
  const g = parseAmount(v)
  return <div class="note"><p>{food.base === 'ml' ? `To weigh ${food.name}` : `To measure ${food.name} by volume`}, enter what one cup of it weighs. You only do this once.</p>
    <div class="row"><NumField label="One cup weighs" suffix="g" value={v} onValue={set} /><button class="btn" disabled={!(g > 0 && g < 2000)} onClick={() => onSet(g)}>Save</button></div></div>
}
export function Amount({ food, start, action, slot, date, onDone, onDelete }) {
  const init = start || firstAmount(res(food))
  const [qty, setQty] = useState(String(+(+init.qty).toFixed(3))), [unit, setUnit] = useState(init.unit), [s, setS] = useState(slot)
  const live = res(state.foods[food.id] || food)
  const n = parseAmount(qty), need = needsCupWeight(live, unit)
  const facts = n > 0 && !need ? foodNutrition(live, n, unit) : null
  const done = () => { mutate(st => { const x = st.foods[food.id]; if (x) { x.last = { qty: n, unit }; x.inPantry = !x.role; x.used = Date.now() } }); onDone(n, unit, facts, s) }
  return <Page title={food.name} actions={<IconBtn n="edit" label="Edit food" onClick={() => live.role ? push(Staple, { id: live.id }) : push(FoodEdit, { food: live })} />}
    foot={<div class="row">{onDelete && <button class="btn quiet" onClick={onDelete}>Remove</button>}<button class="btn grow" disabled={!facts} onClick={done}>{action}</button></div>}>
    {live.role ? <button class="note tap" onClick={() => push(Staple, { id: live.id })}><b>{live.using ? `Using ${live.using}` : 'Using general values'}</b> {live.using ? 'Tap to change the product.' : 'Tap to pick or scan the one you have.'}</button> : live.brand && <p class="mute">{live.brand}</p>}
    <div class="row amt"><NumField label="Amount" inputMode="text" value={qty} onValue={setQty} onFocus={e => e.currentTarget.select()} hint={qty && !(n > 0) ? 'Use a number like 1.5 or 1 1/2' : null} />
      <label class="field"><span>Unit</span><UnitSelect food={live} value={unit} onValue={setUnit} /></label></div>
    {need && <CupPrompt food={live} unit={unit} onSet={g => mutate(st => { st.foods[food.id].cupG = g })} />}
    {slot != null && <Choice label={`Add to ${dateText(date).toLowerCase()}'s`} value={s} onValue={setS} options={state.settings.slots.map((x, i) => [i, x])} />}
    <Label n={facts} amount={n > 0 ? amountText(n, unit) + (facts && unit !== live.base ? ` (${fmt(toBase(live, n, unit))} ${live.base})` : '') : null} />
  </Page>
}

export function logFood(food, slot = slotNow(), date = nav.date, depth = 0) {
  push(Amount, { food, slot, date, action: 'Add to diary', onDone: (qty, unit, n, s) => { addEntry(date, { slot: s, kind: 'food', refId: food.id, name: nameOf(state.foods[food.id] || food), qty, unit, n }); popTo(depth); toast(`Added to ${state.settings.slots[s].toLowerCase()}`) } })
}
export function openAdd(slot) {
  const date = nav.date
  push(Picker, { title: `Add to ${state.settings.slots[slot].toLowerCase()}`, meals: true, quick: { slot, date }, onFood: f => logFood(f, slot, date), onMeal: m => push(MealView, { id: m.id, slot, date }),
    extra: <button class="linkrow" onClick={() => push(QuickAdd, { slot, date })}>Quick add calories</button> })
}
export function editEntry(date, e) {
  const food = state.foods[e.refId], meal = state.meals[e.refId]
  const remove = () => { pop(); removeEntry(date, e) }
  const apply = (qty, unit, n, s) => { editDay(date, d => Object.assign(d.entries.find(x => x.id === e.id), { qty, unit, slot: s, n: round(n) })); pop() }
  if (e.kind === 'food' && food) push(Amount, { food, start: e, slot: e.slot, date, action: 'Save', onDone: apply, onDelete: remove })
  else if (e.kind === 'meal' && meal) push(MealView, { id: meal.id, entry: e, date, slot: e.slot, onDone: apply, onDelete: remove })
  else push(EntryView, { e, onDelete: remove })
}
export function removeEntry(date, e) {
  editDay(date, d => { d.entries = d.entries.filter(x => x.id !== e.id) })
  toast(`Removed ${e.name}`, { label: 'Undo', run: () => editDay(date, d => { d.entries.push(e) }) })
}
const EntryView = ({ e, onDelete }) => <Page title={e.name} foot={<button class="btn quiet wide" onClick={onDelete}>Remove</button>}><Label n={e.n} amount={e.unit ? amountText(e.qty, e.unit) : null} /></Page>

export function QuickAdd({ slot, date }) {
  const [f, set] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' }), [s, setS] = useState(slot)
  const v = k => { const n = parseAmount(f[k]); return n >= 0 ? n : null }
  const save = () => { addEntry(date, { slot: s, kind: 'quick', name: f.name.trim() || 'Quick add', n: { kcal: v('kcal'), protein: v('protein'), carbs: v('carbs'), fat: v('fat') } }); popTo(0); toast(`Added to ${state.settings.slots[s].toLowerCase()}`) }
  const num = (k, label, suffix) => <NumField label={label} suffix={suffix} value={f[k]} onValue={x => set({ ...f, [k]: x })} />
  return <Page title="Quick add" foot={<button class="btn wide" disabled={v('kcal') == null} onClick={save}>Add to diary</button>}>
    {num('kcal', 'Calories')}<Field label="Name (optional)" value={f.name} onValue={x => set({ ...f, name: x })} />
    <div class="grid3">{num('protein', 'Protein', 'g')}{num('carbs', 'Carbs', 'g')}{num('fat', 'Fat', 'g')}</div>
    <Choice label="Meal" value={s} onValue={setS} options={state.settings.slots.map((x, i) => [i, x])} /></Page>
}

/* ---- creating and editing a food ---- */
const ENTRY = [['kcal', 'Calories'], ['fat', 'Total fat', 'g'], ['sat', 'Saturated fat', 'g'], ['sodium', 'Sodium', 'mg'], ['carbs', 'Total carbs', 'g'], ['fiber', 'Fiber', 'g'], ['sugar', 'Sugars', 'g'], ['protein', 'Protein', 'g']]
const EXTRA = NUTRIENTS.filter(n => n.extra).map(n => [n.k, n.name, n.unit])
const ALL = [...ENTRY, ...EXTRA]
export function FoodEdit({ food = {}, note, onSaved }) {
  const s0 = food.servings?.[0]
  const [f, set] = useState(() => {
    const amt = s0?.amt || 100, n = scale(food.per100 || {}, amt / 100)
    return { name: food.name || '', brand: food.brand || '', barcode: food.barcode || '', base: food.base || 'g', label: s0?.label || '', amt: String(+amt.toFixed(2)), cupG: food.cupG ? String(food.cupG) : '',
      ...Object.fromEntries(ALL.map(([k]) => [k, n[k] == null ? '' : String(+n[k].toFixed(2))])) }
  })
  const up = k => v => set(o => ({ ...o, [k]: v }))
  const amt = parseAmount(f.amt), val = k => { const n = parseAmount(f[k]); return Number.isFinite(n) ? n : null }
  const [more, setMore] = useState(() => EXTRA.some(([k]) => food.per100?.[k] != null))
  const bad = ALL.find(([k]) => f[k].trim() && val(k) == null)
  const ok = f.name.trim() && amt > 0 && val('kcal') != null && !bad
  const save = () => {
    const label = f.label.trim() || (amt === 100 ? '' : 'serving')
    const clash = ['g', 'kg', 'oz', 'lb', 'ml', 'L', ...Object.keys(VOLUME)].includes(label)
    const first = label ? [{ label: clash ? `1 ${label}` : label, amt }] : []
    const saved = putFood({ ...food, name: f.name.trim(), brand: f.brand.trim(), barcode: f.barcode.trim(), base: f.base, cupG: parseAmount(f.cupG) > 0 ? parseAmount(f.cupG) : null,
      per100: scale(Object.fromEntries(ALL.map(([k]) => [k, val(k)])), 100 / amt), servings: [...first, ...(food.servings || []).slice(1)], source: food.source || 'You' })
    pop(); toast('Saved to your pantry'); onSaved?.(saved)
  }
  return <Page title={food.id ? 'Edit food' : 'New food'} foot={<button class="btn wide" disabled={!ok} onClick={save}>Save food</button>}>
    {note && <p class="note">{note}</p>}
    <Field label="Name" value={f.name} onValue={up('name')} />
    <Field label="Brand (optional)" value={f.brand} onValue={up('brand')} />
    <h2>From the package label</h2>
    <div class="row"><NumField label="Serving size" value={f.amt} onValue={up('amt')} />
      <label class="field"><span>Measured in</span><select value={f.base} onChange={e => up('base')(e.currentTarget.value)}><option value="g">grams (g)</option><option value="ml">milliliters (ml)</option></select></label></div>
    <Field label="Serving name (optional)" placeholder="slice, scoop, bar" value={f.label} onValue={up('label')} />
    <p class="mute">Enter the values for {amt > 0 ? `${fmt(amt)} ${f.base}` : 'one serving'}.</p>
    <div class="labelform card">{(more ? ALL : ENTRY).map(([k, t, u]) => <label class={k === 'kcal' ? 'big' : ''}><span>{t}</span><span><input inputMode="decimal" aria-invalid={!!f[k].trim() && val(k) == null} value={f[k]} onInput={e => up(k)(e.currentTarget.value)} />{u || ''}</span></label>)}</div>
    {!more && <button class="linkrow" onClick={() => setMore(true)}>Add cholesterol, potassium, calcium, iron and vitamin D</button>}
    <NumField label="One cup weighs (optional)" suffix="g" hint="Lets you measure this food in cups and spoons as well as by weight." value={f.cupG} onValue={up('cupG')} />
    <Field label="Barcode (optional)" inputMode="numeric" value={f.barcode} onValue={up('barcode')} />
  </Page>
}

/* ---- food tab ---- */
export function Food() {
  const sub = nav.sub.food
  const add = { pantry: () => push(Picker, { title: 'Add to pantry', onFood: f => { mutate(() => { f.inPantry = true }); popTo(0); toast(`${f.name} is in your pantry`) } }), meals: () => push(MealEdit, {}) }[sub]
  return <><header class="top"><h1>Food</h1>{add && <button class="btn small" onClick={add}><Icon n="plus" />{sub === 'pantry' ? 'Add food' : 'New meal'}</button>}</header>
    <main><Tabs value={sub} onValue={v => setSub('food', v)} options={[['pantry', 'Pantry'], ['meals', 'Meals'], ['ideas', 'Ideas'], ['groceries', 'Groceries']]} />
      {sub === 'pantry' ? <Pantry /> : sub === 'meals' ? <Meals /> : sub === 'ideas' ? <Ideas /> : <Groceries />}</main></>
}
function Pantry() {
  const [q, setQ] = useState(''), [sort, setSort] = useState('recent'), [view, setView] = useState('mine')
  const all = pantry(), list = all.filter(f => (f.name + ' ' + f.brand).toLowerCase().includes(q.trim().toLowerCase()))
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'protein') list.sort((a, b) => (b.per100.protein || 0) / (b.per100.kcal || 1e9) - (a.per100.protein || 0) / (a.per100.kcal || 1e9))
  const pick = <div class="chips" role="group" aria-label="Show"><button aria-pressed={view === 'mine'} onClick={() => setView('mine')}>My foods</button><button aria-pressed={view === 'staples'} onClick={() => setView('staples')}>Staples</button></div>
  if (view === 'staples') return <>{pick}<p class="mute">General foods with standard values. Tap one to pick or scan the product you use, and every meal with it follows.</p><FoodRows list={staples()} onPick={f => push(Staple, { id: f.id })} /></>
  return <>{pick}{all.length > 0 && <><input class="search" type="search" aria-label="Search your pantry" placeholder={`Search ${all.length} foods`} value={q} onInput={e => setQ(e.currentTarget.value)} />
    <div class="chips scroll" role="group" aria-label="Sort">{[['recent', 'Recent'], ['name', 'A to Z'], ['protein', 'Most protein per calorie']].map(([v, t]) => <button aria-pressed={sort === v} onClick={() => setSort(v)}>{t}</button>)}</div></>}
    {list.length ? <FoodRows list={list} onPick={f => push(FoodView, { id: f.id })} /> : <Empty><p>{all.length ? 'Nothing matches.' : 'Your pantry is empty.'}</p>{!all.length && <><p>Scan the food in your kitchen once. After that, pick it from here for meals and your diary, even offline.</p><button class="btn" onClick={() => startScan(f => push(FoodView, { id: f.id }))}><Icon n="scan" />Scan a food</button></>}</Empty>}</>
}
const staples = () => STAPLES.map(([id]) => state.foods['g:' + id])
/** One general food: see it, and choose the real product that stands in for it. */
function Staple({ id }) {
  const f = state.foods[id], x = res(f), s = x.servings[0], depth = useMemo(() => nav.stack.length, [])
  const fill = p => { if (p.role) return toast('Pick a product, not another staple.'); mutate(() => { p.inPantry = true; f.fill = p.id }); popTo(depth); toast(`${f.name} is now ${p.name}`) }
  const [amt, name] = s ? [s.amt, `1 ${s.label} (${fmt(s.amt)} g)`] : [100, '100 g']
  return <Page title={f.name} foot={<button class="btn wide" onClick={() => logFood(f)}>Add to diary</button>}>
    <Card title={x.using || 'General values'}><p class="mute">{x.using ? `${x.brand ? x.brand + '. ' : ''}Every meal that needs ${f.name.toLowerCase()} uses this.` : `Standard USDA values. Choose the ${f.name.toLowerCase()} you really use and your meals update to match.`}</p>
      <div class="row"><button class="btn grow" onClick={() => startScan(fill)}><Icon n="scan" />Scan</button><button class="btn quiet grow" onClick={() => push(Picker, { title: `Pick your ${f.name.toLowerCase()}`, onFood: fill, noStaples: true })}>Pick</button></div>
      {x.using && <button class="linkrow" onClick={() => mutate(() => { f.fill = null })}>Go back to general values</button>}</Card>
    <Label n={scale(x.per100, amt / 100)} amount={name} /></Page>
}

function Ideas() {
  const [tag, setTag] = useState('all'), list = IDEAS.filter(m => tag === 'all' || m.tags.includes(tag))
  return <><div class="chips scroll" role="group" aria-label="Kind of meal">{[['all', 'All'], ...TAGS].map(([v, t]) => <button aria-pressed={tag === v} onClick={() => setTag(v)}>{t}</button>)}</div>
    {tag === 'pre' && <p class="mute">Mostly carbs, easy on fat and fiber, so the energy is there when you train.</p>}
    {tag === 'post' && <p class="mute">Protein to rebuild muscle, with carbs to refill it.</p>}
    {tag === 'loss' && <p class="mute">High in protein and vegetables, so they fill you up on fewer calories.</p>}
    <div class="ideas">{list.map(m => { const n = mealNutrition(m, state.foods, 1); return <button class="card" onClick={() => push(MealView, { idea: m, slot: slotNow(), date: nav.date })}><b>{m.name}</b><span class="num"><strong>{kc(n.kcal)}</strong> cal, <strong>{fmt(n.protein, 0)} g</strong> protein</span><small>{m.tags.map(t => TAGS.find(x => x[0] === t)[1]).join(', ')}</small></button> })}</div></>
}
function Groceries() {
  const [v, set] = useState(''), list = state.groceries, open = list.filter(g => !g.done), done = list.filter(g => g.done)
  const add = e => { e.preventDefault(); if (v.trim()) { addGroceries([v.trim()]); set('') } }
  const row = g => <li><button class="item tick" role="checkbox" aria-checked={g.done} onClick={() => mutate(() => { g.done = !g.done })}><span class={'box' + (g.done ? ' on' : '')}>{g.done && <Icon n="check" />}</span><span>{g.name}</span></button><IconBtn n="x" label={`Remove ${g.name}`} onClick={() => mutate(s => { s.groceries = s.groceries.filter(x => x.id !== g.id) })} /></li>
  return <><form class="row" onSubmit={add}><input class="grow" aria-label="Add to groceries" placeholder="Add an item" enterkeyhint="done" value={v} onInput={e => set(e.currentTarget.value)} /><button class="btn" disabled={!v.trim()}>Add</button></form>
    {open.length > 0 && <ul class="list card">{open.map(row)}</ul>}
    {done.length > 0 && <><div class="chead"><h2>In the cart</h2><button class="text" onClick={() => mutate(s => { s.groceries = s.groceries.filter(g => !g.done) })}>Clear these</button></div><ul class="list card">{done.map(row)}</ul></>}
    {!list.length && <Empty><p>Your grocery list is empty.</p><p>Type an item, or open a saved meal and add all its ingredients at once.</p></Empty>}</>
}
function FoodView({ id }) {
  const f = state.foods[id]
  if (!f) return null
  const s = f.servings[0], used = Object.values(state.meals).filter(m => m.items.some(i => i.foodId === id))
  const del = async () => { if (await ask(`Remove ${f.name} from your pantry?${used.length ? ' Meals that use it keep working.' : ''}`, 'Remove', true)) { pop(); removeFood(id) } }
  return <Page title={f.name} actions={<><IconBtn n="star" fill={f.fav} label={f.fav ? 'Unpin from top' : 'Pin to top'} onClick={() => mutate(() => { f.fav = !f.fav })} /><IconBtn n="edit" label="Edit" onClick={() => push(FoodEdit, { food: f })} /><IconBtn n="more" label="More" onClick={() => sheet(f.name, [{ icon: 'cart', label: 'Add to groceries', run: () => { addGroceries([f.name]); toast('Added to groceries') } }, { icon: 'trash', label: 'Remove from pantry', danger: true, run: del }])} /></>}
    foot={<button class="btn wide" onClick={() => logFood(f)}>Add to diary</button>}>
    {f.brand && <p class="mute">{f.brand}</p>}
    <Label n={s ? scale(f.per100, s.amt / 100) : f.per100} amount={s ? `1 ${s.label} (${fmt(s.amt)} ${f.base})` : `100 ${f.base}`} />
    <p class="mute">{f.source === 'You' ? 'Entered by you.' : `Values from ${f.source}. Check them against the package.`}{used.length ? ` Used in ${used.map(m => m.name).join(', ')}.` : ''}</p></Page>
}

/* ---- saved meals ---- */
function Meals() {
  const list = mealList()
  return list.length ? <FoodRows list={list} onPick={m => push(MealView, { id: m.id, slot: slotNow(), date: nav.date })} quick={m => quickLog(m, slotNow(), nav.date)} />
    : <Empty><p>Save the meals you make often.</p><p>Scan or pick each ingredient, enter how much you used, and log the whole meal in one tap from then on.</p><button class="btn" onClick={() => push(MealEdit, {})}>Build a meal</button></Empty>
}
export function MealView({ id: given, idea, entry, slot, date, onDone, onDelete }) {
  const id = given || idea.id, m = state.meals[id] || idea, saved = !!state.meals[id]
  const [qty, setQty] = useState(entry ? String(entry.qty) : '1'), [unit, setUnit] = useState(entry?.unit || 'serving'), [s, setS] = useState(slot)
  if (!m) return null
  const n = parseAmount(qty), facts = n > 0 ? mealNutrition(m, state.foods, n, unit) : null
  const keep = () => { if (!saved) saveMeal({ id, name: m.name, servings: m.servings, cookedG: null, notes: m.notes, items: structuredClone(m.items) }) }
  const done = () => {
    if (onDone) return onDone(n, unit, facts, s)
    keep()
    addEntry(date, { slot: s, kind: 'meal', refId: id, name: m.name, qty: n, unit, n: facts }); popTo(0); toast(`Added to ${state.settings.slots[s].toLowerCase()}`)
  }
  const del = async () => { if (await ask(`Delete ${m.name}? Days you already logged stay as they are.`, 'Delete', true)) { pop(); mutate(st => { delete st.meals[id] }) } }
  const copy = () => { const c = { ...structuredClone(m), id: uid(), name: m.name + ' copy' }; saveMeal(c); pop(); push(MealEdit, { meal: c }) }
  return <Page title={m.name} actions={!entry && !saved ? <button class="btn small quiet" onClick={() => { keep(); toast('Saved to your meals') }}>Save</button> : !entry && <><IconBtn n="edit" label="Edit meal" onClick={() => push(MealEdit, { meal: m })} /><IconBtn n="more" label="More" onClick={() => sheet(m.name, [{ icon: 'cart', label: 'Add ingredients to groceries', run: () => { const c = addGroceries(m.items.map(i => { const f = state.foods[i.foodId]; return state.foods[f?.fill]?.name || f?.name?.replace(/, (cooked|baked|raw weight)$/, '') }).filter(Boolean)); toast(c ? `${c} added to groceries` : 'Everything is already on your list') } }, { icon: 'copy', label: 'Duplicate', run: copy }, { icon: 'trash', label: 'Delete', danger: true, run: del }])} /></>}
    foot={<div class="row">{onDelete && <button class="btn quiet" onClick={onDelete}>Remove</button>}<button class="btn grow" disabled={!facts} onClick={done}>{entry ? 'Save' : 'Add to diary'}</button></div>}>
    <div class="row amt"><NumField label="Amount" inputMode="text" value={qty} onValue={setQty} onFocus={e => e.currentTarget.select()} />
      <label class="field"><span>Unit</span><select value={unit} onChange={e => setUnit(e.currentTarget.value)}><option value="serving">{m.servings === 1 ? 'whole meal' : `serving, 1 of ${fmt(m.servings)}`}</option>{m.cookedG && ['g', 'oz'].map(u => <option value={u}>{u}, cooked</option>)}</select></label></div>
    <Choice label={`Add to ${dateText(date).toLowerCase()}'s`} value={s} onValue={setS} options={state.settings.slots.map((x, i) => [i, x])} />
    <h2>Ingredients</h2>
    {m.items.some(i => state.foods[i.foodId]?.role && !state.foods[i.foodId].fill) && <p class="mute">Tap one to pick or scan the product you use.</p>}
    <ul class="list card">{m.items.map(i => { const f = resolve(state.foods, i.foodId), body = <><span>{f?.name || 'Missing food'}<small>{amountText(i.qty, i.unit)}{f?.using ? `, ${f.using}` : ''}</small></span><b class="num">{kc(f && foodNutrition(f, i.qty, i.unit)?.kcal)}</b></>
      return f?.role ? <li><button class="item" onClick={() => push(Staple, { id: f.id })}>{body}<span class="swap">{f.using ? 'Change' : 'Use mine'}</span></button></li> : <li class="item">{body}</li> })}</ul>
    <Label n={facts} amount={n > 0 ? amountText(n, unit) : null} />
    {m.notes && <><h2>{m.id?.startsWith('i:') ? 'How to make it' : 'Notes'}</h2><p class="pre">{m.notes}</p></>}</Page>
}

export function MealEdit({ meal, preset }) {
  const depth = useMemo(() => nav.stack.length, [])
  const [d, set] = useState(() => { const m = meal || preset; return { name: m?.name || '', servings: String(m?.servings || 1), cooked: m?.cookedG ? String(m.cookedG) : '', notes: m?.notes || '', items: (m?.items || []).map(i => ({ ...i, key: uid(), text: String(+(+i.qty).toFixed(3)) })) } })
  const patch = (key, p) => set(o => ({ ...o, items: o.items.map(i => i.key === key ? { ...i, ...p } : i) }))
  const onFood = f => push(Amount, { food: f, action: 'Add ingredient', onDone: (qty, unit) => { set(o => ({ ...o, items: [...o.items, { key: uid(), foodId: f.id, unit, text: String(+qty.toFixed(3)) }] })); popTo(depth) } })
  const items = d.items.map(i => ({ foodId: i.foodId, qty: parseAmount(i.text), unit: i.unit }))
  const okItem = i => i.qty > 0 && state.foods[i.foodId] && foodNutrition(resolve(state.foods, i.foodId), i.qty, i.unit)
  const servings = parseAmount(d.servings), cooked = parseAmount(d.cooked)
  const { total } = mealTotals({ items: items.filter(okItem) }, state.foods)
  const ok = d.name.trim() && items.length && items.every(okItem) && servings > 0 && (!d.cooked.trim() || cooked > 0)
  const save = () => { saveMeal({ id: meal?.id || uid(), name: d.name.trim(), servings, cookedG: cooked > 0 ? cooked : null, notes: d.notes.trim(), items }); pop(); toast('Meal saved') }
  return <Page title={meal ? 'Edit meal' : 'New meal'} foot={<button class="btn wide" disabled={!ok} onClick={save}>Save meal</button>}>
    <Field label="Meal name" placeholder="Chicken rice bowl" value={d.name} onValue={v => set({ ...d, name: v })} />
    <h2>Ingredients</h2>
    {!items.length && <p class="mute">Add everything that goes in, one at a time.</p>}
    <ul class="list ing card">{d.items.map((i, x) => { const f = state.foods[i.foodId]; if (!f) return null; const n = okItem(items[x])
      return <li><div class="inghead"><span>{nameOf(f)}</span><b class="num">{n ? kc(n.kcal) : '–'}</b></div>
        <div class="row"><input aria-label={`Amount of ${f.name}`} value={i.text} aria-invalid={!(items[x].qty > 0)} onInput={e => patch(i.key, { text: e.currentTarget.value })} onFocus={e => e.currentTarget.select()} /><UnitSelect food={f} value={i.unit} onValue={u => patch(i.key, { unit: u })} label={`Unit for ${f.name}`} />
          <IconBtn n="x" label={`Remove ${f.name}`} onClick={() => set(o => ({ ...o, items: o.items.filter(y => y.key !== i.key) }))} /></div>
        {needsCupWeight(f, i.unit) && <CupPrompt food={f} unit={i.unit} onSet={g => mutate(st => { st.foods[f.id].cupG = g })} />}</li> })}</ul>
    <div class="row"><button class="btn grow" onClick={() => startScan(onFood)}><Icon n="scan" />Scan</button><button class="btn quiet grow" onClick={() => push(Picker, { title: 'Add ingredient', onFood })}><Icon n="food" />Pick food</button></div>
    <h2>Portions</h2>
    <div class="row"><NumField label="Makes" suffix={servings === 1 ? 'serving' : 'servings'} value={d.servings} onValue={v => set({ ...d, servings: v })} /><NumField label="Cooked weight (optional)" suffix="g" value={d.cooked} onValue={v => set({ ...d, cooked: v })} /></div>
    <p class="mute">With a cooked weight you can log this meal by weighing your plate.</p>
    <label class="field"><span>Notes (optional)</span><textarea rows="3" value={d.notes} onInput={e => set({ ...d, notes: e.currentTarget.value })} /></label>
    {items.length > 0 && <Label n={scale(total, 1 / (servings > 0 ? servings : 1))} amount="Per serving" />}
  </Page>
}

/** Turn what is logged in one part of the day into a saved meal. */
export function mealFromSlot(date, slot) {
  const items = []
  for (const e of day(date).entries.filter(e => e.slot === slot)) {
    if (e.kind === 'food' && state.foods[e.refId]) items.push({ foodId: e.refId, qty: e.qty, unit: e.unit })
    if (e.kind === 'meal' && state.meals[e.refId]) {
      const m = state.meals[e.refId], k = e.unit === 'serving' ? e.qty / m.servings : isMass(e.unit) && m.cookedG ? mealNutrition(m, state.foods, e.qty, e.unit).kcal / (mealTotals(m, state.foods).total.kcal || 1) : 1
      items.push(...m.items.map(i => ({ ...i, qty: i.qty * k })))
    }
  }
  if (!items.length) return toast('Only foods and meals can be saved. Quick adds have no ingredients.')
  push(MealEdit, { preset: { items, servings: 1 } })
}

/** Copy chosen entries from any other day. */
export function CopyDay({ slot, date }) {
  const [from, setFrom] = useState(addDays(date, -1)), [part, setPart] = useState(slot), [off, setOff] = useState([])
  const list = day(from).entries.filter(e => part === -1 || e.slot === part), chosen = list.filter(e => !off.includes(e.id))
  const go = () => { for (const { id, t, ...e } of chosen) addEntry(date, { ...structuredClone(e), slot: part === -1 ? e.slot : slot }); pop(); toast(`Copied ${chosen.length} from ${dateText(from).toLowerCase()}`) }
  return <Page title="Copy from another day" foot={<button class="btn wide" disabled={!chosen.length} onClick={go}>Copy {chosen.length || ''} to {dateText(date).toLowerCase()}</button>}>
    <label class="field"><span>Day</span><input class="day" type="date" value={from} onChange={e => e.currentTarget.value && setFrom(e.currentTarget.value)} /></label>
    <Choice label="Meal" value={part} onValue={setPart} options={[...state.settings.slots.map((x, i) => [i, x]), [-1, 'Whole day']]} />
    {list.length ? <ul class="list card">{list.map(e => { const on = !off.includes(e.id); return <li><button class="item tick" role="checkbox" aria-checked={on} onClick={() => setOff(on ? [...off, e.id] : off.filter(x => x !== e.id))}><span class={'box' + (on ? ' on' : '')}>{on && <Icon n="check" />}</span><span>{e.name}{e.unit && <small>{amountText(e.qty, e.unit)}</small>}</span><b class="num">{kc(e.n.kcal)}</b></button></li> })}</ul> : <Empty><p>Nothing logged there.</p><p>Pick another day or meal.</p></Empty>}</Page>
}
