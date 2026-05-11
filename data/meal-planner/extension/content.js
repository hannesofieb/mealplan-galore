/* ─────────────────────────────────────────────
   content.js  —  runs on every page
   Listens for messages from popup to return page text.
   Also handles Instagram-specific caption extraction.
───────────────────────────────────────────── */

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_PAGE_TEXT') {
    sendResponse({ text: getPageText() });
  }
  return true; // keep message channel open for async
});

function getPageText() {
  const url = window.location.href;

  // ── Instagram ──
  if (url.includes('instagram.com')) {
    return extractInstagram();
  }

  // ── Recipe sites: prefer structured data ──
  const jsonLd = extractJsonLd();
  if (jsonLd) return jsonLd;

  // ── Generic: meta + visible text ──
  const parts = [];
  const ogTitle = document.querySelector('meta[property="og:title"]')?.content;
  const desc    = document.querySelector('meta[name="description"], meta[property="og:description"]')?.content;
  if (ogTitle) parts.push('Title: ' + ogTitle);
  if (desc)    parts.push('Description: ' + desc);

  // Main content area
  const main = document.querySelector('main, article, [class*="recipe"], [class*="content"], [id*="recipe"]');
  const body = main || document.body;
  parts.push(body.innerText.slice(0, 4000));

  return parts.join('\n\n');
}

function extractInstagram() {
  const texts = [];

  // Caption in feed or reel detail view
  const captionSelectors = [
    'div[data-testid="post-comment-root"] span',
    'h1',
    '._a9zs',
    '[class*="Caption"]',
    'article span',
  ];
  for (const sel of captionSelectors) {
    const el = document.querySelector(sel);
    if (el?.textContent?.length > 20) {
      texts.push('Caption: ' + el.textContent.trim());
      break;
    }
  }

  // Page title often has the creator name
  if (document.title) texts.push('Page title: ' + document.title);

  // og:description often has the caption truncated
  const desc = document.querySelector('meta[property="og:description"]')?.content;
  if (desc) texts.push('Meta description: ' + desc);

  return texts.join('\n\n') || document.body.innerText.slice(0, 2000);
}

function extractJsonLd() {
  // Many recipe sites use schema.org Recipe JSON-LD
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent);
      const recipe = Array.isArray(data)
        ? data.find(d => d['@type'] === 'Recipe')
        : data['@type'] === 'Recipe' ? data : null;

      if (!recipe) continue;

      const parts = [];
      if (recipe.name)         parts.push('Recipe: ' + recipe.name);
      if (recipe.description)  parts.push('Description: ' + recipe.description);
      if (recipe.recipeCategory) parts.push('Category: ' + recipe.recipeCategory);
      if (recipe.recipeCuisine) parts.push('Cuisine: ' + recipe.recipeCuisine);

      if (recipe.recipeIngredient?.length) {
        parts.push('Ingredients:\n' + recipe.recipeIngredient.join('\n'));
      }
      if (recipe.recipeInstructions?.length) {
        const steps = recipe.recipeInstructions.map(s =>
          typeof s === 'string' ? s : s.text || ''
        );
        parts.push('Instructions:\n' + steps.join('\n'));
      }

      if (parts.length > 1) return parts.join('\n\n');
    } catch {}
  }
  return null;
}
