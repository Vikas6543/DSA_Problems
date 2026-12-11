/**
 * ==========================================================================
 * Machine Coding | Q01: Todo List (add / toggle / delete / filter)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a todo list in vanilla JS:
 *      - an input + "Add" button (Enter also adds)
 *      - each todo: checkbox (toggle done), text, delete button
 *      - filters: All / Active / Completed, and "N items left"
 *      - UI is always rendered FROM STATE
 *
 *    Examples:
 *      add "Buy milk", add "Code"        -> 2 items, "2 items left"
 *      toggle "Buy milk"                 -> "1 item left"
 *      filter "completed"                -> shows only "Buy milk"
 *      add "   " (spaces)                -> ignored
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION (ask the interviewer first, 1-2 minutes):
 *        * Persist across reloads (localStorage)?  * Edit a todo (dblclick)?
 *        * Duplicates allowed?  * Max length?  * "Clear completed" button?
 *        * Any framework allowed? (assume no — vanilla JS)
 *    - COMPONENT / STATE DESIGN:
 *        state = { todos: [{ id, text, done }], filter: 'all'|'active'|'completed' }
 *        DERIVED (never stored): visibleTodos, itemsLeft.
 *        actions: add(text), toggle(id), remove(id), setFilter(f), clearCompleted()
 *        render(state) -> HTML; ONE delegated listener on the list.
 *    - Identifying the expected output: the DOM always matches state.
 *    - Thinking about a solution: simplest = directly create/remove <li>s in
 *      each handler (Approach 1). It works, but state lives in the DOM and
 *      filters get messy. Better = pure state functions + render(state)
 *      (Approach 2) — easy to test, easy to add features.
 *    - Edge cases: empty/whitespace text, HTML in text (XSS!), toggling a
 *      missing id, unique ids (don't use index), filter + delete
 *      interaction, "1 item" vs "2 items".
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML (paste into an .html file with this script):
 *    <div id="todo-app">
 *      <form id="todo-form"><input id="todo-input" aria-label="New todo" placeholder="What needs to be done?" />
 *        <button type="submit">Add</button></form>
 *      <div id="todo-root"></div>
 *    </div>
 *    <script src="01-todo-list.js"></script>
 */

const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (simplest working version: mutable store)
// ==========================================================================
/*
 * Logic: one mutable object; methods push/splice the array. The DOM version
 * would create an <li> per add and remove it on delete (shown in the guarded
 * function). Quick to write in an interview when time is short.
 *
 * Code explanation: createTodoStoreSimple() returns { todos, add, toggle,
 * remove, visible }. ids come from an incrementing counter.
 *
 * Dry run:
 *   | action        | todos                                   |
 *   | add('A')      | [{1,A,false}]                            |
 *   | add('B')      | [{1,A,false},{2,B,false}]                |
 *   | toggle(1)     | [{1,A,true},{2,B,false}]                 |
 *   | remove(2)     | [{1,A,true}]                             |
 *
 * Limitations: mutation makes "undo"/change detection hard; the imperative
 * DOM code duplicates logic (filtering must hide/show existing <li>s).
 *
 * Time: add O(1), toggle/remove O(n) (find by id). Space: O(n).
 */
function createTodoStoreSimple() {
  let nextId = 1;
  const store = {
    todos: [],
    add(text) {
      const t = String(text).trim();
      if (!t) return null;
      const todo = { id: nextId++, text: t, done: false };
      store.todos.push(todo);
      return todo;
    },
    toggle(id) {
      const todo = store.todos.find((x) => x.id === id);
      if (todo) todo.done = !todo.done;
    },
    remove(id) {
      const i = store.todos.findIndex((x) => x.id === id);
      if (i !== -1) store.todos.splice(i, 1);
    },
    visible(filter) {
      if (filter === 'active') return store.todos.filter((x) => !x.done);
      if (filter === 'completed') return store.todos.filter((x) => x.done);
      return store.todos;
    },
  };
  return store;
}

// Imperative DOM version (each handler touches the DOM directly).
function mountTodoSimple(form, input, list) {
  const store = createTodoStoreSimple();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const todo = store.add(input.value);
    if (!todo) return;
    const li = document.createElement('li');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.addEventListener('change', () => { store.toggle(todo.id); li.classList.toggle('done'); });
    const span = document.createElement('span');
    span.textContent = todo.text; // textContent = safe from XSS
    const del = document.createElement('button');
    del.textContent = 'Delete';
    del.addEventListener('click', () => { store.remove(todo.id); li.remove(); });
    li.append(cb, span, del);
    list.appendChild(li);
    input.value = '';
  });
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (state-driven: pure reducer + render(state))
// ==========================================================================
/*
 * Why better: ALL logic is pure functions (state in -> new state out), so
 * it's testable in Node, supports undo/persistence trivially, and the DOM
 * is a function of state: render(state). One delegated listener handles
 * every button, including todos added later.
 *
 * Reducer actions: ADD, TOGGLE, REMOVE, SET_FILTER, CLEAR_COMPLETED.
 * Immutability: return new arrays/objects (map/filter/spread) — never mutate.
 *
 * Dry run (reduce):
 *   | action               | todos (id:text:done)   | filter    |
 *   | ADD 'A'              | 1:A:f                   | all       |
 *   | ADD 'B'              | 1:A:f 2:B:f             | all       |
 *   | TOGGLE 1             | 1:A:t 2:B:f             | all       |
 *   | SET_FILTER completed | same                    | completed |
 *   | selectVisible        | [1:A:t]                 |           |
 *
 * Time: each action O(n) (map/filter copy); render O(n). For a todo list
 * (hundreds of items) that's instant. Space: O(n) per new state.
 * WHY: a single source of truth removes "DOM and data disagree" bugs.
 */
const FILTERS = ['all', 'active', 'completed'];
const initialTodoState = { todos: [], filter: 'all', nextId: 1 };

function todoReducer(state, action) {
  switch (action.type) {
    case 'ADD': {
      const text = String(action.text ?? '').trim();
      if (!text) return state;
      return { ...state, todos: [...state.todos, { id: state.nextId, text, done: false }], nextId: state.nextId + 1 };
    }
    case 'TOGGLE':
      return { ...state, todos: state.todos.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t)) };
    case 'REMOVE':
      return { ...state, todos: state.todos.filter((t) => t.id !== action.id) };
    case 'SET_FILTER':
      return FILTERS.includes(action.filter) ? { ...state, filter: action.filter } : state;
    case 'CLEAR_COMPLETED':
      return { ...state, todos: state.todos.filter((t) => !t.done) };
    default:
      return state;
  }
}
const selectVisible = (s) =>
  s.filter === 'active' ? s.todos.filter((t) => !t.done) : s.filter === 'completed' ? s.todos.filter((t) => t.done) : s.todos;
const selectItemsLeft = (s) => s.todos.filter((t) => !t.done).length;

function renderTodos(state) {
  const left = selectItemsLeft(state);
  const items = selectVisible(state)
    .map((t) => `<li data-id="${t.id}" class="${t.done ? 'done' : ''}">` +
      `<input type="checkbox" data-action="toggle" aria-label="Mark ${escapeHTML(t.text)} done"${t.done ? ' checked' : ''}>` +
      `<span>${escapeHTML(t.text)}</span>` +
      `<button data-action="remove" aria-label="Delete ${escapeHTML(t.text)}">x</button></li>`)
    .join('');
  const filters = FILTERS.map((f) =>
    `<button data-action="filter" data-filter="${f}" aria-pressed="${state.filter === f}">${f}</button>`).join('');
  return `<ul class="todo-list">${items}</ul>` +
    `<footer><span aria-live="polite">${left} ${left === 1 ? 'item' : 'items'} left</span>${filters}` +
    `<button data-action="clear">Clear completed</button></footer>`;
}

function createStore(reducer, initial) {
  let state = initial;
  const subs = new Set();
  return {
    getState: () => state,
    dispatch(action) {
      const next = reducer(state, action);
      if (next !== state) { state = next; subs.forEach((fn) => fn(state)); }
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}

function mountTodoApp(form, input, root, storage = null) {
  const saved = storage && JSON.parse(storage.getItem('todos') || 'null');
  const store = createStore(todoReducer, saved || initialTodoState);
  const paint = (s) => { root.innerHTML = renderTodos(s); if (storage) storage.setItem('todos', JSON.stringify(s)); };
  store.subscribe(paint);
  paint(store.getState());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    store.dispatch({ type: 'ADD', text: input.value });
    input.value = '';
    input.focus();
  });
  root.addEventListener('click', (e) => { // one delegated listener
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const id = Number(el.closest('li')?.dataset.id);
    const a = el.dataset.action;
    if (a === 'toggle') store.dispatch({ type: 'TOGGLE', id });
    if (a === 'remove') store.dispatch({ type: 'REMOVE', id });
    if (a === 'filter') store.dispatch({ type: 'SET_FILTER', filter: el.dataset.filter });
    if (a === 'clear') store.dispatch({ type: 'CLEAR_COMPLETED' });
  });
  return store;
}

if (typeof document !== 'undefined' && document.getElementById('todo-root')) {
  mountTodoApp(document.getElementById('todo-form'), document.getElementById('todo-input'),
    document.getElementById('todo-root'), window.localStorage);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Keyed DOM patching instead of innerHTML: keep a Map<id, li>; on render
 *    create missing <li>s, update changed ones, remove deleted ones.
 *    Pros: keeps focus & CSS transitions, faster for 1000s of items.
 *    Cons: more code (this is what React's reconciler does for you).
 *
 * B) Store todos in a Map<id, todo> for O(1) toggle/remove. Pros: faster
 *    on huge lists. Cons: ordering + immutability slightly more work.
 *
 * C) <template> element cloned per todo — avoids string HTML and escaping
 *    entirely (set textContent).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say "state -> render" out
 * loud, use delegation, escape text, and mention keyed patching if they ask
 * about performance.
 */
function selectVisibleWithMap(todoMap, filter) {
  const all = [...todoMap.values()];
  return filter === 'all' ? all : all.filter((t) => (filter === 'completed' ? t.done : !t.done));
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS INTERVIEWERS ASK FOR:
 * 1. Persist to localStorage -> subscribe and save (done in mountTodoApp).
 * 2. Edit on double click -> EDIT action { id, text }; empty text = delete.
 * 3. Undo/redo -> keep past/future stacks of states (easy because immutable).
 * 4. Drag to reorder -> MOVE { from, to } action; HTML5 drag events.
 * 5. Sync across tabs -> 'storage' event -> dispatch HYDRATE.
 * 6. Due dates / priority sort -> derived selector, never mutate stored order.
 *
 * ACCESSIBILITY: use a <form> (Enter works for free), label the input,
 * real <button>s and checkboxes (keyboard + screen reader), aria-pressed on
 * filter buttons, aria-live for "items left", move focus back to the input.
 * PERFORMANCE: delegation (1 listener), batch DOM writes (one innerHTML or
 * DocumentFragment), keyed patching or virtualization for 10k+ items.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. innerHTML with raw user text -> XSS: `<li>${text}</li>` with text
 *    "<img src=x onerror=alert(1)>". Escape or use textContent.
 * 2. Using the array index as id -> wrong item toggled after a delete.
 * 3. Storing "visibleTodos" in state -> gets out of sync; derive it.
 * 4. Attaching listeners per item and never removing them on re-render.
 * 5. Mutating state in the reducer (todo.done = !todo.done) -> no change
 *    detection, broken undo.
 * 6. Forgetting to trim -> empty "   " todos.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

// Approach 1
{
  const s = createTodoStoreSimple();
  s.add('A'); s.add('B'); s.add('   ');
  s.toggle(1); s.remove(2); s.toggle(99);
  check('Simple store: add/toggle/remove/ignore blank', s.todos, [{ id: 1, text: 'A', done: true }]);
  check('Simple store: filters', [s.visible('active').length, s.visible('completed').length], [0, 1]);
}

// Approach 2
{
  const actions = [
    { type: 'ADD', text: 'Buy milk' }, { type: 'ADD', text: ' Code ' }, { type: 'ADD', text: '   ' },
    { type: 'TOGGLE', id: 1 },
  ];
  let s = actions.reduce(todoReducer, initialTodoState);
  check('reducer: add + trim + toggle', s.todos, [{ id: 1, text: 'Buy milk', done: true }, { id: 2, text: 'Code', done: false }]);
  check('items left', selectItemsLeft(s), 1);
  const before = s;
  const after = todoReducer(s, { type: 'TOGGLE', id: 2 });
  check('reducer is immutable (old state unchanged)', [before.todos[1].done, after.todos[1].done], [false, true]);
  check('unknown filter ignored (same state)', todoReducer(s, { type: 'SET_FILTER', filter: 'xyz' }) === s, true);
  s = todoReducer(s, { type: 'SET_FILTER', filter: 'completed' });
  check('filter completed', selectVisible(s).map((t) => t.text), ['Buy milk']);
  s = todoReducer(s, { type: 'SET_FILTER', filter: 'active' });
  check('filter active', selectVisible(s).map((t) => t.text), ['Code']);
  s = todoReducer(s, { type: 'CLEAR_COMPLETED' });
  s = todoReducer(s, { type: 'REMOVE', id: 2 });
  check('clear completed + remove -> empty', s.todos, []);
  s = todoReducer(s, { type: 'ADD', text: 'New' });
  check('ids never reused after delete', s.todos[0].id, 3);

  const html = renderTodos(todoReducer(initialTodoState, { type: 'ADD', text: '<img onerror=x>' }));
  check('render escapes user text', html.includes('&lt;img onerror=x&gt;') && !html.includes('<img'), true);
  check('render pluralisation', html.includes('1 item left'), true);

  const store = createStore(todoReducer, initialTodoState);
  let renders = 0;
  store.subscribe(() => renders++);
  store.dispatch({ type: 'ADD', text: 'x' });
  store.dispatch({ type: 'ADD', text: '' }); // no change -> no render
  check('store notifies only on change', renders, 1);
}

// Approach 3
{
  const m = new Map([[1, { id: 1, done: true }], [2, { id: 2, done: false }]]);
  check('Map-based selector', selectVisibleWithMap(m, 'active').map((t) => t.id), [2]);
}
