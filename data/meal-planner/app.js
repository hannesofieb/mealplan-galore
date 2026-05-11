/* ─────────────────────────────────────────────
   app.js  —  shared data layer + utilities
   Uses localStorage as the database.
   All other JS files import from this via globals.
───────────────────────────────────────────── */

// ── Storage keys ──
const KEYS = {
  recipes:  'mp_recipes',
  week:     'mp_week',
  grocery:  'mp_grocery',
  settings: 'mp_settings',
};

// ── Default data shape ──
function emptyRecipe() {
  return {
    id:          crypto.randomUUID(),
    name:        '',
    url:         '',
    protein:     '',
    mealType:    '',
    ingredients: [],   // array of strings
    notes:       '',
    addedAt:     Date.now(),
  };
}

// Week shape: { monday: recipeId|null, tuesday: ..., ... }
const DAYS = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];

function emptyWeek() {
  return Object.fromEntries(DAYS.map(d => [d, null]));
}

// Grocery item shape
function groceryItem(name, amount = '', source = 'manual', checked = false) {
  return { id: crypto.randomUUID(), name, amount, source, checked };
}

// ── Load / save ──
function loadRecipes()  { return JSON.parse(localStorage.getItem(KEYS.recipes)  || '[]'); }
function loadWeek()     { return JSON.parse(localStorage.getItem(KEYS.week)     || 'null') || emptyWeek(); }
function loadGrocery()  { return JSON.parse(localStorage.getItem(KEYS.grocery)  || '[]'); }
function loadSettings() { return JSON.parse(localStorage.getItem(KEYS.settings) || '{}'); }

function saveRecipes(data)  { localStorage.setItem(KEYS.recipes,  JSON.stringify(data)); }
function saveWeek(data)     { localStorage.setItem(KEYS.week,     JSON.stringify(data)); }
function saveGrocery(data)  { localStorage.setItem(KEYS.grocery,  JSON.stringify(data)); }
function saveSettings(data) { localStorage.setItem(KEYS.settings, JSON.stringify(data)); }

// ── Recipe CRUD ──
function getRecipes()          { return loadRecipes(); }
function getRecipeById(id)     { return loadRecipes().find(r => r.id === id) || null; }

function upsertRecipe(recipe) {
  const all = loadRecipes();
  const idx = all.findIndex(r => r.id === recipe.id);
  if (idx >= 0) all[idx] = recipe;
  else all.unshift(recipe);
  saveRecipes(all);
}

function deleteRecipe(id) {
  saveRecipes(loadRecipes().filter(r => r.id !== id));
  // Also remove from week if assigned
  const week = loadWeek();
  for (const day of DAYS) {
    if (week[day] === id) week[day] = null;
  }
  saveWeek(week);
  rebuildGroceryFromWeek();
}

// ── Week CRUD ──
function getWeek() { return loadWeek(); }

function assignRecipeToDay(day, recipeId) {
  const week = loadWeek();
  week[day] = recipeId;
  saveWeek(week);
  rebuildGroceryFromWeek();
}

function removeRecipeFromDay(day) {
  const week = loadWeek();
  week[day] = null;
  saveWeek(week);
  rebuildGroceryFromWeek();
}

function clearWeekData() {
  saveWeek(emptyWeek());
  // Remove auto-generated grocery items but keep manual ones
  const grocery = loadGrocery().filter(i => i.source === 'manual');
  saveGrocery(grocery);
}

// ── Grocery list ──
function getGrocery() { return loadGrocery(); }

function rebuildGroceryFromWeek() {
  const week   = loadWeek();
  const recipes = loadRecipes();
  const manual  = loadGrocery().filter(i => i.source === 'manual');

  // Collect all ingredients from week's recipes
  const ingredientMap = {}; // normalised name → { name, count }
  for (const day of DAYS) {
    if (!week[day]) continue;
    const recipe = recipes.find(r => r.id === week[day]);
    if (!recipe) continue;
    for (const ing of recipe.ingredients) {
      const key = ing.toLowerCase().trim();
      if (!ingredientMap[key]) ingredientMap[key] = { name: ing, count: 0 };
      ingredientMap[key].count++;
    }
  }

  const autoItems = Object.values(ingredientMap).map(({ name, count }) =>
    groceryItem(name, count > 1 ? `×${count}` : '', 'auto')
  );

  saveGrocery([...autoItems, ...manual]);
}

function addManualGroceryItem(name) {
  if (!name.trim()) return;
  const grocery = loadGrocery();
  grocery.push(groceryItem(name.trim(), '', 'manual'));
  saveGrocery(grocery);
}

function toggleGroceryItem(id) {
  const grocery = loadGrocery();
  const item = grocery.find(i => i.id === id);
  if (item) item.checked = !item.checked;
  saveGrocery(grocery);
}

function removeGroceryItem(id) {
  saveGrocery(loadGrocery().filter(i => i.id !== id));
}

function clearCheckedGroceryItems() {
  saveGrocery(loadGrocery().filter(i => !i.checked));
}

// ── All unique ingredients across recipe db ──
function getAllIngredients() {
  const set = new Set();
  for (const r of loadRecipes()) {
    for (const ing of r.ingredients) set.add(ing.toLowerCase().trim());
  }
  return [...set].sort();
}

function getAllProteins() {
  return [...new Set(loadRecipes().map(r => r.protein).filter(Boolean))].sort();
}

// ── Grocery list as plain text (for copying) ──
function groceryListAsText() {
  const items = loadGrocery().filter(i => !i.checked);
  if (!items.length) return 'Grocery list is empty.';
  return items.map(i => `• ${i.name}${i.amount ? ' (' + i.amount + ')' : ''}`).join('\n');
}

// ── Toast utility ──
function showToast(msg, duration = 2500) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), duration);
}

// ── AI extraction via Claude API ──
async function extractRecipeFromText(text, url) {
  const settings = loadSettings();
  const apiKey = settings.anthropicKey || '';

  if (!apiKey) {
    throw new Error('No Anthropic API key set. Add it in settings.');
  }

  const prompt = `You are a recipe data extractor. Given the following page text (which may be from an Instagram reel caption or a recipe website), extract recipe information.

URL: ${url}
Page text:
${text.slice(0, 4000)}

Return ONLY valid JSON (no markdown, no explanation) with this exact shape:
{
  "name": "Recipe name",
  "protein": "main protein — one of: Chicken, Beef, Pork, Salmon, White fish, Shrimp, Tofu, Eggs, Lentils / beans, Vegetarian, Other",
  "mealType": "one of: Breakfast, Lunch, Dinner, Snack, Dessert",
  "ingredients": ["ingredient 1", "ingredient 2", "..."],
  "notes": "any brief notes or empty string"
}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!res.ok) throw new Error(`API error ${res.status}`);
  const data = await res.json();
  const raw = data.content.map(c => c.text || '').join('');
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

// ── Settings helpers ──
function getApiKey() { return loadSettings().anthropicKey || ''; }

function setApiKey(key) {
  const s = loadSettings();
  s.anthropicKey = key;
  saveSettings(s);
}
