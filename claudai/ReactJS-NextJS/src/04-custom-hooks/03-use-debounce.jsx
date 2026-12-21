/**
 * ==========================================================================
 * Custom Hooks | Q03: useDebounce — debounce a fast-changing value
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write a hook `useDebounce(value, delay)` that returns `value` only after it
 *    has stopped changing for `delay` ms. Use it in a search box so the "API
 *    call" runs once the user pauses typing, not on every keystroke.
 *
 *    Example (delay = 500ms):
 *      user types  r → re → rea → reac → react   (each 100ms apart)
 *      debounced value:  "" ............................ "react"  (500ms after the last key)
 *      API calls:   1 (for "react"), instead of 5
 *
 *    Constraints: the hook must clean up its timer on every change and on
 *    unmount, and must work for any value type (string, number, object).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "debounce" = wait for a quiet period. In
 *      plain JS you debounce a FUNCTION (see claudai/11-frontend-utility-functions/01-debounce.js).
 *      In React, the idiomatic version debounces a VALUE: state changes on every
 *      keystroke, and a second, delayed copy of it drives the expensive work.
 *    - Ask the interviewer: should the first value be immediate? Do we need
 *      cancel/flush? Do we debounce the value or a callback?
 *    - Expected output: a hook returning the delayed value; a demo where the
 *      input stays responsive but the "search" fires once per pause.
 *    - Solution path: a timer that sets the debounced value after `delay`;
 *      each new value must cancel the previous timer. "Cancel previous on
 *      change" is exactly what a useEffect cleanup does.
 *    - Edge cases: delay changes, unmount while a timer is pending (no state
 *      update after unmount), the same value typed again, delay = 0.
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useDebounce — debounce a fast-changing value',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE (debounce inside the event handler, no cleanup)
// ==========================================================================
/*
 * Logic: start a setTimeout in onChange and update "debounced" when it fires.
 *
 * Why it's wrong: every keystroke starts a NEW timer and nothing cancels the
 * old ones, so 5 keystrokes still produce 5 updates/searches — just delayed.
 * We never stored the timer id, so we can't clear it. (Storing it in a plain
 * `let` variable doesn't help either: the component function re-runs on every
 * render and the variable is recreated.)
 *
 * Dry run (delay 500, keys at t=0,100,200):
 *   t=0   timer A set  -> fires t=500 -> debounced "r"
 *   t=100 timer B set  -> fires t=600 -> debounced "re"
 *   t=200 timer C set  -> fires t=700 -> debounced "rea"     => 3 searches, not 1
 *
 * Time: O(1) per keystroke. Space: O(k) pending timers for k fast keystrokes.
 */
export function NaiveDebouncedSearch({ delay = 500, onSearch = () => {} }) {
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');

  function handleChange(e) {
    const next = e.target.value;
    setText(next);
    setTimeout(() => {
      setDebounced(next); // a stale timer from an older keystroke still lands here
      onSearch(next);
    }, delay);
  }

  return (
    <div>
      <input aria-label="naive search" value={text} onChange={handleChange} />
      <p>Searching for: {debounced || '—'}</p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED: useDebounce hook with effect cleanup
// ==========================================================================
/*
 * Why approach 1 can be improved: we need "cancel the previous timer when a
 * new value arrives". React gives us that for free: an effect's cleanup runs
 * before the effect re-runs AND on unmount.
 *
 * Logic:
 *   - Keep `debounced` in state, initialised to the first value.
 *   - In an effect that depends on [value, delay], start a timer that copies
 *     `value` into `debounced`.
 *   - Return a cleanup that clears that timer.
 *
 * Code explanation:
 *   useState(value)      -> the first render returns the value immediately.
 *   useEffect(..., [value, delay])
 *                        -> runs after every render where value/delay changed.
 *   return () => clearTimeout(id)
 *                        -> React calls this before the next run, so only the
 *                           LAST timer survives. It also runs on unmount, so no
 *                           setState after unmount.
 *
 * Dry run (delay 500, keys at t=0,100,200, then quiet):
 *   t=0   value "r"   effect: timer A (fires 500)
 *   t=100 value "re"  cleanup A cleared; timer B (fires 600)
 *   t=200 value "rea" cleanup B cleared; timer C (fires 700)
 *   t=700 timer C fires -> debounced = "rea" -> ONE search
 *
 * WHY it works: the effect's cleanup is the "cancel previous call" step of a
 * debounce. The hook needs no refs and no manual timer bookkeeping.
 *
 * Time: O(1) per change. Space: O(1), one pending timer at a time.
 */
export function useDebounce(value, delay = 500) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}

export function DebouncedSearch({ delay = 500, onSearch = () => {} }) {
  const [text, setText] = useState('');
  const debounced = useDebounce(text, delay);

  // The "API call" depends on the debounced value only.
  useEffect(() => {
    if (debounced) onSearch(debounced);
  }, [debounced, onSearch]);

  return (
    <div>
      <input aria-label="debounced search" value={text} onChange={(e) => setText(e.target.value)} />
      <p>Searching for: {debounced || '—'}</p>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useDebouncedCallback: debounce the FUNCTION, not the value.
 *    Useful when there is no state to debounce (e.g. saving a draft on input,
 *    resize handlers). The timer and the latest callback live in refs, so the
 *    returned function is stable across renders.
 *    + No extra render for the debounced value; easy to add cancel/flush.
 *    - More code; you must keep the latest callback in a ref or you call a
 *      stale closure.
 *
 * B) useDeferredValue (React 18+): `const deferred = useDeferredValue(text)`.
 *    + Built in. Keeps typing responsive while an expensive RENDER lags behind.
 *    - It is NOT a debounce: there is no fixed delay and it doesn't reduce
 *      network requests. Use it for slow rendering, not for API calls.
 *
 * C) A library hook (use-debounce, lodash.debounce + useMemo).
 *    + Battle-tested (leading/trailing/maxWait).
 *    - In an interview they want to see you write it.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 2 (useDebounce) first: it's
 * 6 lines and shows you understand effect cleanup. Mention useDebouncedCallback
 * for the no-state case and useDeferredValue as "not the same thing".
 */
export function useDebouncedCallback(callback, delay = 500) {
  const callbackRef = useRef(callback);
  const timerRef = useRef(null);

  // Always call the latest callback without re-creating the debounced function.
  useEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const debouncedRef = useRef(null);
  if (!debouncedRef.current) {
    debouncedRef.current = (...args) => {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => callbackRef.current(...args), delay);
    };
  }
  return debouncedRef.current;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Results come back out of order — 're' resolves after 'react'. Fix it."
 *    -> In the search effect, use an `ignore` flag or AbortController in the
 *       cleanup so only the latest request can set state.
 * 2. "Add a loading indicator that shows while the user is still typing."
 *    -> `const isPending = text !== debounced`.
 * 3. "Make the first keystroke search immediately (leading edge)."
 *    -> Track a ref `isFirst`; or switch to useDebouncedCallback with leading option.
 * 4. "Why is onSearch in the dependency array? What if the parent passes an
 *    inline function?" -> The effect would re-run each parent render; the
 *    parent should wrap it in useCallback, or store it in a ref.
 * 5. "Debounce vs throttle — which for a scroll handler?" -> Throttle: you
 *    want regular updates while scrolling, not one at the end.
 * 6. "How would you test this?" -> Fake timers: vi.useFakeTimers(), type,
 *    advance 499ms (nothing), advance 1ms (one call). See the .test.jsx file.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. No cleanup: `useEffect(() => { setTimeout(...) }, [value])` delays but
 *    doesn't debounce (the same bug as Approach 1).
 * 2. Debouncing the input's own state: `value={debouncedText}` makes the input
 *    lag and drop characters. Debounce the derived work, keep the input fast.
 * 3. Creating the debounced function inside render:
 *      const debounced = debounce(fn, 500);   // new timer closure every render
 *    Every render gets a fresh debounce with its own timer, so nothing is
 *    debounced. Use a ref (or useMemo) to keep one instance.
 * 4. Forgetting `delay` in the dependency array: changing the delay prop
 *    has no effect until value changes.
 * 5. Calling the API inside the setTimeout of the hook: the hook should only
 *    delay a value; keep side effects in the consumer.
 * 6. Confusing useDeferredValue with debounce (see Approach 3B).
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 03-use-debounce` (see 03-use-debounce.test.jsx).
export default function Demo() {
  const [naiveLog, setNaiveLog] = useState([]);
  const [goodLog, setGoodLog] = useState([]);
  const logNaive = (q) => setNaiveLog((l) => [...l, q]);
  const logGood = useRef((q) => setGoodLog((l) => [...l, q])).current;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (timers never cancelled)</h3>
        <NaiveDebouncedSearch onSearch={logNaive} />
        <p>Searches fired: {naiveLog.length}</p>
        <ol>{naiveLog.map((q, i) => <li key={i}>{q}</li>)}</ol>
      </section>
      <section>
        <h3>Approach 2: useDebounce</h3>
        <DebouncedSearch onSearch={logGood} />
        <p>Searches fired: {goodLog.length}</p>
        <ol>{goodLog.map((q, i) => <li key={i}>{q}</li>)}</ol>
      </section>
    </div>
  );
}
