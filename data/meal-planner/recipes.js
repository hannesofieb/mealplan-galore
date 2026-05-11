/* ─────────────────────────────────────────────
   recipes.js  —  recipe database page logic
───────────────────────────────────────────── */

let editingId     = null;   // null = new recipe
let tagList       = [];     // current tags in the modal tag input
let allTagOptions = [];     // known ingredients for autocomplete

// ── Boot ──
document.addEventListener('DOMContentLoaded', () => {
  populateFilterDropdowns();
  renderTable();
  checkApiKey();
});

function checkApiKey() {
  if (!getApiKey()) {
    const hint = document.createElement('div');
    hint.style.cssText = 'background:var(--warning-bg);border:1px solid #f0d890;border-radius:var(--radius);padding:10px 14px;font-size:13px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;';
    hint.innerHTML = `<span>⚠ Add your Anthropic API key to enable AI extraction.</span>
      <button class="btn btn-sm" onclick="promptApiKey()">Add key</button>`;
    document.querySelector('.page').prepend(hint);
  }
}

function promptApiKey() {
  const key = prompt('Paste your Anthropic API key (stored locally in your browser only):');
  if (key && key.trim()) {
    setApiKey(key.trim());
    location.reload();
  }
}

// ── Populate filter dropdowns ──
function populateFilterDropdowns() {
  const recipes = getRecipes();

  const proteins = [...new Set(recipes.map(r => r.protein).filter(Boolean))].sort();
  const pSel = document.getElementById('filter-protein');
  proteins.forEach(p => {
    const o = document.createElement('option');
    o.value = p; o.textContent = p;
    pSel.appendChild(o);
  });

  const types = [...new Set(recipes.map(r => r.mealType).filter(Boolean))].sort();
  const tSel = document.getElementById('filter-meal-type');
  types.forEach(t => {
    const o = document.createElement('option');
    o.value = t; o.textContent = t;
    tSel.appendChild(o);
  });

  const ings = getAllIngredients();
  const iSel = document.getElementById('filter-ingredient');
  ings.forEach(i => {
    const o = document.createElement('option');
    o.value = i; o.textContent = i.charAt(0).toUpperCase() + i.slice(1);
    iSel.appendChild(o);
  });

  allTagOptions = ings;
}

// ── Render table ──
function renderTable() {
  const q       = document.getElementById('search-input').value.toLowerCase();
  const protein = document.getElementById('filter-protein').value;
  const mType   = document.getElementById('filter-meal-type').value;
  const ing     = document.getElementById('filter-ingredient').value;

  let recipes = getRecipes().filter(r => {
    if (q && !r.name.toLowerCase().includes(q) &&
        !r.ingredients.join(' ').toLowerCase().includes(q)) return false;
    if (protein && r.protein !== protein) return false;
    if (mType   && r.mealType !== mType) return false;
    if (ing     && !r.ingredients.map(i => i.toLowerCase()).includes(ing)) return false;
    return true;
  });

  const wrap = document.getElementById('recipe-table-wrap');

  if (!recipes.length) {
    wrap.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🍽</div>
        <div class="empty-state-title">No recipes yet</div>
        <div class="empty-state-body">Add your first recipe using the button above, or paste a link to let AI fill it in.</div>
        <button class="btn btn-primary" onclick="openAddModal()">+ Add recipe</button>
      </div>`;
    return;
  }

  wrap.innerHTML = `
    <table class="recipe-table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Protein</th>
          <th>Type</th>
          <th>Ingredients</th>
          <th>Source</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        ${recipes.map(recipeRow).join('')}
      </tbody>
    </table>`;
}

function recipeRow(r) {
  const ingPills = r.ingredients.slice(0, 5).map(i =>
    `<span class="tag" style="font-size:11px">${escHtml(i)}</span>`
  ).join('');
  const more = r.ingredients.length > 5
    ? `<span class="text-muted text-sm">+${r.ingredients.length - 5} more</span>` : '';

  return `
  <tr>
    <td>
      <div class="recipe-name">${escHtml(r.name || '—')}</div>
    </td>
    <td>${r.protein ? `<span class="tag tag-protein">${escHtml(r.protein)}</span>` : '<span class="text-muted">—</span>'}</td>
    <td>${r.mealType ? `<span class="tag tag-meal-type">${escHtml(r.mealType)}</span>` : '<span class="text-muted">—</span>'}</td>
    <td><div class="tags">${ingPills}${more}</div></td>
    <td class="recipe-link">${r.url ? `<a href="${escHtml(r.url)}" target="_blank" title="${escHtml(r.url)}">Open ↗</a>` : '—'}</td>
    <td>
      <div class="flex gap-2" style="justify-content:flex-end">
        <button class="btn btn-sm" onclick="openEditModal('${r.id}')">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="confirmDelete('${r.id}')">Delete</button>
      </div>
    </td>
  </tr>`;
}

function clearFilters() {
  document.getElementById('search-input').value = '';
  document.getElementById('filter-protein').value = '';
  document.getElementById('filter-meal-type').value = '';
  document.getElementById('filter-ingredient').value = '';
  renderTable();
}

// ── Modal open/close ──
function openAddModal() {
  editingId = null;
  tagList   = [];
  document.getElementById('modal-title').textContent = 'Add recipe';
  clearModalFields();
  document.getElementById('recipe-modal').classList.add('open');
}

function openEditModal(id) {
  const r = getRecipeById(id);
  if (!r) return;
  editingId = id;
  tagList   = [...r.ingredients];
  document.getElementById('modal-title').textContent = 'Edit recipe';
  document.getElementById('field-url').value        = r.url || '';
  document.getElementById('field-name').value       = r.name || '';
  document.getElementById('field-protein').value    = r.protein || '';
  document.getElementById('field-meal-type').value  = r.mealType || '';
  document.getElementById('field-notes').value      = r.notes || '';
  renderTagsInModal();
  document.getElementById('recipe-modal').classList.add('open');
}

function closeModal() {
  document.getElementById('recipe-modal').classList.remove('open');
  document.getElementById('tag-dropdown').style.display = 'none';
}

function handleBackdropClick(e) {
  if (e.target === document.getElementById('recipe-modal')) closeModal();
}

function clearModalFields() {
  ['field-url','field-name','field-notes'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('field-protein').value   = '';
  document.getElementById('field-meal-type').value = '';
  document.getElementById('extract-status').innerHTML = '';
  renderTagsInModal();
}

// ── Tag input ──
function renderTagsInModal() {
  const wrap  = document.getElementById('ingredient-tag-wrap');
  const input = document.getElementById('ingredient-tag-input');
  // Remove old tag elements
  wrap.querySelectorAll('.tag').forEach(el => el.remove());
  tagList.forEach((t, i) => {
    const el = document.createElement('span');
    el.className = 'tag';
    el.innerHTML = `${escHtml(t)} <span class="tag-remove" onclick="removeTag(${i})">×</span>`;
    wrap.insertBefore(el, input);
  });
}

function removeTag(i) {
  tagList.splice(i, 1);
  renderTagsInModal();
}

function focusTagInput() {
  document.getElementById('ingredient-tag-input').focus();
}

function handleTagKey(e) {
  const input = e.target;
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    const val = input.value.trim().replace(/,$/, '');
    if (val && !tagList.includes(val)) {
      tagList.push(val);
      renderTagsInModal();
    }
    input.value = '';
    document.getElementById('tag-dropdown').style.display = 'none';
    return;
  }
  if (e.key === 'Backspace' && !input.value && tagList.length) {
    tagList.pop();
    renderTagsInModal();
  }
}

function showTagSuggestions(val) {
  const dd = document.getElementById('tag-dropdown');
  if (!val.trim()) { dd.style.display = 'none'; return; }
  const matches = allTagOptions.filter(i =>
    i.includes(val.toLowerCase()) && !tagList.map(t => t.toLowerCase()).includes(i)
  ).slice(0, 8);
  if (!matches.length) { dd.style.display = 'none'; return; }
  dd.innerHTML = matches.map(m =>
    `<div class="tag-dropdown-item" onclick="selectTagSuggestion('${escHtml(m)}')">${escHtml(m)}</div>`
  ).join('');
  dd.style.display = 'block';
}

function selectTagSuggestion(val) {
  if (!tagList.includes(val)) tagList.push(val);
  document.getElementById('ingredient-tag-input').value = '';
  document.getElementById('tag-dropdown').style.display = 'none';
  renderTagsInModal();
  focusTagInput();
}

// ── AI extraction ──
async function extractFromUrl() {
  const url = document.getElementById('field-url').value.trim();
  if (!url) { showToast('Paste a URL first'); return; }

  const statusEl = document.getElementById('extract-status');
  const btn      = document.getElementById('extract-btn');
  btn.disabled = true;
  statusEl.innerHTML = `<div class="ai-loading"><div class="spinner"></div>Reading page…</div>`;

  try {
    // Fetch page text via a CORS proxy (only works for non-Instagram sites)
    // For Instagram: the Chrome extension handles this natively
    let pageText = '';
    try {
      const proxy = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
      const res   = await fetch(proxy);
      const json  = await res.json();
      // Strip HTML tags to get plain text
      const tmp   = document.createElement('div');
      tmp.innerHTML = json.contents || '';
      pageText = tmp.innerText || tmp.textContent || '';
    } catch {
      pageText = `URL: ${url} — could not fetch page content. Please infer from URL.`;
    }

    statusEl.innerHTML = `<div class="ai-loading"><div class="spinner"></div>Extracting recipe info…</div>`;
    const extracted = await extractRecipeFromText(pageText, url);

    // Fill modal fields
    if (extracted.name)     document.getElementById('field-name').value = extracted.name;
    if (extracted.protein)  document.getElementById('field-protein').value = extracted.protein;
    if (extracted.mealType) document.getElementById('field-meal-type').value = extracted.mealType;
    if (extracted.notes)    document.getElementById('field-notes').value = extracted.notes;
    if (extracted.ingredients?.length) {
      tagList = extracted.ingredients;
      renderTagsInModal();
    }
    statusEl.innerHTML = `<span style="color:var(--accent);font-size:12px">✓ Extracted — review and save</span>`;
  } catch (err) {
    statusEl.innerHTML = `<span style="color:var(--danger);font-size:12px">✗ ${err.message}</span>`;
  } finally {
    btn.disabled = false;
  }
}

// ── Save recipe ──
function saveRecipe() {
  const name = document.getElementById('field-name').value.trim();
  if (!name) { showToast('Recipe name is required'); return; }

  const recipe = {
    ...(editingId ? getRecipeById(editingId) : emptyRecipe()),
    name,
    url:         document.getElementById('field-url').value.trim(),
    protein:     document.getElementById('field-protein').value,
    mealType:    document.getElementById('field-meal-type').value,
    ingredients: [...tagList],
    notes:       document.getElementById('field-notes').value.trim(),
  };
  if (!editingId) recipe.id = crypto.randomUUID();

  upsertRecipe(recipe);
  closeModal();
  populateFilterDropdowns();
  renderTable();
  showToast(editingId ? 'Recipe updated' : 'Recipe saved');
}

// ── Delete ──
function confirmDelete(id) {
  const r = getRecipeById(id);
  if (!r) return;
  if (!confirm(`Delete "${r.name}"?`)) return;
  deleteRecipe(id);
  renderTable();
  showToast('Recipe deleted');
}

// ── Utility ──
function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}
