/**
 * ==========================================================================
 * State and Rendering | Q03: Lifting state up — keep two sibling inputs in sync
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a temperature converter with two inputs, Celsius and Fahrenheit.
 *    Typing in either one must update the other one immediately. Below them,
 *    show "The water would boil." when the temperature is >= 100 °C, otherwise
 *    "The water would not boil."
 *
 *    Example:
 *      type 100 in Celsius     -> Fahrenheit shows 212, "The water would boil."
 *      type 32 in Fahrenheit   -> Celsius shows 0,      "The water would not boil."
 *      type "abc" in Celsius   -> Fahrenheit is empty (invalid input is not converted)
 *
 *    Constraints: each input is its own reusable <TemperatureInput scale="c|f" />
 *    component. There must be ONE source of truth (no way for the two inputs to
 *    disagree).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: two components need the SAME data. State
 *      in React flows down only (parent -> child via props). Siblings cannot
 *      read each other's state. So the state must live in their closest
 *      common parent, which passes the value down and a callback to change it.
 *      This is "lifting state up".
 *    - Ask the interviewer: how many decimals to show? What should happen with
 *      invalid input? Does the conversion need to round-trip exactly?
 *    - Expected output: a parent <Calculator> owning the state; two controlled
 *      inputs that only receive `value` + `onChange`; a verdict component.
 *    - Solution path: the minimal state is "what the user typed and in which
 *      scale" -> { scale: 'c', value: '100' }. The OTHER input's value is
 *      DERIVED during render (convert it), it is not stored. Storing both
 *      would be redundant state (see 05-derived-state-and-avoiding-redundant-state.jsx).
 *    - Edge cases: empty string, non-numeric text, negative numbers, decimals
 *      (0.1 °C -> 32.18 °F), rounding noise like 37.77777777.
 */
import { useState } from 'react';

export const meta = {
  title: 'Lifting state up — keep two sibling inputs in sync',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// --- Pure helpers (shared by every approach, easy to unit test) ------------
export const toCelsius = (f) => ((f - 32) * 5) / 9;
export const toFahrenheit = (c) => (c * 9) / 5 + 32;

/** Convert a typed string; returns '' for empty/invalid input; rounds to 3 decimals. */
export function tryConvert(text, convert) {
  if (text.trim() === '') return '';
  const input = Number(text);
  if (Number.isNaN(input)) return '';
  const output = convert(input);
  return String(Math.round(output * 1000) / 1000);
}

const SCALE_NAMES = { c: 'Celsius', f: 'Fahrenheit' };

export function BoilingVerdict({ celsius }) {
  if (celsius === '' || Number.isNaN(Number(celsius))) return <p>Enter a temperature.</p>;
  return <p>{Number(celsius) >= 100 ? 'The water would boil.' : 'The water would not boil.'}</p>;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE (each input owns its own state)
// ==========================================================================
/*
 * Logic: the first thing most people write. Each <NaiveTemperatureInput>
 * has `useState('')`. It works for one input, so we just render two.
 *
 * Why it's wrong: the two inputs are two separate component instances with
 * two separate pieces of state. Nothing connects them. The parent cannot read
 * either value, so it cannot show the verdict either. People then try hacks:
 *   - a ref to the sibling and calling a method on it (imperative, fragile),
 *   - useEffect in each child to "sync" with the other (render loops, lag),
 *   - global variables (no re-render).
 *
 * Dry run:
 *   type "100" in Celsius -> Celsius state = "100", re-renders ITSELF only
 *   Fahrenheit state is still ""   -> the inputs disagree
 *
 * Renders: one component per keystroke (cheap), but the result is wrong.
 */
function NaiveTemperatureInput({ scale }) {
  const [value, setValue] = useState('');
  return (
    <label style={{ display: 'block' }}>
      {SCALE_NAMES[scale]}{' '}
      <input aria-label={SCALE_NAMES[scale]} value={value} onChange={(e) => setValue(e.target.value)} />
    </label>
  );
}

export function NaiveCalculator() {
  return (
    <div>
      <NaiveTemperatureInput scale="c" />
      <NaiveTemperatureInput scale="f" />
      {/* The parent has no value to give BoilingVerdict. */}
      <p>Verdict unavailable: the parent cannot see the children's state.</p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: lift the state to the common parent
// ==========================================================================
/*
 * Why approach 1 can be improved: the data that both inputs need must live
 * ABOVE both of them. The closest common parent is <TemperatureCalculator>.
 *
 * Logic:
 *   1. Remove state from the input. It becomes a CONTROLLED component:
 *        props in:  value, onChange   (it renders whatever the parent says)
 *   2. The parent stores the MINIMAL state: the last edited scale + its text.
 *   3. During render, the parent derives both values:
 *        celsius    = scale === 'f' ? tryConvert(value, toCelsius)    : value
 *        fahrenheit = scale === 'c' ? tryConvert(value, toFahrenheit) : value
 *   4. Each input gets its value and a handler that records "the user typed
 *      THIS in MY scale".
 *
 * Code explanation:
 *   TemperatureInput      -> no hooks at all. Pure function of props.
 *   handleCelsiusChange   -> setInput({ scale: 'c', value })
 *   The input the user is typing in shows EXACTLY what they typed (we keep
 *   the raw string), so "1." or "-" do not get rewritten while typing.
 *
 * Dry run:
 *   initial                    state {c, ''}    C=''     F=''
 *   type "1" in C              state {c, '1'}   C='1'    F='33.8'
 *   type "0" in C              state {c, '10'}  C='10'   F='50'
 *   type "212" in F            state {f, '212'} C='100'  F='212'  -> "would boil"
 *
 * WHY it works: there is a single source of truth, so the inputs CANNOT
 * disagree. Data flows down (value), events flow up (onChange). This is
 * React's one-way data flow.
 *
 * Renders: the parent and both inputs re-render on each keystroke. That's
 * fine: they are tiny. (If a sibling were expensive, see
 * src/06-performance/02-state-colocation-and-moving-state-down.jsx.)
 * Time: O(1) per keystroke. Space: O(1) — two short strings.
 */
export function TemperatureInput({ scale, value, onChange }) {
  return (
    <label style={{ display: 'block' }}>
      {SCALE_NAMES[scale]}{' '}
      <input aria-label={SCALE_NAMES[scale]} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function TemperatureCalculator() {
  const [input, setInput] = useState({ scale: 'c', value: '' });

  // Derived during render — never stored.
  const celsius = input.scale === 'f' ? tryConvert(input.value, toCelsius) : input.value;
  const fahrenheit = input.scale === 'c' ? tryConvert(input.value, toFahrenheit) : input.value;

  return (
    <div>
      <TemperatureInput scale="c" value={celsius} onChange={(value) => setInput({ scale: 'c', value })} />
      <TemperatureInput scale="f" value={fahrenheit} onChange={(value) => setInput({ scale: 'f', value })} />
      <BoilingVerdict celsius={celsius} />
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Store ONE canonical number (always Celsius) instead of { scale, value }.
 *      const [celsius, setCelsius] = useState(null);
 *      F input onChange -> setCelsius(toCelsius(Number(text)))
 *    + Simplest state shape; great when values are numbers, not text.
 *    - The input you type in gets rewritten: typing "-" or "1." in Fahrenheit
 *      is immediately converted back and forth (and rounding noise like
 *      "33.800000000000004" appears). Fine for sliders, bad for text inputs.
 *    Implemented below as `CanonicalCelsiusCalculator` (with sliders).
 *
 * B) Store both strings: useState({ c: '', f: '' }) and update both in each
 *    handler.
 *    + Easy to read.  - Redundant state: any code path that forgets to update
 *      both makes them disagree. Prefer deriving.
 *
 * C) Context / a store (Redux, Zustand).
 *    + Useful when the "common parent" is far away and many layers would just
 *      pass props through (prop drilling).
 *    - Overkill for two siblings. Lift first; reach for context when the
 *      drilling actually hurts.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say: "Siblings can't share
 * state, so I'll lift it to the closest common parent, store the minimum
 * (what was typed and where), derive the other value during render, and make
 * the inputs controlled." Mention A for numeric controls.
 */
export function CanonicalCelsiusCalculator() {
  const [celsius, setCelsius] = useState(20);
  const fahrenheit = Math.round(toFahrenheit(celsius) * 10) / 10;
  return (
    <div>
      <label style={{ display: 'block' }}>
        Celsius slider {celsius}
        <input
          aria-label="Celsius slider"
          type="range"
          min={-40}
          max={120}
          value={celsius}
          onChange={(e) => setCelsius(Number(e.target.value))}
        />
      </label>
      <label style={{ display: 'block' }}>
        Fahrenheit slider {fahrenheit}
        <input
          aria-label="Fahrenheit slider"
          type="range"
          min={-40}
          max={248}
          value={fahrenheit}
          onChange={(e) => setCelsius(toCelsius(Number(e.target.value)))}
        />
      </label>
      <BoilingVerdict celsius={String(celsius)} />
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Where should state live?" -> In the closest common ancestor of every
 *    component that reads it. If only one component needs it, keep it there
 *    (colocation).
 * 2. "What is a controlled component?" -> Its value comes from props/state and
 *    every change goes through a handler. See
 *    src/01-react-fundamentals/07-controlled-vs-uncontrolled-inputs.jsx.
 * 3. "Add a Kelvin input." -> Add a scale 'k' and converters. Because state is
 *    { scale, value }, nothing else changes: each input derives from it.
 * 4. "The common parent is 5 levels up. Now what?" -> Prop drilling. Options:
 *    composition (pass components as children), context, or a store.
 * 5. "Isn't re-rendering the parent on every keystroke slow?" -> Not for small
 *    trees. If a heavy sibling re-renders, move the state down or memoize the
 *    heavy part (06-performance).
 * 6. "Why not useEffect to sync the second input?" -> An effect runs after
 *    paint, so you get an extra render with a stale value, and two effects
 *    syncing each other can loop. Derive instead.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Keeping state in both children and "syncing" with effects:
 *      useEffect(() => setF(toF(c)), [c]); useEffect(() => setC(toC(f)), [f]);
 *    Two effects feeding each other: extra renders, rounding loops.
 * 2. Storing the derived value too (both C and F in state). Redundant state
 *    can go out of sync.
 * 3. Making the child half-controlled: `value={props.value}` but ALSO local
 *    state for the same thing. Pick one owner.
 * 4. Converting the input the user is typing in: "1." becomes "1" and the
 *    cursor jumps. Keep the raw text for the active input.
 * 5. Number('') is 0, not NaN: without the empty-string check an empty input
 *    shows "32" in Fahrenheit.
 * 6. Passing the setter down raw (`onChange={setInput}`) and letting the
 *    child build the state shape. The parent should own the shape; children
 *    report "what happened" (a new text), not "the new state".
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Type in either
// input on each side.
// Tests: `npm test -- 03-lifting-state-up` (see 03-lifting-state-up.test.jsx).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: state in each input (not synced)</h3>
        <NaiveCalculator />
      </section>
      <section>
        <h3>Approach 2: state lifted to the parent</h3>
        <TemperatureCalculator />
      </section>
      <section>
        <h3>Approach 3A: one canonical number</h3>
        <CanonicalCelsiusCalculator />
      </section>
    </div>
  );
}
