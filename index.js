/* ============================================================
   INDEX.JS — homepage logic
   
   What this file does:
   1. Handles the hamburger nav open/close
   2. Captures keystrokes to build a pantry ingredient list
   3. Renders ingredients inline in the h1 as a typographic list
   4. Shows/hides the scroll prompt once ingredients are added
   ============================================================ */


/* ============================================================
   PART 1 — NAV
   The hamburger button toggles the full-screen overlay menu.
   We also lock body scroll when the menu is open so the page
   doesn't scroll behind it.
   ============================================================ */

const burger  = document.getElementById('burger');
const overlay = document.getElementById('navOverlay');

burger.addEventListener('click', () => {
    burger.classList.toggle('open');   // triggers the × animation in layout.css
    overlay.classList.toggle('open');  // fades the overlay in/out
    
    // lock/unlock body scroll
    document.body.style.overflow = burger.classList.contains('open') ? 'hidden' : '';
});

// clicking any link in the overlay closes the menu
overlay.querySelectorAll('.nav__overlay-link').forEach(link => {
    link.addEventListener('click', () => {
        burger.classList.remove('open');
        overlay.classList.remove('open');
        document.body.style.overflow = '';
    });
});


/* ============================================================
   PART 2 — INGREDIENT CATEGORIES
   
   Used to assign a superscript label to each ingredient.
   When a user types "chicken" it becomes chicken(pr),
   "pasta" becomes pasta(gr), etc.
   
   getCategory() checks if any keyword in a category
   appears anywhere in the typed ingredient name.
   So "chickpeas" matches "chickpea", "black beans" matches "bean".
   ============================================================ */

const CATEGORIES = {
    pr: [   // protein
        'chicken', 'salmon', 'beef', 'tofu', 'halloumi', 'eggs', 'egg',
        'prawns', 'prawn', 'shrimp', 'lamb', 'sausage', 'chorizo', 'bacon',
        'tuna', 'mince', 'lentils', 'lentil', 'chickpeas', 'chickpea',
        'beans', 'bean', 'pork', 'turkey', 'fish', 'cod', 'pollock',
        'sardine', 'anchovy', 'paneer', 'quorn', 'tempeh', 'seitan',
        'meatballs', 'steak', 'entrecôte', 'sirloin', 'salsiccia',
        'scallop', 'mussel', 'crab', 'lobster', 'duck', 'venison',
    ],
    v: [    // vegetables & fruit
        'tomato', 'tomatoes', 'pepper', 'peppers', 'onion', 'courgette',
        'spinach', 'kale', 'broccoli', 'avocado', 'mango', 'cucumber',
        'carrot', 'carrots', 'cauliflower', 'mushroom', 'mushrooms',
        'garlic', 'leek', 'celery', 'fennel', 'aubergine', 'eggplant',
        'peas', 'edamame', 'sweetcorn', 'corn', 'cabbage', 'lettuce',
        'rocket', 'asparagus', 'beetroot', 'radish', 'parsnip',
        'sweet potato', 'potato', 'squash', 'pumpkin', 'apple', 'pear',
        'lemon', 'lime', 'orange', 'pineapple', 'berries', 'cherry',
        'pomegranate', 'spring onion', 'shallot', 'chilli', 'jalapeño',
        'pak choi', 'brussels', 'zucchini',
    ],
    gr: [   // grains & carbs
        'pasta', 'spaghetti', 'penne', 'fusilli', 'rigatoni', 'tagliatelle',
        'rice', 'couscous', 'gnocchi', 'bread', 'sourdough', 'noodles',
        'ramen', 'tortilla', 'wrap', 'pitta', 'pita', 'naan', 'flatbread',
        'oats', 'quinoa', 'spelt', 'farro', 'freekeh', 'bulgur', 'polenta',
        'barley', 'orzo', 'lasagne', 'tortellini', 'ravioli', 'baguette',
        'ciabatta', 'focaccia', 'crackers', 'breadcrumbs', 'flour',
    ],
    d: [    // dairy & fats
        'cheese', 'feta', 'cream', 'yoghurt', 'yogurt', 'butter',
        'parmesan', 'mozzarella', 'cheddar', 'brie', 'gorgonzola',
        'ricotta', 'mascarpone', 'crème fraîche', 'creme fraiche',
        'milk', 'coconut milk', 'coconut cream', 'double cream',
        'sour cream', 'cream cheese', 'cottage cheese', 'blue cheese',
        'goat cheese', 'labneh', 'ghee',
    ],
    h: [    // herbs, spices & aromatics
        'coriander', 'parsley', 'basil', 'mint', 'thyme', 'rosemary',
        'oregano', 'sage', 'tarragon', 'chives', 'dill', 'ginger',
        'turmeric', 'cumin', 'paprika', 'cinnamon', 'cardamom',
        'nutmeg', 'sumac', 'harissa', 'curry', 'garam masala',
        'chilli flakes', 'cayenne', 'saffron',
    ],
};

/*
   Loops through each category and checks if any of its keywords
   appear in the ingredient name the user typed.
   Returns the category key ('pr', 'v', 'gr', 'd', 'h') or null.
*/
function getCategory(name) {
    const n = name.toLowerCase();
    for (const [cat, keywords] of Object.entries(CATEGORIES)) {
        if (keywords.some(k => n.includes(k))) return cat;
    }
    return null; // uncategorised — no superscript shown
}


/* ============================================================
   PART 2B — INGREDIENT VALIDATION
   
   Checks whether the typed name matches anything in our
   CATEGORIES lists. If not, we reject it with a shake
   and a popup message rather than silently adding it.
   
   Note: this uses the same keyword matching as getCategory()
   — if a word appears in any category list, it's valid.
   We also accept uncategorised words for now (words not in
   any list get no superscript but are still allowed through).
   Change the logic here if you want stricter validation.
   ============================================================ */

// flatten all category keywords into one set for quick lookup
const ALL_KNOWN_INGREDIENTS = new Set(
    Object.values(CATEGORIES).flat()
);

function isKnownIngredient(name) {
    const n = name.toLowerCase().trim();
    // check if any known keyword appears in what was typed
    return [...ALL_KNOWN_INGREDIENTS].some(k => n.includes(k) || k.includes(n));
}

let popupTimeout = null; // track the auto-hide timer

function showUnknownPopup() {
    const popup = document.getElementById('unknownPopup');

    // shake the typed text
    typedText.classList.remove('shake'); // reset in case it's already shaking
    void typedText.offsetWidth;          // force reflow so animation restarts
    typedText.classList.add('shake');

    // show the popup
    popup.classList.add('visible');

    // remove shake class once animation finishes
    typedText.addEventListener('animationend', () => {
        typedText.classList.remove('shake');
    }, { once: true });

    // auto-hide popup after 2.5 seconds
    clearTimeout(popupTimeout);
    popupTimeout = setTimeout(() => {
        popup.classList.remove('visible');
    }, 2500);
}


/* ============================================================
   PART 2C — GRID CONFIGURATION
   
   5 columns × 3 rows = 15 cells, 13 images + 2 empty cells.
   
   SKIP_CELLS: array of cell indices (0-based, left to right,
   top to bottom) that will be left empty.
   Change these two numbers to move the empty slots around.
   
   TEXT ZONE: roughly columns 0-2, rows 0-1 (top-left area).
   Cells in this zone get z-index 0 (behind text).
   All others get z-index 2 (in front of text).
   ============================================================ */

const GRID_COLS  = 5;
const GRID_ROWS  = 3;

// all cells EXCEPT the ones you want populated
// populated: 0, 4, 5, 6, 9, 10, 12, 13, 14  (9 cells)
// but we only have 13 images — we'll use 9 of them
// empty: 1, 2, 3, 7, 8, 11
const SKIP_CELLS = [6, 7, 8];

// text lives top-left — cells 0, 1, 2, 5, 6 are in text zone
// of the populated ones: 0 and 5, 6 are in text zone → behind text
const TEXT_ZONE_CELLS = [0, 1, 2, 5, 6];

const HERO_IMAGES = [
    { file: 'agurk',     ingredient: 'cucumber'       },
    { file: 'chicken',   ingredient: 'chicken'         },
    { file: 'kikerter',  ingredient: 'chickpeas'       },
    { file: 'laks',      ingredient: 'salmon'          },
    { file: 'onion',       ingredient: 'onion'           },
    { file: 'minced',    ingredient: 'beef mince'      },
    { file: 'mutti',     ingredient: 'tinned tomatoes' },
    { file: 'polser',    ingredient: 'sausages'        },
    { file: 'potet',     ingredient: 'potato'          },
    { file: 'rice',      ingredient: 'rice'            },
    { file: 'salathode', ingredient: 'lettuce'         },
    { file: 'spaghetti', ingredient: 'pasta'           },
    { file: 'tomato',    ingredient: 'tomato'          },
];

const IMAGE_EXTENSIONS = {
    'kikerter':  'avif',
    'mutti':     'webp',
    'rice':      'webp',
};

function getImagePath(file) {
    const ext = IMAGE_EXTENSIONS[file] || 'png';
    return `assets/hero-imgs/${file}.${ext}`;
}


/* ============================================================
   PART 2D — BUILD HERO GRID
   
   Creates a CSS grid directly on the canvas div.
   Iterates through all 15 cells — skips SKIP_CELLS,
   places an empty div there instead.
   Each image cell knows its grid index so we can
   assign the correct z-index based on TEXT_ZONE_CELLS.
   ============================================================ */

function buildHeroCanvas() {
    const bg = document.getElementById('heroBg');

    const canvas = document.createElement('div');
    canvas.id        = 'heroCanvas';
    canvas.className = 'hero__canvas';
    bg.appendChild(canvas);

    const totalCells = GRID_COLS * GRID_ROWS; // 15
    let imageIndex   = 0;

    for (let cellIndex = 0; cellIndex < totalCells; cellIndex++) {

        const cell = document.createElement('div');
        cell.className = 'hero__grid-cell';

        if (SKIP_CELLS.includes(cellIndex)) {
            // empty cell — just a placeholder, no image
            cell.classList.add('hero__grid-cell--empty');
            canvas.appendChild(cell);
            continue;
        }

        // determine z-index based on whether this cell is in the text zone
        const isTextZone = TEXT_ZONE_CELLS.includes(cellIndex);
        cell.style.zIndex = isTextZone ? 0 : 2;

        // get the next image
        const item = HERO_IMAGES[imageIndex];
        imageIndex++;

        // add slight random rotation for editorial feel
        // small range so it's subtle, not chaotic
        const rotate = (Math.random() * 16) - 8; // -8deg to +8deg
        cell.style.setProperty('--cell-rotate', rotate + 'deg');

        const img     = document.createElement('img');
        img.src       = getImagePath(item.file);
        img.alt       = item.ingredient;
        img.className = 'hero__img';
        img.draggable = false;

        // click adds to pantry
        cell.addEventListener('click', () => {
            addIngredient(item.ingredient);
        });

        cell.appendChild(img);
        canvas.appendChild(cell);
    }
}


/* ============================================================
   PART 2E — PARALLAX
   
   How it works:
   
   1. MOUSE MAPPING
      Mouse position is mapped directly to canvas travel range.
      Centre of viewport = canvas at rest (0, 0).
      Edge of viewport = canvas at maximum travel (TRAVEL_X/Y).
   
   2. EDGE ACCELERATION
      The viewport is divided into two zones:
      - Inner zone (centre): moves at base speed (1×)
      - Edge zone (outer EDGE_ZONE fraction): accelerates up
        to EDGE_MULTIPLIER× so far grid corners are reachable
      
      EDGE_ZONE = 0.35 means the outer 35% of the screen
      is the acceleration zone.
   
   3. SMOOTH FOLLOWING
      Canvas doesn't snap to target — it lerps (smoothly
      interpolates) toward it each frame via requestAnimationFrame.
      lerpFactor controls responsiveness:
        0.04 = very smooth/floaty
        0.08 = snappy but still smooth
   
   4. IDLE DECELERATION
      If mouse stops moving for IDLE_THRESHOLD ms, canvas
      decelerates to a full stop over STOP_DURATION ms
      using a cubic ease-out bezier curve.
   
   ============================================================
   
   TUNING GUIDE:
   
   Can't reach far grid edges?
   → Increase TRAVEL_X/Y and canvas size (index.css) together
   
   Acceleration kicks in too late (near edge only)?
   → Increase EDGE_ZONE toward 0.5 or higher
   
   Centre feels too static / slow?
   → Increase PARALLAX_SPEED
   
   Edge feels too sudden / jumpy?
   → Decrease EDGE_MULTIPLIER or increase EDGE_POWER
   
   Canvas feels laggy behind mouse?
   → Increase lerpFactor (e.g. 0.1)
   
   Canvas feels too snappy / not smooth enough?
   → Decrease lerpFactor (e.g. 0.04)
   
   Deceleration stops too quickly?
   → Increase STOP_DURATION
   
   Mouse needs to be still longer before stopping?
   → Increase IDLE_THRESHOLD
   ============================================================ */

/* -- Constants -- */

const PARALLAX_SPEED   = 0.03;  // base speed multiplier
const TRAVEL_X         = 14;    // vw — max canvas travel left/right from centre
const TRAVEL_Y         = 22;    // vh — max canvas travel up/down from centre
const EDGE_ZONE        = 0.35;  // fraction of viewport where acceleration begins
const EDGE_POWER       = 2;     // acceleration curve (1=linear, 2=quad, 3=cubic)
const EDGE_MULTIPLIER  = 5;     // how much faster the edge zone is vs centre
const IDLE_THRESHOLD   = 800;   // ms of stillness before deceleration starts
const STOP_DURATION    = 1500;  // ms for the full deceleration-to-stop
const LERP_FACTOR      = 0.06;  // canvas responsiveness (lower = floatier)


/* -- Easing function -- */

/*
   Cubic ease-out: starts fast, slows to a stop.
   Used for the idle deceleration phase.
   t = progress 0 → 1, returns eased value 0 → 1.
*/
function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}


/* -- Edge speed calculation -- */

/*
   Takes the absolute normalised mouse offset (0 = centre, 1 = edge).
   Returns a speed multiplier:
   - Inside the inner zone: flat 1×
   - Inside the edge zone: ramps from 1× up to EDGE_MULTIPLIER×
   
   This ensures that moving the mouse to the far edges of the
   screen actually drives the canvas to its full travel extent.
*/
function edgeSpeed(normalisedAbs) {
    const innerZone = 1 - EDGE_ZONE;

    if (normalisedAbs < innerZone) {
        // centre zone — no boost
        return 1;
    }

    // edge zone — how far into it are we? (0 = just entered, 1 = at edge)
    const edgeProgress = (normalisedAbs - innerZone) / EDGE_ZONE;

    // apply curve then scale to multiplier range
    const curved = Math.pow(edgeProgress, EDGE_POWER);
    return 1 + (EDGE_MULTIPLIER - 1) * curved;
}


/* -- Main parallax function -- */

function initParallax() {
    const canvas = document.getElementById('heroCanvas');

    // remove any CSS transition — rAF handles all movement
    canvas.style.transition = 'none';

    // current rendered position of the canvas (vw/vh)
    let currentX = 0;
    let currentY = 0;

    // where the canvas is trying to get to (driven by mouse)
    let targetX = 0;
    let targetY = 0;

    // idle / deceleration state
    let lastMoveTime    = 0;
    let isDecelerating  = false;
    let decelerateStart = null;
    let decelerateFromX = 0;
    let decelerateFromY = 0;


    /* -- Mouse move handler -- */

    document.addEventListener('mousemove', (e) => {

        // normalised offset: -1 = left/top edge, 0 = centre, +1 = right/bottom edge
        const offsetX = (e.clientX / window.innerWidth  - 0.5) * 2;
        const offsetY = (e.clientY / window.innerHeight - 0.5) * 2;

        // get speed multiplier for each axis based on edge proximity
        const speedX = edgeSpeed(Math.abs(offsetX));
        const speedY = edgeSpeed(Math.abs(offsetY));

        /*
           Map mouse position → canvas target position.
           
           At centre (offsetX = 0): target = 0 (canvas centred)
           At full edge (offsetX = ±1): target = ±TRAVEL_X
           
           Negative sign: mouse right → canvas moves left
           (revealing the right side of the oversized grid)
           
           The * 15 multiplier works with PARALLAX_SPEED to
           reach TRAVEL_X at the edge zone boundary.
           Adjust PARALLAX_SPEED if overall reach feels off.
        */
        targetX = -(offsetX * TRAVEL_X * speedX * PARALLAX_SPEED * 15);
        targetY = -(offsetY * TRAVEL_Y * speedY * PARALLAX_SPEED * 15);

        // clamp to maximum travel range
        targetX = Math.max(-TRAVEL_X, Math.min(TRAVEL_X, targetX));
        targetY = Math.max(-TRAVEL_Y, Math.min(TRAVEL_Y, targetY));

        // record movement time and cancel any active deceleration
        lastMoveTime    = performance.now();
        isDecelerating  = false;
        decelerateStart = null;
    });


    /* -- Animation loop -- */

    /*
       Runs every frame. Handles two phases:
       
       ACTIVE phase (mouse moving or recently moved):
         Lerp currentX/Y toward targetX/Y each frame.
         Creates smooth following behaviour.
       
       DECELERATION phase (mouse idle > IDLE_THRESHOLD):
         Ease from the position when idle started → targetX/Y
         over STOP_DURATION ms using cubic ease-out.
         Once complete, canvas locks to target and stops.
    */
    function tick(now) {

        const timeSinceMove = now - lastMoveTime;

        // check if we should start decelerating
        if (!isDecelerating && lastMoveTime > 0 && timeSinceMove > IDLE_THRESHOLD) {
            isDecelerating  = true;
            decelerateStart = now;
            decelerateFromX = currentX;
            decelerateFromY = currentY;
        }

        if (isDecelerating && decelerateStart !== null) {

            // deceleration phase — ease toward target over STOP_DURATION
            const elapsed  = now - decelerateStart;
            const progress = Math.min(elapsed / STOP_DURATION, 1); // 0 → 1
            const eased    = easeOutCubic(progress);

            currentX = decelerateFromX + (targetX - decelerateFromX) * eased;
            currentY = decelerateFromY + (targetY - decelerateFromY) * eased;

            if (progress >= 1) {
                // fully stopped — lock position and exit deceleration
                currentX       = targetX;
                currentY       = targetY;
                isDecelerating = false;
            }

        } else {

            // active phase — smooth lerp toward target each frame
            currentX += (targetX - currentX) * LERP_FACTOR;
            currentY += (targetY - currentY) * LERP_FACTOR;
        }

        // apply position to canvas
        // translate(-50%, -50%) keeps it centred, then we add our offset
        canvas.style.transform =
            `translate(calc(-50% + ${currentX}vw), calc(-50% + ${currentY}vh))`;

        // keep the loop running every frame
        requestAnimationFrame(tick);
    }

    // start the loop
    requestAnimationFrame(tick);
}


/* -- Initialise -- */

buildHeroCanvas();
initParallax();
initScrollExit(); // must be after buildHeroCanvas so canvas exists

/* ============================================================
   PART 2F — SCROLL EXIT ANIMATION
   
   As the user scrolls down toward the recipes section,
   each grid cell animates out toward its nearest viewport edge.
   
   Exit direction is determined by grid position:
   - Column 0           → exit LEFT
   - Column 4           → exit RIGHT  
   - Top row (row 0)    → exit UP
   - Bottom row (row 2) → exit DOWN
   - Middle row (row 1) → left col exits left, right col exits right,
                          middle cols split up/down by column
   
   SCROLL_EXIT_START: how far down the page (0-1) before exit begins
   SCROLL_EXIT_END:   scroll progress at which cells are fully gone
   
   Both are fractions of the hero height.
   ============================================================ */

const SCROLL_EXIT_START = 0.15; // exit begins when 15% scrolled
const SCROLL_EXIT_END   = 0.8;  // fully gone at 80% scrolled
const EXIT_DISTANCE     = 110;  // vw/vh units to travel — enough to clear viewport

/*
   Determines exit direction for a cell based on its
   column and row position in the grid.
   Returns { axis: 'x'|'y', direction: 1|-1 }
   direction 1  = right or down
   direction -1 = left or up
*/
function getExitDirection(col, row) {
    // hard left and right columns always exit sideways
    if (col === 0) return { axis: 'x', direction: -1 }; // LEFT
    if (col === GRID_COLS - 1) return { axis: 'x', direction:  1 }; // RIGHT

    // top row exits upward
    if (row === 0) return { axis: 'y', direction: -1 }; // UP

    // bottom row exits downward
    if (row === GRID_ROWS - 1) return { axis: 'y', direction: 1 }; // DOWN

    // middle rows — split by column position
    // left-leaning columns go up, right-leaning go down
    const mid = Math.floor(GRID_COLS / 2);
    if (col < mid)  return { axis: 'y', direction: -1 }; // UP
    if (col > mid)  return { axis: 'y', direction:  1 }; // DOWN
    return { axis: 'y', direction: -1 }; // dead centre goes up
}

function initScrollExit() {
    const canvas = document.getElementById('heroCanvas');
    const hero   = document.getElementById('hero');

    // build a map of each cell → its exit direction
    // we store this once so we don't recalculate every scroll event
    const cellData = [];
    const cells    = canvas.querySelectorAll('.hero__grid-cell:not(.hero__grid-cell--empty)');

    cells.forEach((cell, index) => {
        // figure out which grid position this cell occupies
        // cells are in DOM order, skipping empty ones complicates this
        // so we use the cell's position in the full grid array
        const allCells = canvas.querySelectorAll('.hero__grid-cell');
        let gridIndex  = 0;
        allCells.forEach((c, i) => { if (c === cell) gridIndex = i; });

        const col = gridIndex % GRID_COLS;
        const row = Math.floor(gridIndex / GRID_COLS);
        const dir = getExitDirection(col, row);

        cellData.push({ cell, dir });
    });

    // scroll handler
    window.addEventListener('scroll', () => {
    const heroHeight = hero.offsetHeight;
    const scrollY    = window.scrollY;
    const rawProgress = scrollY / heroHeight;
    const progress = Math.max(0, Math.min(1,
        (rawProgress - SCROLL_EXIT_START) /
        (SCROLL_EXIT_END - SCROLL_EXIT_START)
    ));

    // fade out canvas
    canvas.style.opacity = 1 - (progress*0.8);

    // fade out scroll prompt at the same rate
    const scrollPromptEl = document.getElementById('scrollPrompt');
    if (scrollPromptEl) {
        scrollPromptEl.style.opacity = 1 - (progress*20);
    }

    cellData.forEach(({ cell, dir }) => {
        const travel = progress * EXIT_DISTANCE;
        if (dir.axis === 'x') {
            cell.style.transform =
                `translateX(${dir.direction * travel}vw) rotate(var(--cell-rotate, 0deg))`;
        } else {
            cell.style.transform =
                `translateY(${dir.direction * travel}vh) rotate(var(--cell-rotate, 0deg))`;
        }
    });
}, { passive: true });
    window.addEventListener('scroll', () => {
    const heroHeight = hero.offsetHeight;
    const scrollY    = window.scrollY;
    const rawProgress = scrollY / heroHeight;
    const progress = Math.max(0, Math.min(1,
        (rawProgress - SCROLL_EXIT_START) /
        (SCROLL_EXIT_END - SCROLL_EXIT_START)
    ));

    // DEBUG — remove once working
    console.log({
        scrollY,
        heroHeight,
        rawProgress: rawProgress.toFixed(3),
        progress: progress.toFixed(3),
        cellDataLength: cellData.length,
    });

    // ... rest of handler
}, { passive: true });
}
/* ============================================================
   PART 3 — STATE
   
   These are the variables that track what's happening at any
   given moment.
   
   pantry      — the list of confirmed ingredients, each stored
                 as { name: string, el: HTMLElement }
                 el gets set when renderIngredients() creates
                 the DOM element for it
                 
   typed       — the current in-progress text the user is typing
                 before they hit Enter to confirm it
                 
   selectedIdx — which pantry item is currently "selected"
                 (shown in upright/regular style instead of italic)
                 null means we're in typing mode, not selection mode
   ============================================================ */

const typedText     = document.getElementById('typedText');
const inputWrap     = document.getElementById('inputWrap');
const scrollPrompt  = document.getElementById('scrollPrompt');
const promptIngreds = document.getElementById('promptIngredients');

let pantry      = [];   // array of { name, el }
let typed       = '';   // in-progress text
let selectedIdx = null; // index of selected ingredient, or null


/* ============================================================
   PART 4 — RENDER
   
   renderIngredients() is the single function responsible for
   drawing the ingredient list in the DOM. It always:
   1. Clears any existing ingredient elements from the DOM
   2. Loops through pantry[] and creates a fresh span for each
   3. Adds a ' / ' divider span after each ingredient
   4. Inserts everything before the typed text + cursor
   
   We re-render from scratch each time rather than doing
   surgical updates — simpler and reliable for a small list.
   ============================================================ */

function renderIngredients() {
    // remove all previously rendered ingredient spans and dividers
    // (we leave typedText and the cursor in place)
    inputWrap.querySelectorAll('.ingredient-item, .ingredient-divider').forEach(el => el.remove());

    pantry.forEach(({ name }, i) => {

        // check if this ingredient has a known category
        const cat = getCategory(name);

        // build the superscript — e.g. (pr), (v), (gr)
        // only added if we know the category
        const sup = cat
            ? `<span class="ingredient-item__cat">(${cat})</span>`
            : '';

        // create the ingredient span
        const span = document.createElement('span');

        // add 'selected' class if this is the currently selected ingredient
        // selected = shown in upright/regular style instead of italic
        span.className = 'ingredient-item' + (selectedIdx === i ? ' selected' : '');
        span.dataset.index = i;
        span.innerHTML = `${name}${sup}`;

        // clicking an ingredient directly deletes it
        span.addEventListener('click', () => {
            // set selectedIdx so deleteSelected() knows which one
            selectedIdx = i;
            deleteSelected();
        });

        // insert this ingredient span before the typedText span
        inputWrap.insertBefore(span, typedText);

        // add the ' / ' divider after each ingredient
        const divider = document.createElement('span');
        divider.className = 'ingredient-divider';
        divider.textContent = ' / ';
        inputWrap.insertBefore(divider, typedText);

        // store the DOM element back onto the pantry object
        // so other functions can reference it if needed
        pantry[i].el = span;
    });

    // always update the scroll prompt after re-rendering
    updateScrollPrompt();
}


/* ============================================================
   PART 5 — SCROLL PROMPT
   
   The scroll prompt sits at the bottom of the hero and tells
   the user what ingredients they've added and to scroll down.
   It's hidden by default and fades in once pantry has ≥1 item.
   The ingredient names update live as the pantry changes.
   ============================================================ */

function updateScrollPrompt() {
    if (!pantry.length) {
        // no ingredients yet — hide the prompt
        scrollPrompt.classList.remove('visible');
        return;
    }

    // at least one ingredient — show the prompt
    scrollPrompt.classList.add('visible');

    // build a readable ingredient list for the prompt text
    // e.g. "chicken", "chicken and pasta", "chicken, pasta and salmon"
    const names = pantry.map(p => p.name);

    if (names.length === 1) {
        promptIngreds.textContent = names[0];
    } else {
        const last = names[names.length - 1];
        const rest = names.slice(0, -1).join(', ');
        promptIngreds.textContent = `${rest} and ${last}`;
    }
}


/* ============================================================
   PART 6 — ADD INGREDIENT
   
   Called when the user hits Enter with typed text.
   Validates, pushes to pantry[], then re-renders.
   Rejects unknown ingredients with a shake and popup.
   ============================================================ */

function addIngredient(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (pantry.some(p => p.name === trimmed)) return;
    if (!isKnownIngredient(trimmed)) {
        showUnknownPopup();
        return;
    }
    pantry.push({ name: trimmed, el: null });
    selectedIdx = null;
    typed = '';
    typedText.textContent = '';
    renderIngredients();
    onPantryChanged(); // ← add this line
}


/* ============================================================
   PART 7 — DELETE SELECTED
   
   Removes the currently selected ingredient from pantry[].
   After deleting, adjusts selectedIdx so we don't point
   to an index that no longer exists.
   If the pantry is now empty, selectedIdx becomes null.
   If there are still items, we move to the previous one.
   ============================================================ */

function deleteSelected() {
    if (selectedIdx === null) return;
    pantry.splice(selectedIdx, 1);
    if (!pantry.length) {
        selectedIdx = null;
    } else {
        selectedIdx = Math.max(0, selectedIdx - 1);
    }
    renderIngredients();
    onPantryChanged(); // ← add this line
}


/* ============================================================
   PART 8 — KEYBOARD HANDLER
   
   All typing happens through this single keydown listener.
   The page acts like a text editor — you don't click an input,
   you just start typing anywhere on the page.
   
   Key behaviours:
   
   ArrowLeft  — move selection one ingredient to the left
                if nothing selected, selects the last ingredient
                if there's typed text, clears it first
                
   ArrowRight — move selection one ingredient to the right
                if on the last ingredient, deselects (back to typing)
                
   Backspace  — if an ingredient is selected: delete it entirely
                if typing: delete the last character
                if nothing typed and nothing selected: select+delete last
                
   Enter      — if selected: deselect (go back to typing mode)
                if typing: confirm the ingredient and add it
                
   Escape     — deselect, go back to typing mode
   
   Any other single character — append to typed text
                                (deselects first if something was selected)
   ============================================================ */

document.addEventListener('keydown', (e) => {

    // don't capture keys if the nav overlay is open
    if (overlay.classList.contains('open')) return;

    // don't capture keys if the user is focused on an actual input element
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;


    /* -- Arrow keys: navigate between ingredients -- */
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault(); // stop browser default (e.g. scrolling)

        if (!pantry.length) return; // nothing to navigate

        if (e.key === 'ArrowLeft') {
            if (selectedIdx === null) {
                // select the last ingredient
                selectedIdx = pantry.length - 1;
            } else {
                selectedIdx = Math.max(0, selectedIdx - 1);
            }
        } else {
            // ArrowRight
            if (selectedIdx === null) return;

            if (selectedIdx === pantry.length - 1) {
                selectedIdx = null;
            } else {
                selectedIdx = selectedIdx + 1;
            }
        }

        renderIngredients();
        return;
    }


    /* -- Backspace: delete -- */
    if (e.key === 'Backspace') {
        e.preventDefault();

        if (selectedIdx !== null) {
            // an ingredient is selected — delete the whole thing
            deleteSelected();

        } else if (typed.length) {
            // we're typing — delete the last character
            typed = typed.slice(0, -1);
            typedText.textContent = typed;

        } else if (pantry.length) {
            // nothing typed, nothing selected, but there are ingredients —
            // select the last one and immediately delete it
            selectedIdx = pantry.length - 1;
            deleteSelected();
        }

        return;
    }


    /* -- Enter: confirm ingredient -- */
    if (e.key === 'Enter') {
        e.preventDefault();

        if (typed.trim()) {
            // in typing mode with text — confirm the ingredient
            addIngredient(typed);
        }
        // if something is selected, do nothing on Enter —
        // backspace or click are the delete actions
        return;
    }


    /* -- Escape: always go back to typing mode -- */
    if (e.key === 'Escape') {
        selectedIdx = null;
        renderIngredients();
        return;
    }


    /* -- Any printable character: add to typed text -- */
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();

        if (selectedIdx !== null) {
            // something was selected — deselect first, then start typing
            selectedIdx = null;
            renderIngredients();
        }

        typed += e.key;
        typedText.textContent = typed;
    }

});

/* ============================================================
   PART 9 — RECIPE RESULTS
   
   The recipes section is completely hidden and the page
   is unscrollable until the user adds at least one ingredient.
   
   When the first ingredient is added:
   1. Body scroll is unlocked
   2. Recipes section fades in
   3. Results are rendered based on pantry contents
   
   Results update every time the pantry changes.
   ============================================================ */

const planState = loadPlan();

/* lock scroll on page load — no ingredients yet */
document.body.classList.add('pantry-empty');

function revealRecipesSection() {
    const section = document.getElementById('recipesSection');
    if (!section) return;

    // unlock scroll
    document.body.classList.remove('pantry-empty');

    // show section
    section.classList.add('visible');
    // display:none → display:block doesn't animate, so we
    // trigger opacity after a tiny delay
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            section.style.opacity = '1';
        });
    });
}

function hideRecipesSection() {
    const section = document.getElementById('recipesSection');
    if (!section) return;
    document.body.classList.add('pantry-empty');
    section.classList.remove('visible');
}

function updateRecipeResults() {
    const grid    = document.getElementById('recipesGrid');
    const heading = document.getElementById('recipesHeading');
    if (!grid) return;

    // build colour-coded ingredient spans
    const ingredientSpans = pantry.map(p => {
        const cat = getCategory(p.name) || 'null';
        return `<span class="heading-ingredient heading-ingredient--${cat}">${p.name}</span>`;
    });

    // join with commas except last which gets 'and'
    let ingredientHtml = '';
    if (ingredientSpans.length === 1) {
        ingredientHtml = ingredientSpans[0];
    } else {
        const last = ingredientSpans[ingredientSpans.length - 1];
        const rest = ingredientSpans.slice(0, -1).join(', ');
        ingredientHtml = `${rest} and ${last}`;
    }

    heading.innerHTML = `
        showing some recipes including ${ingredientHtml}
        <span class="recipes-section__heading-suffix">
            — pick a base recipe to set your week
        </span>`;

    // run match and render
    const results = matchRecipes(pantry);
    renderRecipeCards(grid, results, planState);
}

/*
   Called every time the pantry changes.
   Decides whether to show or hide the recipes section
   and triggers a results update.
*/
function onPantryChanged() {
    if (pantry.length > 0) {
        revealRecipesSection();
        updateRecipeResults();
    } else {
        hideRecipesSection();
    }
}