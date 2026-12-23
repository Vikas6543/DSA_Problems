/**
 * ==========================================================================
 * Hooks | Q09: useId, useTransition, useDeferredValue — concurrent UI hooks
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A search box filters a list of 5,000 items, and each item is slow to
 *    render. Typing feels laggy: characters appear late. Keep the input
 *    responsive while the list catches up, show a "pending" hint, and give the
 *    input/label/help text unique, SSR-safe ids for accessibility.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: by default every setState is URGENT. One
 *      keystroke = one big synchronous render of 5,000 rows; the browser can't
 *      paint the typed character until it finishes. Concurrent React lets you
 *      mark some updates as NON-URGENT (transitions). React renders them in the
 *      background, yields to the browser, and throws the work away if a newer
 *      keystroke arrives.
 *    - Ask the interviewer: is the slowness in RENDERING (CPU) or in the
 *      NETWORK? Transitions/deferred values fix rendering; for network you want
 *      debounce + caching + abort. Can we virtualize the list instead?
 *    - Expected output: naive version lags; transition version keeps typing
 *      smooth and dims the stale list while `isPending`.
 *    - Solution path: split state into `input` (urgent) and `query` (deferred),
 *      or keep one state and derive a deferred copy with useDeferredValue.
 *      Memoize the slow list on the deferred value so React can skip it.
 *    - Edge cases: transitions can't control text inputs (the input's own
 *      value must be urgent), the slow child must be memo'd or deferring does
 *      nothing, useId must not be used for list keys.
 */
import { memo, useDeferredValue, useId, useState, useTransition } from 'react';

export const meta = {
  title: 'useId, useTransition, useDeferredValue — concurrent UI hooks',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

const ITEMS = Array.from({ length: 5000 }, (_, i) => `Item ${i} — ${['react', 'redux', 'router', 'query', 'next'][i % 5]}`);
const SLOW_MS = 0.2; // per rendered row → ~100ms for 500 rows (we cap the visible rows at 500)

function SlowRow({ text }) {
  const end = performance.now() + SLOW_MS;
  while (performance.now() < end) {
    /* simulate an expensive row */
  }
  return <li>{text}</li>;
}

// memo is essential: it lets React SKIP the list when the (deferred) query
// hasn't changed, which is what makes urgent renders cheap.
const SlowList = memo(function SlowList({ query }) {
  const q = query.trim().toLowerCase();
  const visible = ITEMS.filter((t) => t.toLowerCase().includes(q)).slice(0, 500);
  return (
    <ul style={{ maxHeight: 180, overflow: 'auto', fontSize: 12 }}>
      {visible.map((t) => (
        <SlowRow key={t} text={t} />
      ))}
    </ul>
  );
});

// useId gives stable, unique ids that match between server and client HTML.
function SearchField({ label, value, onChange, hint }) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div>
      <label htmlFor={id}>{label}</label>{' '}
      <input id={id} aria-describedby={hintId} value={value} onChange={(e) => onChange(e.target.value)} />
      <div id={hintId} style={{ fontSize: 12, color: '#666' }}>{hint}</div>
    </div>
  );
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: one urgent state drives input AND slow list
// ==========================================================================
/*
 * Logic: `query` state, input and list both read it.
 *
 * Why it lags: each keystroke triggers ONE synchronous render that includes
 * ~500 slow rows (~100ms). Rendering is blocking: the input's new character
 * can't be painted until the list is done. Typing "react" = 5 × 100ms of
 * frozen UI.
 *
 * Dry run (type "re"):
 *   key "r" → render (input "r" + list for "r", 100ms) → paint
 *   key "e" queued behind it → render (input "re" + list, 100ms) → paint
 *
 * Renders: 1 blocking render per keystroke, each O(visible rows).
 */
export function NaiveFilter() {
  const [query, setQuery] = useState('');
  return (
    <div>
      <SearchField label="Naive filter" value={query} onChange={setQuery} hint="Every keystroke re-renders the slow list synchronously." />
      <SlowList query={query} />
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: useTransition (two states: urgent + transition)
// ==========================================================================
/*
 * Logic: `input` updates urgently (the text box). `query` (what the list
 * uses) is updated inside startTransition, so React treats it as
 * interruptible background work.
 *
 * Code explanation:
 *   setInput(v)                     → urgent, renders immediately; SlowList is
 *                                     memo'd and its `query` prop is unchanged,
 *                                     so that render is cheap.
 *   startTransition(() => setQuery(v))
 *                                   → React renders the new list in the
 *                                     background, yielding every few ms. If
 *                                     another key arrives, it abandons this
 *                                     render and starts again with the newer
 *                                     value.
 *   isPending                       → true while the transition is in
 *                                     progress; dim the stale list.
 *
 * Dry run (type "re" quickly):
 *   key "r" → urgent render (input "r", list unchanged) → paint "r"
 *           → background render for query "r" starts
 *   key "e" → interrupts it → urgent render (input "re") → paint "re"
 *           → background render for "re" → completes → commit list
 *   Result: input never lags; the "r" list is never committed (skipped work).
 *
 * WHY it's better than debounce: no fixed delay. On a fast machine the list
 * updates almost instantly; on a slow one it waits only as long as needed.
 */
export function TransitionFilter() {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [isPending, startTransition] = useTransition();

  function handleChange(v) {
    setInput(v); // urgent
    startTransition(() => setQuery(v)); // non-urgent
  }

  return (
    <div>
      <SearchField
        label="Transition filter"
        value={input}
        onChange={handleChange}
        hint={isPending ? 'Updating list…' : 'Input stays responsive; list updates in the background.'}
      />
      <div style={{ opacity: isPending ? 0.5 : 1, transition: 'opacity 0.2s' }}>
        <SlowList query={query} />
      </div>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useDeferredValue (below): one state, plus a "lagging copy".
 *      const deferred = useDeferredValue(query);
 *      const isStale = query !== deferred;
 *    React first re-renders with the OLD deferred value (cheap, list skipped by
 *    memo), then tries a background render with the new one.
 *    + Use when you DON'T own the setState (value comes from props or a
 *      library hook).  - Same requirement: the slow child must be memo'd.
 *
 * B) Virtualization (react-window / TanStack Virtual): render only ~20 visible
 *    rows. Fixes the root cause — often the best fix for long lists.
 *
 * C) Debounce (see src/04-custom-hooks/03-use-debounce.jsx): fixed delay.
 *    Right tool for limiting NETWORK requests; transitions don't reduce them.
 *
 * useTransition vs useDeferredValue:
 *   | useTransition                         | useDeferredValue                       |
 *   |---------------------------------------|----------------------------------------|
 *   | wraps the state UPDATE                 | wraps a VALUE                          |
 *   | you own the setter                    | value from props / another hook        |
 *   | gives isPending                       | compare value !== deferred             |
 *   | also used for navigation, async actions (React 19: startTransition(async () => ...)) | rendering only |
 *
 * useId notes: generates ids like ":r1:" (format varies by version) that are
 * identical on server and client — Math.random() would cause a hydration
 * mismatch. One useId per component, derive suffixes ("-hint"). Never for keys.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: say "first, can we virtualize?" Then
 * show useTransition (Approach 2) and mention useDeferredValue as the variant
 * for when you don't control the update.
 */
export function DeferredFilter() {
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const isStale = query !== deferred;
  return (
    <div>
      <SearchField label="Deferred filter" value={query} onChange={setQuery} hint={isStale ? 'Showing stale results…' : 'useDeferredValue lags the list behind the input.'} />
      <div style={{ opacity: isStale ? 0.5 : 1 }}>
        <SlowList query={deferred} />
      </div>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why can't I put the input's own setState in a transition?" → Controlled
 *    inputs must update synchronously or the caret/characters jump. Keep the
 *    input urgent, transition only the derived/expensive state.
 * 2. "Does useTransition make rendering faster?" → No. Same work; it just
 *    becomes interruptible and lower priority.
 * 3. "What if the slow component isn't memo'd?" → The urgent render re-renders
 *    it anyway (props object is new), so you get no benefit.
 * 4. "Transitions and Suspense?" → A transition keeps showing the old UI
 *    instead of falling back to a Suspense spinner when new content suspends.
 *    That's how router navigations avoid flashing loaders.
 * 5. "Can startTransition be async?" → In React 19, yes (Actions): isPending
 *    stays true until the async function settles. State updates after an
 *    `await` must be wrapped in startTransition again (version-sensitive).
 * 6. "Why not use useId for list keys?" → It's per component instance, not
 *    per data item; keys must come from data.
 * 7. "Where does useId's uniqueness come from?" → The component's position in
 *    the tree, which is the same on server and client.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Wrapping the controlled input's own update in startTransition.
 * 2. Forgetting memo on the slow child → deferring does nothing.
 * 3. Using transitions to "debounce" API calls (they don't reduce requests).
 * 4. `id={Math.random()}` or a module counter → hydration mismatch.
 * 5. Calling useId inside a loop for each item (hooks can't be in loops).
 * 6. Expecting isPending from useDeferredValue (compare values instead).
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
      <section>
        <h3>Approach 1: urgent state (type fast — it lags)</h3>
        <NaiveFilter />
      </section>
      <section>
        <h3>Approach 2: useTransition</h3>
        <TransitionFilter />
      </section>
      <section>
        <h3>Approach 3A: useDeferredValue</h3>
        <DeferredFilter />
      </section>
    </div>
  );
}
