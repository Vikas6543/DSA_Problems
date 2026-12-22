/**
 * ==========================================================================
 * State and Rendering | Q05: Derived state — stop syncing state with useEffect
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A code review finds two components:
 *      a) A profile form with First name / Last name inputs and a "Full name"
 *         line. Full name is kept in its own state and updated in a useEffect.
 *      b) A fruit list where you can select an item and rename the first one.
 *         The selected item is stored as a COPY of the object in state.
 *    Explain what is wrong and fix both.
 *
 *    Example:
 *      a) type "A" in First name  -> naive: 2 renders per keystroke, and for
 *                                    one render "Full name" is stale.
 *                                    fixed: 1 render, always correct.
 *      b) select Apple, click "Rename Apple to Apricot"
 *                                 -> naive: list shows Apricot, "Selected: Apple" (stale copy)
 *                                    fixed: "Selected: Apricot"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: STATE is data that changes over time and
 *      cannot be computed from anything else. If a value can be computed from
 *      props or other state, it is DERIVED: compute it during render. Storing
 *      it creates two sources of truth that must be kept in sync by hand.
 *    - Questions to ask yourself for every useState:
 *        1. Does it stay the same over time? -> not state (a constant).
 *        2. Is it passed from the parent via props? -> not state.
 *        3. Can I compute it from existing state/props? -> not state.
 *    - Expected output: fewer useState calls, zero "sync" effects, a selected
 *      ID instead of a selected object.
 *    - Solution path: delete the effect + state, compute with a plain
 *      expression. If the computation is genuinely expensive, wrap it in
 *      useMemo (src/03-hooks/04-usememo.jsx). For "the selected object",
 *      store the ID and look the object up.
 *    - Edge cases: the selected item gets deleted (lookup returns undefined);
 *      you really need to reset some state when a prop changes (use a key,
 *      see 07-resetting-state-with-key.jsx); expensive filters on big lists.
 */
import { useEffect, useMemo, useRef, useState } from 'react';

export const meta = {
  title: 'Derived state — stop syncing state with useEffect',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

function useRenderCount() {
  const renders = useRef(0);
  renders.current += 1; // debug-only counter (doubles under StrictMode in dev)
  return renders.current;
}

export const FRUITS = [
  { id: 1, name: 'Apple' },
  { id: 2, name: 'Banana' },
  { id: 3, name: 'Cherry' },
];

// ==========================================================================
// 2. APPROACH 1 — NAIVE: redundant state kept in sync with effects
// ==========================================================================
/*
 * Logic:
 *   (a) fullName lives in useState; an effect copies `${first} ${last}` into it.
 *   (b) on click, the whole item object is copied into `selected` state.
 *
 * Why it's wrong:
 *   (a) The effect runs AFTER the render is committed. So every keystroke is:
 *       render with new first + OLD fullName -> commit -> effect -> setFullName
 *       -> second render. Two renders, and for a moment the UI is inconsistent
 *       (users can see a flash on slow devices; children see a stale value).
 *   (b) `selected` is a snapshot of the item. When `items` changes, nobody
 *       updates the copy. Two sources of truth for the same fruit.
 *
 * Dry run (a), typing "A" into First name:
 *   render #k   first="A" fullName=""     <- stale for one commit
 *   effect      setFullName("A")
 *   render #k+1 first="A" fullName="A"    -> 2 renders per keystroke
 *
 * Dry run (b):
 *   click Apple     selected = {id:1, name:'Apple'}   (a copy)
 *   rename          items[0] = {id:1, name:'Apricot'} (new object)
 *   screen          list: Apricot,  "Selected: Apple"  <- out of sync
 *
 * Cost: 2x renders for (a); for (b) correctness bugs, not speed.
 */
export function NaiveProfile() {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [fullName, setFullName] = useState('');
  const renders = useRenderCount();

  useEffect(() => {
    setFullName(`${first} ${last}`.trim()); // ANTI-PATTERN: syncing derived data
  }, [first, last]);

  return (
    <div>
      <input aria-label="First name" value={first} onChange={(e) => setFirst(e.target.value)} />
      <input aria-label="Last name" value={last} onChange={(e) => setLast(e.target.value)} />
      <p>Full name: {fullName || '—'}</p>
      <p>Profile renders: {renders}</p>
    </div>
  );
}

export function NaiveFruitPicker() {
  const [items, setItems] = useState(FRUITS);
  const [selected, setSelected] = useState(null); // ANTI-PATTERN: a copy of an item

  return (
    <div>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <button onClick={() => setSelected(item)}>{item.name}</button>
          </li>
        ))}
      </ul>
      <button
        onClick={() => setItems((list) => list.map((it) => (it.id === 1 ? { ...it, name: 'Apricot' } : it)))}
      >
        Rename Apple to Apricot
      </button>
      <p>Selected: {selected ? selected.name : 'none'}</p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: compute during render, store IDs not copies
// ==========================================================================
/*
 * Why approach 1 can be improved: both bugs come from storing something that
 * is already determined by other data. Remove it from state.
 *
 * Logic:
 *   (a) const fullName = `${first} ${last}`.trim();   // just a variable
 *   (b) const [selectedId, setSelectedId] = useState(null);
 *       const selected = items.find(it => it.id === selectedId);  // derived
 *
 * Code explanation:
 *   No effect, no extra state. Each render computes the values from the
 *   CURRENT source of truth, so they can never be stale.
 *   For (b), an ID is the minimal identity of the selection; the object
 *   itself always comes from `items`. If the item is deleted, `find` returns
 *   undefined and we show "none" — no extra cleanup code.
 *
 * Dry run (a), typing "A":
 *   render #k  first="A" fullName="A"   -> 1 render, always consistent
 *
 * Dry run (b):
 *   click Apple    selectedId = 1
 *   rename         items[0].name = 'Apricot'
 *   render         selected = find(id 1) -> Apricot   "Selected: Apricot"
 *
 * WHY it works: "derive, don't sync". One source of truth per fact.
 * Time: string concat O(len); find is O(n) per render — trivial for normal
 * lists. For thousands of items or an expensive filter, use useMemo (below).
 * Space: less than before (one ID instead of a copied object).
 */
export function DerivedProfile() {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const fullName = `${first} ${last}`.trim(); // derived during render
  const renders = useRenderCount();

  return (
    <div>
      <input aria-label="First name" value={first} onChange={(e) => setFirst(e.target.value)} />
      <input aria-label="Last name" value={last} onChange={(e) => setLast(e.target.value)} />
      <p>Full name: {fullName || '—'}</p>
      <p>Profile renders: {renders}</p>
    </div>
  );
}

export function FruitPicker() {
  const [items, setItems] = useState(FRUITS);
  const [selectedId, setSelectedId] = useState(null);
  const selected = items.find((it) => it.id === selectedId); // derived

  return (
    <div>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <button aria-pressed={item.id === selectedId} onClick={() => setSelectedId(item.id)}>
              {item.name}
            </button>
          </li>
        ))}
      </ul>
      <button
        onClick={() => setItems((list) => list.map((it) => (it.id === 1 ? { ...it, name: 'Apricot' } : it)))}
      >
        Rename Apple to Apricot
      </button>
      <p>Selected: {selected ? selected.name : 'none'}</p>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useMemo for EXPENSIVE derived values (filter/sort of a big list).
 *      const visible = useMemo(() => filterTodos(todos, query), [todos, query]);
 *    + Same "derive" idea, but cached between renders when inputs are equal.
 *    - Only worth it when the computation is measurably slow (> ~1ms) or the
 *      result is passed to a memo child. Details: src/03-hooks/04-usememo.jsx.
 *    Implemented below as `FilteredList`.
 *
 * B) Mirroring a prop into state on purpose: useState(props.initialColor).
 *    + Correct ONLY when the prop is a seed ("initial..." / "default..."), and
 *      later prop changes should be ignored. Name it that way.
 *    - If you expect updates, it is a bug: state ignores later props.
 *
 * C) Adjusting state when a prop changes, during render (React docs pattern):
 *      const [prevId, setPrevId] = useState(userId);
 *      if (userId !== prevId) { setPrevId(userId); setDraft(''); }
 *    + No extra commit (React re-runs the component immediately).
 *    - Hard to read. Prefer a `key` to reset everything
 *      (07-resetting-state-with-key.jsx) or derive instead.
 *
 * D) Storing "isValid", "count", "hasItems", "total" in state — never; they
 *    are always expressions.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, and say the rule: "If it can
 * be calculated from props or state, it isn't state. Effects are for syncing
 * with things OUTSIDE React (DOM, network, subscriptions), not React-to-React."
 * Add useMemo only for expensive work.
 */
export function filterFruits(items, query) {
  const q = query.trim().toLowerCase();
  return q ? items.filter((it) => it.name.toLowerCase().includes(q)) : items;
}

export function FilteredList({ items = FRUITS }) {
  const [query, setQuery] = useState('');
  // Cached: recomputed only when items or query change, not on unrelated renders.
  const visible = useMemo(() => filterFruits(items, query), [items, query]);
  return (
    <div>
      <input aria-label="Filter fruits" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p>
        Showing {visible.length} of {items.length}
      </p>
      <ul>
        {visible.map((it) => (
          <li key={it.id}>{it.name}</li>
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "When IS useEffect + setState fine?" -> When the value comes from outside
 *    React: fetched data, a subscription, measuring the DOM (useLayoutEffect).
 * 2. "How do you reset a form when a prop (userId) changes?" -> Give the form
 *    key={userId}. Not an effect that clears each field.
 * 3. "What is 'getDerivedStateFromProps'?" -> The class-component version of
 *    pattern 3C. Rarely needed; the same advice applies: derive or use a key.
 * 4. "The filter is slow on 50,000 rows. Now what?" -> useMemo first; then
 *    useDeferredValue to keep typing responsive; then virtualize the list
 *    (src/06-performance/04-virtualized-long-list-from-scratch.jsx).
 * 5. "Why store selectedId instead of selectedIndex?" -> The index changes
 *    when the list is sorted/filtered/items are inserted; an ID is stable.
 * 6. "Is calling a function in render to compute a value bad?" -> No. That's
 *    what render is for, as long as it is pure.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. useEffect(() => setTotal(items.reduce(...)), [items]) — use a variable.
 * 2. Chains of effects: effect A sets x, effect B (on x) sets y... each link
 *    adds a render and makes the order hard to follow.
 * 3. Copying props into state and expecting updates:
 *      const [name, setName] = useState(props.name); // ignores later props.name
 * 4. Storing the selected object/index instead of its ID.
 * 5. Storing filtered results AND the query in state — filtered is derived.
 * 6. Wrapping every derived value in useMemo by habit. Cheap expressions
 *    don't need it; the memo bookkeeping can cost more than the work.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Type in the name
// fields on both sides and compare the render counters (x2 in StrictMode).
// Tests: `npm test -- 05-derived-state-and-avoiding-redundant-state`.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: synced with effects (stale, 2 renders)</h3>
        <NaiveProfile />
        <NaiveFruitPicker />
      </section>
      <section>
        <h3>Approach 2: derived during render</h3>
        <DerivedProfile />
        <FruitPicker />
      </section>
      <section>
        <h3>Approach 3A: useMemo for expensive derivations</h3>
        <FilteredList />
      </section>
    </div>
  );
}
