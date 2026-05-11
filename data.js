/* ============================================================
   MEALPLAN.JS — recipe matching and meal plan logic
   
   What this file does:
   1. Matches recipes against a pantry ingredient list
   2. Scores and sorts results by relevance
   3. Renders recipe cards into a target container
   4. Manages the meal plan (add/remove recipes)
   
   Dependencies:
   - data/data.js must be loaded first (RECIPES_INDEX, RECIPES_FULL)
   
   Used by:
   - index.html  — results section below the hero
   - planner.html — full meal plan page (coming later)
   ============================================================ */


/* ============================================================
   PART 1 — INGREDIENT MATCHING
   
   The pantry array from index.js contains objects like:
   { name: 'chicken', el: HTMLElement }
   
   Each recipe in RECIPES_INDEX has arrays:
   - protein[]         — e.g. ['chicken breast', 'chicken thigh']
   - vegetables[]      — e.g. ['spinach', 'onion']
   - grains_and_carbs[]— e.g. ['pasta', 'rice']
   
   Priority order for matching and scoring:
   1. protein     — recipe MUST match at least one selected protein
   2. vegetables  — bonus points, re-sorts within protein matches
   3. grains_and_carbs — tertiary bonus
   ============================================================ */

/*
   Checks if a pantry ingredient name matches anything in
   a recipe's ingredient array.
   
   Uses a loose contains-check in both directions:
   - "chicken" matches "chicken breast", "chicken thigh" etc.
   - "chickpeas" matches "chickpeas (drained)" etc.
*/
function ingredientMatches(pantryName, recipeIngredients) {
    if (!recipeIngredients || !recipeIngredients.length) return false;

    const p = pantryName.toLowerCase().trim();

    return recipeIngredients.some(ri => {
        const r = (ri || '').toLowerCase();
        return r.includes(p) || p.includes(r.split(' ')[0]);
    });
}

/*
   Scores a single recipe against the pantry.
   
   Returns null if no protein matches (recipe excluded entirely).
   Returns a score object if at least one protein matches:
   {
     recipe,        — the full recipe index entry
     score,         — total relevance score (higher = better match)
     proteinMatches — how many selected proteins matched
     vegMatches     — how many selected veg matched
     grainMatches   — how many selected grains matched
     matchedNames   — array of pantry ingredient names that matched
   }
   
   SCORING WEIGHTS:
   Protein match   = 10 points each
   Vegetable match =  3 points each
   Grain match     =  1 point each
   
   Adjust these weights to change sort priority.
*/
const SCORE_PROTEIN = 10;
const SCORE_VEG     = 3;
const SCORE_GRAIN   = 1;

function scoreRecipe(recipe, pantry) {
    const proteins = pantry.filter(p => {
        // only pantry items categorised as protein
        return getCategory(p.name) === 'pr';
    });
    const vegs = pantry.filter(p => getCategory(p.name) === 'v');
    const grains = pantry.filter(p => getCategory(p.name) === 'gr');

    // count protein matches — recipe MUST have at least one
    const proteinMatches = proteins.filter(p =>
        ingredientMatches(p.name, recipe.protein) ||
        ingredientMatches(p.name, recipe.alternative_proteins)
    );

    // if no proteins selected at all, still show recipe but score = 0
    // if proteins ARE selected, recipe must match at least one
    if (proteins.length > 0 && proteinMatches.length === 0) {
        return null; // excluded
    }

    // count veg matches (bonus only)
    const vegMatches = vegs.filter(p =>
        ingredientMatches(p.name, recipe.vegetables)
    );

    // count grain matches (tertiary bonus only)
    const grainMatches = grains.filter(p =>
        ingredientMatches(p.name, recipe.grains_and_carbs)
    );

    // total score
    const score =
        (proteinMatches.length * SCORE_PROTEIN) +
        (vegMatches.length     * SCORE_VEG)     +
        (grainMatches.length   * SCORE_GRAIN);

    // collect all matched names for display
    const matchedNames = [
        ...proteinMatches.map(p => p.name),
        ...vegMatches.map(p => p.name),
        ...grainMatches.map(p => p.name),
    ];

    return {
        recipe,
        score,
        proteinMatches: proteinMatches.length,
        vegMatches:     vegMatches.length,
        grainMatches:   grainMatches.length,
        matchedNames,
    };
}

/*
   Main matching function.
   Takes the pantry array and returns a sorted array of
   score objects — best matches first.
   Recipes with no protein match are excluded entirely.
   If pantry is empty or has no proteins, returns empty array.
*/
function matchRecipes(pantry) {
    if (!pantry || !pantry.length) return [];

    const results = RECIPES_INDEX
        .map(recipe => scoreRecipe(recipe, pantry))
        .filter(result => result !== null)    // remove excluded recipes
        .filter(result => result.score > 0);  // remove zero-score recipes

    // sort by score descending (best match first)
    results.sort((a, b) => b.score - a.score);

    return results;
}


/* ============================================================
   PART 2 — RECIPE CARD RENDERING
   
   Takes an array of score objects and renders recipe cards
   into a given container element.
   
   Each card shows:
   - Recipe name
   - Source account
   - Time + servings
   - Which pantry ingredients matched (as tags)
   - Add to plan button
   ============================================================ */

/*
   Returns an emoji for a recipe based on its tags and proteins.
   Used as a visual stand-in until real recipe images are added.
*/
function getRecipeEmoji(recipe) {
    const tags    = recipe.tags    || [];
    const protein = (recipe.protein || []).join(' ').toLowerCase();
    const name    = recipe.name.toLowerCase();

    if (name.includes('pasta') || name.includes('spaghetti')) return '🍝';
    if (name.includes('soup')  || name.includes('suppe'))     return '🍲';
    if (name.includes('taco')  || name.includes('wrap'))      return '🌮';
    if (name.includes('salad') || name.includes('salat'))     return '🥗';
    if (name.includes('rice')  || name.includes('bowl'))      return '🍚';
    if (name.includes('pizza'))                                return '🍕';
    if (name.includes('curry') || name.includes('dal'))       return '🍛';
    if (protein.includes('salmon') || protein.includes('fish')) return '🐟';
    if (protein.includes('chicken'))                           return '🍗';
    if (protein.includes('egg'))                               return '🥚';
    if (protein.includes('bean') || protein.includes('lentil')) return '🫘';
    if (tags.includes('vegetarian') || tags.includes('vegan')) return '🥦';
    return '🍽️';
}

/*
   Renders recipe cards into a container element.
   
   container  — the DOM element to render into
   results    — array of score objects from matchRecipes()
   planState  — the current meal plan state object (from PART 3)
*/
function renderRecipeCards(container, results, planState) {
    if (!results.length) {
        container.innerHTML = `
            <div class="recipes-empty">
                <p>No recipes found for those ingredients.</p>
                <p>Try adding more ingredients above.</p>
            </div>`;
        return;
    }

    container.innerHTML = results.map(result => {
        const r      = result.recipe;
        const inPlan = planState.has(r.id);
        const emoji  = getRecipeEmoji(r);

        // matched ingredient tags
        const matchTags = result.matchedNames
            .slice(0, 4) // max 4 tags to avoid overflow
            .map(name => `<span class="recipe-card__match-tag">${name}</span>`)
            .join('');

        // meta info
        const time     = r.time     ? `<span>⏱ ${r.time}</span>`     : '';
        const servings = r.servings ? `<span>👤 ${r.servings}</span>` : '';
        const leftover = r.leftover_lunch
            ? `<span>🥡 leftovers</span>`
            : '';

        return `
        <article class="recipe-card" data-id="${r.id}">
            <div class="recipe-card__emoji">${emoji}</div>
            <div class="recipe-card__body">
                <div class="recipe-card__source">${r.source_account || ''}</div>
                <h3 class="recipe-card__name">${r.name}</h3>
                <div class="recipe-card__meta">
                    ${time}${servings}${leftover}
                </div>
                <div class="recipe-card__matches">
                    ${matchTags}
                </div>
            </div>
            <button
                class="recipe-card__add ${inPlan ? 'recipe-card__add--in-plan' : ''}"
                data-id="${r.id}"
                aria-label="${inPlan ? 'Remove from plan' : 'Add to plan'}"
            >${inPlan ? '✓' : '+'}</button>
        </article>`;
    }).join('');

    // card click → show full recipe (coming later)
    container.querySelectorAll('.recipe-card').forEach(card => {
        card.addEventListener('click', e => {
            if (e.target.closest('.recipe-card__add')) return;
            showRecipeDetail(card.dataset.id);
        });
    });

    // add/remove from plan
    container.querySelectorAll('.recipe-card__add').forEach(btn => {
        btn.addEventListener('click', e => {
            e.stopPropagation();
            togglePlan(btn.dataset.id, planState, () => {
                // re-render cards to update button state
                renderRecipeCards(container, results, planState);
            });
        });
    });
}


/* ============================================================
   PART 3 — MEAL PLAN STATE
   
   The plan is a Set of recipe IDs.
   Stored in localStorage so it persists across page loads.
   
   Key: 'mealplan_ids'
   Value: JSON array of recipe ID strings
   ============================================================ */

/*
   Loads the plan from localStorage.
   Returns a Set of recipe ID strings.
*/
function loadPlan() {
    try {
        const saved = localStorage.getItem('mealplan_ids');
        return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
        return new Set();
    }
}

/*
   Saves the plan to localStorage.
*/
function savePlan(planState) {
    localStorage.setItem('mealplan_ids', JSON.stringify([...planState]));
}

/*
   Adds or removes a recipe from the plan.
   Calls onUpdate() after the change so the caller
   can re-render whatever needs updating.
*/
function togglePlan(recipeId, planState, onUpdate) {
    if (planState.has(recipeId)) {
        planState.delete(recipeId);
    } else {
        planState.add(recipeId);
    }
    savePlan(planState);
    if (onUpdate) onUpdate();
}


/* ============================================================
   PART 4 — RECIPE DETAIL
   
   Shows a full recipe in an overlay panel.
   Pulls data from RECIPES_FULL using the recipe ID.
   
   This is a placeholder for now — styling comes in the
   next step when we build the recipe detail view.
   ============================================================ */

function showRecipeDetail(recipeId) {
    const recipe = RECIPES_FULL[recipeId];
    if (!recipe) return;

    // dispatch a custom event — index.js and planner.js
    // can listen for this and render their own detail panel
    document.dispatchEvent(new CustomEvent('showRecipe', {
        detail: { recipe }
    }));
}