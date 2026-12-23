import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as N from '../src/nutrition.js'
const near = (a, b, e = .01) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`)
const rice = { base: 'g', per100: { kcal: 130, protein: 2.7, carbs: 28.2, fat: .3 }, servings: [{ label: 'bowl', amt: 200 }] }

test('amounts accept fractions', () => {
  near(N.parseAmount('1 1/2'), 1.5); near(N.parseAmount('3/4'), .75); near(N.parseAmount('1½'), 1.5); near(N.parseAmount('½'), .5); near(N.parseAmount('1,5'), 1.5); near(N.parseAmount('.5'), .5)
  for (const bad of ['', 'abc', '1/0', '-2', '1.2.3', null]) assert.ok(Number.isNaN(N.parseAmount(bad)), String(bad))
})
test('weights, servings and cups', () => {
  near(N.foodNutrition(rice, 150, 'g').kcal, 195); near(N.foodNutrition(rice, 1, 'bowl').kcal, 260); near(N.foodNutrition(rice, 4, 'oz').kcal, 147.42)
  assert.equal(N.foodNutrition(rice, 1, 'cup'), null); assert.ok(N.needsCupWeight(rice, 'cup'))
  near(N.foodNutrition({ ...rice, cupG: 158 }, 1, 'cup').kcal, 205.4); near(N.foodNutrition({ ...rice, cupG: 160 }, 1, 'tbsp').kcal, 13)
  near(N.toBase({ base: 'ml', cupG: 240 }, 240, 'g'), 236.588); assert.equal(N.foodNutrition(rice, 100, 'g').sodium, null)
})
test('meals divide by servings or cooked weight', () => {
  const foods = { a: rice, b: { base: 'g', per100: { kcal: 165, protein: 31, carbs: 0, fat: 3.6 } } }
  const m = { servings: 2, cookedG: 400, items: [{ foodId: 'a', qty: 200, unit: 'g' }, { foodId: 'b', qty: 200, unit: 'g' }] }
  near(N.mealNutrition(m, foods, 1).kcal, 295); near(N.mealNutrition(m, foods, 100, 'g').kcal, 147.5); near(N.mealNutrition(m, foods, 1).protein, 33.7)
})
test('goal maths and the floor', () => {
  const r = N.suggestGoals({ kg: 70, cm: 170, age: 30, formula: 'a', activity: 1.2, change: 0, split: [25, 45, 30] })
  assert.equal(r.maintain, 1742); assert.equal(r.goals.kcal, 1740); assert.equal(r.goals.protein, 109)
  const low = N.suggestGoals({ kg: 45, cm: 150, age: 60, formula: 'a', activity: 1.2, change: -500, split: [25, 45, 30] })
  assert.equal(low.goals.kcal, 1200); assert.ok(low.floored)
})
test('barcodes', () => {
  assert.equal(N.normCode('012345678905'), N.normCode('0012345678905'))
  assert.equal(N.expandUpcE('04252614'), '042100005264'); assert.equal(N.expandUpcE('3017620422003'), '3017620422003')
})
test('Open Food Facts products', () => {
  const a = N.fromOFF({ code: '1', product_name: 'Spread', brands: 'Acme,Other', serving_size: '15 g', serving_quantity: '15', nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, sodium_100g: .0428, 'saturated-fat_100g': 10.6 } })
  assert.equal(a.per100.kcal, 539); assert.equal(a.per100.sodium, 43); assert.equal(a.brand, 'Acme'); assert.equal(a.per100.fiber, null); assert.deepEqual(a.servings, [{ label: 'serving', amt: 15 }])
  const b = N.fromOFF({ product_name: 'Drink', brands: ['Fizz'], serving_size: '355 ml', serving_quantity: 355, nutriments: { energy_100g: 180, sugars_serving: 39 } })
  assert.equal(b.base, 'ml'); near(b.per100.kcal, 43); near(b.per100.sugar, 10.99)
  assert.equal(N.fromOFF({ nutriments: {} }).per100.kcal, null)
})
test('built-in search finds everyday foods first', () => {
  const rows = JSON.parse(readFileSync(new URL('../public/foods.json', import.meta.url)))
  const top = q => N.searchFoods(rows, q)[0]?.[0]
  assert.match(top('banana'), /^Bananas, raw/); assert.match(top('eggs'), /^Egg/); assert.match(top('white rice cooked'), /^Rice, white/); assert.match(top('chicken breast'), /^Chicken/)
  assert.deepEqual(N.searchFoods(rows, 'zzzz'), []); assert.deepEqual(N.searchFoods(rows, '(('), [])
})
test('days', () => {
  assert.equal(N.addDays('2026-12-31', 1), '2027-01-01'); assert.equal(N.addDays('2026-03-08', 1), '2026-03-09')
  const d = { entries: [{}] }
  assert.equal(N.streak({ '2026-12-22': d, '2026-12-21': d }, '2026-12-23'), 2); assert.equal(N.streak({}, '2026-12-23'), 0)
  near(N.exerciseKcal(5, 70, 30), 140)
})
