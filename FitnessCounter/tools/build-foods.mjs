// Packs the USDA SR Legacy rows of tempo-food-db (CC-BY-4.0) into a compact offline list.
// Row: [name, kcal, protein, carbs, fat, fiber, sugar, satFat, sodium mg], all per 100 g. null = not recorded.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const rows = JSON.parse(readFileSync(new URL('../node_modules/tempo-food-db/data/tempolife-foods.json', import.meta.url)))
const seen = new Set(), out = []
for (const r of rows) {
  if (r.source !== 'usda_sr_legacy') continue
  const row = [r.name, r.kcal_per_100g, r.protein_g, r.carbs_g, r.fat_g, r.fiber_g, r.sugar_g, r.saturated_fat_g,
    r.salt_g == null ? null : Math.round(r.salt_g / 2.5 * 1000)]
  const k = JSON.stringify(row)
  if (seen.has(k)) continue
  seen.add(k); out.push(row)
}
mkdirSync(new URL('../public/', import.meta.url), { recursive: true })
writeFileSync(new URL('../public/foods.json', import.meta.url), JSON.stringify(out))
console.log(`${out.length} foods written`)

// Values for the staples, looked up by exact name so a renamed row fails the build instead of going missing.
import { STAPLES } from '../src/library.js'
const staples = {}
for (const [id, , usda] of STAPLES) {
  const r = out.find(r => r[0] === usda)
  if (!r) throw new Error(`No USDA row called "${usda}"`)
  const [, kcal, protein, carbs, fat, fiber, sugar, sat, sodium] = r
  staples[id] = { kcal, protein, carbs, fat, fiber, sugar, sat, sodium }
}
writeFileSync(new URL('../src/staples.json', import.meta.url), JSON.stringify(staples, null, 1) + '\n')
console.log(`${STAPLES.length} staples written`)
