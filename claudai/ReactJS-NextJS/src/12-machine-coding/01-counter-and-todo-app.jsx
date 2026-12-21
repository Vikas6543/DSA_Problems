/**
 * ==========================================================================
 * Machine Coding | Q01: Counter and Todo App (add / edit / toggle / delete / filter)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build two small widgets:
 *      a) A counter with "+1", "-1", "+3" and "Reset" buttons.
 *      b) A todo app where the user can:
 *         - add a todo (empty / whitespace-only text is ignored),
 *         - toggle it done / not done,
 *         - edit its text inline (Enter saves, Escape cancels),
 *         - delete it,
 *         - filter by All / Active / Completed,
 *         - see "N items left" and "Clear completed".
 *
 *    Example:
 *      add "milk", add "eggs" -> toggle "milk" -> filter Active -> only "eggs"
 *      "1 item left"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is the "warm-up" round. The interviewer
 *      is checking fundamentals: state shape, immutable updates, keys, derived
 *      state, controlled inputs, and functional updates (`setCount(c => c + 1)`).
 *    - Requirement clarification questions to ask:
 *        * Persist across reloads? (localStorage) Multiple lists?
 *        * Can the text be edited? Is empty text allowed? Duplicates allowed?
 *        * Does the filter live in the URL? Should completed items move to the bottom?
 *        * Any limits on the counter (min 0? max?) and step size?
 *    - Component tree:
 *        TodoApp
 *        ├── AddTodoForm        (controlled input + submit)
 *        ├── FilterBar          (All / Active / Completed, aria-pressed)
 *        ├── TodoList
 *        │   └── TodoItem × n   (checkbox, label/edit input, Edit, Delete)
 *        └── Footer             (items left, Clear completed)
 *    - State shape (keep it MINIMAL — everything else is derived):
 *        todos:  [{ id: 1, text: 'milk', done: false }]   <- source of truth
 *        filter: 'all' | 'active' | 'completed'
 *        (per TodoItem) isEditing, draft                  <- local UI state
 *        DERIVED (never stored): visibleTodos, itemsLeft
 *    - Suggested 60–90 min plan:
 *        0–10  clarify, sketch the tree + state shape out loud
 *        10–30 add + list + toggle + delete (working end to end)
 *        30–45 filter + items-left + clear completed (all derived)
 *        45–60 inline edit (Enter / Escape / blur), validation
 *        60–75 refactor to useReducer, labels/aria, keyboard
 *        75–90 tests or follow-ups (persistence, drag to reorder)
 *    - Edge cases: whitespace-only text, editing to empty (delete or reject?),
 *      deleting the item being edited, ids must be stable (never the index),
 *      many fast clicks on "+3" (stale closure).
 */
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';

export const meta = {
  title: 'Counter and Todo App (add / edit / toggle / delete / filter)',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — FIRST ATTEMPT UNDER TIME PRESSURE (works, but has 2 classic bugs)
// ==========================================================================
/*
 * Logic: one useState per thing, update arrays by index, and keep "which row is
 * being edited" as an INDEX.
 *
 * Bug 1 (counter): "+3" calls `setCount(count + 1)` three times. All three
 * calls read the SAME `count` captured by this render's closure, so React
 * queues "set to 1" three times -> result is +1, not +3.
 *
 * Bug 2 (todo): `editingIndex` and `key={index}` tie UI state to a POSITION,
 * not to a todo. Start editing row 2 ("b"), delete row 1 ("a"): the list
 * shifts, index 1 now points at "c", and Save writes "b" over "c".
 *
 * Code explanation:
 *   todos: [{ text, done }]        -> no id, so the index is the only handle
 *   editingIndex / draft           -> edit state lives in the parent by position
 *   key={i}                        -> React matches rows by position too
 *
 * Dry run (bug 2): todos = [a, b, c]
 *   click Edit on "b"   -> editingIndex = 1, draft = "b"
 *   click Delete on "a" -> todos = [b, c]; editingIndex is still 1 -> row "c" shows the edit box
 *   click Save          -> todos[1] = "b" -> [b, b]   ("c" is lost!)
 *
 * Renders: 1 per click. Time: O(n) per update (array copy). Space: O(n).
 */
export function NaiveCounter() {
  const [count, setCount] = useState(0);

  function addThree() {
    setCount(count + 1); // count is 0 in this closure
    setCount(count + 1); // still 0
    setCount(count + 1); // still 0 -> final value 1
  }

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>+1</button>
      <button onClick={addThree}>+3</button>
    </div>
  );
}

export function NaiveTodoApp() {
  const [todos, setTodos] = useState([]);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('all');
  const [editingIndex, setEditingIndex] = useState(null);
  const [draft, setDraft] = useState('');

  function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setTodos([...todos, { text: text.trim(), done: false }]);
    setText('');
  }

  const matches = (t) => filter === 'all' || (filter === 'active' ? !t.done : t.done);

  return (
    <div>
      <form onSubmit={add}>
        <input aria-label="naive new todo" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      {['all', 'active', 'completed'].map((f) => (
        <button key={f} onClick={() => setFilter(f)} disabled={filter === f}>
          {f}
        </button>
      ))}
      <ul>
        {todos.map((t, i) =>
          matches(t) ? (
            <li key={i}>
              {editingIndex === i ? (
                <>
                  <input aria-label="naive edit" value={draft} onChange={(e) => setDraft(e.target.value)} />
                  <button
                    onClick={() => {
                      setTodos(todos.map((x, j) => (j === i ? { ...x, text: draft } : x)));
                      setEditingIndex(null);
                    }}
                  >
                    Save
                  </button>
                </>
              ) : (
                <>
                  <input
                    type="checkbox"
                    aria-label={t.text}
                    checked={t.done}
                    onChange={() => setTodos(todos.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
                  />
                  <span>{t.text}</span>
                  <button
                    onClick={() => {
                      setEditingIndex(i);
                      setDraft(t.text);
                    }}
                  >
                    Edit {t.text}
                  </button>
                </>
              )}
              <button onClick={() => setTodos(todos.filter((_, j) => j !== i))}>Delete {t.text}</button>
            </li>
          ) : null,
        )}
      </ul>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CLEAN VERSION: functional updates + useReducer + stable ids
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   - Counter: use the UPDATER form `setCount(c => c + 1)`. React queues the
 *     functions and runs them in order, each receiving the previous result.
 *   - Todo: give every todo a stable `id` and key by it. Move edit state INTO
 *     the row (TodoItem). Because the row is keyed by id, its local state
 *     follows the todo wherever it moves, and disappears when it's deleted.
 *   - All update logic goes into ONE pure reducer -> easy to read, easy to test,
 *     and the component only says WHAT happened (`dispatch({type:'toggle'})`).
 *   - Derived values (visibleTodos, itemsLeft) are computed during render,
 *     never stored -> they can't go out of sync.
 *
 * Code explanation:
 *   todoReducer(state, action) -> pure switch: add / toggle / edit / delete / clearCompleted.
 *                                 Always returns NEW arrays/objects (immutability),
 *                                 so React's Object.is check sees a change.
 *   nextId = useRef(1)         -> id generator that survives renders but doesn't
 *                                 cause renders. (crypto.randomUUID() also fine.)
 *   useMemo(visibleTodos)      -> optional; filtering 100 items is cheap anyway.
 *   TodoItem                   -> owns `isEditing` + `draft`. Enter saves,
 *                                 Escape cancels, empty text is rejected.
 *   Accessibility              -> real <form>, labelled inputs, checkbox labelled by
 *                                 the todo text, filter buttons use aria-pressed,
 *                                 "items left" is aria-live so SR users hear changes.
 *
 * Dry run (counter "+3"):
 *   render 1: count=0 -> click +3 -> queue [c=>c+1, c=>c+1, c=>c+1]
 *   React processes queue: 0 -> 1 -> 2 -> 3 -> render 2: count=3 (ONE render, batched)
 *
 * Dry run (the approach-1 bug scenario):
 *   todos = [a#1, b#2, c#3]; Edit on b -> TodoItem#2 isEditing=true
 *   Delete a -> todos = [b#2, c#3]; React matches rows by key, TodoItem#2 keeps
 *   its state, TodoItem#3 is untouched -> Save writes to id 2 -> correct.
 *
 * Complexity: each action O(n) (map/filter copy). One render per user action.
 */
export function Counter({ step = 3 }) {
  const [count, setCount] = useState(0);
  const addMany = () => {
    for (let i = 0; i < step; i++) setCount((c) => c + 1);
  };
  return (
    <div>
      <p aria-live="polite">Count: {count}</p>
      <button onClick={() => setCount((c) => c - 1)}>-1</button>
      <button onClick={() => setCount((c) => c + 1)}>+1</button>
      <button onClick={addMany}>+{step}</button>
      <button onClick={() => setCount(0)}>Reset</button>
    </div>
  );
}

export function todoReducer(state, action) {
  switch (action.type) {
    case 'add':
      return [...state, { id: action.id, text: action.text, done: false }];
    case 'toggle':
      return state.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t));
    case 'edit':
      return state.map((t) => (t.id === action.id ? { ...t, text: action.text } : t));
    case 'delete':
      return state.filter((t) => t.id !== action.id);
    case 'clearCompleted':
      return state.filter((t) => !t.done);
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

const FILTERS = {
  all: () => true,
  active: (t) => !t.done,
  completed: (t) => t.done,
};

function TodoItem({ todo, dispatch }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(todo.text);

  function save() {
    const text = draft.trim();
    if (!text) return; // reject empty; a follow-up could delete instead
    dispatch({ type: 'edit', id: todo.id, text });
    setIsEditing(false);
  }

  function cancel() {
    setDraft(todo.text);
    setIsEditing(false);
  }

  return (
    <li style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      {isEditing ? (
        <>
          <input
            aria-label={`Edit ${todo.text}`}
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save();
              if (e.key === 'Escape') cancel();
            }}
          />
          <button onClick={save}>Save</button>
          <button onClick={cancel}>Cancel</button>
        </>
      ) : (
        <>
          <label style={{ textDecoration: todo.done ? 'line-through' : 'none' }}>
            <input type="checkbox" checked={todo.done} onChange={() => dispatch({ type: 'toggle', id: todo.id })} />{' '}
            {todo.text}
          </label>
          <button
            aria-label={`Edit ${todo.text}`}
            onClick={() => {
              setDraft(todo.text);
              setIsEditing(true);
            }}
          >
            Edit
          </button>
        </>
      )}
      <button aria-label={`Delete ${todo.text}`} onClick={() => dispatch({ type: 'delete', id: todo.id })}>
        Delete
      </button>
    </li>
  );
}

export function TodoApp({ initialTodos = [] }) {
  const [todos, dispatch] = useReducer(todoReducer, initialTodos);
  const [filter, setFilter] = useState('all');
  const [text, setText] = useState('');
  const nextId = useRef(initialTodos.reduce((max, t) => Math.max(max, t.id), 0) + 1);

  const visibleTodos = useMemo(() => todos.filter(FILTERS[filter]), [todos, filter]);
  const itemsLeft = todos.filter((t) => !t.done).length;

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    dispatch({ type: 'add', id: nextId.current++, text: trimmed });
    setText('');
  }

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <input aria-label="New todo" placeholder="What needs doing?" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      <div role="group" aria-label="Filter todos" style={{ margin: '8px 0', display: 'flex', gap: 4 }}>
        {Object.keys(FILTERS).map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>
      {visibleTodos.length === 0 ? (
        <p>No todos here.</p>
      ) : (
        <ul aria-label="Todos" style={{ paddingLeft: 0, listStyle: 'none' }}>
          {visibleTodos.map((todo) => (
            <TodoItem key={todo.id} todo={todo} dispatch={dispatch} />
          ))}
        </ul>
      )}
      <p aria-live="polite">
        {itemsLeft} {itemsLeft === 1 ? 'item' : 'items'} left
      </p>
      <button onClick={() => dispatch({ type: 'clearCompleted' })} disabled={todos.every((t) => !t.done)}>
        Clear completed
      </button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useState + ids (no reducer).
 *    + Less ceremony; fine for a 20-minute round.
 *    - Update logic is scattered over many handlers; harder to unit test.
 *
 * B) usePersistedReducer — same reducer, state saved to localStorage.
 *    The lazy initializer (3rd arg of useReducer) reads storage ONCE; an effect
 *    writes after every change. Wrap storage access in try/catch (private mode,
 *    quota, SSR has no window).
 *    + The most common follow-up ("keep todos after refresh") in 6 lines.
 *    - Writes on every change; for big state, debounce the write.
 *
 * C) Context + reducer (TodosProvider) when many distant components need the
 *    list, or an external store (Redux Toolkit / Zustand) in a real app.
 *    + No prop drilling.  - Overkill for one screen in an interview.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start with useState + ids if the clock is
 * tight, then say "let me move this into a reducer" once you have 4+ actions.
 * Never key by index, never store derived lists. Offer B when asked to persist.
 */
function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function usePersistedReducer(reducer, initialState, key) {
  const [state, dispatch] = useReducer(reducer, initialState, (init) => readStorage(key, init));
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* storage full / unavailable: ignore */
    }
  }, [key, state]);
  return [state, dispatch];
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why does +3 only add 1?" -> Each setCount(count + 1) reads the same
 *    closure value; use the updater function so React chains them.
 * 2. "Why not use the index as key?" -> Keys tell React which component
 *    instance belongs to which item. With index keys, local state (edit mode,
 *    focus, uncontrolled inputs) sticks to a POSITION and jumps to another todo
 *    after delete/reorder.
 * 3. "Persist todos across reloads." -> usePersistedReducer (Approach 3B);
 *    guard JSON.parse and storage errors.
 * 4. "Should `visibleTodos` be in state?" -> No, it's derived from todos +
 *    filter. Storing it means two sources of truth that can disagree.
 * 5. "1000s of todos are slow — what do you do?" -> React.memo(TodoItem) with
 *    a stable dispatch (it already is stable), then virtualize the list.
 * 6. "Put the filter in the URL." -> Read/write a `?filter=` search param
 *    (useSearchParams in a router); state becomes shareable.
 * 7. "Add undo." -> Keep `past` / `present` / `future` in the reducer state and
 *    push `present` onto `past` on every action.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating state: `todos.push(t); setTodos(todos)` -> same reference,
 *    React bails out, nothing re-renders.
 * 2. `key={index}` or `key={Math.random()}` (random remounts every row every render).
 * 3. Storing derived data: `const [visible, setVisible] = useState(...)` plus an
 *    effect to sync it -> extra render and easy to get stale.
 * 4. Generating ids with `todos.length + 1` -> duplicates after a delete.
 * 5. Forgetting `e.preventDefault()` in onSubmit -> the page reloads.
 * 6. Not trimming input -> "   " becomes a todo.
 * 7. `onClick={dispatch({ type: 'delete', id })}` -> calls during render;
 *    pass a function: `onClick={() => dispatch(...)}`.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 01-counter-and-todo-app` (see 01-counter-and-todo-app.test.jsx).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (try +3, and Edit "b" then Delete "a")</h3>
        <NaiveCounter />
        <NaiveTodoApp />
      </section>
      <section>
        <h3>Approach 2: functional updates + reducer + ids</h3>
        <Counter />
        <TodoApp />
      </section>
    </div>
  );
}
