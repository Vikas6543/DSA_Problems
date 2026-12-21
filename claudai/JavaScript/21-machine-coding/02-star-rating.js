/**
 * ==========================================================================
 * Machine Coding | Q02: Star Rating (hover & click)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a reusable star rating widget:
 *      - N stars (default 5)
 *      - hovering star k highlights stars 1..k (preview)
 *      - clicking star k sets the rating to k
 *      - leaving the widget restores the highlight to the saved rating
 *      - clicking the current rating again clears it (optional, ask!)
 *      - onChange(rating) callback; multiple widgets on one page
 *
 *    Examples (5 stars):
 *      rating 3, no hover       -> ★★★☆☆
 *      rating 3, hover star 5   -> ★★★★★  (preview)
 *      mouse leaves             -> ★★★☆☆
 *      click 3 again            -> ☆☆☆☆☆  (rating 0, if "toggle off" is on)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * How many stars? Configurable?  * Half stars?  * Read-only mode?
 *        * Click same star = clear?  * Keyboard support?  * Show text "3/5"?
 *    - COMPONENT / STATE DESIGN:
 *        state = { rating: number, hover: number (0 = not hovering), max }
 *        DERIVED: displayValue = hover || rating;
 *                 star i (1-based) is filled if i <= displayValue
 *        events: mouseover(i) -> hover = i; mouseleave -> hover = 0;
 *                click(i) -> rating = i (or 0 if toggling off)
 *    - Thinking about a solution: Approach 1 = loop over star elements and
 *      add classes in each handler. Approach 2 = pure state + one
 *      getStarStates(state) function + render; event delegation on the
 *      container using data-index.
 *    - Edge cases: rating outside 0..max (clamp), max = 0, multiple
 *      instances (no globals!), touch devices (no hover), keyboard users.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>.star{font-size:32px;cursor:pointer;color:#ccc;background:none;border:0}
 *           .star.filled{color:gold}</style>
 *    <div id="rating-1"></div>
 *    <div id="rating-2"></div>
 *    <script src="02-star-rating.js"></script>
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (simplest working version)
// ==========================================================================
/*
 * Logic: keep `rating` in a closure. A helper fill(k) marks stars 1..k.
 * mouseover star i -> fill(i); mouseleave -> fill(rating); click -> rating
 * = i; fill(i).
 *
 * The pure core is fillPattern(k, max) -> [true, true, false, ...] which we
 * can test; the DOM part just applies it to elements.
 *
 * Dry run (max 5, rating 2):
 *   | event        | fill(k) | pattern        |
 *   | hover 4      | 4       | T T T T F      |
 *   | leave        | 2       | T T F F F      |
 *   | click 5      | 5       | T T T T T      |
 *
 * Limitations: a listener on EVERY star (N listeners per widget), logic
 * spread across handlers, no keyboard support.
 *
 * Time: O(max) per event (re-paint every star). Space: O(max).
 */
function fillPattern(k, max) {
  return Array.from({ length: max }, (_, i) => i < k);
}

function mountStarRatingSimple(container, max = 5, onChange = () => {}) {
  let rating = 0;
  const stars = [];
  const fill = (k) => fillPattern(k, max).forEach((on, i) => stars[i].classList.toggle('filled', on));
  for (let i = 1; i <= max; i++) {
    const star = document.createElement('span');
    star.className = 'star';
    star.textContent = '★';
    star.addEventListener('mouseover', () => fill(i));
    star.addEventListener('click', () => { rating = i; fill(i); onChange(rating); });
    stars.push(star);
    container.appendChild(star);
  }
  container.addEventListener('mouseleave', () => fill(rating));
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (state-driven + delegation + keyboard)
// ==========================================================================
/*
 * Why better: all behaviour lives in pure transition functions; rendering is
 * a function of state; ONE listener per event type on the container
 * (delegation via data-index); keyboard + ARIA built in; any number of
 * independent instances (state per instance, no globals).
 *
 * Transitions (pure):
 *   hoverStar(s, i)  -> { ...s, hover: i }
 *   leave(s)         -> { ...s, hover: 0 }
 *   clickStar(s, i)  -> { ...s, rating: allowClear && i === s.rating ? 0 : i }
 *   keyDown(s, key)  -> ArrowRight/Up +1, ArrowLeft/Down -1, Home 0, End max
 *   (all clamped to 0..max)
 *
 * Dry run (max 5, allowClear true):
 *   | action          | rating | hover | display |
 *   | click 3         | 3      | 0     | 3       |
 *   | hover 5         | 3      | 5     | 5       |
 *   | leave           | 3      | 0     | 3       |
 *   | key ArrowRight  | 4      | 0     | 4       |
 *   | click 4         | 0      | 0     | 0       |  (toggle off)
 *
 * Time: O(max) per render. Space: O(max) for the rendered stars.
 * WHY: hover is a TEMPORARY overlay on top of rating — modelling it as a
 * separate state field (display = hover || rating) removes all the
 * "restore on leave" bugs.
 */
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function createRatingState(max = 5, rating = 0, allowClear = true) {
  return { max, rating: clamp(rating, 0, max), hover: 0, allowClear };
}
const hoverStar = (s, i) => ({ ...s, hover: clamp(i, 0, s.max) });
const leaveStars = (s) => ({ ...s, hover: 0 });
const clickStar = (s, i) => {
  const v = clamp(i, 0, s.max);
  return { ...s, hover: 0, rating: s.allowClear && v === s.rating ? 0 : v };
};
function keyDownRating(s, key) {
  const map = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  if (key in map) return { ...s, rating: clamp(s.rating + map[key], 0, s.max) };
  if (key === 'Home') return { ...s, rating: 0 };
  if (key === 'End') return { ...s, rating: s.max };
  return s;
}
const displayValue = (s) => s.hover || s.rating;

function renderStars(s) {
  const shown = displayValue(s);
  let html = `<div class="stars" role="slider" tabindex="0" aria-label="Rating" aria-valuemin="0" ` +
    `aria-valuemax="${s.max}" aria-valuenow="${s.rating}" aria-valuetext="${s.rating} of ${s.max} stars">`;
  for (let i = 1; i <= s.max; i++) {
    html += `<button type="button" tabindex="-1" class="star${i <= shown ? ' filled' : ''}" data-index="${i}" aria-label="${i} star${i > 1 ? 's' : ''}">★</button>`;
  }
  return html + '</div>';
}

function mountStarRating(container, { max = 5, rating = 0, allowClear = true, onChange = () => {} } = {}) {
  let state = createRatingState(max, rating, allowClear);
  const set = (next) => {
    const changed = next.rating !== state.rating;
    state = next;
    container.innerHTML = renderStars(state);
    if (changed) onChange(state.rating);
  };
  const indexOf = (e) => Number(e.target.closest('[data-index]')?.dataset.index || 0);
  container.addEventListener('mouseover', (e) => { const i = indexOf(e); if (i && i !== state.hover) set(hoverStar(state, i)); });
  container.addEventListener('mouseleave', () => set(leaveStars(state)));
  container.addEventListener('click', (e) => { const i = indexOf(e); if (i) set(clickStar(state, i)); });
  container.addEventListener('keydown', (e) => {
    const next = keyDownRating(state, e.key);
    if (next !== state) { e.preventDefault(); set(next); container.querySelector('.stars').focus(); }
  });
  set(state);
  return { getRating: () => state.rating };
}

if (typeof document !== 'undefined' && document.getElementById('rating-1')) {
  mountStarRating(document.getElementById('rating-1'), { rating: 3, onChange: (r) => console.log('rating 1 ->', r) });
  mountStarRating(document.getElementById('rating-2'), { max: 10, onChange: (r) => console.log('rating 2 ->', r) });
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Pure CSS hover with radio inputs: render stars in REVERSE order with
 *    flex-direction: row-reverse and use the `~` sibling selector:
 *      .star:hover, .star:hover ~ .star { color: gold }
 *    Radio inputs give free keyboard support + form submission.
 *    Pros: no JS for hover. Cons: reverse-order trick is confusing.
 *
 * B) Half stars: compute from pointer position inside the star:
 *      value = i - (offsetX < width / 2 ? 0.5 : 0)
 *    Render with a gradient or two overlapping glyphs (pure helper below).
 *
 * C) Web Component <star-rating max="5" value="3"> with attributeChangedCallback.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (state with rating + hover,
 * delegation, keyboard). Mention radio inputs for accessibility.
 */
function halfStarValue(starIndex, offsetX, width) {
  return offsetX < width / 2 ? starIndex - 0.5 : starIndex;
}
function starFillPercents(value, max) {
  return Array.from({ length: max }, (_, i) => Math.round(clamp(value - i, 0, 1) * 100));
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS:
 * 1. Half-star ratings -> halfStarValue + starFillPercents (above).
 * 2. Read-only mode for displaying averages (4.3) -> starFillPercents,
 *    no listeners.
 * 3. Several widgets on a page -> state per instance (closures), no ids.
 * 4. Submit with a form -> hidden <input name="rating"> updated in set().
 * 5. Touch devices -> no hover; click only. Use pointer events.
 * 6. Show label ("Poor", "Great") -> derived from displayValue.
 *
 * ACCESSIBILITY: role="slider" with aria-valuenow/min/max/text, tabindex=0,
 * Arrow/Home/End keys; or native radio group. Don't rely on colour only —
 * the label "3 of 5 stars" is announced.
 * PERFORMANCE: delegation (3 listeners per widget, not 3 * N); skip
 * re-render when hover index didn't change (done in mouseover).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using mouseout on stars instead of mouseleave on the container ->
 *    flicker as the pointer moves between stars.
 * 2. Overwriting the saved rating on hover -> leaving shows the hover value.
 * 3. Off-by-one: filling `i < k` with 1-based indexes (one star short).
 * 4. Global variables -> two widgets share one rating.
 * 5. Using <div>s with click only -> not keyboard accessible.
 * 6. Re-rendering on every mousemove even when the index is the same.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const stars = (s) => fillPattern(displayValue(s), s.max).map((on) => (on ? '★' : '☆')).join('');

check('fillPattern(3, 5)', fillPattern(3, 5), [true, true, true, false, false]);
check('fillPattern(0, 3)', fillPattern(0, 3), [false, false, false]);

let s = createRatingState(5, 3);
check('initial rating 3', stars(s), '★★★☆☆');
s = hoverStar(s, 5);
check('hover 5 previews', [stars(s), s.rating], ['★★★★★', 3]);
s = leaveStars(s);
check('leave restores rating', stars(s), '★★★☆☆');
s = clickStar(s, 1);
check('click 1', [s.rating, stars(s)], [1, '★☆☆☆☆']);
s = clickStar(s, 1);
check('click same star clears (allowClear)', s.rating, 0);
check('allowClear=false keeps rating', clickStar(createRatingState(5, 2, false), 2).rating, 2);
check('clamp out-of-range init', createRatingState(5, 99).rating, 5);
s = keyDownRating(createRatingState(5, 4), 'ArrowRight');
s = keyDownRating(s, 'ArrowRight'); // clamped at 5
check('keyboard ArrowRight clamps at max', s.rating, 5);
check('keyboard Home/End', [keyDownRating(s, 'Home').rating, keyDownRating(createRatingState(5), 'End').rating], [0, 5]);
check('unrelated key returns same state', keyDownRating(s, 'a') === s, true);

const html = renderStars(hoverStar(createRatingState(5, 2), 4));
check('render: 4 filled while hovering', (html.match(/star filled/g) || []).length, 4);
check('render: aria-valuenow is the saved rating', html.includes('aria-valuenow="2"'), true);

check('half star (left half of star 4)', halfStarValue(4, 10, 32), 3.5);
check('half star (right half of star 4)', halfStarValue(4, 20, 32), 4);
check('fill percents for 3.5', starFillPercents(3.5, 5), [100, 100, 100, 50, 0]);
