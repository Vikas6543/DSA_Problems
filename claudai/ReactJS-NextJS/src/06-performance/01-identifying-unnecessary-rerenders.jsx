/**
 * ==========================================================================
 * Performance | Q01: Identifying and fixing unnecessary re-renders
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A dashboard has a clock-like "tick" counter and a product list. Every tick
 *    re-renders the whole list, although the list's data didn't change.
 *      a) PROVE it (render counters, React DevTools Profiler).
 *      b) Find WHY each component rendered.
 *      c) Fix it so a tick re-renders only what displays the tick.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a component re-renders when (1) its own
 *      state changes, (2) its PARENT re-renders (props don't matter by
 *      default!), (3) a context it reads changes. "Unnecessary" = rendered but
 *      produced the same output. A re-render is not a DOM update — React
 *      diffs and commits nothing — but it still costs CPU.
 *    - Ask the interviewer: is it actually slow (measure first)? Which
 *      interaction? How many rows? Can we change the component structure?
 *    - Expected output: a measurement, the cause ("parent re-render + new
 *      object/function props each render"), and a fix.
 *    - Solution path: measure -> find the trigger -> cheapest fix first
 *      (move state down / pass children — see 02-state-colocation...) -> then
 *      memo + STABLE props (useMemo for objects/arrays, useCallback for
 *      functions). memo with unstable props does nothing.
 *    - Edge cases: StrictMode doubles renders in dev (profile a production
 *      build for real numbers); memo is shallow (Object.is per prop);
 *      children passed as JSX are a new object every render too.
 *    - Basics of the tools: src/03-hooks/04-usememo.jsx and
 *      src/03-hooks/05-usecallback-and-react-memo.jsx.
 *
 *    REACT DEVTOOLS PROFILER — HOW TO (say this in the interview)
 *      1. Install React Developer Tools -> open the "Profiler" tab.
 *      2. Settings (gear) -> Profiler -> tick "Record why each component
 *         rendered while profiling". Components tab -> tick "Highlight updates
 *         when components render" to see flashing boxes live.
 *      3. Press record, do the slow interaction (click Tick), stop.
 *      4. Flamegraph: grey = did not render; coloured = rendered (yellow =
 *         slow). Hover a bar: "Why did this render? The parent component
 *         rendered" / "Props changed: (onSelect)" / "Context changed".
 *      5. Ranked chart: the most expensive components of that commit.
 *      6. Fix, record again, compare commit durations.
 *      For production numbers use the profiling build (react-dom/profiling)
 *      or the <Profiler> component (Approach 3).
 */
import { Profiler, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

export const meta = {
  title: 'Identifying and fixing unnecessary re-renders',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const PRODUCTS = Array.from({ length: 6 }, (_, i) => ({
  id: i + 1,
  name: `Product ${i + 1}`,
  inStock: i % 3 !== 0,
}));

// Counts COMMITS of a component and writes them into a <span> directly
// (writing to state would itself cause renders). StrictMode runs mount effects
// twice in dev, so a new component may start at 2 — watch the growth.
function useCommitCount() {
  const count = useRef(0);
  const el = useRef(null);
  useEffect(() => {
    count.current += 1;
    if (el.current) el.current.textContent = String(count.current);
  });
  return el;
}
const Count = ({ el }) => <small style={{ color: '#a33' }}> [commits: <span ref={el}>0</span>]</small>;

// ==========================================================================
// 2. APPROACH 1 — NAIVE: "I added memo but it still re-renders"
// ==========================================================================
/*
 * Logic: the parent owns `tick` and `selected`, filters the list inline and
 * passes an inline style object and an inline onSelect arrow. The developer
 * already wrapped ProductRow in memo — but it re-renders on every tick anyway.
 *
 * Why (what the Profiler says: "Props changed: items, onSelect, style"):
 *   - PRODUCTS.filter(...) returns a NEW array every render.
 *   - (id) => setSelected(id) is a NEW function every render.
 *   - style={{ padding: 4 }} is a NEW object every render.
 *   memo compares each prop with Object.is -> new reference -> "changed".
 *
 * Dry run:
 *   mount       -> Parent 1, List 1, each Row 1
 *   click Tick  -> Parent 2 -> new items/onSelect/style -> List 2, Rows 2
 *   click Tick  -> everything again. 1 + 1 + 4 rows = 6 renders per tick
 *                 (in-stock rows), only 1 of them was needed.
 *
 * Renders per tick: O(rows).
 */
const NaiveProductRow = memo(function NaiveProductRow({ product, onSelect, style, selected }) {
  const el = useCommitCount();
  return (
    <li style={style}>
      <button onClick={() => onSelect(product.id)} aria-pressed={selected}>
        {selected ? '✓ ' : ''}{product.name}
      </button>
      <Count el={el} />
    </li>
  );
});

const NaiveProductList = memo(function NaiveProductList({ items, onSelect, style, selectedId }) {
  const el = useCommitCount();
  return (
    <ul>
      <Count el={el} />
      {items.map((p) => (
        <NaiveProductRow key={p.id} product={p} onSelect={onSelect} style={style} selected={p.id === selectedId} />
      ))}
    </ul>
  );
});

export function NaiveDashboard() {
  const [tick, setTick] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const el = useCommitCount();
  const inStock = PRODUCTS.filter((p) => p.inStock); // new array every render

  return (
    <div>
      <button onClick={() => setTick((t) => t + 1)}>Tick ({tick})</button>
      <Count el={el} />
      <NaiveProductList
        items={inStock}
        onSelect={(id) => setSelectedId(id)} // new function every render
        style={{ padding: 4 }} // new object every render
        selectedId={selectedId}
      />
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — FIXED: memo + stable props
// ==========================================================================
/*
 * Why approach 1 can be improved: memo only works if every prop is
 * referentially stable when its meaning hasn't changed.
 *
 * Code explanation:
 *   - ROW_STYLE hoisted to module scope: a constant never needs useMemo.
 *   - useMemo(() => PRODUCTS.filter(...), []) -> same array until deps change.
 *     (In real code the dep would be [products, filter].)
 *   - useCallback((id) => setSelectedId(id), []) -> setState is stable, so
 *     the callback can have empty deps.
 *   - Row gets `selected` as a BOOLEAN, not selectedId: when selection moves,
 *     only the 2 rows whose boolean flipped re-render, not all rows.
 *
 * Dry run:
 *   click Tick    -> Parent re-renders; List props all Object.is-equal -> SKIP
 *                    List and every Row. Renders per tick: 1 (the parent).
 *   select row 2  -> selectedId changes -> List re-renders; Row 2 (false->true)
 *                    re-renders; other rows skip (props equal).
 *
 * Renders per tick: O(1). Cost: memo's shallow compare per prop per render.
 */
const ROW_STYLE = { padding: 4 };

const ProductRow = memo(function ProductRow({ product, onSelect, style, selected }) {
  const el = useCommitCount();
  return (
    <li style={style}>
      <button onClick={() => onSelect(product.id)} aria-pressed={selected}>
        {selected ? '✓ ' : ''}{product.name}
      </button>
      <Count el={el} />
    </li>
  );
});

const ProductList = memo(function ProductList({ items, onSelect, selectedId }) {
  const el = useCommitCount();
  return (
    <ul>
      <Count el={el} />
      {items.map((p) => (
        <ProductRow key={p.id} product={p} onSelect={onSelect} style={ROW_STYLE} selected={p.id === selectedId} />
      ))}
    </ul>
  );
});

export function Dashboard({ onRender }) {
  const [tick, setTick] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const el = useCommitCount();
  const inStock = useMemo(() => PRODUCTS.filter((p) => p.inStock), []);
  const handleSelect = useCallback((id) => setSelectedId(id), []);

  const list = <ProductList items={inStock} onSelect={handleSelect} selectedId={selectedId} />;
  return (
    <div>
      <button onClick={() => setTick((t) => t + 1)}>Tick ({tick})</button>
      <Count el={el} />
      {onRender ? <Profiler id="ProductList" onRender={onRender}>{list}</Profiler> : list}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS / TOOLS
// ==========================================================================
/*
 * A) Restructure instead of memoizing: move `tick` into its own <TickButton/>
 *    so the parent never re-renders. Usually the best fix
 *    (src/06-performance/02-state-colocation-and-moving-state-down.jsx).
 *
 * B) <Profiler id onRender> — measure in code (works in production builds
 *    that enable profiling). onRender(id, phase, actualDuration, baseDuration, ...)
 *    actualDuration = time spent rendering this commit (with memo savings);
 *    baseDuration = estimated time to render the whole subtree without memo.
 *    The demo below logs it on screen.
 *
 * C) React Compiler (babel-plugin-react-compiler, stable in 2025): auto-memoizes
 *    components and values at build time, making most manual memo/useMemo/
 *    useCallback unnecessary. Still worth knowing WHY it works.
 *
 * D) why-did-you-render (library) — logs avoidable re-renders in dev.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: "Measure first with the Profiler, then try
 * a structural fix (move state down / children); if a component is genuinely
 * expensive, memo it and stabilise its props with useMemo/useCallback."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Does a re-render mean the DOM changed?" -> No. Render = calling your
 *    function + diffing. Commit touches the DOM only where output differs.
 * 2. "Why not memo everything?" -> Comparing props costs time and memory; for
 *    cheap components it's slower than just rendering. And it breaks silently
 *    as soon as someone passes an inline object.
 * 3. "Does memo stop re-renders from context or own state?" -> No, only from
 *    the parent with equal props.
 * 4. "children prop and memo?" -> <Memo><div/></Memo> — the children element
 *    is a new object every render, so memo always sees a change.
 * 5. "Custom comparison?" -> memo(Comp, (prev, next) => equal) — return TRUE
 *    to skip. Easy to get wrong (stale callbacks); prefer stable props.
 * 6. "Why are numbers doubled in dev?" -> StrictMode double-invokes render
 *    (and mount effects) to find impure code. Profile a production build.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. memo + inline props:  <Row style={{}} onClick={() => f(id)} />  -> useless memo.
 * 2. useCallback without memo on the child: stable function, but the child
 *    re-renders anyway because its parent did.
 * 3. Wrong deps: useCallback(() => save(form), []) -> stale `form` forever.
 * 4. Optimising without measuring (or measuring a dev build with StrictMode).
 * 5. Passing the whole object (selectedId) to every row instead of a derived
 *    boolean -> every row re-renders when the selection changes.
 * 6. Using index as key while reordering — remounts/re-renders the wrong rows.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, open this question in the gallery, click Tick on both sides.
export default function Demo() {
  const logRef = useRef(null);
  const lines = useRef([]);
  const onRender = useCallback((id, phase, actualDuration) => {
    // Don't setState here: Demo would re-render -> Dashboard -> Profiler ->
    // onRender -> setState ... an infinite loop. Write to the DOM instead.
    lines.current = [`${id} ${phase}: actualDuration ${actualDuration.toFixed(2)}ms`, ...lines.current].slice(0, 4);
    if (logRef.current) logRef.current.textContent = lines.current.join('\n');
  }, []);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: memo + unstable props</h3>
        <NaiveDashboard />
      </section>
      <section>
        <h3>Approach 2: memo + stable props</h3>
        <Dashboard onRender={onRender} />
        <p>&lt;Profiler&gt; log (on Tick, actualDuration ≈ 0 because the list was skipped):</p>
        <pre ref={logRef} style={{ fontSize: 12 }} />
      </section>
    </div>
  );
}
