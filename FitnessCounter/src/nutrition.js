// Pure nutrition maths. No UI, no storage.
export const NUTRIENTS = [
  { k: 'kcal', name: 'Calories', unit: '' },
  { k: 'fat', name: 'Total fat', unit: 'g' },
  { k: 'sat', name: 'Saturated fat', unit: 'g', sub: true },
  { k: 'sodium', name: 'Sodium', unit: 'mg' },
  { k: 'carbs', name: 'Total carbs', unit: 'g' },
  { k: 'fiber', name: 'Fiber', unit: 'g', sub: true },
  { k: 'sugar', name: 'Sugars', unit: 'g', sub: true },
  { k: 'protein', name: 'Protein', unit: 'g' },
]
export const KEYS = NUTRIENTS.map(n => n.k)
export const MIN_KCAL = 1200

export const MASS = { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 }
export const VOLUME = { ml: 1, tsp: 4.92892159375, tbsp: 14.78676478125, cup: 236.5882365, 'fl oz': 29.5735295625, L: 1000 }
export const isVolume = u => Object.hasOwn(VOLUME, u)
export const isMass = u => Object.hasOwn(MASS, u)

/** "1 1/2", "3/4", "1.5", "1,5", "½" -> number, or NaN */
export function parseAmount(s) {
  const glyph = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8' }
  s = String(s ?? '').replace(/[½¼¾⅓⅔⅛]/g, c => ' ' + glyph[c]).trim().replace(',', '.')
  const m = s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/)
  if (m) return +m[3] ? (+(m[1] || 0)) + m[2] / m[3] : NaN
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN
}

/** Units this food can be measured in. Volume/weight crossing needs cupG (grams in one cup). */
export function unitsFor(food) {
  return [...(food.servings || []).map(s => s.label), ...Object.keys(MASS), ...Object.keys(VOLUME)]
}
export const needsCupWeight = (food, unit) =>
  !food.cupG && !(food.servings || []).some(s => s.label === unit) && (food.base === 'ml' ? isMass(unit) : isVolume(unit))

/** Amount in the food's base unit (g or ml), or null if it cannot be converted. */
export function toBase(food, qty, unit) {
  const s = (food.servings || []).find(s => s.label === unit)
  if (s) return qty * s.amt
  const density = food.cupG ? food.cupG / VOLUME.cup : null // g per ml
  if (isMass(unit)) { const g = qty * MASS[unit]; return food.base === 'ml' ? (density ? g / density : null) : g }
  if (isVolume(unit)) { const ml = qty * VOLUME[unit]; return food.base === 'ml' ? ml : (density ? ml * density : null) }
  return null
}

export const scale = (n, f) => Object.fromEntries(KEYS.map(k => [k, n?.[k] == null ? null : n[k] * f]))
export function sum(list) {
  const out = Object.fromEntries(KEYS.map(k => [k, 0]))
  for (const n of list) for (const k of KEYS) out[k] += n?.[k] || 0
  return out
}
export function foodNutrition(food, qty, unit) {
  const b = toBase(food, qty, unit)
  return b == null || !Number.isFinite(b) ? null : scale(food.per100, b / 100)
}

export function mealTotals(meal, foods) {
  const parts = meal.items.map(i => {
    const f = foods[i.foodId]
    return f ? foodNutrition(f, i.qty, i.unit) : null
  })
  return { total: sum(parts), missing: parts.filter(p => !p).length }
}
/** unit is 'serving' or a weight when the cooked weight is known */
export function mealNutrition(meal, foods, qty, unit = 'serving') {
  const { total } = mealTotals(meal, foods)
  if (unit === 'serving') return scale(total, qty / (meal.servings || 1))
  if (isMass(unit) && meal.cookedG) return scale(total, qty * MASS[unit] / meal.cookedG)
  return null
}

export function dayTotals(day) { return sum((day?.entries || []).map(e => e.n)) }
export const burned = day => (day?.exercise || []).reduce((a, e) => a + e.kcal, 0)

/** Mifflin-St Jeor resting energy times activity, adjusted for the chosen goal. */
export function suggestGoals({ kg, cm, age, formula, activity, change, split }) {
  const s = { a: -161, b: 5, mid: -78 }[formula]
  const rest = 10 * kg + 6.25 * cm - 5 * age + s
  const maintain = rest * activity
  const wanted = Math.round((maintain + change) / 10) * 10
  const kcal = Math.max(MIN_KCAL, wanted)
  const [p, c, f] = split
  return {
    maintain: Math.round(maintain), floored: wanted < MIN_KCAL,
    goals: { kcal, protein: Math.round(kcal * p / 400), carbs: Math.round(kcal * c / 400), fat: Math.round(kcal * f / 900) },
  }
}

export const ACTIVITIES = [ // MET values rounded from the Compendium of Physical Activities
  ['Walking', 3.5], ['Brisk walking', 4.3], ['Running', 9.8], ['Cycling', 7.5], ['Weight training', 5], ['Bodyweight training', 3.8],
  ['HIIT', 8], ['Yoga', 2.5], ['Pilates', 3], ['Dancing', 5], ['Swimming', 5.8], ['Hiking', 6], ['Elliptical', 5], ['Rowing machine', 7], ['Stair climber', 9],
]
/** Net calories: the resting part (1 MET) is already in the daily budget. */
export const exerciseKcal = (met, kg, min) => Math.round((met - 1) * kg * min / 60)

/** Barcodes: UPC-A and EAN-13 are the same code with a leading zero. */
export const normCode = c => String(c || '').replace(/\D/g, '').replace(/^0+/, '')

const num = v => (v === '' || v == null || !Number.isFinite(+v) ? null : +v)
/** Open Food Facts product -> our food shape */
export function fromOFF(p) {
  const n = p.nutriments || {}
  const amt = num(p.serving_quantity)
  const per = key => {
    const direct = num(n[key + '_100g'])
    if (direct != null) return direct
    const s = num(n[key + '_serving'])
    return s != null && amt ? s / amt * 100 : null
  }
  let kcal = per('energy-kcal')
  if (kcal == null) { const kj = per('energy-kj') ?? per('energy'); kcal = kj == null ? null : kj / 4.184 }
  const g = v => v == null ? null : Math.round(v * 100) / 100
  const sodium = per('sodium')
  const text = String(p.serving_size || '')
  const base = (p.serving_quantity_unit || p.product_quantity_unit || '').toLowerCase() === 'ml' || (!p.serving_quantity_unit && /\d\s*ml\b/i.test(text) && !/\d\s*g\b/i.test(text)) ? 'ml' : 'g'
  const brand = Array.isArray(p.brands) ? p.brands[0] : String(p.brands || '').split(',')[0].trim()
  return {
    name: p.product_name || '', brand: brand || '', barcode: String(p.code || ''), source: 'Open Food Facts', base,
    per100: { kcal: kcal == null ? null : Math.round(kcal * 10) / 10, protein: g(per('proteins')), carbs: g(per('carbohydrates')), fat: g(per('fat')),
      fiber: g(per('fiber')), sugar: g(per('sugars')), sat: g(per('saturated-fat')), sodium: sodium == null ? null : Math.round(sodium * 1000) },
    servings: amt > 0 ? [{ label: 'serving', amt }] : [],
  }
}

/** Search the built-in list: every word must match; earlier and shorter names rank first. */
export function searchFoods(rows, q, limit = 40) {
  const words = q.toLowerCase().split(/[^a-z0-9%]+/).filter(Boolean).map(w => w.length > 3 ? w.replace(/(es|s)$/, '') : w)
  if (!words.length) return []
  const hits = []
  for (const r of rows) {
    const name = r[0].toLowerCase()
    let score = name.length / 12, ok = true
    for (const w of words) {
      const m = name.search(new RegExp('(^|[^a-z0-9])' + w.replace(/%/g, '\\%')))
      if (m < 0) { ok = false; break }
      score += m / 4 + (m === 0 ? -6 : 0)
    }
    if (!ok) continue
    if (/\braw\b|, cooked\b/.test(name)) score -= 3
    if (/baby ?food|infant|fast foods|restaurant/.test(name)) score += 12
    hits.push([score, r])
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map(h => h[1])
}

export const pad = n => String(n).padStart(2, '0')
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d) }
export function streak(days, today) {
  const has = k => (days[k]?.entries || []).length > 0
  let k = has(today) ? today : addDays(today, -1), n = 0
  while (has(k)) { n++; k = addDays(k, -1) }
  return n
}

/** Short UPC-E codes stand for a full 12 digit UPC-A; databases list the long one. */
export function expandUpcE(c) {
  if (!/^[01]\d{7}$/.test(c)) return c
  const [n, a, b, d, e, f, x, chk] = c
  const mid = x <= '2' ? a + b + x + '0000' + d + e + f : x === '3' ? a + b + d + '00000' + e + f : x === '4' ? a + b + d + e + '00000' + f : a + b + d + e + f + '0000' + x
  return n + mid + chk
}
