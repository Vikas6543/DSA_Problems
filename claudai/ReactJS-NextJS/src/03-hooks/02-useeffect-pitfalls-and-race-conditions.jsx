/**
 * ==========================================================================
 * Hooks | Q02: useEffect pitfalls — infinite loops, object deps, stale closures, fetch races
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A search box fetches results for the current query. Responses from the
 *    (fake) server take longer for short queries, so they can arrive OUT OF
 *    ORDER. Make sure the screen always shows results for the LATEST query.
 *    Along the way, find and fix three classic effect bugs:
 *      a) an object dependency that re-runs the effect on every render
 *      b) a stale closure from a missing dependency (counter stuck at 1)
 *      c) an infinite loop (setState inside an effect that depends on it)
 *
 *    Example (fake server: "a" takes 300ms, "ab" takes 100ms):
 *      t=0   type "a"   -> request A starts
 *      t=10  type "ab"  -> request B starts
 *      t=110 B resolves -> show results for "ab"
 *      t=300 A resolves -> BUG: overwrites with results for "a"
 *      Correct: ignore A, keep showing "ab".
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: every effect run captures the props/state
 *      of ITS render (a closure). An async callback that finishes later still
 *      holds the old render's values and can call setState with stale data.
 *    - The fix pattern is always the same: the CLEANUP of the old effect run
 *      marks that run as obsolete (ignore flag) or cancels its work
 *      (AbortController). React runs that cleanup before the next run.
 *    - For deps bugs: deps are compared with Object.is. `{q}` created in render
 *      is a new object every render -> "changed" every render.
 *    - Ask the interviewer: may I cancel the request or just ignore it? Should
 *      an empty query clear results? Do we need loading/error states? Would
 *      they accept React Query (it handles races for you)?
 *    - Expected output: the final screen matches the final query, regardless
 *      of response order.
 *    - Edge cases: unmount during a request, StrictMode double fetch (the
 *      first one is aborted/ignored), errors from aborted requests (don't show
 *      "AbortError" to the user).
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useEffect pitfalls — infinite loops, object deps, stale closures, fetch races',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// Fake API: shorter queries are SLOWER, so responses race.
// Honours AbortSignal like the real fetch does.
export const fakeFetch = (q, { signal } = {}) =>
  new Promise((resolve, reject) => {
    const delay = q.length <= 1 ? 300 : 100;
    const id = setTimeout(() => resolve([`${q} result 1`, `${q} result 2`]), delay);
    signal?.addEventListener('abort', () => {
      clearTimeout(id);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

// Counts effect runs by writing straight to the DOM (no re-render, no loop).
function useRunCounter() {
  const runs = useRef(0);
  const spanRef = useRef(null);
  const bump = () => {
    runs.current += 1;
    if (spanRef.current) spanRef.current.textContent = String(runs.current);
  };
  return [spanRef, bump];
}

function Results({ label, results }) {
  return (
    <ul aria-label={label}>
      {results.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}

// ==========================================================================
// 2. APPROACH 1 — BUGGY: the effects most of us wrote at some point
// ==========================================================================
/*
 * 1a) RACE: fetch in an effect, setState when it resolves, no cleanup.
 *   Dry run (type "a" then "ab" quickly):
 *     render q="a"  -> effect run A: fakeFetch("a") (300ms)
 *     render q="ab" -> effect run B: fakeFetch("ab") (100ms)  (A still pending)
 *     t=110 B resolves -> setResults(ab)  -> screen "ab"    OK
 *     t=300 A resolves -> setResults(a)   -> screen "a"     WRONG (stale)
 *   Requests: 2. Renders: 1 per keystroke + 1 per response (2) = the last one wins.
 *
 * 1b) OBJECT DEP: `const options = { q }` is created during render and used
 *   as a dependency. A new object each render is never Object.is-equal to the
 *   previous one, so the effect runs after EVERY render — e.g. toggling an
 *   unrelated "dark" checkbox re-runs it (a refetch per toggle).
 *
 * 1c) STALE CLOSURE: `setInterval(() => setCount(count + 1), 100)` with [].
 *   The interval callback closed over count=0 from render 1 forever, so it
 *   keeps doing setCount(0 + 1). The counter is stuck at 1.
 *     render 1: count=0, interval created (captures count=0)
 *     tick 1: setCount(0+1) -> render 2: count=1
 *     tick 2: setCount(0+1) -> 1 again (bail out, no change) ... stuck.
 *
 * 1d) INFINITE LOOP (not rendered — it would freeze the page):
 *     useEffect(() => { setItems([...items, x]) }, [items]);
 *   items changes -> effect -> new items array -> effect -> ... forever.
 */
export function BuggySearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (!query) return;
    fakeFetch(query).then((data) => setResults(data)); // no cleanup -> races
  }, [query]);

  return (
    <div>
      <input aria-label="buggy search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Results label="buggy results" results={results} />
    </div>
  );
}

export function ObjectDepBuggy({ onRun = () => {} }) {
  const [q] = useState('react');
  const [dark, setDark] = useState(false);
  const [runsRef, bump] = useRunCounter();
  const options = { q }; // NEW object every render

  useEffect(() => {
    onRun(options.q); // imagine fetch(options)
    bump();
  }, [options]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <label>
        <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />
        buggy dark mode
      </label>
      <p>
        Effect runs: <span ref={runsRef}>0</span>
      </p>
    </div>
  );
}

export function StaleIntervalCounter({ intervalMs = 1000 }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCount(count + 1), intervalMs); // count is always 0 here
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- lying to React
  return <p>Stale counter: {count}</p>;
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: ignore flag, primitive deps, functional updates
// ==========================================================================
/*
 * 2a) RACE FIX with an `ignore` flag (the pattern in the React docs).
 *   Each effect run has its own `let ignore = false`. The cleanup of run A
 *   sets A's flag to true. When A's promise finally resolves it checks the
 *   flag and does nothing.
 *   Dry run:
 *     render q="a"  -> run A (ignoreA=false), fetch "a"
 *     render q="ab" -> cleanup A: ignoreA=true; run B (ignoreB=false), fetch "ab"
 *     t=110 B resolves, ignoreB=false -> setResults(ab)
 *     t=300 A resolves, ignoreA=true  -> skipped
 *   Requests: 2 (A still finishes on the network, we just drop its result).
 *   Works for ANY promise, even ones you can't cancel.
 *
 * 2b) OBJECT DEP FIX: depend on the primitive `q`, and create the object
 *   INSIDE the effect. (Or useMemo the object — see Q04.)
 *
 * 2c) STALE CLOSURE FIX: functional update `setCount(c => c + 1)`. The
 *   callback no longer reads `count` from the closure; React passes the
 *   latest value. [] is now honest.
 *
 * 2d) INFINITE LOOP FIX: don't set state that the effect depends on; usually
 *   the "derived" value should be computed during render, or the update
 *   belongs in an event handler.
 */
export function SafeSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (!query) {
      setResults([]);
      return;
    }
    let ignore = false;
    fakeFetch(query).then((data) => {
      if (!ignore) setResults(data);
    });
    return () => {
      ignore = true; // this run is obsolete: a newer query (or unmount) replaced it
    };
  }, [query]);

  return (
    <div>
      <input aria-label="safe search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Results label="safe results" results={results} />
    </div>
  );
}

export function ObjectDepFixed({ onRun = () => {} }) {
  const [q] = useState('react');
  const [dark, setDark] = useState(false);
  const [runsRef, bump] = useRunCounter();

  useEffect(() => {
    const options = { q }; // created inside the effect
    onRun(options.q);
    bump();
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps -- primitive dep, compared by value

  return (
    <div>
      <label>
        <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />
        fixed dark mode
      </label>
      <p>
        Effect runs: <span ref={runsRef}>0</span>
      </p>
    </div>
  );
}

export function IntervalCounter({ intervalMs = 1000 }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCount((c) => c + 1), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return <p>Correct counter: {count}</p>;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) AbortController — actually CANCEL the old request.
 *    The cleanup calls controller.abort(); fetch rejects with AbortError,
 *    which we swallow.
 *    + Saves bandwidth/server work; the browser really cancels the request.
 *    - Only for APIs that accept a signal; you must filter AbortError out of
 *      your error handling.
 *    In StrictMode the first (simulated) mount's request is aborted instantly.
 *
 * B) A data-fetching library (TanStack Query, SWR, RTK Query) or the React 19
 *    `use()` + Suspense pattern with a cached promise.
 *    + Races, caching, dedupe, retries handled for you. This is what you'd use
 *      in production.
 *    - In an interview they usually want to see you handle it by hand first.
 *
 * C) "Latest request id" ref: `const reqId = ++latestRef.current` and only
 *    apply the response if `reqId === latestRef.current`.
 *    + Works outside effects (e.g. in event handlers).
 *    - Manual bookkeeping; the ignore flag does the same with less code.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: the ignore flag (Approach 2) first, then
 * upgrade to AbortController and say "in production I'd use React Query".
 */
export function AbortSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!query) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    fakeFetch(query, { signal: controller.signal })
      .then((data) => {
        setResults(data);
        setError(null);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message); // aborts are expected
      });
    return () => controller.abort();
  }, [query]);

  return (
    <div>
      <input aria-label="abort search" value={query} onChange={(e) => setQuery(e.target.value)} />
      {error && <p role="alert">{error}</p>}
      <Results label="abort results" results={results} />
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Ignore flag or AbortController — which is better?"
 *    -> AbortController also cancels the network work; the ignore flag works
 *       for any promise. Often you use both ideas together.
 * 2. "Why does my effect fetch twice in development?"
 *    -> StrictMode remount. With a proper cleanup the first one is ignored/
 *       aborted, so the user sees one correct result.
 * 3. "How do you avoid an object/function dependency re-running the effect?"
 *    -> Depend on primitives; move the object/function inside the effect; or
 *       memoize it (useMemo/useCallback) in the parent.
 * 4. "The linter says add `onSuccess` to deps but then it loops. What now?"
 *    -> The parent passes a new function each render. Memoize it in the
 *       parent, or keep the latest callback in a ref (React 19.2's
 *       useEffectEvent is made for exactly this "read latest, don't re-run").
 * 5. "How would you show a loading state without flicker?"
 *    -> Keep the previous results while loading (`isLoading` flag), or use
 *       useTransition / Suspense.
 * 6. "What happens if the component unmounts mid-request?"
 *    -> Cleanup runs: ignore=true / abort(). No state update after unmount.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. No cleanup for async work -> out-of-order results (Approach 1a).
 * 2. Objects/arrays/functions created in render as deps -> effect runs every
 *    render (1b).
 * 3. `[]` while reading state -> stale closure (1c). Use functional updates
 *    or list the dependency.
 * 4. Updating state the effect depends on -> infinite loop:
 *      useEffect(() => setList([...list, 1]), [list]);
 * 5. Showing AbortError to the user as a real error.
 * 6. `useEffect(async () => ...)` — returns a promise instead of a cleanup.
 * 7. Silencing the exhaustive-deps lint rule instead of restructuring the code.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Type "a" then
// quickly "b" into each box and watch the buggy one flip back to "a".
// Tests: `npm test -- 02-useeffect-pitfalls` (see the .test.jsx file).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: buggy</h3>
        <BuggySearch />
        <ObjectDepBuggy />
        <StaleIntervalCounter />
      </section>
      <section>
        <h3>Approach 2: correct</h3>
        <SafeSearch />
        <ObjectDepFixed />
        <IntervalCounter />
      </section>
      <section>
        <h3>Approach 3A: AbortController</h3>
        <AbortSearch />
      </section>
    </div>
  );
}
