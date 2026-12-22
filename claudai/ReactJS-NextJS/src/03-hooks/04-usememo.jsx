/**
 * ==========================================================================
 * Hooks | Q04: useMemo — cache expensive calculations and keep references stable
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A product list (thousands of items) can be filtered by a search query
 *    and sorted by price. The page also has a "dark theme" toggle. Today:
 *      a) toggling the theme re-runs the slow filter + sort, so it lags;
 *      b) a child that fetches a summary in a useEffect re-runs its effect on
 *         every parent render, because it receives a `filters` object.
 *    Fix both, and explain when useMemo is NOT worth it.
 *
 *    Example:
 *      type "app" -> filter+sort runs once               (needed)
 *      toggle theme -> filter+sort runs 0 times           (was 1 — the bug)
 *      toggle theme -> child's effect runs 0 times        (was 1 — the bug)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a component re-runs ALL of its body on
 *      every render, for any reason (its own state, its parent). useMemo
 *      says: "keep the result from last time unless one of these deps changed".
 *        const visible = useMemo(() => compute(a, b), [a, b]);
 *      Deps are compared with Object.is, one by one.
 *    - It solves two different problems — say both:
 *        1) SKIP WORK: an expensive calculation (measure first: >1ms).
 *        2) KEEP A STABLE REFERENCE: an object/array passed to a memo() child
 *           or used as an effect/useMemo dependency. `{}` !== `{}`, so a fresh
 *           object each render looks "changed" every render.
 *    - Ask the interviewer: how large is the list? Is it actually slow
 *      (profile it)? Is the React Compiler enabled (it memoizes for you)?
 *    - Expected output: the expensive function runs only when query, sort or
 *      items change; the child's effect runs only when filters change.
 *    - Edge cases: deps that are themselves new every render (memo becomes
 *      useless); mutating the input array (`items.sort()` sorts the PROP in
 *      place); StrictMode calls the calculation twice in development.
 */
import { useEffect, useMemo, useRef, useState } from 'react';

export const meta = {
  title: 'useMemo — cache expensive calculations and keep references stable',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const FRUITS = ['apple', 'banana', 'cherry', 'grape', 'mango', 'orange', 'peach', 'pear'];

// Deterministic fake data: { id, name, price }.
export function makeProducts(n) {
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `${FRUITS[i % FRUITS.length]} ${i + 1}`,
    price: ((i * 37) % 500) + 1,
  }));
}

// The "expensive" pure function. `onCompute` lets the demo and tests count calls.
export function filterAndSort(products, query, sortDir, onCompute = () => {}) {
  onCompute();
  const q = query.trim().toLowerCase();
  const filtered = q ? products.filter((p) => p.name.includes(q)) : products;
  // Copy before sorting: Array.prototype.sort mutates in place.
  return [...filtered].sort((a, b) => (sortDir === 'asc' ? a.price - b.price : b.price - a.price));
}

// A child that "fetches" a summary whenever its filters change.
function Summary({ filters, onEffect }) {
  useEffect(() => {
    onEffect(filters); // imagine: fetch(`/api/summary?q=${filters.query}&sort=${filters.sortDir}`)
  }, [filters, onEffect]);
  return (
    <p>
      Summary for "{filters.query}" ({filters.sortDir})
    </p>
  );
}

function Controls({ prefix, query, setQuery, sortDir, setSortDir, dark, setDark }) {
  return (
    <div>
      <input aria-label={`${prefix} query`} value={query} onChange={(e) => setQuery(e.target.value)} />
      <button onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}>
        {prefix} sort {sortDir}
      </button>
      <label>
        <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />
        {prefix} dark theme
      </label>
    </div>
  );
}

const noop = () => {};

// ==========================================================================
// 2. APPROACH 1 — NAIVE: compute in render, build objects in render
// ==========================================================================
/*
 * Logic: call filterAndSort directly in the body and pass `{ query, sortDir }`
 * to the Summary child.
 *
 * Why it's wrong:
 *   - The theme toggle changes `dark` -> the component re-renders -> the body
 *     runs again -> filterAndSort runs again over thousands of items even
 *     though query/sort didn't change.
 *   - `filters` is a NEW object every render. Summary's effect depends on it,
 *     Object.is(oldFilters, newFilters) is false, so the effect (the fetch)
 *     re-runs on every theme toggle.
 *
 * Dry run (start, then toggle theme twice):
 *   render 1: compute #1, effect #1
 *   toggle:   render 2: compute #2, new filters obj -> effect #2
 *   toggle:   render 3: compute #3, new filters obj -> effect #3
 *
 * Time: O(n log n) on EVERY render (filter O(n) + sort O(n log n)).
 */
export function NaiveProductList({ products, onCompute = noop, onEffect = noop }) {
  const [query, setQuery] = useState('');
  const [sortDir, setSortDir] = useState('asc');
  const [dark, setDark] = useState(false);

  const visible = filterAndSort(products, query, sortDir, onCompute); // every render
  const filters = { query, sortDir }; // new object every render

  return (
    <div style={{ background: dark ? '#222' : 'transparent', color: dark ? '#eee' : 'inherit' }}>
      <Controls prefix="naive" {...{ query, setQuery, sortDir, setSortDir, dark, setDark }} />
      <Summary filters={filters} onEffect={onEffect} />
      <p>naive count: {visible.length}</p>
      <ul>
        {visible.slice(0, 5).map((p) => (
          <li key={p.id}>
            {p.name} — {p.price}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: useMemo for the work and for the object
// ==========================================================================
/*
 * Why approach 1 can be improved: the result only depends on
 * (products, query, sortDir), and the filters object only on (query, sortDir).
 * Tell React exactly that.
 *
 * Code explanation:
 *   const visible = useMemo(
 *     () => filterAndSort(products, query, sortDir),
 *     [products, query, sortDir]);
 *       -> React stores [result, deps] on the fiber. Next render it compares
 *          each dep with Object.is; all equal -> return the stored result
 *          without calling the function.
 *   const filters = useMemo(() => ({ query, sortDir }), [query, sortDir]);
 *       -> same object reference until query/sort changes, so Summary's
 *          effect does not re-run on a theme toggle.
 *
 * Dry run (start, toggle theme twice, then type "a"):
 *   render 1: compute #1, effect #1
 *   toggle:   deps equal -> cached, filters same ref -> no effect
 *   toggle:   cached, no effect
 *   type "a": query changed -> compute #2, new filters -> effect #2
 *
 * WHY it works: useMemo turns "recompute every render" into "recompute when
 * inputs change". `products` must itself be stable (state, a prop from a
 * stable parent, or a module constant) or the memo misses every time.
 *
 * Time: O(n log n) only when deps change; O(k) dep comparison otherwise.
 * Space: one cached result per useMemo.
 */
export function MemoProductList({ products, onCompute = noop, onEffect = noop }) {
  const [query, setQuery] = useState('');
  const [sortDir, setSortDir] = useState('asc');
  const [dark, setDark] = useState(false);

  const visible = useMemo(
    () => filterAndSort(products, query, sortDir, onCompute),
    [products, query, sortDir], // eslint-disable-line react-hooks/exhaustive-deps -- onCompute is only a test probe
  );
  const filters = useMemo(() => ({ query, sortDir }), [query, sortDir]);

  return (
    <div style={{ background: dark ? '#222' : 'transparent', color: dark ? '#eee' : 'inherit' }}>
      <Controls prefix="memo" {...{ query, setQuery, sortDir, setSortDir, dark, setDark }} />
      <Summary filters={filters} onEffect={onEffect} />
      <p>memo count: {visible.length}</p>
      <ul>
        {visible.slice(0, 5).map((p) => (
          <li key={p.id}>
            {p.name} — {p.price}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (and when NOT to use useMemo)
// ==========================================================================
/*
 * A) Move state down / split the component (no memo at all).
 *    Put the theme toggle in its own component (or pass the list as
 *    `children`) so toggling the theme doesn't re-render the list. The list
 *    component then renders only when its own inputs change.
 *    + Simplest, no deps to maintain. Often the best fix (see 06-performance).
 *    - Needs a component split; not always possible.
 *
 * B) Depend on primitives instead of memoizing the object: pass `query` and
 *    `sortDir` to Summary as separate props and use them as deps.
 *    + No useMemo; primitives compare by value.
 *    - Not possible when an API really needs an object.
 *
 * C) useDeferredValue(query) (Q09): keeps typing responsive while the slow
 *    list re-renders in the background. Solves "typing lags", not "unrelated
 *    renders recompute". Often combined with useMemo.
 *
 * D) React Compiler (React 19 ecosystem): memoizes components and values
 *    automatically at build time. With it on, most manual useMemo goes away.
 *
 * WHEN NOT TO USE useMemo:
 *    - Cheap work: `useMemo(() => a + b, [a, b])`, `items.length`, formatting
 *      one string. The dep comparison + extra closure cost about the same as
 *      the work, and the code is noisier.
 *    - When a dep changes every render anyway (an inline object/function
 *      from the parent) — the cache never hits.
 *    - As a semantic guarantee: React may throw the cache away (e.g. for
 *      offscreen components). Code must still be correct without it.
 *    - For side effects (fetching, subscribing) — that's useEffect.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, after saying "I'd profile it
 * first". Then mention A (move state down) as the fix that needs no memo,
 * and the React Compiler.
 */
// The theme state lives HERE, so toggling it re-renders only this component.
function ThemeToggle() {
  const [dark, setDark] = useState(false);
  return (
    <label>
      <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />
      split dark theme
    </label>
  );
}

function SplitList({ products, onCompute }) {
  const [query, setQuery] = useState('');
  const visible = filterAndSort(products, query, 'asc', onCompute); // no memo needed
  return (
    <div>
      <input aria-label="split query" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p>split count: {visible.length}</p>
    </div>
  );
}

// The theme lives in a sibling, so toggling it never re-renders SplitList.
export function SplitProductPage({ products, onCompute = noop }) {
  return (
    <div>
      <ThemeToggle />
      <SplitList products={products} onCompute={onCompute} />
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "useMemo vs useCallback?" -> useCallback(fn, deps) is
 *    useMemo(() => fn, deps): it caches the function itself. useMemo caches
 *    the RESULT of calling a function. See Q05.
 * 2. "useMemo vs React.memo?" -> React.memo wraps a component and skips its
 *    render if props are shallow-equal. useMemo caches a value inside a
 *    component. They work together: useMemo keeps the props stable so
 *    React.memo can skip.
 * 3. "How do you know something is expensive?" -> console.time around it, or
 *    the React Profiler. Rough bar: over ~1ms on a slow device.
 * 4. "Why does my useMemo function run twice in development?" -> StrictMode
 *    calls it twice to catch impure calculations. Production runs it once.
 * 5. "Is useMemo a guarantee?" -> No, it's a performance hint. React may
 *    discard the cache. Don't use it to "run something once".
 * 6. "The list comes from props as `items={data.filter(...)}` — does your
 *    memo help?" -> No: a new array every parent render breaks the deps.
 *    Fix it at the source (memoize in the parent, or pass `data` + the filter).
 * 7. "What changes with the React Compiler?" -> It inserts memoization
 *    automatically; manual useMemo is mostly unneeded but still allowed.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Memoizing everything "just in case" — more code, little gain, and the
 *    deps become a source of bugs.
 * 2. Missing deps: `useMemo(() => filter(items, query), [items])` — the result
 *    is stale when query changes.
 * 3. Sorting in place inside useMemo: `useMemo(() => items.sort(...), [items])`
 *    mutates the prop/state and returns the SAME array reference, so memo
 *    children and effects never see a change.
 * 4. Inline objects/arrays as deps of useMemo/useEffect — the cache never hits.
 * 5. Side effects inside useMemo (fetch, setState) — it runs during render.
 * 6. Expecting useMemo to fix a parent that re-renders a memo() child with a
 *    new inline callback — that needs useCallback (Q05).
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Toggle the
// theme in each column and watch the "computed" counters.
// Tests: `npm test -- 04-usememo` (see the .test.jsx file).
const PRODUCTS = makeProducts(5000);

// Demo-only probe: counts calls and writes the number straight into a <span>.
// It must NOT use state: a setState per compute would re-render the parent,
// which re-renders the naive list, which computes again... forever.
function useComputeCounter() {
  const count = useRef(0);
  const spanRef = useRef(null);
  const [bump] = useState(() => () => {
    count.current += 1;
    if (spanRef.current) spanRef.current.textContent = String(count.current);
  });
  useEffect(() => {
    spanRef.current.textContent = String(count.current); // show the first-render count
  }, []);
  return [spanRef, bump];
}

export default function Demo() {
  const [naiveSpan, bumpNaive] = useComputeCounter();
  const [memoSpan, bumpMemo] = useComputeCounter();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: compute every render</h3>
        <p>
          computed: <span ref={naiveSpan}>0</span>
        </p>
        <NaiveProductList products={PRODUCTS} onCompute={bumpNaive} />
      </section>
      <section>
        <h3>Approach 2: useMemo</h3>
        <p>
          computed: <span ref={memoSpan}>0</span>
        </p>
        <MemoProductList products={PRODUCTS} onCompute={bumpMemo} />
      </section>
      <section>
        <h3>Approach 3A: move state down</h3>
        <SplitProductPage products={PRODUCTS} />
      </section>
    </div>
  );
}
