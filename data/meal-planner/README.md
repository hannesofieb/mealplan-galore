# 🥗 Meal Planner

A free, personal meal planning app — GitHub Pages website + Chrome extension.

## File structure

```
meal-planner/
├── index.html        ← Recipe database
├── planner.html      ← Week planner + grocery list
├── style.css
├── app.js            ← Shared data layer (localStorage)
├── recipes.js        ← Recipe page logic
├── planner.js        ← Planner page logic
├── suggestions.js    ← 3-tier ingredient overlap engine
└── extension/
    ├── manifest.json
    ├── popup.html
    ├── popup.js
    └── content.js
```

## Setup: Website

1. Push this repo to GitHub
2. Go to repo Settings → Pages → Source: `main` branch, `/ (root)` folder
3. Your site will be at `https://yourusername.github.io/meal-planner/`
4. Open the site, click "Add key" when prompted, paste your Anthropic API key
   - Get one at https://console.anthropic.com — costs pennies for personal use

## Setup: Chrome Extension

1. Open Chrome → go to `chrome://extensions`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked** → select the `extension/` folder
4. Click the extension icon → go to **Settings**
5. Paste your Anthropic API key
6. Paste your GitHub Pages URL (e.g. `https://yourusername.github.io/meal-planner/`)

## How to use

### Saving a recipe
1. Open any Instagram reel or recipe website in Chrome
2. Click the 🥗 extension icon
3. Click **✦ Extract from page** — Claude reads the page and fills everything in
4. Review / edit the fields, click **Save**

### Planning your week
1. Go to your website → **Week planner** tab
2. Click any day slot → pick a recipe from your database
3. Suggestions appear below, sorted by ingredient overlap in 3 tiers:
   - 🟢 **High overlap** — 60%+ of ingredients already in your week
   - 🟠 **Medium overlap** — 30–59%
   - ⚪ **Some overlap** — at least 2 shared ingredients
4. Click **Filter by ingredient / protein** to start from what you have on hand

### Grocery list
- Auto-populates from your week plan
- Add manual items with the input at the bottom
- Check off items as you shop
- **Copy grocery list** button copies plain text to clipboard

## Data storage

All data lives in your browser's `localStorage` — no server, no account needed.
To use on multiple devices, just export/import your recipes as JSON (coming soon)
or set up Supabase as a backend when you're ready.

## Migrating to Supabase (when ready)

All database calls are in `app.js`. The functions `loadRecipes`, `saveRecipes`, etc.
are the only things you'd need to swap out. Everything else stays the same.
