/**
 * ==========================================================================
 * React Fundamentals | Q05: Lists and keys
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Render a shopping list where each row shows an item name and a text
 *    input for a note. The user can add an item to the TOP of the list,
 *    remove an item, and reverse the list. A note typed next to "Milk" must
 *    stay next to "Milk" whatever the user does to the list.
 *
 *    Example:
 *      list:  Milk [buy 2 ]   Eggs [      ]
 *      click "add to top" ("Bread")
 *      want:  Bread [      ]  Milk [buy 2 ]   Eggs [      ]
 *      bug:   Bread [buy 2 ]  Milk [      ]   Eggs [      ]   <- note moved!
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: when a list re-renders, React matches old
 *      children to new children by KEY. Same key = same component instance =
 *      same state and same DOM node (including what you typed in an input).
 *    - With `key={index}`, the key describes a POSITION, not an ITEM. Insert at
 *      the top and every item's index shifts, but the DOM inputs (and their
 *      typed text) stay at their positions. Labels move; notes don't.
 *    - Ask the interviewer: does the data have ids? Can the list be reordered,
 *      filtered or inserted into? Do rows hold state (inputs, toggles)?
 *    - Expected output: notes follow their item through add/remove/reverse.
 *    - Solution path: give each item a stable id when it is CREATED (server id,
 *      counter, crypto.randomUUID()) and use `key={item.id}`.
 *    - Edge cases: duplicate names (so `key={name}` is unsafe), removing the
 *      first item, an empty list.
 */
import { useRef, useState } from 'react';

export const meta = {
  title: 'Lists and keys',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

const INITIAL_NAMES = ['Milk', 'Eggs'];

// Shared list logic so both approaches differ ONLY in the key they use.
function useShoppingList() {
  const nextId = useRef(INITIAL_NAMES.length + 1);
  const [items, setItems] = useState(() => INITIAL_NAMES.map((name, i) => ({ id: i + 1, name })));
  const newNames = ['Bread', 'Butter', 'Jam', 'Tea', 'Rice'];

  return {
    items,
    addToTop: () => {
      // Create the id in the event handler, not in the updater (StrictMode
      // calls updaters twice) and never during render.
      const id = nextId.current++;
      const name = newNames[(id - INITIAL_NAMES.length - 1) % newNames.length];
      setItems((list) => [{ id, name }, ...list]);
    },
    remove: (id) => setItems((list) => list.filter((it) => it.id !== id)),
    reverse: () => setItems((list) => [...list].reverse()),
  };
}

function ListControls({ label, addToTop, reverse }) {
  return (
    <p>
      <button onClick={addToTop}>{label}: add to top</button>{' '}
      <button onClick={reverse}>{label}: reverse</button>
    </p>
  );
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE (key={index})
// ==========================================================================
/*
 * Logic: `items.map((item, index) => <li key={index}>…)`. The warning about
 * missing keys goes away, so it looks fine.
 *
 * Why it's wrong: the note inputs are UNCONTROLLED (their text lives in the
 * DOM), like any row with its own state. React reuses the <li> with the same
 * key. After "add to top", key 0 now holds "Bread", but it is the same DOM
 * row that used to hold "Milk", so it keeps Milk's typed note.
 *
 * Dry run (type "buy 2" next to Milk, then add Bread to the top):
 *   before: key0 -> Milk  input "buy 2"   | key1 -> Eggs input ""
 *   after:  key0 -> Bread (reused row: input still "buy 2")
 *           key1 -> Milk  (reused row: input "")
 *           key2 -> Eggs  (new row: input "")
 *   => "buy 2" is now next to Bread.
 *
 * Index keys are only OK when the list is static: never reordered, filtered
 * or inserted into, and rows hold no state.
 *
 * Complexity: O(n) per render. Also slower than it looks: every row after
 * the insertion gets new props, so every row re-renders and patches its text.
 */
export function NaiveShoppingList() {
  const { items, addToTop, remove, reverse } = useShoppingList();
  return (
    <div>
      <ListControls label="naive" addToTop={addToTop} reverse={reverse} />
      <ul aria-label="naive list">
        {items.map((item, index) => (
          <li key={index}>
            {item.name}{' '}
            <input aria-label={`naive note for ${item.name}`} />{' '}
            <button onClick={() => remove(item.id)}>naive: remove {item.name}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: stable ids as keys
// ==========================================================================
/*
 * Why approach 1 can be improved: a key must identify the ITEM, so it must
 * stay the same for that item across renders and be unique among siblings.
 *
 * Logic:
 *   - Give each item an `id` when it is created (here a counter in a ref;
 *     in real apps the database id or crypto.randomUUID()).
 *   - `key={item.id}`.
 *
 * Dry run (same steps):
 *   before: key1 -> Milk "buy 2" | key2 -> Eggs ""
 *   after:  key3 -> Bread  (NEW row, empty input, inserted at the top)
 *           key1 -> Milk   (same row moved down, still "buy 2")
 *           key2 -> Eggs
 *   => React moves DOM nodes instead of rewriting them. Notes stay put.
 *
 * WHY it works: reconciliation compares keys first. A known key means "this
 * is the same thing, maybe moved"; an unknown key means "create it"; a
 * missing key means "destroy it".
 *
 * Complexity: O(n) per render; only the new row is created and other rows
 * are moved, not re-rendered with different data.
 */
export function ShoppingList() {
  const { items, addToTop, remove, reverse } = useShoppingList();
  return (
    <div>
      <ListControls label="keyed" addToTop={addToTop} reverse={reverse} />
      {items.length === 0 ? (
        <p>The list is empty</p>
      ) : (
        <ul aria-label="keyed list">
          {items.map((item) => (
            <li key={item.id}>
              {item.name}{' '}
              <input aria-label={`note for ${item.name}`} />{' '}
              <button onClick={() => remove(item.id)}>remove {item.name}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Controlled notes stored in the item (`{ id, name, note }`).
 *    + Notes live in state, so they can never "stick" to the wrong DOM row.
 *    - You still need stable keys: with index keys, row-level state (focus,
 *      selection, child components' useState) still moves to the wrong item.
 *
 * B) `key={item.name}` (a natural key).
 *    + Fine if the value is truly unique and never changes.
 *    - Two "Milk" rows -> duplicate key warning and broken updates; renaming
 *      an item remounts its row.
 *
 * C) `key={Math.random()}` or `key={crypto.randomUUID()}` IN RENDER.
 *    - Worst option: a new key every render means every row is destroyed and
 *      recreated on every render: lost input text, lost focus, slow.
 *      (Shown below as a "don't do this".) Generate ids when the item is
 *      created, never while rendering.
 *
 * D) Fragments in a list need the key on the Fragment:
 *      items.map(i => <Fragment key={i.id}><dt/><dd/></Fragment>)
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say "keys tell React which
 * item is which; index keys break with reorder/insert when rows have state;
 * generate ids at creation time, never in render".
 */
export function RandomKeyList({ names = ['Milk', 'Eggs'] }) {
  const [, setTick] = useState(0);
  return (
    <div>
      <button onClick={() => setTick((t) => t + 1)}>random keys: re-render</button>
      <ul aria-label="random key list">
        {names.map((name) => (
          // ❌ new key on every render -> every row remounts
          <li key={Math.random()}>
            {name} <input aria-label={`random note for ${name}`} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why does React need keys at all?" -> To match children between renders
 *    in O(n). Without keys it can only compare by position.
 * 2. "Is the key passed as a prop?" -> No. `props.key` is undefined; pass the
 *    id separately if the child needs it.
 * 3. "Must keys be globally unique?" -> No, only among siblings of the same
 *    list.
 * 4. "When is index as key acceptable?" -> Static list, never reordered or
 *    filtered, rows with no state. React uses the index by default (with a
 *    warning) if you give no key.
 * 5. "How can a key reset a component?" -> Changing a component's key
 *    unmounts it and mounts a fresh one: `<Profile key={userId} />` resets
 *    its state when the user changes (see 02-state/07).
 * 6. "Where do you get ids for items you create on the client?" ->
 *    crypto.randomUUID() or a counter, at creation time, stored in the item.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `key={index}` on a list that is sorted, filtered or inserted into.
 * 2. Generating keys in render (`Math.random()`, `uuid()`): remounts every row.
 * 3. Putting the key on the inner element instead of the outermost one
 *    returned from map (e.g. on <li> inside a <Row> component instead of on
 *    <Row key=…>).
 * 4. Duplicate keys (e.g. names) -> items disappear or duplicate on update.
 * 5. Reading `props.key` in the child (always undefined).
 * 6. Sorting the state array in place before mapping (`items.sort()`), which
 *    mutates state (see Q03).
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 05-lists-and-keys` (see 05-lists-and-keys.test.jsx).
export default function Demo() {
  return (
    <div>
      <p>Type a note next to Milk, then click "add to top" or "reverse" on both sides.</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: key=&#123;index&#125;</h3>
          <NaiveShoppingList />
        </section>
        <section>
          <h3>Approach 2: key=&#123;item.id&#125;</h3>
          <ShoppingList />
        </section>
        <section>
          <h3>Approach 3C: key=&#123;Math.random()&#125;</h3>
          <RandomKeyList />
        </section>
      </div>
    </div>
  );
}
