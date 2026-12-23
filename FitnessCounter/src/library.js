// General foods ("staples") and ready-made meals built from them.
// A staple starts with USDA values and can be filled with a product from the pantry; every meal that uses it follows.
// [id, name, exact USDA name, grams in a cup, { serving: grams }]
export const STAPLES = [
  ['oats', 'Oats', 'Cereals, oats, regular and quick, not fortified, dry', 81],
  ['granola', 'Granola', 'Cereals ready-to-eat, granola, homemade', 122],
  ['bread', 'Whole wheat bread', 'Bread, whole-wheat', null, { slice: 32 }],
  ['bagel', 'Bagel', 'Bagels, plain, with calcium propionate', null, { bagel: 98 }],
  ['tortilla', 'Whole wheat tortilla', 'Tortillas, ready-to-bake or -fry, whole wheat', null, { tortilla: 49 }],
  ['ricecake', 'Rice cakes', 'Snacks, rice cakes, brown rice, plain, unsalted', null, { cake: 9 }],
  ['whiterice', 'White rice, cooked', 'Rice, white, long-grain, cooked', 158],
  ['brownrice', 'Brown rice, cooked', 'Rice, brown, long-grain, cooked', 202],
  ['quinoa', 'Quinoa, cooked', 'Quinoa, cooked', 185],
  ['pasta', 'Pasta, cooked', 'Pasta, cooked, without added salt', 140],
  ['potato', 'Potato, baked', 'Potatoes, baked, flesh and skin, without salt', null, { potato: 173 }],
  ['sweetpotato', 'Sweet potato, baked', 'Sweet potato, cooked, baked in skin, flesh, without salt', 200, { potato: 114 }],
  ['whey', 'Protein powder', 'Beverages, Protein powder whey based', null, { scoop: 30 }],
  ['yogurt', 'Greek yogurt', 'Yogurt, Greek, plain, nonfat', 245, { container: 170 }],
  ['cottage', 'Cottage cheese', 'Cheese, cottage, lowfat, 2% milkfat', 226],
  ['milk', 'Milk', 'Milk, lowfat, fluid, 1% milkfat, with added vitamin A and vitamin D', 244],
  ['almondmilk', 'Almond milk', 'Beverages, almond milk, unsweetened, shelf stable', 240],
  ['egg', 'Eggs', 'Egg, whole, raw, fresh', null, { egg: 50 }],
  ['eggwhite', 'Egg whites', 'Egg, white, raw, fresh', 243, { white: 33 }],
  ['feta', 'Feta cheese', 'Cheese, feta', 150],
  ['parmesan', 'Parmesan', 'Cheese, parmesan, grated', 100],
  ['chicken', 'Chicken breast, cooked', 'Chicken, breast, meat only, cooked, roasted', 140],
  ['turkey', 'Lean ground turkey, cooked', 'Turkey, ground, 93% lean, 7% fat, pan-broiled crumbles', null],
  ['beef', 'Lean ground beef, cooked', 'Beef, ground, 93% lean meat / 7% fat, crumbles, cooked', null],
  ['salmon', 'Salmon, raw weight', 'Fish, salmon, Atlantic, farmed, raw', null],
  ['tuna', 'Canned tuna', 'Fish, tuna, light, canned in water, drained solids', 154],
  ['shrimp', 'Shrimp, raw weight', 'Crustaceans, shrimp, raw', null],
  ['tofu', 'Firm tofu', 'Tofu, extra firm, prepared with nigari', null],
  ['blackbeans', 'Black beans', 'Beans, black, mature seeds, canned, low sodium', 172],
  ['chickpeas', 'Chickpeas', 'Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids', 160],
  ['lentils', 'Lentils, cooked', 'Lentils, mature seeds, cooked, boiled, without salt', 198],
  ['edamame', 'Edamame', 'Edamame, frozen, prepared', 155],
  ['banana', 'Banana', 'Bananas, raw', 150, { banana: 118 }],
  ['blueberries', 'Blueberries', 'Blueberries, raw', 148],
  ['strawberries', 'Strawberries', 'Strawberries, raw', 152],
  ['apple', 'Apple', 'Apples, raw, with skin', 125, { apple: 182 }],
  ['avocado', 'Avocado', 'Avocados, raw', 150, { avocado: 136 }],
  ['broccoli', 'Broccoli', 'Broccoli, raw', 91],
  ['spinach', 'Spinach', 'Spinach, raw', 30],
  ['romaine', 'Romaine lettuce', 'Lettuce, cos or romaine, raw', 47],
  ['pepper', 'Bell pepper', 'Peppers, sweet, red, raw', 149],
  ['onion', 'Onion', 'Onions, raw', 160],
  ['tomato', 'Tomato', 'Tomatoes, red, ripe, raw', 180],
  ['cucumber', 'Cucumber', 'Cucumber, with peel, raw', 104],
  ['carrot', 'Carrots', 'Carrots, raw', 128],
  ['greenbeans', 'Green beans', 'Beans, snap, green, raw', 100],
  ['cauliflower', 'Cauliflower', 'Cauliflower, raw', 107],
  ['zucchini', 'Zucchini', 'Squash, summer, zucchini, raw', 124],
  ['mushrooms', 'Mushrooms', 'Mushrooms, white, raw', 70],
  ['peanutbutter', 'Peanut butter', 'Peanut butter, smooth style, with salt', 258],
  ['almonds', 'Almonds', 'Nuts, almonds', 143],
  ['chia', 'Chia seeds', 'Seeds, chia seeds, dried', 192],
  ['oliveoil', 'Olive oil', 'Oil, olive, salad or cooking', 216],
  ['honey', 'Honey', 'Honey', 339],
  ['hummus', 'Hummus', 'Hummus, commercial', 246],
  ['salsa', 'Salsa', 'Sauce, salsa, ready-to-serve', 259],
  ['soysauce', 'Soy sauce', 'Soy sauce made from soy and wheat (shoyu)', 255],
]

export const TAGS = [['pre', 'Before a workout'], ['post', 'After a workout'], ['loss', 'Weight loss'], ['breakfast', 'Breakfast'], ['veg', 'Vegetarian']]

// [name, tags, servings, [[staple, amount, unit], ...], how to make it]
const M = [
  ['Banana honey oats', 'pre breakfast veg', 1, [['oats', 0.5, 'cup'], ['milk', 0.5, 'cup'], ['banana', 1, 'banana'], ['honey', 1, 'tsp']], 'Cook the oats in the milk with a splash of water, about 2 minutes in the microwave. Top with sliced banana and honey. Best 1 to 2 hours before you train.'],
  ['Rice cakes, peanut butter and banana', 'pre veg', 1, [['ricecake', 2, 'cake'], ['peanutbutter', 1, 'tbsp'], ['banana', 0.5, 'banana']], 'Spread the peanut butter on the rice cakes and add banana slices. Light enough for 45 minutes before training.'],
  ['Bagel with egg whites', 'pre breakfast veg', 1, [['bagel', 1, 'bagel'], ['eggwhite', 4, 'white'], ['tomato', 60, 'g'], ['oliveoil', 1, 'tsp']], 'Scramble the egg whites in the oil until set. Fill the toasted bagel with the eggs and tomato.'],
  ['Yogurt, berries and granola', 'pre breakfast veg', 1, [['yogurt', 1, 'container'], ['blueberries', 0.5, 'cup'], ['granola', 30, 'g'], ['honey', 1, 'tsp']], 'Layer everything in a bowl. Add the granola last so it stays crisp.'],
  ['Apple with peanut butter toast', 'pre veg', 1, [['bread', 1, 'slice'], ['peanutbutter', 1, 'tbsp'], ['apple', 1, 'apple']], 'Toast the bread, spread on the peanut butter, and eat the apple on the side.'],
  ['Protein oats', 'post breakfast veg', 1, [['oats', 0.75, 'cup'], ['milk', 1, 'cup'], ['whey', 1, 'scoop'], ['blueberries', 0.5, 'cup']], 'Cook the oats in the milk. Let them cool for a minute, then stir in the protein powder so it does not clump. Top with blueberries.'],
  ['Chicken rice bowl', 'post', 1, [['chicken', 150, 'g'], ['whiterice', 1, 'cup'], ['broccoli', 1, 'cup'], ['soysauce', 1, 'tbsp'], ['oliveoil', 1, 'tsp']], 'Cook the chicken to 165°F inside and slice it. Steam the broccoli for 4 minutes. Serve over rice with the oil and soy sauce.'],
  ['Salmon with sweet potato', 'post', 1, [['salmon', 150, 'g'], ['sweetpotato', 200, 'g'], ['greenbeans', 1.5, 'cup'], ['oliveoil', 1, 'tsp']], 'Bake the sweet potato at 400°F for 45 minutes. Add the salmon and oiled green beans for the last 12 to 15 minutes, until the salmon reaches 145°F.'],
  ['Banana protein shake', 'post veg', 1, [['whey', 1, 'scoop'], ['milk', 1, 'cup'], ['banana', 1, 'banana'], ['peanutbutter', 1, 'tbsp'], ['spinach', 1, 'cup']], 'Blend until smooth. Use frozen banana for a thicker shake.'],
  ['Beef and tomato pasta', 'post', 1, [['beef', 120, 'g'], ['pasta', 1.5, 'cup'], ['tomato', 1, 'cup'], ['spinach', 1, 'cup'], ['parmesan', 10, 'g']], 'Brown the beef to 160°F. Add chopped tomato and simmer for 10 minutes. Stir in the spinach and pasta, then top with parmesan.'],
  ['Egg and potato skillet', 'post breakfast veg', 1, [['egg', 3, 'egg'], ['potato', 200, 'g'], ['pepper', 0.5, 'cup'], ['spinach', 1, 'cup'], ['oliveoil', 1, 'tsp']], 'Fry the cooked, diced potato and pepper in the oil until golden. Add the spinach, crack in the eggs, cover, and cook until they are set.'],
  ['Tofu stir-fry with brown rice', 'post veg', 1, [['tofu', 200, 'g'], ['brownrice', 1, 'cup'], ['pepper', 1, 'cup'], ['broccoli', 1, 'cup'], ['soysauce', 1, 'tbsp'], ['oliveoil', 2, 'tsp']], 'Press and cube the tofu, then brown it in the oil. Add the vegetables for 5 minutes and finish with soy sauce. Serve over rice.'],
  ['Turkey burrito bowl', 'post', 1, [['turkey', 130, 'g'], ['whiterice', 1, 'cup'], ['blackbeans', 0.5, 'cup'], ['salsa', 0.25, 'cup'], ['romaine', 1, 'cup']], 'Brown the turkey to 165°F. Warm the beans and layer everything over the rice.'],
  ['Turkey taco salad', 'loss', 1, [['turkey', 120, 'g'], ['romaine', 2, 'cup'], ['blackbeans', 0.5, 'cup'], ['salsa', 0.25, 'cup'], ['avocado', 40, 'g']], 'Brown the turkey to 165°F with chili powder and cumin. Serve warm over the lettuce with the beans, salsa and avocado.'],
  ['Greek chicken salad', 'loss', 1, [['chicken', 130, 'g'], ['romaine', 2, 'cup'], ['cucumber', 1, 'cup'], ['tomato', 0.5, 'cup'], ['feta', 30, 'g'], ['oliveoil', 2, 'tsp']], 'Slice the cooked chicken over the vegetables. Dress with the oil, a squeeze of lemon and oregano.'],
  ['Veggie egg scramble', 'loss breakfast veg', 1, [['egg', 2, 'egg'], ['eggwhite', 3, 'white'], ['spinach', 2, 'cup'], ['mushrooms', 1, 'cup'], ['bread', 1, 'slice'], ['oliveoil', 1, 'tsp']], 'Soften the mushrooms in the oil, wilt the spinach, then pour in the beaten eggs and stir until set. Serve with toast.'],
  ['Cottage cheese berry bowl', 'loss breakfast veg', 1, [['cottage', 1, 'cup'], ['strawberries', 1, 'cup'], ['chia', 1, 'tbsp'], ['almonds', 15, 'g']], 'Top the cottage cheese with everything else. No cooking.'],
  ['Lentil vegetable soup', 'loss veg', 4, [['lentils', 4, 'cup'], ['carrot', 2, 'cup'], ['onion', 1, 'cup'], ['tomato', 2, 'cup'], ['spinach', 4, 'cup'], ['oliveoil', 2, 'tbsp']], 'Soften the onion and carrot in the oil for 8 minutes. Add the tomato, cooked lentils and 4 cups of water or stock, and simmer for 20 minutes. Stir in the spinach. Makes 4 bowls and freezes well.'],
  ['Shrimp, zucchini and quinoa', 'loss', 1, [['shrimp', 200, 'g'], ['zucchini', 2, 'cup'], ['tomato', 0.5, 'cup'], ['quinoa', 0.5, 'cup'], ['oliveoil', 2, 'tsp']], 'Cook the zucchini in the oil for 4 minutes. Add the shrimp and tomato for 3 to 4 minutes, until the shrimp are pink and firm. Serve over the quinoa.'],
  ['Tuna chickpea salad', 'loss', 1, [['tuna', 120, 'g'], ['chickpeas', 0.5, 'cup'], ['cucumber', 1, 'cup'], ['tomato', 0.5, 'cup'], ['onion', 30, 'g'], ['oliveoil', 2, 'tsp']], 'Mix everything in one bowl with lemon juice or vinegar. Keeps for 2 days in the fridge.'],
  ['Chicken cauliflower stir-fry', 'loss', 1, [['chicken', 125, 'g'], ['cauliflower', 2, 'cup'], ['pepper', 0.5, 'cup'], ['edamame', 0.5, 'cup'], ['soysauce', 1, 'tbsp'], ['oliveoil', 2, 'tsp']], 'Chop the cauliflower to the size of rice and fry it in the oil for 5 minutes. Add the pepper, edamame and cooked chicken, and finish with soy sauce.'],
  ['Strawberry overnight oats', 'loss breakfast veg', 1, [['oats', 0.5, 'cup'], ['yogurt', 1, 'container'], ['almondmilk', 0.5, 'cup'], ['chia', 1, 'tbsp'], ['strawberries', 0.5, 'cup']], 'Stir everything together in a jar and leave it in the fridge overnight.'],
  ['Chicken hummus wrap', 'loss', 1, [['tortilla', 1, 'tortilla'], ['chicken', 110, 'g'], ['hummus', 2, 'tbsp'], ['spinach', 1, 'cup'], ['cucumber', 0.5, 'cup']], 'Spread the hummus on the tortilla, add the rest, and roll it up tight.'],
  ['Potato with cottage cheese and broccoli', 'loss veg', 1, [['potato', 1, 'potato'], ['cottage', 1, 'cup'], ['broccoli', 1.5, 'cup']], 'Bake the potato, or microwave it for 6 to 8 minutes. Split it, fill with the cottage cheese and steamed broccoli, and add plenty of pepper.'],
]
export const IDEAS = M.map(([name, tags, servings, items, notes]) => ({ id: 'i:' + name.toLowerCase().replace(/[^a-z]+/g, '-'), name, tags: tags.split(' '), servings, cookedG: null, notes, items: items.map(([f, qty, unit]) => ({ foodId: 'g:' + f, qty, unit })) }))

/** Put the staples into the saved data, keeping the products the person chose for them. */
export function seedStaples(state, values) {
  for (const [id, name, , cupG, servings] of STAPLES) {
    const key = 'g:' + id, old = state.foods[key]
    state.foods[key] = { ...old, id: key, role: true, inPantry: false, name, brand: '', source: 'USDA', base: 'g', cupG, per100: values[id], servings: Object.entries(servings || {}).map(([label, amt]) => ({ label, amt })) }
  }
  return state
}
