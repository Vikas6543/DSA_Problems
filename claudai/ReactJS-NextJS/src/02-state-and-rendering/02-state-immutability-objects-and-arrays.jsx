/**
 * ==========================================================================
 * State and Rendering | Q02: State immutability — updating objects and arrays
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a small todo list (add, toggle done, remove) and a profile form with
 *    a NESTED object (user.address.city). Every update must show on screen
 *    immediately, and the previous state objects must never be changed.
 *
 *    Example:
 *      todos = []  -> add "Learn React"  -> [{ id: 1, text: 'Learn React', done: false }]
 *      toggle 1    -> [{ id: 1, ..., done: true }]   (a NEW array and a NEW todo object)
 *      user = { name: 'Asha', address: { city: 'Pune', zip: '411001' } }
 *      set city 'Delhi' -> { name: 'Asha', address: { city: 'Delhi', zip: '411001' } }
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: React decides "did state change?" with
 *      Object.is(oldState, newState) — a REFERENCE check, not a deep compare.
 *      If you mutate the array and pass the same array back, React sees the same
 *      reference and skips the render. The interviewer wants to hear "state is
 *      read-only; make a copy with the change".
 *    - Ask the interviewer: how big is the list (copying is O(n), fine for
 *      thousands)? Can we use Immer? Do other components rely on memo
 *      (immutability is what makes memo work)?
 *    - Expected output: add/toggle/remove/edit-city all re-render correctly.
 *    - Solution path: arrays -> [...arr, x] to add, filter to remove, map to
 *      replace one item. Objects -> { ...obj, key: value }. Nested -> copy every
 *      level on the path to the change: { ...user, address: { ...user.address, city } }.
 *      Plain-JS spread/map/filter are covered in claudai/05-objects-and-array-methods/.
 *    - Edge cases: spread is SHALLOW (nested objects are shared); sort/reverse/
 *      splice mutate in place (use toSorted/toReversed/toSpliced or copy first);
 *      StrictMode double-calls updaters, so a mutating updater adds an item twice.
 */
import { useState } from 'react';

export const meta = {
  title: 'State immutability — updating objects and arrays',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

const initialUser = { name: 'Asha', address: { city: 'Pune', zip: '411001' } };

// ==========================================================================
// 2. APPROACH 1 — NAIVE (mutate, then set the same reference)
// ==========================================================================
/*
 * Logic: push into the existing array / assign into the existing object, then
 * call the setter with it.
 *
 * Why it's wrong: setTodos(todos) passes the SAME array. Object.is(old, new)
 * is true, so React bails out and nothing re-renders. The data IS changed in
 * memory, so the "ghost" items appear later when something else (the
 * "Unrelated re-render" button) triggers a render. That delayed, random-looking
 * update is the classic bug report: "my list updates one click late".
 *
 * Code explanation:
 *   todos.push(...)        -> mutates the array React gave us (a snapshot!).
 *   setTodos(todos)        -> same reference -> bail out, no render.
 *   user.address.city = x  -> mutates the nested object; setUser(user) bails out.
 *   tick state             -> an unrelated state, used to force a render.
 *
 * Dry run:
 *   render 1: todos=[] (ref A)
 *   click "Add" -> A.push(item) -> setTodos(A) -> Object.is(A, A) -> no render
 *   screen still shows 0 items, but A.length === 1
 *   click "Unrelated re-render" -> render 2 reads A -> 1 item suddenly appears
 *
 * Renders: 0 per add (that IS the bug). Cost: O(1), but wrong.
 */
export function NaiveTodos() {
  const [todos, setTodos] = useState([]);
  const [user, setUser] = useState(() => structuredClone(initialUser));
  const [, setTick] = useState(0);
  const [text, setText] = useState('');

  function add() {
    todos.push({ id: todos.length + 1, text: text || 'Untitled', done: false }); // BUG: mutation
    setTodos(todos); // same reference -> React skips the render
  }
  function moveToDelhi() {
    user.address.city = 'Delhi'; // BUG: mutation
    setUser(user);
  }

  return (
    <div>
      <input aria-label="New todo" value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={add}>Add</button>{' '}
      <button onClick={() => setTick((t) => t + 1)}>Unrelated re-render</button>
      <p>Items on screen: {todos.length}</p>
      <ul>
        {todos.map((t) => (
          <li key={t.id}>{t.text}</li>
        ))}
      </ul>
      <p>City: {user.address.city}</p>
      <button onClick={moveToDelhi}>Move to Delhi</button>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: create new arrays/objects (pure updater helpers)
// ==========================================================================
/*
 * Why approach 1 can be improved: React only notices a NEW reference. So every
 * update must return a new array/object that contains the change, and leave
 * the old one untouched (old snapshots stay valid for undo, memo, time travel).
 *
 * Logic (the four patterns to memorise):
 *   add     -> [...todos, newTodo]
 *   remove  -> todos.filter(t => t.id !== id)
 *   update  -> todos.map(t => t.id === id ? { ...t, done: !t.done } : t)
 *   nested  -> { ...user, address: { ...user.address, city } }
 *
 * Code explanation:
 *   The helpers are pure functions (state in, new state out). That makes them
 *   trivial to unit test and safe to pass to updaters: setTodos(t => addTodo(t, text)).
 *   map keeps unchanged items as the SAME objects (structural sharing), so a
 *   memoized <TodoRow> for those items would not re-render.
 *
 * Dry run:
 *   render 1: todos=[] (ref A)
 *   click "Add" -> setTodos(A => B = [...A, item])   Object.is(A, B) false
 *   render 2: todos=B (1 item)     A is still [] (untouched)
 *   click checkbox on item 1 -> map -> C = [ {..item, done:true} ]
 *   render 3: item shows as done
 *
 * Time: O(n) per add/remove/toggle (copying the array). Space: O(n) for the
 * new array, but items are shared, not deep-copied. Renders: exactly 1 per action.
 */
let nextId = 1;
export const addTodo = (todos, text) => [...todos, { id: nextId++, text, done: false }];
export const toggleTodo = (todos, id) =>
  todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
export const removeTodo = (todos, id) => todos.filter((t) => t.id !== id);
export const setCity = (user, city) => ({ ...user, address: { ...user.address, city } });

export function ImmutableTodos() {
  const [todos, setTodos] = useState([]);
  const [user, setUser] = useState(initialUser);
  const [text, setText] = useState('');

  return (
    <div>
      <input aria-label="New todo" value={text} onChange={(e) => setText(e.target.value)} />
      <button
        onClick={() => {
          setTodos((t) => addTodo(t, text || 'Untitled'));
          setText('');
        }}
      >
        Add
      </button>
      <p>Items on screen: {todos.length}</p>
      <ul>
        {todos.map((t) => (
          <li key={t.id}>
            <label style={{ textDecoration: t.done ? 'line-through' : 'none' }}>
              <input
                type="checkbox"
                checked={t.done}
                onChange={() => setTodos((all) => toggleTodo(all, t.id))}
              />
              {t.text}
            </label>{' '}
            <button aria-label={`Remove ${t.text}`} onClick={() => setTodos((all) => removeTodo(all, t.id))}>
              x
            </button>
          </li>
        ))}
      </ul>
      <p>City: {user.address.city}</p>
      <button onClick={() => setUser((u) => setCity(u, 'Delhi'))}>Move to Delhi</button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Immer (`useImmer` or `produce`): write "mutating" code on a draft and get
 *    an immutable result.  draft.address.city = 'Delhi'
 *    + Very readable for deep nesting. Redux Toolkit uses it internally.
 *    - Extra dependency; you still need to understand the rules underneath.
 *
 * B) structuredClone(state) then mutate the clone.
 *    + Works for any depth.  - Copies EVERYTHING: slow for big state and every
 *      nested object gets a new reference, so memoized children all re-render.
 *
 * C) Flatten / normalize the state: store `address` fields at the top level,
 *    or store todos as { byId, allIds } (like Redux). Less nesting means
 *    simpler spreads.
 *
 * D) ES2023 non-mutating array methods: toSorted, toReversed, toSpliced, with.
 *    `todos.with(index, newItem)` replaces one item without mutation.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — write the spread/map/filter
 * versions by hand, then say "for deeply nested state I'd use Immer or flatten
 * the state".
 */
export const sortByText = (todos) => todos.toSorted((a, b) => a.text.localeCompare(b.text));

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why doesn't React deep-compare state?" -> Deep compare is O(size of
 *    state) on every update; a reference check is O(1). Immutability makes the
 *    cheap check correct.
 * 2. "Is spread a deep copy?" -> No, shallow. Nested objects are shared, so
 *    you must spread every level you change.
 * 3. "Why does immutability matter for React.memo / useMemo?" -> They compare
 *    props/deps by reference. Mutation keeps the same reference, so memoized
 *    children would show stale data.
 * 4. "How do you sort state?" -> [...todos].sort(...) or todos.toSorted(...);
 *    never todos.sort() directly.
 * 5. "Mutating then setState({...user}) — does that work?" -> It renders, but
 *    the old snapshot was changed too (user.address is shared), which breaks
 *    undo/history, memo, and StrictMode checks.
 * 6. "What's the cost of copying a 10k-item array on every keystroke?" ->
 *    Usually fine (microseconds), but you can normalize or keep the typing
 *    state separate from the big list.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. arr.push(x); setArr(arr)   -> same reference, no render.
 * 2. setUser({ ...user, address.city: 'X' })   -> not valid; write
 *    { ...user, address: { ...user.address, city: 'X' } }.
 * 3. todos.sort() / reverse() / splice() on state -> mutate in place.
 * 4. Mutating inside an updater: setTodos(t => { t.push(x); return [...t]; })
 *    -> StrictMode calls it twice, so the item is pushed twice.
 * 5. Using array index as key after removing items -> state attaches to the
 *    wrong row (see 07-resetting-state-with-key.jsx).
 * 6. Deep-cloning everything "to be safe" -> every child gets new props and
 *    memo stops working.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, open this question. On the left, click "Add": nothing
// appears until you click "Unrelated re-render".
// Tests: `npm test -- 02-state-immutability` (see the .test.jsx file).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: mutation (updates are invisible)</h3>
        <NaiveTodos />
      </section>
      <section>
        <h3>Approach 2: new arrays and objects</h3>
        <ImmutableTodos />
      </section>
    </div>
  );
}
