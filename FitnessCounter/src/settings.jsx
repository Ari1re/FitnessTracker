import { useRef, useState } from 'preact/hooks'
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { LocalNotifications } from '@capacitor/local-notifications'
import { MIN_KCAL, NUTRIENTS, dayKey, parseAmount, suggestGoals } from './nutrition.js'
import { fresh, latestBody, mutate, replaceAll, state, validate } from './store.js'
import { REPO } from './sources.js'
import { UpdateNote, check, upd } from './update.jsx'
import { Choice, Field, NumField, Page, Switch, ask, fmt, kc, lenIn, lenOut, pop, push, toast, us, weightIn, weightOut } from './ui.jsx'

const native = Capacitor.isNativePlatform()
const SPLITS = [[[25, 45, 30], 'Balanced'], [[35, 35, 30], 'High protein'], [[30, 25, 45], 'Lower carb']]

export function Goals() {
  const p = state.settings.profile, kg0 = latestBody('weight')
  const [f, set] = useState({ kg: kg0 ? String(+weightOut(kg0).toFixed(1)) : '', cm: p.cm ? String(+lenOut(p.cm).toFixed(1)) : '', age: p.age ? String(p.age) : '', formula: p.formula, activity: p.activity, change: p.change, split: p.split })
  const [g, setG] = useState(() => Object.fromEntries(Object.entries(state.settings.goals).map(([k, v]) => [k, String(k === 'water' && us() ? Math.round(v / 29.5735) : v)])))
  const [told, setTold] = useState(null)
  const up = k => v => set(o => ({ ...o, [k]: v })), upG = k => v => setG(o => ({ ...o, [k]: v }))
  const kg = weightIn(parseAmount(f.kg)), cm = lenIn(parseAmount(f.cm)), age = parseAmount(f.age)
  const ready = kg > 25 && kg < 400 && cm > 90 && cm < 260 && age >= 18 && age < 110 && f.formula
  const work = () => { const r = suggestGoals({ kg, cm, age, formula: f.formula, activity: f.activity, change: f.change, split: SPLITS[f.split][0] }); setTold(r); setG(o => ({ ...o, ...Object.fromEntries(Object.entries(r.goals).map(([k, v]) => [k, String(v)])) })) }
  const vals = Object.fromEntries(Object.keys(g).map(k => [k, parseAmount(g[k])]))
  const low = vals.kcal < MIN_KCAL, ok = Object.values(vals).every(v => v >= 0) && !low && vals.kcal <= 8000
  const macroKcal = vals.protein * 4 + vals.carbs * 4 + vals.fat * 9
  const save = () => {
    mutate(s => {
      s.settings.goals = { ...vals, water: Math.round(us() ? vals.water * 29.5735 : vals.water) }; s.settings.goalsSet = true
      s.settings.profile = { cm: cm > 0 ? cm : null, age: age > 0 ? age : null, formula: f.formula, activity: f.activity, change: f.change, split: f.split }
      if (kg > 25 && kg < 400 && Math.abs(kg - (kg0 || 0)) > .05) (s.body[dayKey()] ||= {}).weight = kg
    }); pop(); toast('Goals saved')
  }
  return <Page title="Goals" foot={<button class="btn wide" disabled={!ok} onClick={save}>Save goals</button>}>
    <h2 class="rule first">Work it out for me</h2>
    <div class="grid3"><NumField label="Weight" suffix={us() ? 'lb' : 'kg'} value={f.kg} onValue={up('kg')} /><NumField label="Height" suffix={us() ? 'in' : 'cm'} value={f.cm} onValue={up('cm')} /><NumField label="Age" value={f.age} onValue={up('age')} hint={age > 0 && age < 18 ? 'The formula is for adults, 18 and up' : null} /></div>
    <Choice label="Energy formula" value={f.formula} onValue={up('formula')} options={[['a', 'Female'], ['mid', 'In between'], ['b', 'Male']]} />
    <p class="mute">The Mifflin-St Jeor formula has two versions, 166 calories apart. Pick whichever fits your body best, or the middle.</p>
    <Choice label="Usual activity, besides logged exercise" value={f.activity} onValue={up('activity')} options={[[1.2, 'Mostly sitting'], [1.375, 'On my feet a bit'], [1.55, 'Active most days'], [1.725, 'Very active']]} />
    <Choice label="Aim" value={f.change} onValue={up('change')} options={[[-500, 'Lose faster'], [-250, 'Lose slowly'], [0, 'Maintain'], [250, 'Gain slowly']]} />
    <Choice label="Macro split" value={f.split} onValue={up('split')} options={SPLITS.map((s, i) => [i, s[1]])} />
    <button class="btn quiet wide" disabled={!ready} onClick={work}>Calculate goals</button>
    {told && <p class="note" role="status">You burn about {kc(told.maintain)} calories a day. {told.floored ? `The goal is held at ${kc(MIN_KCAL)}, the lowest this app sets.` : `Goal set to ${kc(told.goals.kcal)}.`} This is an estimate, so adjust it as your weight trend shows.</p>}
    <h2 class="rule">Daily goals</h2>
    <NumField label="Calories" value={g.kcal} onValue={upG('kcal')} hint={low ? `The lowest goal here is ${kc(MIN_KCAL)}. Eating less than that needs a doctor or dietitian.` : null} />
    <div class="grid3"><NumField label="Protein" suffix="g" value={g.protein} onValue={upG('protein')} /><NumField label="Carbs" suffix="g" value={g.carbs} onValue={upG('carbs')} /><NumField label="Fat" suffix="g" value={g.fat} onValue={upG('fat')} /></div>
    {macroKcal > 0 && <p class="mute">Those macros add up to {kc(macroKcal)} calories.</p>}
    <div class="grid2"><NumField label="Fiber" suffix="g" value={g.fiber} onValue={upG('fiber')} /><NumField label="Sugars" suffix="g" value={g.sugar} onValue={upG('sugar')} /><NumField label="Saturated fat" suffix="g" value={g.sat} onValue={upG('sat')} /><NumField label="Sodium" suffix="mg" value={g.sodium} onValue={upG('sodium')} /><NumField label="Water" suffix={us() ? 'fl oz' : 'ml'} value={g.water} onValue={upG('water')} /></div>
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

export function Settings() {
  const S = state.settings, file = useRef(), [ver, setVer] = useState(null)
  if (native && !ver) App.getInfo().then(setVer)
  const setS = fn => mutate(s => fn(s.settings))
  const remind = async fn => { setS(fn); try { if (!await applyReminders()) { setS(s => s.reminders.forEach(r => { r.on = false })); toast('Notifications are off for FitnessCounter. Allow them in Android settings.') } } catch { toast('The reminder could not be set.') } }
  const send = (...a) => shareFile(...a).catch(() => toast('The file could not be shared.'))
  const restore = async e => {
    const f = e.currentTarget.files[0]; e.currentTarget.value = ''
    if (!f) return
    let next; try { next = validate(JSON.parse(await f.text())) } catch { return toast('That file is not a FitnessCounter backup.') }
    if (await ask(`Replace everything in the app with this backup? It has ${Object.keys(next.days).length} days, ${Object.keys(next.foods).length} foods and ${Object.keys(next.meals).length} meals.`, 'Replace', true)) { replaceAll(next); applyReminders().catch(() => {}); toast('Backup restored') }
  }
  const wipe = async () => { if (await ask('Erase all food, meals and history on this phone? Save a backup first if you might want it.', 'Erase everything', true)) { replaceAll(fresh()); applyReminders().catch(() => {}); toast('Everything erased') } }
  return <Page title="Settings">
    <button class="btn wide" onClick={() => push(Goals)}>Goals</button>
    <Choice label="Units" value={S.units} onValue={v => setS(s => { s.units = v })} options={[['us', 'Pounds, inches, fl oz'], ['metric', 'Kilograms, cm, ml']]} />
    <Choice label="Look" value={S.theme} onValue={v => setS(s => { s.theme = v })} options={[['auto', 'Match phone'], ['light', 'Light'], ['dark', 'Dark']]} />
    <Switch label="Add exercise to my calories" hint="Calories you burn raise what is left for the day." on={S.eatBack} onValue={v => setS(s => { s.eatBack = v })} />
    <h2 class="rule">Meal names</h2>
    {S.slots.map((n, i) => <Field label={`Meal ${i + 1}`} value={n} maxLength={20} onValue={v => setS(s => { s.slots[i] = v })} onBlur={() => !n.trim() && setS(s => { s.slots[i] = `Meal ${i + 1}` })} />)}
    {S.slots.length < 8 && <button class="btn quiet wide" onClick={() => setS(s => { s.slots.push(`Meal ${s.slots.length + 1}`) })}>Add a meal of the day</button>}
    <h2 class="rule">Reminders</h2>
    {S.reminders.map((r, i) => <div class="remind"><input type="time" aria-label={`Reminder ${i + 1} time`} value={r.time} onChange={e => { const v = e.currentTarget.value; v && remind(s => { s.reminders[i].time = v }) }} /><Switch label="Remind me to log" on={r.on} onValue={v => remind(s => { s.reminders[i].on = v })} /></div>)}
    <h2 class="rule">Your data</h2>
    <p class="mute">Your diary is stored on this phone, and included in Android's own backup if you have that on. Scans and online searches send only the barcode or search words to Open Food Facts.</p>
    <div class="stack"><button class="btn quiet wide" onClick={() => send(`FitnessCounter-${dayKey()}.json`, JSON.stringify(state), 'application/json')}>Save a backup</button>
      <button class="btn quiet wide" onClick={() => file.current.click()}>Restore a backup</button><input ref={file} type="file" hidden accept=".json,application/json" onChange={restore} />
      <button class="btn quiet wide" onClick={() => send(`FitnessCounter-diary-${dayKey()}.csv`, csv(), 'text/csv')}>Export diary as a spreadsheet</button>
      <button class="btn quiet wide warn" onClick={wipe}>Erase everything</button></div>
    <h2 class="rule">About</h2>
    <p>FitnessCounter {ver ? ver.version : ''}</p>
    {native && <><Switch label="Update automatically" hint="Downloads new builds from GitHub on Wi-Fi and installs them after you leave the app. Android asks you to allow this once." on={S.autoUpdate} onValue={v => { setS(s => { s.autoUpdate = v }); if (v) check() }} />
      <UpdateNote />
      {['idle', 'checking', 'current'].includes(upd.phase) && <button class="btn quiet wide" disabled={upd.phase === 'checking'} onClick={() => check(true)}>{upd.phase === 'checking' ? 'Checking…' : 'Check for updates'}</button>}
      {upd.phase === 'current' && <p class="mute">You have the newest build.</p>}</>}
    <p class="mute">Packaged food data: Open Food Facts, under the Open Database License. Basic foods: USDA SR Legacy, via the TempoLife dataset (tempolife.app), CC BY 4.0. Values are references and this app is not medical advice.</p>
    <p><a href={`https://github.com/${REPO}`} target="_blank">Source code on GitHub</a></p>
  </Page>
}
