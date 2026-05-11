/* ─────────────────────────────────────────────
   suggestions.js  —  3-tier ingredient overlap engine
───────────────────────────────────────────── */

/**
 * Given a set of "target" ingredients (from the current week plan)
 * and a list of all recipes, score each recipe by overlap.
 *
 * Returns recipes sorted into 3 tiers:
 *   tier1 — high overlap  (≥ 60% of recipe's ingredients match)
 *   tier2 — medium overlap (30–59%)
 *   tier3 — low overlap   (1–29%, min 2 shared ingredients)
 *
 * Recipes already in the week plan are excluded.
 */
function getSuggestions(weekIngredients, allRecipes, weekRecipeIds, filterIngredients = []) {
  const targetSet = new Set(weekIngredients.map(i => i.toLowerCase().trim()));

  // If ingredient filter active, also require those
  const mustInclude = filterIngredients.map(i => i.toLowerCase().trim());

  const scored = allRecipes
    .filter(r => !weekRecipeIds.includes(r.id))
    .map(r => {
      const rIngs = r.ingredients.map(i => i.toLowerCase().trim());
      const shared = rIngs.filter(i => targetSet.has(i));
      const pct    = rIngs.length ? shared.length / rIngs.length : 0;

      // Apply must-include filter
      if (mustInclude.length) {
        const hasAll = mustInclude.every(m =>
          rIngs.some(i => i.includes(m) || m.includes(i))
        );
        if (!hasAll) return null;
      }

      return { recipe: r, shared, pct, sharedCount: shared.length };
    })
    .filter(Boolean)
    .filter(s => s.sharedCount > 0 || mustInclude.length)
    .sort((a, b) => b.pct - a.pct);

  const tier1 = scored.filter(s => s.pct >= 0.6);
  const tier2 = scored.filter(s => s.pct >= 0.3 && s.pct < 0.6);
  const tier3 = scored.filter(s => s.pct > 0 && s.pct < 0.3 && s.sharedCount >= 2);

  return { tier1, tier2, tier3 };
}

/**
 * Get all ingredients from recipes currently assigned to the week.
 */
function getWeekIngredients(week, allRecipes) {
  const ids = Object.values(week).filter(Boolean);
  const ings = [];
  for (const id of ids) {
    const r = allRecipes.find(r => r.id === id);
    if (r) ings.push(...r.ingredients);
  }
  return [...new Set(ings.map(i => i.toLowerCase().trim()))];
}
