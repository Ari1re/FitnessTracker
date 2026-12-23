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
test('training days, usual foods, sources', () => {
  const s = { goals: { kcal: 2000, carbs: 200 }, cycle: { days: [3], extra: 400 } }
  assert.deepEqual(N.goalsFor(s, '2026-12-23'), { kcal: 2400, carbs: 300 }); assert.equal(N.goalsFor(s, '2026-12-24').kcal, 2000)
  const e = (refId, slot = 0) => ({ refId, slot, name: refId, n: { kcal: 100, protein: 10 } })
  const days = { '2026-12-22': { entries: [e('a'), e('b'), e('c')] }, '2026-12-21': { entries: [e('a'), e('b')] }, '2026-12-20': { entries: [e('a'), e('d', 1)] }, '2026-12-23': { entries: [e('b')] } }
  assert.deepEqual(N.usual(days, 0, '2026-12-23').map(x => x.refId), ['a'])
  const t = N.topSources([e('x'), e('x'), e('y'), { name: 'z', n: { protein: null } }], 'protein'); assert.equal(t[0].name, 'x'); near(t[0].share, 2 / 3); assert.equal(t.length, 2)
  assert.equal(N.coverage([e('x'), { n: {} }], 'protein'), 1)
})
test('unknown nutrients stay unknown in meals', () => {
  const foods = { a: rice, b: { base: 'g', per100: { kcal: 100, iron: 2 }, servings: [] } }
  assert.equal(N.mealNutrition({ servings: 1, items: [{ foodId: 'a', qty: 100, unit: 'g' }] }, foods, 1).iron, null)
  near(N.mealNutrition({ servings: 1, items: [{ foodId: 'a', qty: 100, unit: 'g' }, { foodId: 'b', qty: 100, unit: 'g' }] }, foods, 1).iron, 2)
})
test('weight trend and real burn', () => {
  const t = N.trend([{ k: '2026-12-01', v: 70 }, { k: '2026-12-02', v: 71 }]); near(t[1].v, 70.1)
  const days = {}, body = {}
  for (let i = 0; i < 60; i++) { const k = N.addDays('2026-12-23', -i); days[k] = { entries: [{ n: { kcal: 2000 } }] }; body[k] = { weight: 70 } }
  assert.equal(N.estimateBurn(days, body, '2026-12-23').kcal, 2000)
  for (let i = 0; i < 60; i++) body[N.addDays('2026-12-23', -i)].weight = 70 + i * .05 // losing 0.05 kg a day
  near(N.estimateBurn(days, body, '2026-12-23').kcal, 2385, 25)
  assert.ok(N.estimateBurn({}, {}, '2026-12-23').need.days === 14); near(N.minGoalKg(170), 53.5, .1)
})

test('staples and meal ideas', async () => {
  const { IDEAS, STAPLES, TAGS, seedStaples } = await import('../src/library.js')
  const values = JSON.parse(readFileSync(new URL('../src/staples.json', import.meta.url)))
  const { foods } = seedStaples({ foods: { 'g:oats': { fill: 'mine' }, mine: { id: 'mine', name: 'My oats', base: 'g', per100: { kcal: 400, protein: 10 }, servings: [] } } }, values)
  assert.equal(new Set(STAPLES.map(s => s[0])).size, STAPLES.length); assert.equal(new Set(IDEAS.map(i => i.id)).size, IDEAS.length)
  const oats = N.resolve(foods, 'g:oats'); assert.equal(oats.using, 'My oats'); near(N.foodNutrition(oats, 1, 'cup').kcal, 324)
  delete foods.mine; near(N.foodNutrition(N.resolve(foods, 'g:oats'), 100, 'g').kcal, 379)
  foods.m = { name: 'Label milk', base: 'ml', per100: { kcal: 50 }, servings: [] }; foods['g:milk'].fill = 'm'
  near(N.foodNutrition(N.resolve(foods, 'g:milk'), 1, 'cup').kcal, 118.3, .1); foods['g:milk'].fill = null
  for (const m of IDEAS) {
    const { missing } = N.mealTotals(m, foods), n = N.mealNutrition(m, foods, 1), line = `${m.name}: ${Math.round(n.kcal)} cal, P${Math.round(n.protein)} C${Math.round(n.carbs)} F${Math.round(n.fat)}`
    console.log(line, m.tags.join(' '))
    assert.equal(missing, 0, line); assert.ok(m.tags.every(t => TAGS.some(x => x[0] === t)))
    if (m.tags.includes('loss')) assert.ok(n.kcal >= 280 && n.kcal <= 500 && n.protein >= 18, line)
    if (m.tags.includes('post')) assert.ok(n.protein >= 25 && n.carbs >= 30, line)
    if (m.tags.includes('pre')) assert.ok(n.carbs * 4 / n.kcal > .45, line)
    if (m.tags.includes('veg')) assert.ok(!m.items.some(i => /chicken|turkey|beef|salmon|tuna|shrimp/.test(i.foodId)), line)
  }
})
