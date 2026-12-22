/**
 * ==========================================================================
 * React Fundamentals | Q06: Handling events
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a small "saved searches" panel:
 *      a) A list where each row has a "delete" button that calls
 *         `onDelete(id)` for THAT row, only when clicked.
 *      b) A search form that calls `onSearch(query)` on submit WITHOUT the
 *         browser reloading the page.
 *    Then explain what React's event object is and where React actually
 *    attaches its listeners.
 *
 *    Example:
 *      rows: [1: "react hooks", 2: "css grid"]
 *      click "delete css grid"  -> onDelete(2) once; nothing called on render
 *      type "vite" + Enter      -> onSearch("vite"); page does NOT reload
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `onClick` takes a FUNCTION. React calls it
 *      later with a SyntheticEvent, a cross-browser wrapper around the native
 *      event (`e.nativeEvent`), with the same API: target, currentTarget,
 *      preventDefault(), stopPropagation().
 *    - Passing arguments: you can't write `onClick={onDelete(id)}` (that CALLS
 *      it during render). Wrap it: `onClick={() => onDelete(id)}`.
 *    - Default actions: form submit reloads the page; a link navigates. Stop
 *      them with `e.preventDefault()`. `return false` does nothing in React.
 *    - Delegation: React does NOT add a listener to each button. Since React
 *      17 it adds one listener per event type on the ROOT container
 *      (`createRoot(el)`), and dispatches to your handlers by walking the
 *      component tree. So native listeners on an element fire BEFORE React
 *      handlers, and window/document listeners fire AFTER.
 *    - Ask the interviewer: should Enter submit? Should an empty query be
 *      allowed? Is there an existing form library?
 *    - Edge cases: empty query, clicking inside a clickable row (bubbling),
 *      handlers that need both the event and an argument.
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'Handling events',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE (onClick={fn(arg)} and `return false`)
// ==========================================================================
/*
 * Logic: "I need to pass the id, so `onClick={onDelete(item.id)}`" and
 * "`return false` stops the submit, like in jQuery / inline HTML handlers".
 *
 * Why it's wrong:
 *   1. `onDelete(item.id)` is evaluated WHILE RENDERING. It runs once per row
 *      on every render, and `onClick` receives its return value (undefined),
 *      so clicking does nothing. If onDelete sets state, you get
 *      "Too many re-renders" or "Cannot update a component while rendering".
 *   2. React ignores a handler's return value. The form's default action
 *      (navigate + reload) still happens and all React state is lost.
 *
 * Dry run (2 rows):
 *   render   -> onDelete(1), onDelete(2) called  (nobody clicked!)
 *   click #2 -> onClick is undefined -> nothing
 *   submit   -> handler runs, returns false -> ignored -> browser submits
 *
 * Complexity: O(n) bogus calls per render.
 */
export function NaiveDeleteList({ items = [], onDelete = () => {} }) {
  return (
    <ul aria-label="naive saved searches">
      {items.map((item) => (
        <li key={item.id}>
          {item.query} {/* ❌ called during render */}
          <button onClick={onDelete(item.id)}>naive: delete {item.query}</button>
        </li>
      ))}
    </ul>
  );
}

export function NaiveSearchForm({ onSearch = () => {} }) {
  const [query, setQuery] = useState('');
  function handleSubmit() {
    onSearch(query);
    return false; // ❌ React ignores this; the browser still submits
  }
  return (
    <form aria-label="naive search form" onSubmit={handleSubmit}>
      <input aria-label="naive query" value={query} onChange={(e) => setQuery(e.target.value)} />
      <button type="submit">naive: search</button>
    </form>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: pass a function, call preventDefault()
// ==========================================================================
/*
 * Why approach 1 can be improved: give React a function to call LATER, and
 * stop the default action explicitly.
 *
 * Logic:
 *   - `onClick={() => onDelete(item.id)}`: the arrow is created during render
 *     but only RUNS on click. It closes over `item.id`.
 *   - If you need the event too: `onClick={(e) => onDelete(item.id, e)}`.
 *   - `onSubmit={(e) => { e.preventDefault(); … }}`. Handle submit on the
 *     <form>, not click on the button, so Enter in the input works too.
 *   - Read form values from state (controlled) or with
 *     `new FormData(e.currentTarget)` (uncontrolled; see Q07).
 *
 * Dry run:
 *   render         -> two arrows created, nothing called
 *   click "delete css grid" -> arrow runs -> onDelete(2)
 *   Enter in input -> submit event -> preventDefault() -> onSearch('vite')
 *
 * WHY it works: event props are just callbacks. React stores them on the
 * fiber and calls them when the root listener sees a matching event.
 *
 * Complexity: O(1) per click. A new arrow per row per render is cheap; it
 * only matters with React.memo children (then use useCallback / delegation).
 */
export function DeleteList({ items = [], onDelete = () => {} }) {
  return (
    <ul aria-label="saved searches">
      {items.map((item) => (
        <li key={item.id}>
          {item.query} <button onClick={() => onDelete(item.id)}>delete {item.query}</button>
        </li>
      ))}
    </ul>
  );
}

export function SearchForm({ onSearch = () => {} }) {
  function handleSubmit(e) {
    e.preventDefault(); // stop the browser's navigation/reload
    const query = new FormData(e.currentTarget).get('query').trim();
    if (query) onSearch(query);
    e.currentTarget.reset();
  }
  return (
    <form aria-label="search form" onSubmit={handleSubmit}>
      <input aria-label="query" name="query" />
      <button type="submit">search</button>
    </form>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Manual delegation: ONE handler on the <ul>, read the row from the DOM.
 *      <ul onClick={(e) => { const btn = e.target.closest('button[data-id]');
 *                            if (btn) onDelete(Number(btn.dataset.id)); }}>
 *    + One stable handler, no closure per row: useful for huge lists or
 *      memoised rows.
 *    - Ids go through strings (data-*); you must check `closest()` for null
 *      when the click lands between buttons. React already delegates at the
 *      root, so this is an optimisation, not a necessity.
 *
 * B) Curried handler: `const handleDelete = (id) => () => onDelete(id)` and
 *    `onClick={handleDelete(item.id)}`. Same as the arrow; some teams like
 *    the shape. Note this IS called in render, on purpose: it RETURNS a
 *    function.
 *
 * C) Proving root delegation: attach a native listener to a button and one
 *    to window, plus a React onClick. Order on click:
 *      native(button) -> React onClick (at the root) -> window
 *    `EventOrderProbe` below logs it. This is also why `e.stopPropagation()`
 *    in React can't stop a native listener on a child element, but DOES stop
 *    document/window listeners (since React 17; before, React lived on
 *    `document` and couldn't).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 for code. Mention A for very
 * large lists, and explain C when asked "how does React handle events?".
 */
export function DelegatedDeleteList({ items = [], onDelete = () => {} }) {
  function handleClick(e) {
    const btn = e.target.closest('button[data-id]');
    if (btn) onDelete(Number(btn.dataset.id));
  }
  return (
    <ul aria-label="delegated saved searches" onClick={handleClick}>
      {items.map((item) => (
        <li key={item.id}>
          {item.query}{' '}
          <button data-id={item.id}>delegated: delete {item.query}</button>
        </li>
      ))}
    </ul>
  );
}

export function EventOrderProbe() {
  const btnRef = useRef(null);
  const logRef = useRef([]);
  const [log, setLog] = useState([]);
  const [info, setInfo] = useState(null);

  useEffect(() => {
    const btn = btnRef.current;
    const onNative = () => logRef.current.push('native listener on the button');
    const onWindow = (e) => {
      if (e.target !== btn) return;
      logRef.current.push('window listener');
      setLog(logRef.current);
      logRef.current = [];
    };
    btn.addEventListener('click', onNative);
    window.addEventListener('click', onWindow);
    return () => {
      btn.removeEventListener('click', onNative);
      window.removeEventListener('click', onWindow);
    };
  }, []);

  function handleReactClick(e) {
    logRef.current.push('React onClick');
    setInfo({
      type: e.type,
      native: e.nativeEvent instanceof MouseEvent,
      target: e.target.tagName,
      currentTarget: e.currentTarget.tagName,
    });
  }

  return (
    <div>
      <button ref={btnRef} onClick={handleReactClick}>
        probe event order
      </button>
      <ol aria-label="event order">
        {log.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {info && (
        <p data-testid="event-info">
          type: {info.type}, nativeEvent is MouseEvent: {String(info.native)}, target:{' '}
          {info.target}, currentTarget: {info.currentTarget}
        </p>
      )}
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What is a SyntheticEvent?" -> React's wrapper with the W3C interface,
 *    normalised across browsers. The real one is `e.nativeEvent`. Event
 *    pooling was removed in React 17, so you can use `e` asynchronously.
 * 2. "e.target vs e.currentTarget?" -> target = the element actually
 *    clicked (maybe a child <span>); currentTarget = the element whose
 *    handler is running. Use currentTarget for the form/button itself.
 * 3. "Where does React attach listeners?" -> On the root container, one per
 *    event type (React 17+). Before 17: on `document`.
 * 4. "How do you stop a parent's onClick?" -> `e.stopPropagation()` in the
 *    child. Capture-phase handlers: `onClickCapture`.
 * 5. "Is `onClick={() => …}` bad for performance?" -> Rarely. A new function
 *    each render only breaks React.memo on the child. Then: useCallback, or
 *    delegation (Approach 3A).
 * 6. "Does onChange in React equal the DOM change event?" -> No. React's
 *    onChange fires on every keystroke (like the native `input` event).
 * 7. "Do events bubble through portals?" -> Yes, through the REACT tree, not
 *    the DOM tree (see 05-advanced-patterns/05).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `onClick={handle()}` / `onClick={onDelete(id)}` -> runs during render.
 * 2. `return false` to prevent default -> ignored. Call `e.preventDefault()`.
 * 3. Handling the button's onClick instead of the form's onSubmit -> Enter
 *    key doesn't work, and the default submit still happens.
 * 4. `<button>` inside a form without `type="button"` -> it's a submit
 *    button by default and submits the form.
 * 5. Lowercase/HTML-style names: `onclick`, `onClick="handle()"` (string).
 * 6. Using `e.currentTarget` after an `await` or inside a setTimeout: React
 *    resets it to null once dispatch ends. Read what you need first:
 *      const form = e.currentTarget; await save(); form.reset();
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 06-handling-events` (see 06-handling-events.test.jsx).

// The gallery would reload if the naive form really submitted, so this guard
// (a window listener, which runs AFTER React's root listener) reports whether
// React's handler prevented the default action, then blocks it for the demo.
function useSubmitGuard(formLabel, onLeak) {
  const onLeakRef = useRef(onLeak);
  useEffect(() => {
    onLeakRef.current = onLeak;
  });
  useEffect(() => {
    const guard = (e) => {
      if (e.target.getAttribute?.('aria-label') !== formLabel) return;
      if (!e.defaultPrevented) onLeakRef.current();
      e.preventDefault();
    };
    window.addEventListener('submit', guard);
    return () => window.removeEventListener('submit', guard);
  }, [formLabel]);
}

const INITIAL = [
  { id: 1, query: 'react hooks' },
  { id: 2, query: 'css grid' },
];

export default function Demo() {
  const renderCalls = useRef(0);
  const [naiveCallsShown, setNaiveCallsShown] = useState(0);
  const [items, setItems] = useState(INITIAL);
  const [delegated, setDelegated] = useState(INITIAL);
  const [searches, setSearches] = useState([]);
  const [leaked, setLeaked] = useState(false);
  useSubmitGuard('naive search form', () => setLeaked(true));

  // Show how often the naive list "deleted" during render (read once after mount).
  useEffect(() => setNaiveCallsShown(renderCalls.current), []);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: onClick=&#123;fn(id)&#125;, return false</h3>
        <NaiveDeleteList items={INITIAL} onDelete={() => (renderCalls.current += 1)} />
        <p data-testid="naive-calls">onDelete ran {naiveCallsShown} times before any click</p>
        <NaiveSearchForm onSearch={() => {}} />
        {leaked && (
          <p role="alert">Default NOT prevented: the browser would reload the page (blocked by the demo).</p>
        )}
      </section>
      <section>
        <h3>Approach 2: arrow + preventDefault</h3>
        <DeleteList items={items} onDelete={(id) => setItems((l) => l.filter((i) => i.id !== id))} />
        <SearchForm onSearch={(q) => setSearches((s) => [...s, q])} />
        <p data-testid="searches">Searches: {searches.join(', ') || '—'}</p>
      </section>
      <section>
        <h3>Approach 3: delegation</h3>
        <DelegatedDeleteList
          items={delegated}
          onDelete={(id) => setDelegated((l) => l.filter((i) => i.id !== id))}
        />
        <EventOrderProbe />
      </section>
    </div>
  );
}
