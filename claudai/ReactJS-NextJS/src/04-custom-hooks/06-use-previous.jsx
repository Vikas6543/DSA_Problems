/**
 * ==========================================================================
 * Custom Hooks | Q06: usePrevious — remember the value from the last render
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write `usePrevious(value)` that returns the value from the PREVIOUS
 *    render (undefined on the first render). Use it to show "count went from
 *    3 to 4" and a price arrow (up/down) when a price changes.
 *
 *    Example:
 *      render 1: count=0, previous=undefined
 *      click +   render 2: count=1, previous=0
 *      click +   render 3: count=2, previous=1
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: you need memory that survives renders but
 *      does NOT cause a re-render when it changes -> that's exactly a ref.
 *      State would trigger another render (and an infinite loop if set every
 *      render).
 *    - Ask the interviewer: "previous render" or "previous DIFFERENT value"?
 *      (They differ when an unrelated state change re-renders the component.)
 *    - Expected output: a hook + a demo where the previous value is visible.
 *    - Solution path: read ref.current during render (it still holds the old
 *      value), then update it in an effect (runs AFTER the render is painted).
 *      That ordering is the whole trick — and why it "lags one render".
 *    - Edge cases: first render (undefined), unrelated re-renders, StrictMode,
 *      React docs' guidance that you shouldn't read/write refs during render.
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'usePrevious — remember the value from the last render',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE (state, or a ref updated DURING render)
// ==========================================================================
/*
 * Attempt A — state: `useEffect(() => setPrev(value), [value])`.
 *   Every change causes an EXTRA render (value changes -> render -> effect
 *   -> setPrev -> render again). Works, but doubles renders.
 *
 * Attempt B (shown below) — write the ref during render:
 *     const ref = useRef(); const prev = ref.current; ref.current = value;
 *   Looks fine, but writing a ref during render is a side effect in the render
 *   phase. If React renders but throws the result away (concurrent rendering,
 *   a suspended transition) the ref is already overwritten. In StrictMode,
 *   React renders twice: the 2nd render sees ref.current === value, so
 *   "previous" equals "current" — the bug is VISIBLE in the demo.
 *
 * Dry run (StrictMode, dev):
 *   render 1a: prev=undefined, ref=0 | render 1b: prev=0 (!), ref=0
 *   click -> render 2a: prev=0, ref=1 | render 2b: prev=1 (!) -> shows 1 -> 1
 *
 * Time/space: O(1). Renders: 1 per change, but the result is wrong in StrictMode.
 */
export function usePreviousDuringRender(value) {
  const ref = useRef(undefined);
  const prev = ref.current;
  ref.current = value; // side effect in render — don't do this
  return prev;
}

// ==========================================================================
// 3. APPROACH 2 — CLASSIC: ref updated in an effect
// ==========================================================================
/*
 * Logic:
 *   1. During render, return ref.current (still the old value).
 *   2. After commit, the effect stores the current value in the ref.
 *   Next render reads that stored value -> "previous".
 *
 * Why it lags one render: effects run AFTER render+commit. So during render N
 * the ref holds the value from render N-1. Updating a ref does not trigger a
 * render, so the UI only shows the new "previous" on the NEXT render. That is
 * exactly the desired behaviour here — but it's why you can't use this ref
 * to show "current" anywhere.
 *
 * Code explanation:
 *   useRef()                    -> a box that survives renders, no re-render on write.
 *   useEffect(() => {...})      -> NO deps array: runs after every render, so
 *                                  the ref always matches the last committed value.
 *   return ref.current          -> read before the effect overwrites it.
 *
 * Dry run:
 *   render 1: return undefined -> effect: ref=0
 *   click     render 2: return 0 -> effect: ref=1
 *   unrelated re-render (e.g. typing elsewhere), count still 1:
 *             render 3: return 1 -> effect: ref=1   <- "previous" == current!
 *   That's "previous RENDER", not "previous VALUE" — see Approach 3A.
 *
 * StrictMode: effects run twice on mount only (mount/unmount/mount); setting
 * the same ref value twice is harmless.
 *
 * Time/space: O(1). Renders: 1 per change (no extra render).
 */
export function usePrevious(value) {
  const ref = useRef(undefined);
  useEffect(() => {
    ref.current = value;
  });
  return ref.current; // React 19 lint may warn about reading a ref in render — see 3B
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) "Previous DIFFERENT value" with state — the pattern React docs recommend
 *    ("storing information from previous renders"): compare during render
 *    and set state immediately. React re-runs the component before painting,
 *    so the user never sees an inconsistent frame.
 *      const [prev, setPrev] = useState(value);
 *      const [last, setLast] = useState(undefined);
 *      if (value !== prev) { setLast(prev); setPrev(value); }
 *    + Pure (no ref reads in render), ignores unrelated re-renders, concurrency-safe.
 *    - An extra (cheap, unpainted) render on each change.
 *
 * B) Why the docs discourage Approach 2: "don't read or write ref.current
 *    during rendering" — refs are for values not used for rendering.
 *    Approach 2 reads it during render. It works in practice and is what
 *    most codebases and interviewers expect, but know the caveat.
 *
 * C) Often you don't need "previous" at all: compute the diff in the event
 *    handler (`setCount(c => { log(c, c+1); return c+1; })`) or keep both
 *    values in one state object { current, previous }.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 2 (4 lines), explain WHY
 * it lags (effect runs after render). Then mention 3A as the
 * concurrent-safe, "previous distinct value" version. That shows depth.
 */
export function usePreviousDistinct(value) {
  const [current, setCurrent] = useState(value);
  const [previous, setPrevious] = useState(undefined);
  if (!Object.is(value, current)) {
    setPrevious(current);
    setCurrent(value);
  }
  return previous;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why not useState for the previous value?" -> setState in an effect
 *    triggers an extra painted render; a ref stores without re-rendering.
 * 2. "Why does the effect have no dependency array?" -> It must sync after
 *    EVERY render. With [value] it still works for value changes, but
 *    "previous render" semantics need every render.
 * 3. "Would useLayoutEffect change anything?" -> It runs earlier (before
 *    paint) but still after render, so the returned value is the same.
 * 4. "What does this return on the first render?" -> undefined (or accept an
 *    initial value argument).
 * 5. "Class component equivalent?" -> componentDidUpdate(prevProps, prevState).
 * 6. "Use case?" -> animations (direction of change), "price went up/down",
 *    detecting prop transitions (open: false -> true) to fire an effect.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Updating the ref during render (Approach 1B) -> wrong in StrictMode /
 *    concurrent rendering.
 * 2. Expecting the component to re-render when ref.current changes — it won't.
 * 3. Returning `ref` instead of `ref.current` and then reading `.current`
 *    later (in a handler) -> you get the CURRENT value, not the previous one.
 * 4. Confusing "previous render" with "previous value" — unrelated state
 *    changes make them equal.
 * 5. Using `usePrevious(obj)` where obj is a new literal each render ->
 *    "changed" every time; compare by id/fields.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, open this question in the gallery. The gallery uses
// StrictMode, so Approach 1's bug is visible.
function Panel({ label, useHook }) {
  const [count, setCount] = useState(0);
  const [text, setText] = useState('');
  const prev = useHook(count);
  return (
    <div>
      <p>
        count: {count} | previous: {String(prev)}{' '}
        {prev !== undefined && (count > prev ? '▲' : count < prev ? '▼' : '=')}
      </p>
      <button onClick={() => setCount((c) => c + 1)}>+1</button>{' '}
      <button onClick={() => setCount((c) => c - 1)}>-1</button>
      <div>
        <input aria-label={`${label} unrelated input`} placeholder="type (unrelated re-render)" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
    </div>
  );
}

export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: ref written during render</h3>
        <Panel label="approach 1" useHook={usePreviousDuringRender} />
        <p>In StrictMode (dev double render) previous can equal current after a click.</p>
      </section>
      <section>
        <h3>Approach 2: ref written in effect</h3>
        <Panel label="approach 2" useHook={usePrevious} />
        <p>Type in the input: previous becomes equal to count (previous RENDER).</p>
      </section>
      <section>
        <h3>Approach 3A: previous distinct value (state)</h3>
        <Panel label="approach 3" useHook={usePreviousDistinct} />
        <p>Typing doesn't change previous.</p>
      </section>
    </div>
  );
}
