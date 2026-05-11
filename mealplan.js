/* ============================================================
   MEALPLAN.JS — recipe matching and meal plan logic
   ============================================================ */


/* ============================================================
   PART 1 — INGREDIENT MATCHING
   ============================================================ */

function ingredientMatches(pantryName, recipeIngredients) {
    if (!recipeIngredients || !recipeIngredients.length) return false;

    const p = pantryName.toLowerCase().trim();

    // prevent "tomato" matching "tinned tomatoes" and vice versa
    const isFreshTomato  = p === 'tomato' || p === 'tomatoes';
    const isTinnedTomato = p.includes('tinned') || p.includes('canned');

    return recipeIngredients.some(ri => {
        const r = (ri || '').toLowerCase();

        // if pantry has fresh tomato, don't match tinned tomato recipes
        if (isFreshTomato && (r.includes('tinned') || r.includes('canned'))) return false;

        // if pantry has tinned tomato, don't match fresh tomato recipes
        if (isTinnedTomato && !r.includes('tinned') && !r.includes('canned') && r.includes('tomato')) return false;

        return r.includes(p) || p.includes(r.split(' ')[0]);
    });
}

const SCORE_PROTEIN = 10;
const SCORE_VEG     = 3;
const SCORE_GRAIN   = 1;

function scoreRecipe(recipe, pantry) {
    const proteins = pantry.filter(p => getCategory(p.name) === 'pr');
    const vegs     = pantry.filter(p => getCategory(p.name) === 'v');
    const grains   = pantry.filter(p => getCategory(p.name) === 'gr');

    const proteinMatches = proteins.filter(p =>
        ingredientMatches(p.name, recipe.protein) ||
        ingredientMatches(p.name, recipe.alternative_proteins)
    );

    // if proteins are selected, recipe must match at least one
    if (proteins.length > 0 && proteinMatches.length === 0) return null;

    const vegMatches   = vegs.filter(p =>
        ingredientMatches(p.name, recipe.vegetables)
    );
    const grainMatches = grains.filter(p =>
        ingredientMatches(p.name, recipe.grains_and_carbs)
    );

    const score =
        (proteinMatches.length * SCORE_PROTEIN) +
        (vegMatches.length     * SCORE_VEG)     +
        (grainMatches.length   * SCORE_GRAIN);

    // if no proteins selected but veg/grain selected,
    // still require at least one match to show recipe
    if (proteins.length === 0 && score === 0) return null;

    const matchedNames = [
        ...proteinMatches.map(p => p.name),
        ...vegMatches.map(p => p.name),
        ...grainMatches.map(p => p.name),
    ];

    return { recipe, score, matchedNames };
}

function matchRecipes(pantry) {
    if (!pantry || !pantry.length) return [];

    return RECIPES_INDEX
        .map(recipe => scoreRecipe(recipe, pantry))
        .filter(result => result !== null)
        .filter(result => result.score > 0)
        .sort((a, b) => b.score - a.score);
}


/* ============================================================
   PART 2 — RECIPE CARD RENDERING
   ============================================================ */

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

        const matchTags = result.matchedNames
            .slice(0, 4)
            .map(name => `<span class="recipe-card__match-tag">${name}</span>`)
            .join('');

        const time     = r.time     ? `<span>⏱ ${r.time}</span>`     : '';
        const servings = r.servings ? `<span>👤 ${r.servings}</span>` : '';
        const leftover = r.leftover_lunch ? `<span>🥡 leftovers</span>` : '';

        return `
        <article class="recipe-card" data-id="${r.id}">
            <div class="recipe-card__emoji">${emoji}</div>
            <div class="recipe-card__body">
                <div class="recipe-card__source">${r.source_account || ''}</div>
                <h3 class="recipe-card__name">${r.name}</h3>
                <div class="recipe-card__meta">${time}${servings}${leftover}</div>
                <div class="recipe-card__matches">${matchTags}</div>
            </div>
            <button
                class="recipe-card__add ${inPlan ? 'recipe-card__add--in-plan' : ''}"
                data-id="${r.id}"
                aria-label="${inPlan ? 'Remove from plan' : 'Add to plan'}"
            >${inPlan ? '✓' : '+'}</button>
        </article>`;
    }).join('');

    // card click → show full recipe
    container.querySelectorAll('.recipe-card').forEach(card => {
        card.addEventListener('click', e => {
            if (e.target.closest('.recipe-card__add')) return;
            showRecipeDetail(card.dataset.id);
        });
    });

    // add/remove from plan buttons
    container.querySelectorAll('.recipe-card__add').forEach(btn => {
        btn.addEventListener('click', e => {
            e.stopPropagation();
            togglePlan(btn.dataset.id, planState, () => {
                renderRecipeCards(container, results, planState);
            });
        });
    });
}


/* ============================================================
   PART 3 — MEAL PLAN STATE
   Persisted in localStorage so it survives page refreshes.
   ============================================================ */

function loadPlan() {
    try {
        const saved = localStorage.getItem('mealplan_ids');
        return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
        return new Set();
    }
}

function savePlan(planState) {
    localStorage.setItem('mealplan_ids', JSON.stringify([...planState]));
}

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
   Fires a custom event — index.js listens and renders detail.
   ============================================================ */

function showRecipeDetail(recipeId) {
    const recipe = RECIPES_FULL[recipeId];
    if (!recipe) return;
    document.dispatchEvent(new CustomEvent('showRecipe', {
        detail: { recipe }
    }));
}