/**
 * ==========================================================================
 * Custom Hooks | Q01: useToggle & useCounter — what makes a custom hook
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write two small hooks:
 *      const [on, toggle, setOn] = useToggle(initial = false)
 *      const { count, increment, decrement, reset, set } =
 *        useCounter({ initial = 0, step = 1, min = -Infinity, max = Infinity })
 *    The functions they return must be STABLE (same identity across renders) so
 *    they can be passed to React.memo children or used in effect dependency
 *    arrays without causing extra work.
 *
 *    Example:
 *      useToggle(false): toggle() -> true, toggle() -> false
 *      clicking "toggle twice" (two calls in ONE handler) -> back to false
 *      useCounter({ max: 3 }): increment x5 -> 3 (clamped)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a custom hook is just a function whose name
 *      starts with `use` and that calls other hooks. It shares LOGIC, not STATE:
 *      two components calling useToggle() get two independent booleans. The
 *      `use` prefix is what lets the linter check the Rules of Hooks.
 *    - The interviewer is really testing two things:
 *        1) functional updates (`setOn(v => !v)`) vs closing over a stale value;
 *        2) referential equality — do you know why `toggle` should be wrapped in
 *           useCallback, and when it actually matters?
 *    - Ask the interviewer: tuple or object return? Should min/max clamp or
 *      throw? Should `toggle` accept a value (e.g. `toggle(true)`)? Careful:
 *      if you pass `toggle` directly as onClick, it receives the click event.
 *    - Expected output: two hooks + a demo where a memoized child shows how
 *      many times it re-rendered.
 *    - Solution path: useState → functional updater → useCallback with the
 *      smallest dependency list → return a tuple (toggle) / object (counter).
 *    - Edge cases: two calls in the same event, min > max, step changes,
 *      `initial` changing after mount (state ignores it — by design).
 */
import { memo, useCallback, useReducer, useRef, useState } from 'react';

export const meta = {
  title: 'useToggle & useCounter — what makes a custom hook',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE (closes over the current value, new functions every render)
// ==========================================================================
/*
 * Logic: keep the value in useState and write the obvious functions:
 *   toggle = () => setOn(!on)       increment = () => setCount(count + step)
 *
 * What's wrong:
 *   a) STALE CLOSURE: `on` is the value from the render that created `toggle`.
 *      Calling toggle() twice in one event handler reads the same `on` twice,
 *      so both calls ask for `!false` → true. The value flips once, not twice.
 *   b) NEW IDENTITY EVERY RENDER: each render creates a new `toggle`, so a
 *      React.memo child receiving it re-renders every time (the props
 *      comparison sees a different function), and any effect that lists it as
 *      a dependency re-runs every render.
 *
 * Dry run ("toggle twice" button, on=false):
 *   click → toggle(): setOn(!false) = setOn(true)
 *         → toggle(): setOn(!false) = setOn(true)   (same closure, same `on`)
 *   render 2: on = true   ← expected false
 *
 * Renders: 1 per click (batching), but the memo child re-renders on EVERY
 * parent render because `toggle` changed. Time/space: O(1).
 */
export function useToggleNaive(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = () => setOn(!on);
  return [on, toggle, setOn];
}

export function useCounterNaive({ initial = 0, step = 1 } = {}) {
  const [count, setCount] = useState(initial);
  const increment = () => setCount(count + step);
  const decrement = () => setCount(count - step);
  const reset = () => setCount(initial);
  return { count, increment, decrement, reset, set: setCount };
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: functional updates + useCallback
// ==========================================================================
/*
 * Why approach 1 can be improved: if the update depends on the previous value,
 * ask React for it (`setOn(prev => !prev)`). Then the function no longer reads
 * `on` from its closure, so it doesn't need to be re-created when `on`
 * changes → useCallback with an (almost) empty dependency list.
 *
 * Code explanation:
 *   setOn(v => !v)           -> React queues the updater and runs it with the
 *                               LATEST value, so two calls = two flips.
 *   useCallback(fn, [])      -> same function object on every render.
 *   typeof next === 'boolean'-> `toggle(true)` forces a value; but a click
 *                               event is not a boolean, so `onClick={toggle}`
 *                               still just flips.
 *   clamp(...)               -> counter keeps min/max inside the updater, so the
 *                               bound check uses the latest count too.
 *   [step, min, max] deps    -> the counter functions change only when the
 *                               config changes (rare), not when count changes.
 *
 * Dry run ("toggle twice", on=false):
 *   click → toggle(): queue (v => !v)
 *         → toggle(): queue (v => !v)
 *   render 2: false → true → false. on = false ✔
 *   memo child: props.onToggle is the same function → child skips render ✔
 *
 * Renders: 1 per click; memo children re-render 0 times. Time/space: O(1).
 */
export function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = useCallback((next) => {
    setOn((v) => (typeof next === 'boolean' ? next : !v));
  }, []);
  return [on, toggle, setOn];
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function useCounter({ initial = 0, step = 1, min = -Infinity, max = Infinity } = {}) {
  const [count, setCount] = useState(() => clamp(initial, min, max));
  // Keep the initial value from the first render for reset(), so an inline
  // `initial` prop doesn't change reset's identity.
  const initialRef = useRef(initial);

  const increment = useCallback(() => setCount((c) => clamp(c + step, min, max)), [step, min, max]);
  const decrement = useCallback(() => setCount((c) => clamp(c - step, min, max)), [step, min, max]);
  const reset = useCallback(() => setCount(clamp(initialRef.current, min, max)), [min, max]);
  const set = useCallback(
    (next) => setCount((c) => clamp(typeof next === 'function' ? next(c) : next, min, max)),
    [min, max],
  );

  return { count, increment, decrement, reset, set };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useReducer toggle: `const [on, toggle] = useReducer(v => !v, initial)`.
 *    + One line. `dispatch` is guaranteed stable by React — no useCallback.
 *    - `toggle(true)` doesn't force a value (the reducer ignores the action);
 *      a reducer that handles both is a few more lines.
 *
 * B) useReducer counter with actions ({ type: 'inc' } ...).
 *    + All transitions in one pure function — easy to unit test, easy to add
 *      "undo" or logging. `dispatch` is stable.
 *    - More boilerplate for a 4-function hook.
 *
 * C) Return a useMemo'd object: `return useMemo(() => ({ count, increment }), [...])`.
 *    + Lets consumers pass the whole object to memo children.
 *    - Usually unnecessary; destructuring the stable functions is enough.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say out loud: "functional
 * updates so the function doesn't read state, which lets me memoize it with
 * useCallback". Mention useReducer's stable dispatch as the shortest toggle.
 */
export function useToggleReducer(initial = false) {
  return useReducer((v) => !v, initial);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What makes something a custom hook?" -> A function named use* that
 *    calls hooks. React doesn't treat it specially; the name lets the linter
 *    enforce the Rules of Hooks (top level, not in conditions/loops).
 * 2. "If two components call useToggle, do they share state?" -> No. Each
 *    call has its own state. To share, lift state up or use context/a store.
 * 3. "Is useCallback always worth it?" -> No. It only helps if someone
 *    compares identity: a React.memo child, a dependency array, or a hook
 *    consumer. For a plain <button onClick> it's free either way.
 * 4. "Why does `onClick={toggle}` not break your `toggle(next)` signature?"
 *    -> We only force when `typeof next === 'boolean'`; an event object falls
 *    through to the flip.
 * 5. "The parent passes a new `initial`. Should the counter reset?" -> No,
 *    useState ignores it after mount. If you want a reset, change the
 *    component's `key`, or expose reset().
 * 6. "How would you test a hook?" -> renderHook() + act(), as in the .test.jsx.
 *    Check values AND that `result.current.increment` keeps its identity.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `setOn(!on)` when the new value depends on the old one (stale closure).
 * 2. useCallback with `[on]` in deps: correct but pointless — identity
 *    changes on every toggle anyway. Use the updater and drop the dep.
 * 3. Naming it `toggleHook` / `getToggle`: without the `use` prefix the
 *    linter can't check hook rules inside it.
 * 4. Calling a hook conditionally: `if (enabled) useToggle()` — breaks hook
 *    order between renders.
 * 5. Clamping OUTSIDE the updater: `if (count < max) setCount(c => c + 1)`
 *    reads a possibly stale `count` — two fast clicks can exceed max.
 * 6. Expecting `on` to change right after `toggle()` in the same handler:
 *      toggle(); console.log(on); // still the old value — state is a snapshot
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 01-use-toggle-and-use-counter`.

// A memoized child that counts its own renders — shows identity changes.
const RenderCountedButton = memo(function RenderCountedButton({ label, onClick }) {
  const renders = useRef(0);
  renders.current += 1;
  return (
    <button onClick={onClick}>
      {label} (child renders: {renders.current})
    </button>
  );
});

function NaivePanel() {
  const [on, toggle] = useToggleNaive(false);
  const { count, increment } = useCounterNaive();
  return (
    <section>
      <h3>Approach 1: naive (stale closure, new functions)</h3>
      <p>Naive toggle is: {on ? 'ON' : 'OFF'}</p>
      <button onClick={() => { toggle(); toggle(); }}>Naive toggle twice</button>
      <p>Naive count: {count}</p>
      <button onClick={() => { increment(); increment(); }}>Naive +2</button>
      <div>
        <RenderCountedButton label="Naive memo child toggle" onClick={toggle} />
      </div>
    </section>
  );
}

function GoodPanel() {
  const [on, toggle] = useToggle(false);
  const { count, increment, reset } = useCounter({ max: 10 });
  return (
    <section>
      <h3>Approach 2: functional updates + useCallback</h3>
      <p>Toggle is: {on ? 'ON' : 'OFF'}</p>
      <button onClick={() => { toggle(); toggle(); }}>Toggle twice</button>
      <p>Count (max 10): {count}</p>
      <button onClick={() => { increment(); increment(); }}>+2</button>
      <button onClick={reset}>Reset</button>
      <div>
        <RenderCountedButton label="Memo child toggle" onClick={toggle} />
      </div>
    </section>
  );
}

export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <NaivePanel />
      <GoodPanel />
    </div>
  );
}
