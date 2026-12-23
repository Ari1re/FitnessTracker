import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { KEYS, normCode } from './nutrition.js'
import { seedStaples } from './library.js'
import staples from './staples.json'

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const fresh = () => ({
  v: 1, seq: 0,
  settings: {
    units: 'us', theme: 'auto', eatBack: true, autoUpdate: true, accent: 'berry', cycle: { days: [], extra: 0 }, slots: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'], goalsSet: false,
    goals: { kcal: 2000, protein: 125, carbs: 225, fat: 65, fiber: 28, sugar: 50, sat: 20, sodium: 2300, water: 2000 },
    profile: { cm: null, age: null, formula: null, activity: 1.375, change: 0, split: 0, goalKg: null },
    reminders: [{ on: false, time: '09:00' }, { on: false, time: '13:00' }, { on: false, time: '19:00' }],
  },
  foods: {}, meals: {}, days: {}, body: {}, groceries: [],
})

const native = Capacitor.isNativePlatform()
const subs = new Set()
export let state = seedStaples(fresh(), staples)
export let saveError = null

// Two files written in turn, each stamped with a sequence number. If a write is cut off
// by the phone dying, the other file still holds the save before it.
const slotFile = n => `fitnesscounter-${n % 2}.json`
async function readSlot(n) {
  try {
    const text = native
      ? (await Filesystem.readFile({ path: slotFile(n), directory: Directory.Data, encoding: Encoding.UTF8 })).data
      : localStorage.getItem(slotFile(n))
    return text ? validate(JSON.parse(text)) : null
  } catch { return null }
}
let chain = Promise.resolve(), queued = false
function save() {
  if (queued) return
  queued = true
  chain = chain.then(async () => {
    queued = false
    state.seq++
    const data = JSON.stringify(state)
    try {
      if (native) await Filesystem.writeFile({ path: slotFile(state.seq), directory: Directory.Data, data, encoding: Encoding.UTF8 })
      else localStorage.setItem(slotFile(state.seq), data)
      if (saveError) { saveError = null; emit() }
    } catch (e) { saveError = String(e?.message || e); emit() }
  })
}
/** Resolves once everything changed so far is on disk. */
export const flush = () => chain
const emit = () => subs.forEach(f => f())
export const subscribe = f => (subs.add(f), () => subs.delete(f))

export function validate(s) {
  const obj = x => x && typeof x === 'object' && !Array.isArray(x)
  if (!obj(s) || s.v !== 1 || !['settings', 'foods', 'meals', 'days', 'body'].every(k => obj(s[k]))) throw new Error('This is not a FitnessCounter backup.')
  const f = fresh()
  s.settings = { ...f.settings, ...s.settings, goals: { ...f.settings.goals, ...s.settings.goals }, profile: { ...f.settings.profile, ...s.settings.profile } }
  if (!Array.isArray(s.settings.slots) || !s.settings.slots.length) s.settings.slots = f.settings.slots
  if (!Array.isArray(s.groceries)) s.groceries = []
  for (const m of Object.values(s.meals)) if (!Array.isArray(m.items)) m.items = []
  for (const x of Object.values(s.foods)) { x.per100 ||= {}; x.servings ||= [] }
  return s
}
export async function load() {
  const found = (await Promise.all([readSlot(0), readSlot(1)])).filter(Boolean).sort((a, b) => b.seq - a.seq)
  if (found[0]) state = found[0]
  seedStaples(state, staples)
  // Foods that were only looked at, never used, are dropped here.
  const inMeals = new Set(Object.values(state.meals).flatMap(m => m.items.map(i => i.foodId)))
  for (const f of Object.values(state.foods)) if (!f.role && !f.inPantry && !inMeals.has(f.id)) delete state.foods[f.id]
}
export function mutate(fn) { fn(state); save(); emit() }
export function replaceAll(next) { const seq = state.seq; state = seedStaples(validate(next), staples); state.seq = seq; save(); emit() }

export const day = k => state.days[k] || { entries: [], exercise: [], water: 0 }
const openDay = k => (state.days[k] ||= { entries: [], exercise: [], water: 0 })

export const pantry = () => Object.values(state.foods).filter(f => f.inPantry)
  .sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || (b.used || 0) - (a.used || 0))
export const mealList = () => Object.values(state.meals).sort((a, b) => (b.used || 0) - (a.used || 0))
export const findByCode = code => { const c = normCode(code); return c ? Object.values(state.foods).find(f => normCode(f.barcode) === c) : null }

export function putFood(food) {
  const f = { inPantry: true, used: Date.now(), ...food, id: food.id || uid() }
  mutate(s => { s.foods[f.id] = f })
  return f
}
/** Removing keeps the record hidden when a saved meal still needs it. */
export function removeFood(id) {
  mutate(s => {
    if (Object.values(s.meals).some(m => m.items.some(i => i.foodId === id))) s.foods[id].inPantry = false
    else delete s.foods[id]
  })
}
export const round = n => Object.fromEntries(KEYS.map(k => [k, n[k] == null ? null : Math.round(n[k] * 100) / 100]))
export function addEntry(date, e) {
  mutate(s => {
    openDay(date).entries.push({ id: uid(), t: Date.now(), ...e, n: round(e.n) })
    const ref = e.kind === 'meal' ? s.meals[e.refId] : s.foods[e.refId]
    if (ref) ref.used = Date.now()
  })
}
export const editDay = (date, fn) => mutate(() => fn(openDay(date)))
export function editBody(date, key, value) {
  mutate(s => {
    const b = (s.body[date] ||= {})
    if (value == null) delete b[key]; else b[key] = value
    if (!Object.keys(b).length) delete s.body[date]
  })
}
export const latestBody = key => {
  const d = Object.keys(state.body).filter(k => state.body[k][key] != null).sort().pop()
  return d ? state.body[d][key] : null
}
export function saveMeal(m) { mutate(s => { s.meals[m.id] = { used: Date.now(), ...m } }) }

export function addGroceries(names) {
  let added = 0
  mutate(s => { for (const name of names) if (!s.groceries.some(g => !g.done && g.name.toLowerCase() === name.toLowerCase())) { s.groceries.push({ id: uid(), name, done: false }); added++ } })
  return added
}
