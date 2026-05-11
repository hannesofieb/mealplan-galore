/* ─────────────────────────────────────────────
   popup.js  —  Chrome extension popup logic
───────────────────────────────────────────── */

let tagList = [];

// ── Boot ──
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettingsIntoForm();

  // Get current tab URL
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url) {
    document.getElementById('page-url').value = tab.url;
  }
});

// ── Settings ──
function toggleSettings() {
  const panel     = document.getElementById('settings-panel');
  const mainPanel = document.getElementById('main-panel');
  const isHidden  = panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !isHidden);
  mainPanel.classList.toggle('hidden', isHidden);
  document.getElementById('settings-toggle').textContent = isHidden ? 'Back' : 'Settings';
}

async function loadSettingsIntoForm() {
  const s = await getStoredSettings();
  if (s.apiKey)     document.getElementById('api-key-input').value     = s.apiKey;
  if (s.plannerUrl) document.getElementById('planner-url-input').value = s.plannerUrl;
}

async function saveSettings() {
  const apiKey     = document.getElementById('api-key-input').value.trim();
  const plannerUrl = document.getElementById('planner-url-input').value.trim();
  await chrome.storage.local.set({ mp_apiKey: apiKey, mp_plannerUrl: plannerUrl });
  document.getElementById('settings-status').textContent = '✓ Saved';
  document.getElementById('settings-status').className = 'status ok';
  setTimeout(() => { document.getElementById('settings-status').textContent = ''; }, 2000);
}

async function getStoredSettings() {
  return new Promise(resolve => {
    chrome.storage.local.get(['mp_apiKey','mp_plannerUrl'], resolve);
  });
}

// ── Extract from page via content script ──
async function extractFromPage() {
  const btn      = document.getElementById('extract-btn');
  const statusEl = document.getElementById('extract-status');
  const [tab]    = await chrome.tabs.query({ active: true, currentWindow: true });

  btn.disabled = true;
  statusEl.innerHTML = '<span class="spinner"></span> Reading page…';
  statusEl.className = 'status';

  try {
    // Inject content script to get page text
    const [{ result: pageText }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractPageText,
    });

    statusEl.innerHTML = '<span class="spinner"></span> Extracting with AI…';

    const { apiKey } = await getStoredSettings();
    if (!apiKey) throw new Error('Add your Anthropic API key in Settings first.');

    const extracted = await callClaudeExtract(pageText, tab.url, apiKey);

    // Fill form
    if (extracted.name)        document.getElementById('field-name').value = extracted.name;
    if (extracted.protein)     document.getElementById('field-protein').value = extracted.protein;
    if (extracted.mealType)    document.getElementById('field-meal-type').value = extracted.mealType;
    if (extracted.notes)       document.getElementById('field-notes').value = extracted.notes;
    if (extracted.ingredients?.length) {
      tagList = extracted.ingredients;
      renderTags();
    }

    statusEl.textContent = '✓ Done — review and save';
    statusEl.className   = 'status ok';
  } catch (err) {
    statusEl.textContent = '✗ ' + err.message;
    statusEl.className   = 'status err';
  } finally {
    btn.disabled = false;
  }
}

// Runs inside the page context (injected)
function extractPageText() {
  // Instagram: grab caption text
  const igCaption = document.querySelector('div[data-testid="post-comment-root"] span, ._a9zs span, .C4VMK span');
  if (igCaption) return igCaption.innerText || igCaption.textContent;

  // Try meta description
  const meta = document.querySelector('meta[name="description"], meta[property="og:description"]');
  if (meta?.content) return meta.content;

  // Fallback: body text (first 3000 chars)
  return document.body.innerText.slice(0, 3000);
}

async function callClaudeExtract(pageText, url, apiKey) {
  const prompt = `You are a recipe data extractor. Extract recipe info from this page.

URL: ${url}
Content:
${pageText.slice(0, 3000)}

Return ONLY valid JSON (no markdown) with:
{
  "name": "Recipe name",
  "protein": "one of: Chicken, Beef, Pork, Salmon, White fish, Shrimp, Tofu, Eggs, Lentils / beans, Vegetarian, Other",
  "mealType": "one of: Breakfast, Lunch, Dinner, Snack, Dessert",
  "ingredients": ["ingredient 1", "ingredient 2"],
  "notes": "brief notes or empty string"
}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 600,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!res.ok) throw new Error(`API error ${res.status}`);
  const data = await res.json();
  const text = data.content.map(c => c.text || '').join('');
  return JSON.parse(text.replace(/```json|```/g,'').trim());
}

// ── Tag input ──
function renderTags() {
  const wrap  = document.getElementById('tag-wrap');
  const input = document.getElementById('tag-input');
  wrap.querySelectorAll('.tag').forEach(el => el.remove());
  tagList.forEach((t, i) => {
    const el = document.createElement('span');
    el.className = 'tag';
    el.innerHTML = `${esc(t)} <span class="tag-remove" onclick="removeTag(${i})">×</span>`;
    wrap.insertBefore(el, input);
  });
}

function removeTag(i) { tagList.splice(i, 1); renderTags(); }

function handleTagKey(e) {
  const input = e.target;
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    const val = input.value.trim().replace(/,$/,'');
    if (val && !tagList.includes(val)) { tagList.push(val); renderTags(); }
    input.value = '';
    return;
  }
  if (e.key === 'Backspace' && !input.value && tagList.length) {
    tagList.pop(); renderTags();
  }
}

// ── Save recipe to localStorage (shared with website) ──
async function saveRecipe() {
  const name = document.getElementById('field-name').value.trim();
  if (!name) {
    setStatus('save-status', '✗ Name is required', 'err'); return;
  }

  const recipe = {
    id:          crypto.randomUUID(),
    name,
    url:         document.getElementById('page-url').value,
    protein:     document.getElementById('field-protein').value,
    mealType:    document.getElementById('field-meal-type').value,
    ingredients: [...tagList],
    notes:       document.getElementById('field-notes').value.trim(),
    addedAt:     Date.now(),
  };

  // Save to chrome.storage.local so website (if opened on same device) can sync
  // AND save directly to localStorage key that the website uses
  await chrome.storage.local.get(['mp_recipes'], (data) => {
    const existing = JSON.parse(data.mp_recipes || '[]');
    existing.unshift(recipe);
    chrome.storage.local.set({ mp_recipes: JSON.stringify(existing) });
  });

  // Also inject into the page's localStorage if the planner is open
  const { mp_plannerUrl } = await getStoredSettings();
  if (mp_plannerUrl) {
    try {
      const tabs = await chrome.tabs.query({ url: mp_plannerUrl + '*' });
      if (tabs.length) {
        await chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          func: (r) => {
            const all = JSON.parse(localStorage.getItem('mp_recipes') || '[]');
            all.unshift(r);
            localStorage.setItem('mp_recipes', JSON.stringify(all));
          },
          args: [recipe]
        });
      }
    } catch {}
  }

  setStatus('save-status', '✓ Saved!', 'ok');
  setTimeout(() => window.close(), 1200);
}

function openPlanner() {
  chrome.storage.local.get(['mp_plannerUrl'], ({ mp_plannerUrl }) => {
    if (mp_plannerUrl) chrome.tabs.create({ url: mp_plannerUrl });
    else alert('Set your planner URL in Settings first.');
  });
}

function setStatus(id, msg, type) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.className = 'status ' + type;
}

function esc(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
