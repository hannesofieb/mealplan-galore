/* ─────────────────────────────────────────────
   planner.js  —  week grid, suggestions, grocery list
───────────────────────────────────────────── */

let pickerTargetDay    = null;   // which day slot was clicked
let activeFilterIngs   = [];     // ingredient/protein filter

const DAY_LABELS = {
  monday:'Mon', tuesday:'Tue', wednesday:'Wed', thursday:'Thu',
  friday:'Fri', saturday:'Sat', sunday:'Sun'
};

// ── Boot ──
document.addEventListener('DOMContentLoaded', () => {
  renderWeekGrid();
  renderSuggestions();
  renderGroceryList();
});

// ── Week grid ──
function renderWeekGrid() {
  const week    = getWeek();
  const recipes = getRecipes();
  const grid    = document.getElementById('week-grid');

  grid.innerHTML = DAYS.map(day => {
    const recipeId = week[day];
    const recipe   = recipeId ? recipes.find(r => r.id === recipeId) : null;

    if (recipe) {
      return `
        <div class="day-col">
          <div class="day-header">${DAY_LABELS[day]}</div>
          <div class="day-slot has-recipe">
            <button class="slot-remove" onclick="removeFromDay('${day}')" title="Remove">✕</button>
            <div class="slot-recipe-name">${escHtml(recipe.name)}</div>
            ${recipe.mealType ? `<div class="slot-meal-type">${escHtml(recipe.mealType)}</div>` : ''}
            <div class="tags" style="margin-top:auto;padding-top:6px">
              ${recipe.protein ? `<span class="tag tag-protein" style="font-size:11px">${escHtml(recipe.protein)}</span>` : ''}
            </div>
          </div>
        </div>`;
    } else {
      return `
        <div class="day-col">
          <div class="day-header">${DAY_LABELS[day]}</div>
          <div class="day-slot" onclick="openPicker('${day}')">
            <div class="slot-add-icon">+</div>
          </div>
        </div>`;
    }
  }).join('');
}

function removeFromDay(day) {
  removeRecipeFromDay(day);
  renderWeekGrid();
  renderSuggestions();
  renderGroceryList();
}

function clearWeek() {
  if (!confirm('Clear all recipes from this week?')) return;
  clearWeekData();
  renderWeekGrid();
  renderSuggestions();
  renderGroceryList();
  showToast('Week cleared');
}

// ── Recipe picker modal ──
function openPicker(day) {
  pickerTargetDay = day;
  document.getElementById('picker-title').textContent = `Add recipe — ${DAY_LABELS[day]}`;
  document.getElementById('picker-search').value = '';
  renderPickerList('');
  document.getElementById('picker-modal').classList.add('open');
  setTimeout(() => document.getElementById('picker-search').focus(), 80);
}

function closePicker() {
  document.getElementById('picker-modal').classList.remove('open');
  pickerTargetDay = null;
}

function handlePickerBackdrop(e) {
  if (e.target === document.getElementById('picker-modal')) closePicker();
}

function renderPickerList(query) {
  const q       = query.toLowerCase();
  const recipes = getRecipes().filter(r =>
    !q || r.name.toLowerCase().includes(q) ||
          r.protein?.toLowerCase().includes(q) ||
          r.ingredients.join(' ').toLowerCase().includes(q)
  );

  const list = document.getElementById('picker-list');
  if (!recipes.length) {
    list.innerHTML = `<div class="empty-state" style="padding:24px"><div class="empty-state-body">No recipes found</div></div>`;
    return;
  }

  list.innerHTML = recipes.map(r => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 4px;border-bottom:1px solid var(--border);cursor:pointer"
         onclick="pickRecipe('${r.id}')">
      <div>
        <div style="font-weight:500;font-size:13px">${escHtml(r.name)}</div>
        <div class="tags" style="margin-top:4px">
          ${r.protein ? `<span class="tag tag-protein" style="font-size:11px">${escHtml(r.protein)}</span>` : ''}
          ${r.mealType ? `<span class="tag tag-meal-type" style="font-size:11px">${escHtml(r.mealType)}</span>` : ''}
        </div>
      </div>
      <button class="btn btn-sm btn-primary" style="flex-shrink:0">Add</button>
    </div>
  `).join('');
}

function pickRecipe(recipeId) {
  if (!pickerTargetDay) return;
  assignRecipeToDay(pickerTargetDay, recipeId);
  closePicker();
  renderWeekGrid();
  renderSuggestions();
  renderGroceryList();
  showToast('Recipe added to week');
}

// ── Suggestions ──
function renderSuggestions() {
  const week    = getWeek();
  const recipes = getRecipes();
  const out     = document.getElementById('suggestions-output');
  const hint    = document.getElementById('suggestions-hint');

  const weekIds  = Object.values(week).filter(Boolean);
  const weekIngs = getWeekIngredients(week, recipes);

  if (!recipes.length) {
    out.innerHTML = `<p class="text-muted text-sm" style="margin-top:12px">Add some recipes first.</p>`;
    return;
  }

  const filterLabel = activeFilterIngs.length
    ? `Filtering by: ${activeFilterIngs.join(', ')}`
    : weekIds.length
      ? 'Based on ingredient overlap with your week'
      : 'All recipes — add one to your week to see overlap tiers';
  hint.textContent = filterLabel;

  // If no week recipes and no filter, show flat list
  if (!weekIds.length && !activeFilterIngs.length) {
    const flat = recipes.slice(0, 12);
    out.innerHTML = `
      <div class="tier-label tier-1" style="margin-top:12px">
        <div class="tier-dot"></div>All recipes
      </div>
      <div class="suggestion-cards">
        ${flat.map(r => suggestionCard(r, 0, 0)).join('')}
      </div>`;
    return;
  }

  const { tier1, tier2, tier3 } = getSuggestions(weekIngs, recipes, weekIds, activeFilterIngs);

  let html = '';

  if (tier1.length) {
    html += `
      <div class="tier-label tier-1">
        <div class="tier-dot"></div>High overlap
      </div>
      <div class="suggestion-cards">${tier1.map(s => suggestionCard(s.recipe, s.pct, s.sharedCount)).join('')}</div>`;
  }
  if (tier2.length) {
    html += `
      <div class="tier-label tier-2">
        <div class="tier-dot"></div>Medium overlap
      </div>
      <div class="suggestion-cards">${tier2.map(s => suggestionCard(s.recipe, s.pct, s.sharedCount)).join('')}</div>`;
  }
  if (tier3.length) {
    html += `
      <div class="tier-label tier-3">
        <div class="tier-dot"></div>Some overlap
      </div>
      <div class="suggestion-cards">${tier3.map(s => suggestionCard(s.recipe, s.pct, s.sharedCount)).join('')}</div>`;
  }
  if (!html) {
    html = `<p class="text-muted text-sm" style="margin-top:12px">No matching suggestions — try adjusting filters or adding more recipes.</p>`;
  }

  out.innerHTML = html;
}

function suggestionCard(recipe, pct, sharedCount) {
  const barWidth = Math.round(pct * 100);
  return `
    <div class="suggestion-card" onclick="openPickerForSuggestion('${recipe.id}')">
      <div class="suggestion-card-name">${escHtml(recipe.name)}</div>
      ${recipe.protein ? `<span class="tag tag-protein" style="font-size:11px;margin-bottom:6px;display:inline-flex">${escHtml(recipe.protein)}</span>` : ''}
      ${pct > 0 ? `
        <div class="suggestion-overlap">
          <div class="overlap-bar"><div class="overlap-fill" style="width:${barWidth}%"></div></div>
          <span>${sharedCount} shared</span>
        </div>` : ''}
    </div>`;
}

function openPickerForSuggestion(recipeId) {
  // Find an empty day and pre-select this recipe
  const week = getWeek();
  const emptyDay = DAYS.find(d => !week[d]);
  if (emptyDay) {
    assignRecipeToDay(emptyDay, recipeId);
    renderWeekGrid();
    renderSuggestions();
    renderGroceryList();
    showToast(`Added to ${DAY_LABELS[emptyDay]}`);
  } else {
    // All days full — open picker so user can choose which day to replace
    const recipe = getRecipes().find(r => r.id === recipeId);
    if (recipe) showToast(`Week is full — remove a day first`);
  }
}

// ── Ingredient / protein filter modal ──
function openIngredientFilter() {
  const recipes  = getRecipes();
  const proteins = [...new Set(recipes.map(r => r.protein).filter(Boolean))].sort();
  const ings     = getAllIngredients().slice(0, 40); // top 40

  document.getElementById('protein-filter-tags').innerHTML = proteins.map(p => `
    <span class="tag tag-protein" style="cursor:pointer;${activeFilterIngs.includes(p) ? 'outline:2px solid var(--accent-2)' : ''}"
      onclick="toggleFilterTag(this,'${escHtml(p)}')">${escHtml(p)}</span>
  `).join('');

  document.getElementById('ingredient-filter-tags').innerHTML = ings.map(i => `
    <span class="tag" style="cursor:pointer;${activeFilterIngs.includes(i) ? 'outline:2px solid var(--accent)' : ''}"
      onclick="toggleFilterTag(this,'${escHtml(i)}')">${escHtml(i)}</span>
  `).join('');

  document.getElementById('filter-modal').classList.add('open');
}

function toggleFilterTag(el, val) {
  const idx = activeFilterIngs.indexOf(val);
  if (idx >= 0) {
    activeFilterIngs.splice(idx, 1);
    el.style.outline = '';
  } else {
    activeFilterIngs.push(val);
    el.style.outline = '2px solid var(--accent)';
  }
}

function clearIngredientFilter() {
  activeFilterIngs = [];
  closeFilterModal();
  renderSuggestions();
}

function applyIngredientFilter() {
  closeFilterModal();
  renderSuggestions();
}

function closeFilterModal() {
  document.getElementById('filter-modal').classList.remove('open');
}
function handleFilterBackdrop(e) {
  if (e.target === document.getElementById('filter-modal')) closeFilterModal();
}

// ── Grocery list ──
function renderGroceryList() {
  const items   = getGrocery();
  const listEl  = document.getElementById('grocery-list');

  if (!items.length) {
    listEl.innerHTML = `<p class="text-muted text-sm">Add recipes to your week to auto-populate the list.</p>`;
    return;
  }

  // Group: auto items first (by source), then manual
  const autoItems   = items.filter(i => i.source === 'auto');
  const manualItems = items.filter(i => i.source === 'manual');

  let html = '';
  if (autoItems.length) {
    html += `<div class="grocery-category-name">From this week</div>`;
    html += autoItems.map(groceryItemHtml).join('');
  }
  if (manualItems.length) {
    html += `<div class="grocery-category-name" style="margin-top:14px">Added manually</div>`;
    html += manualItems.map(groceryItemHtml).join('');
  }

  listEl.innerHTML = html;
}

function groceryItemHtml(item) {
  return `
    <div class="grocery-item">
      <input type="checkbox" ${item.checked ? 'checked' : ''}
        onchange="toggleGrocery('${item.id}')" />
      <span class="grocery-item-name ${item.checked ? 'done' : ''}" id="gn-${item.id}">${escHtml(item.name)}</span>
      ${item.amount ? `<span class="grocery-item-amount">${escHtml(item.amount)}</span>` : ''}
      <button class="grocery-item-remove" onclick="removeGrocery('${item.id}')" title="Remove">✕</button>
    </div>`;
}

function toggleGrocery(id) {
  toggleGroceryItem(id);
  // Update just the checked state without full re-render
  const items = getGrocery();
  const item  = items.find(i => i.id === id);
  if (item) {
    const nameEl = document.getElementById(`gn-${id}`);
    if (nameEl) nameEl.className = `grocery-item-name ${item.checked ? 'done' : ''}`;
  }
}

function removeGrocery(id) {
  removeGroceryItem(id);
  renderGroceryList();
}

function addManualGrocery() {
  const inp = document.getElementById('manual-grocery-input');
  const val = inp.value.trim();
  if (!val) return;
  addManualGroceryItem(val);
  inp.value = '';
  renderGroceryList();
}

function clearCheckedGroceries() {
  clearCheckedGroceryItems();
  renderGroceryList();
  showToast('Checked items removed');
}

function copyGroceryList() {
  const text = groceryListAsText();
  navigator.clipboard.writeText(text).then(() => showToast('Grocery list copied!'));
}

// ── Utility ──
function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}
