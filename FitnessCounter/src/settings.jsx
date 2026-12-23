import { useEffect, useRef, useState } from 'preact/hooks'
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { LocalNotifications } from '@capacitor/local-notifications'
import { MIN_KCAL, NUTRIENTS, dayKey, parseAmount, suggestGoals } from './nutrition.js'
import { fresh, latestBody, mutate, replaceAll, state, validate } from './store.js'
import { REPO } from './sources.js'
import { UpdateNote, check, upd } from './update.jsx'
import { Card, Choice, Icon, Label, NumField, Page, Switch, Tabs, ask, kc, lenIn, lenOut, nav, pop, push, setSub, toast, us, weightIn, weightOut } from './ui.jsx'

const native = Capacitor.isNativePlatform()
const SPLITS = [[[25, 45, 30], 'Balanced'], [[35, 35, 30], 'High protein'], [[30, 25, 45], 'Lower carb']]

const waterOut = ml => us() ? Math.round(ml / 29.5735) : ml
const store = (s, vals) => { s.settings.goals = { ...s.settings.goals, ...vals }; s.settings.goalsSet = true }

/** Work goals out from body and habits, then save them. */
export function GoalCalc() {
  const p = state.settings.profile, kg0 = latestBody('weight')
  const [f, set] = useState({ kg: kg0 ? String(+weightOut(kg0).toFixed(1)) : '', cm: p.cm ? String(+lenOut(p.cm).toFixed(1)) : '', age: p.age ? String(p.age) : '', formula: p.formula, activity: p.activity, change: p.change, split: p.split })
  const up = k => v => set(o => ({ ...o, [k]: v }))
  const kg = weightIn(parseAmount(f.kg)), cm = lenIn(parseAmount(f.cm)), age = parseAmount(f.age)
  const ready = kg > 25 && kg < 400 && cm > 90 && cm < 260 && age >= 18 && age < 110 && f.formula
  const r = ready && suggestGoals({ kg, cm, age, formula: f.formula, activity: f.activity, change: f.change, split: SPLITS[f.split][0] })
  const save = () => {
    mutate(s => {
      store(s, r.goals); Object.assign(s.settings.profile, { cm, age, formula: f.formula, activity: f.activity, change: f.change, split: f.split })
      if (Math.abs(kg - (kg0 || 0)) > .05) (s.body[dayKey()] ||= {}).weight = kg
    }); pop(); toast('Goals saved')
  }
  return <Page title="Work out my goals" foot={<button class="btn wide" disabled={!ready} onClick={save}>{ready ? `Use ${kc(r.goals.kcal)} calories a day` : 'Fill in the details above'}</button>}>
    <div class="grid3"><NumField label="Weight" suffix={us() ? 'lb' : 'kg'} value={f.kg} onValue={up('kg')} /><NumField label="Height" suffix={us() ? 'in' : 'cm'} value={f.cm} onValue={up('cm')} /><NumField label="Age" value={f.age} onValue={up('age')} hint={age > 0 && age < 18 ? 'The formula is for adults, 18 and up' : null} /></div>
    <Choice label="Energy formula" value={f.formula} onValue={up('formula')} options={[['a', 'Female'], ['mid', 'In between'], ['b', 'Male']]} />
    <p class="mute">The Mifflin-St Jeor formula has two versions, 166 calories apart. Pick whichever fits your body best, or the middle.</p>
    <Choice label="Usual activity, besides logged exercise" value={f.activity} onValue={up('activity')} options={[[1.2, 'Mostly sitting'], [1.375, 'On my feet a bit'], [1.55, 'Active most days'], [1.725, 'Very active']]} />
    <Choice label="Aim" value={f.change} onValue={up('change')} options={[[-500, 'Lose faster'], [-250, 'Lose slowly'], [0, 'Maintain'], [250, 'Gain slowly']]} />
    <Choice label="Macro split" value={f.split} onValue={up('split')} options={SPLITS.map((s, i) => [i, s[1]])} />
    {r && <><Label n={{ kcal: r.goals.kcal, protein: r.goals.protein, carbs: r.goals.carbs, fat: r.goals.fat }} amount="a day" />
      <p class="mute">You burn about {kc(r.maintain)} calories a day. {r.floored ? `The goal is held at ${kc(MIN_KCAL)}, the lowest this app sets. ` : ''}This is an estimate, so adjust it as your weight trend shows.</p></>}
  </Page>
}

export function GoalEdit() {
  const [g, setG] = useState(() => Object.fromEntries(Object.entries(state.settings.goals).map(([k, v]) => [k, String(k === 'water' ? waterOut(v) : v)])))
  const [c, setC] = useState(() => ({ days: [...state.settings.cycle.days], extra: state.settings.cycle.extra ? String(state.settings.cycle.extra) : '' }))
  const upG = k => v => setG(o => ({ ...o, [k]: v }))
  const vals = Object.fromEntries(Object.keys(g).map(k => [k, parseAmount(g[k])])), extra = c.extra.trim() ? parseAmount(c.extra) : 0
  const low = vals.kcal < MIN_KCAL, ok = Object.values(vals).every(v => v >= 0) && !low && vals.kcal <= 8000 && extra >= 0 && extra <= 1500
  const macroKcal = vals.protein * 4 + vals.carbs * 4 + vals.fat * 9
  const save = () => { mutate(s => { store(s, { ...vals, water: Math.round(us() ? vals.water * 29.5735 : vals.water) }); s.settings.cycle = { days: c.days, extra } }); pop(); toast('Goals saved') }
  const F = (k, label, suffix) => <NumField label={label} suffix={suffix} value={g[k]} onValue={upG(k)} />
  return <Page title="Edit goals" foot={<button class="btn wide" disabled={!ok} onClick={save}>Save goals</button>}>
    <NumField label="Calories" value={g.kcal} onValue={upG('kcal')} hint={low ? `The lowest goal here is ${kc(MIN_KCAL)}. Eating less than that needs a doctor or dietitian.` : null} />
    <div class="grid3">{F('protein', 'Protein', 'g')}{F('carbs', 'Carbs', 'g')}{F('fat', 'Fat', 'g')}</div>
    {macroKcal > 0 && <p class="mute">Those macros add up to {kc(macroKcal)} calories.</p>}
    <div class="grid2">{F('fiber', 'Fiber', 'g')}{F('sugar', 'Sugars', 'g')}{F('sat', 'Saturated fat', 'g')}{F('sodium', 'Sodium', 'mg')}{F('water', 'Water', us() ? 'fl oz' : 'ml')}</div>
    <Card title="Training days"><p class="mute">Eat more on the days you train. The extra goes to carbs.</p>
      <div class="chips days" role="group" aria-label="Training days">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => <button type="button" aria-pressed={c.days.includes(i)} onClick={() => setC({ ...c, days: c.days.includes(i) ? c.days.filter(x => x !== i) : [...c.days, i] })}>{d}</button>)}</div>
      <NumField label="Extra calories on those days" placeholder="0" value={c.extra} onValue={v => setC({ ...c, extra: v })} hint={extra > 1500 ? 'Up to 1,500' : null} /></Card>
  </Page>
}

export async function applyReminders() {
  if (!native) return true
  const ids = [1, 2, 3].map(id => ({ id }))
  await LocalNotifications.cancel({ notifications: ids })
  const on = state.settings.reminders.map((r, i) => ({ ...r, i })).filter(r => r.on)
  if (!on.length) return true
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return false
  await LocalNotifications.schedule({ notifications: on.map(r => { const [hour, minute] = r.time.split(':').map(Number); return { id: r.i + 1, title: 'Log your food', body: 'Add what you have eaten so far.', schedule: { on: { hour, minute } } } }) })
  return true
}

async function shareFile(name, text, type) {
  if (!native) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); return }
  const { uri } = await Filesystem.writeFile({ path: name, directory: Directory.Cache, data: text, encoding: Encoding.UTF8 })
  try { await Share.share({ title: name, files: [uri] }) } catch (e) { if (!/cancel/i.test(e?.message || '')) throw e }
}
export function csv() {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s) && Number.isNaN(+s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const rows = [['Date', 'Meal', 'Food', 'Amount', 'Unit', ...NUTRIENTS.map(n => n.unit ? `${n.name} (${n.unit})` : n.name)]]
  for (const d of Object.keys(state.days).sort()) for (const e of state.days[d].entries) rows.push([d, state.settings.slots[e.slot], e.name, e.qty, e.unit, ...NUTRIENTS.map(n => e.n[n.k])])
  return rows.map(r => r.map(q).join(',')).join('\r\n')
}

const ACCENTS = [['berry', 'Berry'], ['iris', 'Iris'], ['ocean', 'Ocean'], ['forest', 'Forest']]
export function You() {
  const sub = nav.sub.you
  return <><header class="top"><h1>You</h1></header><main>
    <Tabs value={sub} onValue={v => setSub('you', v)} options={[['goals', 'Goals'], ['app', 'App'], ['data', 'Data']]} />
    {sub === 'goals' ? <GoalsTab /> : sub === 'app' ? <AppTab /> : <DataTab />}</main></>
}
function GoalsTab() {
  const S = state.settings, g = S.goals
  return <><Label n={{ kcal: g.kcal, protein: g.protein, carbs: g.carbs, fat: g.fat, fiber: g.fiber, sugar: g.sugar, sat: g.sat, sodium: g.sodium }} amount="your daily goal" />
    {S.cycle.extra > 0 && S.cycle.days.length > 0 && <p class="mute">Plus {kc(S.cycle.extra)} calories on {S.cycle.days.length} training {S.cycle.days.length === 1 ? 'day' : 'days'} a week.</p>}
    <button class="btn wide" onClick={() => push(GoalCalc)}>Work out my goals</button><button class="btn quiet wide" onClick={() => push(GoalEdit)}>Edit goals</button>
    <Card><Switch label="Add exercise to my calories" hint="Calories you burn raise what is left for the day." on={S.eatBack} onValue={v => mutate(() => { S.eatBack = v })} /></Card></>
}
function AppTab() {
  const S = state.settings, [ver, setVer] = useState(null)
  useEffect(() => { if (native) App.getInfo().then(setVer) }, [])
  const setS = fn => mutate(s => fn(s.settings))
  const remind = async fn => { setS(fn); try { if (!await applyReminders()) { setS(s => s.reminders.forEach(r => { r.on = false })); toast('Notifications are off for FitnessCounter. Allow them in Android settings.') } } catch { toast('The reminder could not be set.') } }
  return <>
    <Card title="Look"><Choice label="Theme" value={S.theme} onValue={v => setS(s => { s.theme = v })} options={[['auto', 'Match phone'], ['light', 'Light'], ['dark', 'Dark']]} />
      <div class="field"><span>Color</span><div class="swatches" role="group" aria-label="Color">{ACCENTS.map(([v, t]) => <button data-accent={v} aria-pressed={S.accent === v} onClick={() => setS(s => { s.accent = v })}><i>{S.accent === v && <Icon n="check" />}</i>{t}</button>)}</div></div>
      <Choice label="Units" value={S.units} onValue={v => setS(s => { s.units = v })} options={[['us', 'Pounds, inches'], ['metric', 'Kilograms, cm']]} /></Card>
    <Card title="Reminders">{S.reminders.map((r, i) => <div class="remind"><input type="time" aria-label={`Reminder ${i + 1} time`} value={r.time} onChange={e => { const v = e.currentTarget.value; v && remind(s => { s.reminders[i].time = v }) }} /><Switch label="Remind me" on={r.on} onValue={v => remind(s => { s.reminders[i].on = v })} /></div>)}</Card>
    <Card title="Meals of the day">{S.slots.map((n, i) => <input aria-label={`Name of meal ${i + 1}`} value={n} maxLength={20} onInput={e => { const v = e.currentTarget.value; setS(s => { s.slots[i] = v }) }} onBlur={() => !S.slots[i].trim() && setS(s => { s.slots[i] = `Meal ${i + 1}` })} />)}
      {S.slots.length < 8 && <button class="btn quiet wide" onClick={() => setS(s => { s.slots.push(`Meal ${s.slots.length + 1}`) })}><Icon n="plus" />Add another</button>}</Card>
    {native && <Card title="Updates"><Switch label="Update automatically" hint="Downloads new builds from GitHub on Wi-Fi and installs them after you leave the app. Android asks you to allow this once." on={S.autoUpdate} onValue={v => { setS(s => { s.autoUpdate = v }); if (v) check() }} />
      <UpdateNote />
      {['idle', 'checking', 'current'].includes(upd.phase) && <button class="btn quiet wide" disabled={upd.phase === 'checking'} onClick={() => check(true)}>{upd.phase === 'checking' ? 'Checking…' : 'Check for updates'}</button>}
      {upd.phase === 'current' && <p class="mute">You have the newest build.</p>}</Card>}
    <p class="mute">FitnessCounter {ver ? ver.version : ''}. <a href={`https://github.com/${REPO}`} target="_blank">Source code on GitHub</a></p></>
}
function DataTab() {
  const file = useRef(), send = (...a) => shareFile(...a).catch(() => toast('The file could not be shared.'))
  const restore = async e => {
    const f = e.currentTarget.files[0]; e.currentTarget.value = ''
    if (!f) return
    let next; try { next = validate(JSON.parse(await f.text())) } catch { return toast('That file is not a FitnessCounter backup.') }
    if (await ask(`Replace everything in the app with this backup? It has ${Object.keys(next.days).length} days, ${Object.values(next.foods).filter(f => f.inPantry).length} foods and ${Object.keys(next.meals).length} meals.`, 'Replace', true)) { replaceAll(next); applyReminders().catch(() => {}); toast('Backup restored') }
  }
  const wipe = async () => { if (await ask('Erase all food, meals and history on this phone? Save a backup first if you might want it.', 'Erase everything', true)) { replaceAll(fresh()); applyReminders().catch(() => {}); toast('Everything erased') } }
  return <>
    <Card title="Backup"><p class="mute">Your diary is stored on this phone, and included in Android's own backup if you have that on.</p>
      <button class="btn wide" onClick={() => send(`FitnessCounter-${dayKey()}.json`, JSON.stringify(state), 'application/json')}>Save a backup</button>
      <button class="btn quiet wide" onClick={() => file.current.click()}>Restore a backup</button><input ref={file} type="file" hidden accept=".json,application/json" onChange={restore} /></Card>
    <Card title="Export"><button class="btn quiet wide" onClick={() => send(`FitnessCounter-diary-${dayKey()}.csv`, csv(), 'text/csv')}>Export diary as a spreadsheet</button></Card>
    <Card title="Start over"><button class="btn quiet wide warn" onClick={wipe}>Erase everything</button></Card>
    <p class="mute">Scans and online searches send only the barcode or search words to Open Food Facts.</p>
    <p class="mute">Packaged food data: Open Food Facts, under the Open Database License. Basic foods: USDA SR Legacy, via the TempoLife dataset (tempolife.app), CC BY 4.0. Values are references and this app is not medical advice.</p></>
}
