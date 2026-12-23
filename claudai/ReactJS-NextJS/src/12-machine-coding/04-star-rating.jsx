/**
 * ==========================================================================
 * Machine Coding | Q04: Star Rating (hover preview, click to set, half stars)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a <StarRating /> with 5 stars.
 *      - Hovering a star previews the rating (that star and all before it fill).
 *      - Moving the mouse away restores the saved rating.
 *      - Clicking a star saves the rating. Show "3 / 5" text.
 *      - Follow-up: support half stars (2.5) and keyboard use.
 *
 *    Example:
 *      saved=2, hover star 4 -> stars 1–4 filled
 *      mouse leaves          -> stars 1–2 filled again
 *      click star 4          -> saved=4
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: there are TWO numbers, not one. The saved
 *      `rating` and a temporary `hover` value. What you DRAW is
 *      `hover ?? rating`. Most bugs come from mixing these into one state.
 *    - Requirement clarification questions to ask:
 *        * How many stars? Configurable (`max` prop)?
 *        * Can the user clear the rating (click the same star again -> 0)?
 *        * Half stars? Read-only mode (just display 3.7)?
 *        * Controlled by a parent (form value) or self-contained?
 *    - Component tree:
 *        StarRating (owns rating, hover)
 *        └── Star × max   (pure: receives `fill` 0 | 0.5 | 1)
 *    - State shape:
 *        rating: number   (saved; 0 = no rating)
 *        hover:  number | null   (null = not hovering)
 *        derived: display = hover ?? rating   (never stored)
 *    - Suggested 60–90 min plan:
 *        0–10  clarify, state shape (rating + hover)
 *        10–25 render stars, hover preview, click to save
 *        25–40 a11y: radio group semantics, arrow keys, labels
 *        40–55 controlled API (value/onChange), readOnly, max
 *        55–75 half stars (pointer position inside the star)
 *        75–90 follow-ups
 *    - Edge cases: max=0, value above max or negative (clamp), clicking the
 *      current value (clear or keep?), touch devices (no hover), read-only.
 */
import { useId, useState } from 'react';

export const meta = {
  title: 'Star Rating (hover preview, click to set, half stars)',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (under time pressure)
// ==========================================================================
/*
 * Logic: two states, rating and hover. Each star is a <span> with
 * onMouseEnter (set hover), onClick (set rating). The row's onMouseLeave
 * clears hover. Star i is filled when i <= (hover || rating).
 *
 * Limits:
 *   - <span> is not focusable: keyboard users cannot rate at all.
 *   - Screen readers hear "star star star" with no value.
 *   - `hover || rating` treats hover=0 as "not hovering" (fine here, but
 *     `??` with null is the correct habit).
 *   - Not controlled, no half stars.
 *
 * Dry run: rating=0,hover=0 -> enter star 3 -> hover=3 (3 filled)
 *          -> click -> rating=3 -> leave row -> hover=0 (3 filled, from rating)
 *
 * Renders: one render per mouseenter of a NEW star + one per click.
 */
export function NaiveStarRating({ max = 5 }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  return (
    <div>
      <div onMouseLeave={() => setHover(0)} style={{ fontSize: 28, cursor: 'pointer' }}>
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
          <span key={n} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)}>
            {n <= (hover || rating) ? '★' : '☆'}
          </span>
        ))}
      </div>
      <p>
        {rating} / {max}
      </p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ACCESSIBLE, CONTROLLED-OR-NOT, HALF STARS
// ==========================================================================
/*
 * Why it is better:
 *   - Each star is a <button> inside role="radiogroup" with role="radio" and
 *     aria-checked, so keyboard and screen readers work. Arrow keys change
 *     the value by one step (WAI-ARIA radio pattern, roving tabIndex: only the
 *     checked star is in the Tab order).
 *   - Controlled (`value` + `onChange`) or uncontrolled (`defaultValue`).
 *   - `allowHalf`: on pointer move, compare the pointer X with the middle of
 *     the star. Left half -> n - 0.5, right half -> n.
 *   - Clicking the current value clears it (configurable `allowClear`).
 *   - `readOnly` renders the same stars without handlers (display 3.5).
 *
 * Code explanation:
 *   fillFor(n, display) -> 1 when display >= n, 0.5 when display >= n - 0.5,
 *                          else 0. Star draws a half star by clipping a
 *                          filled ★ to 50% width on top of an empty ☆.
 *   valueFromPointer(e, n) -> uses getBoundingClientRect of the button.
 *   step = allowHalf ? 0.5 : 1 -> keyboard moves by the same step.
 *
 * Dry run (allowHalf, value=0):
 *   pointer on left half of star 3  -> hover=2.5 -> stars 1,2 full, 3 half
 *   click                           -> onChange(2.5) -> value=2.5
 *   pointer leaves                  -> hover=null -> display=2.5
 *   focus + ArrowRight              -> 3 ; End -> 5 ; Home -> step (0.5)
 *
 * Renders: same as approach 1 (pointermove only sets state when the value
 * changes — React bails out when setState gets the same primitive).
 */
function fillFor(n, display) {
  if (display >= n) return 1;
  if (display >= n - 0.5) return 0.5;
  return 0;
}

function Star({ fill, size }) {
  return (
    <span style={{ position: 'relative', display: 'inline-block', fontSize: size, lineHeight: 1 }}>
      <span style={{ color: '#bbb' }}>☆</span>
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: `${fill * 100}%`,
          overflow: 'hidden',
          color: '#f5a623',
        }}
      >
        ★
      </span>
    </span>
  );
}

export function StarRating({
  max = 5,
  value: controlledValue,
  defaultValue = 0,
  onChange,
  allowHalf = false,
  allowClear = true,
  readOnly = false,
  size = 28,
  label = 'Rating',
}) {
  const [internal, setInternal] = useState(defaultValue);
  const [hover, setHover] = useState(null);
  const labelId = useId();
  const isControlled = controlledValue !== undefined;
  const step = allowHalf ? 0.5 : 1;
  const value = clamp(isControlled ? controlledValue : internal, 0, max);
  const display = hover ?? value;

  function commit(next) {
    const v = allowClear && next === value ? 0 : clamp(next, 0, max);
    if (!isControlled) setInternal(v);
    onChange?.(v);
  }

  function valueFromPointer(e, n) {
    if (!allowHalf) return n;
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientX - rect.left < rect.width / 2 ? n - 0.5 : n;
  }

  function handleKeyDown(e) {
    const next = {
      ArrowRight: value + step,
      ArrowUp: value + step,
      ArrowLeft: value - step,
      ArrowDown: value - step,
      Home: step,
      End: max,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const v = clamp(next, 0, max);
    if (!isControlled) setInternal(v);
    onChange?.(v);
  }

  const stars = Array.from({ length: max }, (_, i) => i + 1);

  if (readOnly) {
    return (
      <span role="img" aria-label={`${label}: ${value} out of ${max}`}>
        {stars.map((n) => (
          <Star key={n} fill={fillFor(n, value)} size={size} />
        ))}
      </span>
    );
  }

  // Roving tabIndex: the star holding the value (or the first) is tabbable.
  const tabStar = Math.max(1, Math.ceil(value));

  return (
    <div>
      <span id={labelId}>{label}: </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        onMouseLeave={() => setHover(null)}
        onKeyDown={handleKeyDown}
        style={{ display: 'inline-flex' }}
      >
        {stars.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={Math.ceil(value) === n}
            aria-label={`${n} star${n === 1 ? '' : 's'}`}
            tabIndex={n === tabStar ? 0 : -1}
            onPointerMove={(e) => setHover(valueFromPointer(e, n))}
            onMouseEnter={(e) => setHover(valueFromPointer(e, n))}
            onClick={(e) => commit(valueFromPointer(e, n))}
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
          >
            <Star fill={fillFor(n, display)} size={size} />
          </button>
        ))}
      </div>
      <span aria-live="polite" style={{ marginLeft: 8 }}>
        {value} / {max}
      </span>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Native radio inputs (<input type="radio"> per star, visually hidden,
 *    labels styled as stars). Hover preview with pure CSS: in a reversed
 *    row, `label:hover ~ label` colours "previous" stars.
 *    + Arrow keys, form submission and screen-reader semantics are free.
 *    - The CSS sibling trick is clever but hard to read; half stars need
 *      10 radios.
 *
 * B) <input type="range" min=0 max=5 step=0.5> styled as stars.
 *    + Accessible slider out of the box, half stars trivial.
 *    - Styling range inputs across browsers is painful; it reads as a
 *      slider, not "pick a star".
 *
 * C) CSS-only display (read-only): a gradient/width overlay on a
 *    "★★★★★" string: `width: ${value / max * 100}%`. Perfect for showing
 *    4.3 average ratings; not interactive.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 1 in the first 15 minutes,
 * then upgrade to Approach 2 (buttons + radiogroup). Mention native radios
 * as the "zero-JS accessible" option.
 */
export function RadioStarRating({ max = 5 }) {
  const [value, setValue] = useState(0);
  const name = useId();
  return (
    <fieldset style={{ border: 'none', padding: 0 }}>
      <legend>Rate (native radios)</legend>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <label key={n} style={{ fontSize: 28, cursor: 'pointer', color: n <= value ? '#f5a623' : '#bbb' }}>
          <input
            type="radio"
            name={name}
            value={n}
            checked={value === n}
            onChange={() => setValue(n)}
            aria-label={`${n} stars`}
            style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
          />
          ★
        </label>
      ))}
      <span> {value} / {max}</span>
    </fieldset>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Add half stars." -> Compare pointer X with the star's midpoint
 *    (getBoundingClientRect). Draw by clipping a filled star to 50% width.
 * 2. "Touch devices have no hover." -> pointer events still fire on tap;
 *    onClick commits. Don't rely on hover for anything essential.
 * 3. "Show an average of 3.7 read-only." -> readOnly + fill = clamp(value -
 *    (n - 1), 0, 1) for fractional fills (we round to halves here).
 * 4. "Make it work in a form." -> Controlled value/onChange, or render a
 *    hidden <input name="rating" value={value}>.
 * 5. "Why not store `display` in state?" -> It's derived from hover and
 *    rating. Storing it creates a third source of truth to keep in sync.
 * 6. "Show a label on hover (Poor, Fair, Good...)." -> labels[Math.ceil(display) - 1].
 * 7. "Performance with 1,000 ratings on a page?" -> Each instance is tiny;
 *    React.memo on Star, and avoid pointermove re-renders by only setting
 *    state when the computed value changes (React already bails out on
 *    identical primitives).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. One state for both hover and saved rating -> moving the mouse away
 *    loses the saved value.
 * 2. Clearing hover in each star's onMouseLeave -> flicker between stars
 *    (leave star 2 -> 0 -> enter star 3). Put onMouseLeave on the row.
 * 3. `hover || rating` when 0 is a valid hover value (half-star at 0.5 is
 *    fine, but use `??` with null to mean "not hovering").
 * 4. Clickable <span>s with no role/tabIndex -> no keyboard access.
 * 5. Off-by-one: `i < rating` with 1-based stars, or using index as value.
 * 6. Not clamping: value=7 with max=5 draws nothing sensible.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [half, setHalf] = useState(2.5);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (try Tab: nothing focuses)</h3>
        <NaiveStarRating />
      </section>
      <section>
        <h3>Approach 2: accessible + half stars</h3>
        <StarRating label="Whole stars" defaultValue={3} />
        <StarRating label="Half stars" allowHalf value={half} onChange={setHalf} />
        <p>Read-only average:</p>
        <StarRating readOnly value={3.5} label="Average" />
      </section>
      <section>
        <h3>Approach 3: native radios</h3>
        <RadioStarRating />
      </section>
    </div>
  );
}
