/**
 * ==========================================================================
 * Hooks | Q05: useCallback + React.memo — stop a memoized child re-rendering
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A parent has a counter and a list of todos. Each <TodoItem> is wrapped in
 *    React.memo, yet clicking "parent +1" still re-renders EVERY item. Find why
 *    and fix it. Then explain when useCallback/memo are pointless.
 *
 *    Example:
 *      click "parent +1" → expected: 0 TodoItem renders
 *                          actual:   3 TodoItem renders (one per item)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: React.memo skips a re-render only when every
 *      prop is shallow-equal (Object.is) to last time. An inline arrow
 *      `onToggle={(id) => ...}` is a NEW function on every parent render, so
 *      the comparison fails and memo does nothing.
 *    - Ask the interviewer: is the child actually expensive? Is there a
 *      measured problem (React DevTools Profiler)? Is the React Compiler on?
 *    - Expected output: render counters showing items re-render with the
 *      inline handler and do NOT re-render with a stable handler.
 *    - Solution path: make every prop referentially stable: useCallback for
 *      functions, useMemo for objects/arrays, primitives are already fine.
 *      Use a functional setState so the callback needs no dependencies.
 *    - Edge cases: a callback that reads state (stale closure if deps are
 *      wrong), children passed as JSX (`children` is a new object each render
 *      → memo breaks), context consumers re-render regardless of memo.
 */
import { memo, useCallback, useRef, useState } from 'react';

export const meta = {
  title: 'useCallback + React.memo — stop a memoized child re-rendering',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const INITIAL_TODOS = [
  { id: 1, text: 'Learn memo', done: false },
  { id: 2, text: 'Learn useCallback', done: false },
  { id: 3, text: 'Profile before optimizing', done: true },
];

// A memoized child that shows how many times it has rendered.
// (Render counters use a ref mutated during render — fine for a demo; in
// StrictMode dev the counter can increase by 2 per real render.)
const TodoItem = memo(function TodoItem({ todo, onToggle }) {
  const renders = useRef(0);
  renders.current += 1;
  return (
    <li>
      <label>
        <input type="checkbox" checked={todo.done} onChange={() => onToggle(todo.id)} />
        {todo.text}
      </label>{' '}
      <small style={{ color: '#888' }}>(renders: {renders.current})</small>
    </li>
  );
});

// ==========================================================================
// 2. APPROACH 1 — NAIVE: React.memo child + inline handler
// ==========================================================================
/*
 * Logic: wrap TodoItem in memo and expect it to skip re-renders.
 *
 * Why it fails: `onToggle={(id) => ...}` creates a brand-new function every
 * time the parent renders. memo compares props with Object.is:
 *   prevProps.onToggle === nextProps.onToggle  →  false  →  re-render.
 * So memo pays the cost of comparing props AND still re-renders.
 *
 * Dry run:
 *   render 1: count=0, onToggle=fnA → 3 items render
 *   click "parent +1" → render 2: count=1, onToggle=fnB (fnA !== fnB)
 *                     → 3 items re-render (wasted)
 *
 * Renders per parent click: 1 parent + N items.
 */
export function InlineHandlerList() {
  const [count, setCount] = useState(0);
  const [todos, setTodos] = useState(INITIAL_TODOS);

  return (
    <div>
      <button onClick={() => setCount((c) => c + 1)}>parent +1 (count: {count})</button>
      <ul>
        {todos.map((t) => (
          <TodoItem
            key={t.id}
            todo={t}
            onToggle={(id) => setTodos((list) => list.map((x) => (x.id === id ? { ...x, done: !x.done } : x)))}
          />
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: useCallback (with functional update) + memo
// ==========================================================================
/*
 * Logic: create the handler once and reuse the same function reference.
 *
 * Code explanation:
 *   useCallback(fn, [])      → React returns the SAME fn on every render until
 *                              a dependency changes.
 *   setTodos(list => ...)    → functional update: the callback never reads
 *                              `todos` from its closure, so deps can be [] and
 *                              it is never stale.
 *   todo={t}                 → toggling item 2 creates a new object only for
 *                              item 2 (map + spread), so items 1 and 3 keep
 *                              their old object → they skip too.
 *
 * Dry run:
 *   render 1: onToggle=fnA → 3 items render
 *   click "parent +1" → render 2: onToggle=fnA (same) and todos unchanged
 *                     → 0 items re-render
 *   toggle item 2 → todos[1] is a new object → only item 2 re-renders
 *
 * Renders per parent click: 1 parent + 0 items. Per toggle: 1 parent + 1 item.
 *
 * WHY it's better: memo + useCallback only work AS A PAIR. useCallback alone
 * (on a non-memo child, or a DOM element like <button>) does nothing useful.
 */
export function StableHandlerList() {
  const [count, setCount] = useState(0);
  const [todos, setTodos] = useState(INITIAL_TODOS);

  const handleToggle = useCallback((id) => {
    setTodos((list) => list.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
  }, []);

  return (
    <div>
      <button onClick={() => setCount((c) => c + 1)}>parent +1 (count: {count})</button>
      <ul>
        {todos.map((t) => (
          <TodoItem key={t.id} todo={t} onToggle={handleToggle} />
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Move state down (no memo at all). If the counter lives in its own
 *    <Counter/> component, clicking it never re-renders the list. Often the
 *    best fix — restructure before memoizing.
 *    + Zero memo bookkeeping.  - Not always possible (shared state).
 *
 * B) Pass children / "lift content up": <Layout counter={...}>{list}</Layout>.
 *    The `list` element is created by a parent that doesn't re-render, so
 *    React reuses it. Same idea as A.
 *
 * C) useReducer + dispatch: `dispatch` is stable by identity, so pass it
 *    (or `onToggle={dispatch}`) instead of a callback. No useCallback needed.
 *
 * D) "Latest ref" / useEffectEvent pattern: keep the latest handler in a ref
 *    and pass a stable wrapper. Useful when the callback must read fresh state
 *    but you want a stable identity. (React's useEffectEvent is meant for
 *    effects, not for passing to children.)
 *
 * E) React Compiler: auto-memoizes components and values at build time, so
 *    manual memo/useCallback become mostly unnecessary in compiled code.
 *
 * WHEN useCallback/memo ARE POINTLESS:
 *   - The child is not memo'd (it re-renders with its parent anyway).
 *   - The handler goes to a DOM element (<button onClick>) — DOM elements
 *     don't "skip" renders.
 *   - The child is cheap: comparing props can cost about as much as rendering.
 *   - Another prop is new every render anyway (inline object, `children` JSX).
 *   - The deps change every render, so the "cached" function is new anyway.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: explain the referential-equality bug,
 * fix it with Approach 2, then say "but first I'd try moving state down (A)
 * and I'd confirm with the Profiler that it's worth it".
 */
function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount((c) => c + 1)}>isolated counter: {count}</button>;
}

export function StateMovedDownList() {
  const [todos, setTodos] = useState(INITIAL_TODOS);
  const handleToggle = useCallback((id) => {
    setTodos((list) => list.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
  }, []);
  return (
    <div>
      <Counter />
      <ul>
        {todos.map((t) => (
          <TodoItem key={t.id} todo={t} onToggle={handleToggle} />
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "useCallback vs useMemo?" → useCallback(fn, deps) === useMemo(() => fn, deps).
 *    One caches a function, the other caches any computed value.
 * 2. "Does memo do a deep compare?" → No, shallow (Object.is per prop). You can
 *    pass a custom comparator as the 2nd arg of memo, but keep it cheap.
 * 3. "Will a memo child re-render if its context changes?" → Yes. memo only
 *    looks at props; useContext subscribes independently.
 * 4. "Is useCallback free?" → No: it allocates the function anyway, stores
 *    deps, and compares them each render. It only pays off when a consumer
 *    relies on identity (memo child, effect deps).
 * 5. "Why does a callback with [] deps show stale state?" → It closed over the
 *    first render's state. Use a functional update or add the state to deps.
 * 6. "What about the React Compiler?" → It inserts memoization automatically;
 *    hand-written memo becomes rare, but you still must understand identity.
 * 7. "Does state update in the child re-render the parent?" → No; renders flow
 *    down from the component whose state changed.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. useCallback without memo on the child — no benefit, extra cost.
 * 2. Inline object prop kills memo:  <Item style={{ color: 'red' }} />
 * 3. Missing deps → stale state:
 *      const save = useCallback(() => api.save(form), []); // always first `form`
 * 4. Wrapping every function "just in case" — noise and no measured win.
 * 5. Passing JSX children to a memo component: `children` is a new element
 *    each render, so memo always re-renders.
 * 6. Thinking memo prevents re-render from the component's OWN state/context.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
      <section>
        <h3>Approach 1: memo + inline handler</h3>
        <p>Click "parent +1": every item's render count goes up.</p>
        <InlineHandlerList />
      </section>
      <section>
        <h3>Approach 2: memo + useCallback</h3>
        <p>Click "parent +1": item counts stay the same.</p>
        <StableHandlerList />
      </section>
      <section>
        <h3>Approach 3A: move state down</h3>
        <p>The counter can't re-render the list at all.</p>
        <StateMovedDownList />
      </section>
    </div>
  );
}
