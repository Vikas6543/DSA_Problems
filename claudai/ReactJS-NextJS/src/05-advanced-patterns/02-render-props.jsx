/**
 * ==========================================================================
 * Advanced Patterns | Q02: Render Props (MouseTracker, DataFetcher)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build reusable components that own some logic and let the CALLER decide
 *    what to render:
 *      - <MouseTracker render={({ x, y }) => ...} />  tracks the pointer inside a box.
 *      - <DataFetcher query="react">{({ data, loading, error }) => ...}</DataFetcher>
 *        fetches from a fake API and hands the state to a function child.
 *    Then show the same logic as hooks and compare.
 *
 *    Example:
 *      <DataFetcher query="react">
 *        {({ loading, data }) => loading ? 'Loading...' : data.join(', ')}
 *      </DataFetcher>
 *      -> "Loading..." then "react-dom, react-router, react-query"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a "render prop" is a prop whose value is a
 *      FUNCTION that returns JSX. The component calls it with its internal
 *      state: `return render(state)`. It's inversion of control — the
 *      component owns behaviour, the caller owns markup. `children` as a
 *      function is the same pattern.
 *    - Ask the interviewer: `render` prop or function-as-children? Must the
 *      fetcher cancel stale requests? Do we need refetch?
 *    - Expected output: components that hold state and call the function prop;
 *      a hooks version; a short "why hooks mostly replaced this".
 *    - Solution path: hold state in the component -> call `props.render(state)`
 *      in the return. For the fetcher, an effect with an ignore flag / abort.
 *    - Edge cases: query changes while a request is in flight (race), unmount
 *      during a request, the render function is a new arrow each parent render
 *      (fine, but it defeats React.memo on the provider component).
 */
import { useEffect, useState } from 'react';

export const meta = {
  title: 'Render Props (MouseTracker, DataFetcher)',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

const DB = {
  react: ['react-dom', 'react-router', 'react-query'],
  vue: ['vue-router', 'pinia'],
};

export const fakeFetch = (q, { signal } = {}) =>
  new Promise((resolve, reject) => {
    const delay = q === 'slow' ? 300 : 100;
    const id = setTimeout(() => {
      if (q === 'fail') reject(new Error('Server error'));
      else resolve(DB[q] ?? []);
    }, delay);
    signal?.addEventListener('abort', () => {
      clearTimeout(id);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

// ==========================================================================
// 2. APPROACH 1 — NAIVE: logic copy-pasted into each component
// ==========================================================================
/*
 * Logic: every component that needs the mouse position writes its own state +
 * handler. Two components = two copies.
 *
 * What's wrong: duplicated logic; a bug fix (e.g. use offset relative to the
 * box) must be made in every copy. And the fetch version below has no race
 * protection: if "slow" resolves after "react", the old result overwrites
 * the new one.
 *
 * Dry run (fetch race): query "slow" -> request A (300ms); user switches to
 * "react" -> request B (100ms). t=100 B resolves -> data = react list.
 * t=300 A resolves -> data = [] for "slow"  => UI shows results for the OLD query.
 *
 * Renders: 1 per mousemove; 2 per fetch (loading + done).
 */
export function NaiveMouseLabel() {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  return (
    <div
      data-testid="naive-box"
      onMouseMove={(e) => setPos({ x: e.clientX, y: e.clientY })}
      style={{ height: 60, border: '1px dashed gray' }}
    >
      Naive: {pos.x}, {pos.y}
    </div>
  );
}

export function NaiveFetcher({ query }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    fakeFetch(query).then(setData); // BUG: no cancellation, last-to-resolve wins
  }, [query]);
  return <p data-testid="naive-result">Naive result: {data ? data.join(', ') || '(none)' : '...'}</p>;
}

// ==========================================================================
// 3. APPROACH 2 — RENDER PROPS
// ==========================================================================
/*
 * Why it's better: the logic lives in ONE component; each caller passes a
 * function describing the UI. MouseTracker doesn't know if you draw a label,
 * a cat image or a tooltip.
 *
 * Code explanation:
 *   MouseTracker: state {x,y}; onMouseMove updates it; returns
 *     <div ...>{render(pos)}</div>  <- calls the caller's function.
 *   DataFetcher: state {data, loading, error}; effect on [query] with an
 *     AbortController, cleanup aborts the previous request (fixes the race and
 *     StrictMode's double effect). Returns children(state).
 *
 * Dry run (DataFetcher, query "react"):
 *   render 1: loading=true -> children shows "Loading..."
 *   effect: request starts (StrictMode: start, abort, start again)
 *   t=100 resolve -> setState -> render 2: loading=false, data=[...] -> list
 *
 * Renders: 1 per state change. Requests: 1 per query change (stale ones aborted).
 */
export function MouseTracker({ render }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  return (
    <div
      data-testid="tracker-box"
      onMouseMove={(e) => setPos({ x: e.clientX, y: e.clientY })}
      style={{ height: 60, border: '1px dashed teal' }}
    >
      {render(pos)}
    </div>
  );
}

export function DataFetcher({ query, children }) {
  const [state, setState] = useState({ data: null, loading: true, error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    fakeFetch(query, { signal: controller.signal })
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ data: null, loading: false, error });
      });
    return () => controller.abort();
  }, [query]);

  return children(state);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Custom hooks (the modern replacement):
 *      const pos = useMousePosition();   const { data } = useFetch(query);
 *    + No extra nesting ("callback pyramid" when you combine 3 render props),
 *      values are plain variables you can use anywhere in the component.
 *    - A hook can't render a wrapper element (MouseTracker owns the <div> that
 *      receives events) — the caller must attach handlers/refs itself.
 *
 * B) Function-as-children vs `render` prop: identical pattern, different prop
 *    name. Libraries used both (Formik, Downshift, React Router v4 <Route render>).
 *
 * C) HOC (Q01): `withMouse(Component)` injects `mouse` as a prop. Less
 *    explicit (where does `mouse` come from?) and risks prop collisions.
 *
 * Render props are still useful when the logic needs to control WHERE the
 * caller's UI goes (virtualized lists: `renderItem`, headless UI libraries,
 * <Suspense fallback>-style slots).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write a render-prop component to prove you
 * know the pattern, then say "in new code I'd write useMousePosition/useFetch;
 * I'd keep render props for slot-style APIs like renderItem".
 */
export function useMousePosition() {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const onMouseMove = (e) => setPos({ x: e.clientX, y: e.clientY });
  return { ...pos, onMouseMove };
}

export function useFetch(query) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    fakeFetch(query, { signal: controller.signal })
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ data: null, loading: false, error });
      });
    return () => controller.abort();
  }, [query]);
  return state;
}

function HookMouse() {
  const { x, y, onMouseMove } = useMousePosition();
  return (
    <div onMouseMove={onMouseMove} style={{ height: 60, border: '1px dashed purple' }}>
      Hook: {x}, {y}
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What is a render prop?" -> A function prop the component calls to know
 *    what to render, passing its internal state.
 * 2. "Does passing an inline function hurt performance?" -> It's a new function
 *    every render, so React.memo on the provider never bails out. Usually fine;
 *    hoist/useCallback only if profiling shows a problem.
 * 3. "Why did hooks replace most render props?" -> Same logic sharing without
 *    nesting and wrapper components; composes linearly.
 * 4. "Where are render props still used?" -> renderItem in lists (FlatList,
 *    react-window), headless libraries (Downshift), slot-like APIs.
 * 5. "How do you prevent the fetch race?" -> AbortController/ignore flag in the
 *    effect cleanup — only the latest request may set state.
 * 6. "Is `children` as a function allowed?" -> Yes, children is just a prop;
 *    it can be any value, including a function.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Rendering `{children}` when children is a function -> "Functions are not
 *    valid as a React child" warning. Call it: `children(state)`.
 * 2. Calling the render prop as a component: <render /> -> hooks inside it now
 *    belong to a new component type each render.
 * 3. No cleanup in the fetcher (race + setState after unmount).
 * 4. Nesting 3–4 render props ("wrapper hell") when hooks would be flat.
 * 5. Wrapping the provider in React.memo and expecting it to skip renders
 *    while passing an inline render function.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 02-render-props`.
export default function Demo() {
  const [query, setQuery] = useState('react');
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: copy-paste logic</h3>
        <NaiveMouseLabel />
        <NaiveFetcher query={query} />
      </section>
      <section>
        <h3>Approach 2: render props</h3>
        <MouseTracker render={({ x, y }) => <span>Render prop: {x}, {y}</span>} />
        <label>
          query{' '}
          <select aria-label="query" value={query} onChange={(e) => setQuery(e.target.value)}>
            <option value="react">react</option>
            <option value="vue">vue</option>
            <option value="slow">slow</option>
            <option value="fail">fail</option>
          </select>
        </label>
        <DataFetcher query={query}>
          {({ data, loading, error }) =>
            loading ? (
              <p>Loading...</p>
            ) : error ? (
              <p role="alert">{error.message}</p>
            ) : (
              <p data-testid="rp-result">Result: {data.join(', ') || '(none)'}</p>
            )
          }
        </DataFetcher>
      </section>
      <section>
        <h3>Approach 3: hooks</h3>
        <HookMouse />
      </section>
    </div>
  );
}
