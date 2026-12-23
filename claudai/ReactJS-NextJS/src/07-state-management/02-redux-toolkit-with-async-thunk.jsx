/**
 * ==========================================================================
 * State Management | Q02: Redux Toolkit with createAsyncThunk
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a todo feature with Redux Toolkit:
 *      - configureStore + createSlice (todos: items, status, error)
 *      - createAsyncThunk to LOAD todos and ADD a todo through a (fake) API
 *      - components read with useSelector and write with useDispatch
 *      - show loading / error states; adding "fail" as the title should error
 *    Then explain the Redux data flow.
 *
 *    Expected flow:
 *      mount -> dispatch(fetchTodos()) -> status 'loading' -> 'succeeded', 3 todos
 *      add "Write tests" -> pending -> fulfilled -> 4 todos
 *      add "fail"        -> pending -> rejected  -> error shown, still 4 todos
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: Redux = one store, state changed ONLY by
 *      dispatching actions to pure reducers. RTK removes the boilerplate:
 *      createSlice generates action creators + reducer, Immer lets you write
 *      "mutating" code safely, createAsyncThunk dispatches
 *      pending/fulfilled/rejected actions around a promise.
 *    - Ask the interviewer: should loading be per-request or per-slice? Do we
 *      dedupe fetches? Optimistic adds? Would RTK Query be acceptable?
 *    - Expected output: a slice with reducers + extraReducers, two thunks,
 *      selectors, a Provider with a store created in the file.
 *    - Data flow (say this out loud):
 *        UI event -> dispatch(action or thunk) -> middleware (thunk runs async
 *        code, dispatches more actions) -> reducers compute new state ->
 *        store notifies subscribers -> useSelector re-runs selectors -> only
 *        components whose selected value changed (===) re-render.
 *    - Edge cases: StrictMode runs the mount effect twice (double fetch —
 *      fixed with the thunk's `condition`), errors from the API, a component
 *      selecting a new array each time (re-renders on every dispatch).
 */
import { configureStore, createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import { useEffect, useState } from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';

export const meta = {
  title: 'Redux Toolkit with createAsyncThunk',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// ---------- fake API (in-memory, per store instance) ----------
function createFakeApi(onRequest = () => {}) {
  let db = [
    { id: 1, title: 'Learn Redux data flow', done: true },
    { id: 2, title: 'Write a slice', done: false },
    { id: 3, title: 'Add a thunk', done: false },
  ];
  let nextId = 4;
  const delay = (ms, signal) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(resolve, ms);
      signal?.addEventListener('abort', () => {
        clearTimeout(t);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  return {
    async fetchTodos({ signal } = {}) {
      onRequest('GET /todos');
      await delay(300, signal);
      return db.map((t) => ({ ...t }));
    },
    async addTodo(title) {
      onRequest(`POST /todos "${title}"`);
      await delay(300);
      if (title.toLowerCase().includes('fail')) throw new Error('Server rejected the todo');
      const todo = { id: nextId++, title, done: false };
      db = [...db, todo];
      return { ...todo };
    },
  };
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: hand-written reducer, async logic in the component
// ==========================================================================
/*
 * Logic: a switch reducer with string action types, spread-copying by hand;
 * the component does the fetch in useEffect and dispatches 'todos/loaded'.
 *
 * What's wrong:
 *   - Boilerplate: action type strings, manual immutable updates (easy to
 *     mutate by mistake), no action creators.
 *   - Async logic lives in components -> duplicated wherever todos are needed,
 *     not testable alone, and every component re-implements loading/error.
 *   - StrictMode: the effect runs twice on mount -> 2 GET requests (see log).
 *   - No error state for a failed add: the rejection is swallowed, the UI
 *     shows nothing (try adding "fail").
 *
 * Dry run:
 *   mount (StrictMode) -> effect x2 -> 2x 'todos/loading' -> 2 GETs
 *   ~300ms -> 'todos/loaded' x2 -> 3 todos
 *
 * Renders: same as RTK; the problem is maintainability and correctness.
 */
const naiveInitial = { items: [], loading: false };
function naiveTodosReducer(state = naiveInitial, action) {
  switch (action.type) {
    case 'todos/loading':
      return { ...state, loading: true };
    case 'todos/loaded':
      return { ...state, loading: false, items: action.payload };
    case 'todos/added':
      return { ...state, items: [...state.items, action.payload] };
    default:
      return state;
  }
}

function NaiveTodos({ api }) {
  const items = useSelector((s) => s.items);
  const loading = useSelector((s) => s.loading);
  const dispatch = useDispatch();
  const [title, setTitle] = useState('');

  useEffect(() => {
    dispatch({ type: 'todos/loading' });
    api.fetchTodos().then((todos) => dispatch({ type: 'todos/loaded', payload: todos }));
  }, [api, dispatch]);

  async function add(e) {
    e.preventDefault();
    const todo = await api.addTodo(title); // on "fail": nothing in state, the user sees nothing
    dispatch({ type: 'todos/added', payload: todo });
    setTitle('');
  }

  return (
    <div>
      <form onSubmit={(e) => add(e).catch(() => {})}>
        <input aria-label="naive todo title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button disabled={!title}>Add</button>
      </form>
      {loading && <p>Loading…</p>}
      <ul>{items.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
    </div>
  );
}

export function NaiveReduxTodos({ onRequest }) {
  const [{ store, api }] = useState(() => ({
    store: configureStore({ reducer: naiveTodosReducer }),
    api: createFakeApi(onRequest),
  }));
  return (
    <Provider store={store}>
      <NaiveTodos api={api} />
    </Provider>
  );
}

// ==========================================================================
// 3. APPROACH 2 — RTK: createSlice + createAsyncThunk + selectors
// ==========================================================================
/*
 * Code explanation:
 *   fetchTodos = createAsyncThunk('todos/fetch', payloadCreator, { condition })
 *     - payloadCreator(arg, thunkAPI) returns a promise; RTK dispatches
 *       'todos/fetch/pending', then '/fulfilled' (payload = result) or
 *       '/rejected' (error / rejectWithValue payload).
 *     - thunkAPI.extra = the api we injected via middleware `extraArgument`
 *       (no imports of a global api -> easy to test).
 *     - condition: return false to SKIP the thunk if already loading/loaded
 *       -> fixes the StrictMode double fetch and duplicate mounts.
 *   addTodo uses rejectWithValue to send a friendly error message.
 *   todosSlice = createSlice({ name, initialState, reducers, extraReducers })
 *     - reducers: sync actions (toggled) — Immer lets us write `todo.done = !todo.done`.
 *     - extraReducers: respond to the thunks' lifecycle actions.
 *   makeStore(): configureStore adds thunk middleware + DevTools + dev checks
 *     (immutability, serializability). Created per Demo instance via useState.
 *   Selectors: selectTodos, selectStatus; createSelector memoizes
 *     selectRemaining so it returns the same number/array unless todos change.
 *
 * Dry run:
 *   mount (StrictMode): effect 1 -> condition true -> 'pending' (status=loading)
 *                       effect 2 -> condition sees 'loading' -> skipped. 1 GET.
 *   ~300ms -> 'fulfilled' -> items = 3, status = succeeded -> list re-renders
 *   add "fail" -> 'todos/add/pending' (adding=true) -> 'rejected' -> error shown
 *   toggle todo 2 -> 'todos/toggled' -> Immer creates new items array + todo 2;
 *     the header (remaining count) and list re-render; the form doesn't
 *     (its selected `adding` value didn't change).
 *
 * Requests: 1 GET per store, 1 POST per add.
 */
export const fetchTodos = createAsyncThunk(
  'todos/fetch',
  async (_, { extra: api, signal }) => api.fetchTodos({ signal }),
  { condition: (_, { getState }) => getState().todos.status === 'idle' }
);

export const addTodo = createAsyncThunk('todos/add', async (title, { extra: api, rejectWithValue }) => {
  try {
    return await api.addTodo(title);
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

export const todosSlice = createSlice({
  name: 'todos',
  initialState: { items: [], status: 'idle', error: null, adding: false },
  reducers: {
    toggled(state, action) {
      const todo = state.items.find((t) => t.id === action.payload);
      if (todo) todo.done = !todo.done; // Immer: looks like mutation, produces a new state
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTodos.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchTodos.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchTodos.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message;
      })
      .addCase(addTodo.pending, (state) => {
        state.adding = true;
        state.error = null;
      })
      .addCase(addTodo.fulfilled, (state, action) => {
        state.adding = false;
        state.items.push(action.payload);
      })
      .addCase(addTodo.rejected, (state, action) => {
        state.adding = false;
        state.error = action.payload ?? action.error.message;
      });
  },
});
export const { toggled } = todosSlice.actions;

export function makeStore(api) {
  return configureStore({
    reducer: { todos: todosSlice.reducer },
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: api } }),
  });
}

const selectTodos = (s) => s.todos.items;
const selectStatus = (s) => s.todos.status;
const selectError = (s) => s.todos.error;
const selectAdding = (s) => s.todos.adding;
const selectRemaining = createSelector([selectTodos], (items) => items.filter((t) => !t.done).length);

function AddTodoForm() {
  const dispatch = useDispatch();
  const adding = useSelector(selectAdding);
  const [title, setTitle] = useState('');
  async function onSubmit(e) {
    e.preventDefault();
    const result = await dispatch(addTodo(title));
    if (addTodo.fulfilled.match(result)) setTitle('');
  }
  return (
    <form onSubmit={onSubmit}>
      <input aria-label="todo title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <button disabled={!title || adding}>{adding ? 'Adding…' : 'Add'}</button>
    </form>
  );
}

function TodoList() {
  const dispatch = useDispatch();
  const items = useSelector(selectTodos);
  const status = useSelector(selectStatus);
  const error = useSelector(selectError);
  const remaining = useSelector(selectRemaining);

  useEffect(() => {
    dispatch(fetchTodos()); // condition makes this safe to call twice
  }, [dispatch]);

  return (
    <div>
      {status === 'loading' && <p>Loading…</p>}
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}
      <p>{remaining} remaining</p>
      <ul>
        {items.map((t) => (
          <li key={t.id}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => dispatch(toggled(t.id))} /> {t.title}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RtkTodos({ onRequest }) {
  const [store] = useState(() => makeStore(createFakeApi(onRequest)));
  return (
    <Provider store={store}>
      <AddTodoForm />
      <TodoList />
    </Provider>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) RTK Query (createApi + fetchBaseQuery): for SERVER data this replaces
 *    the thunks AND the slice: caching, dedup, polling, invalidation via tags.
 *      const api = createApi({ baseQuery, tagTypes: ['Todo'], endpoints: (b) => ({
 *        getTodos: b.query({ query: () => 'todos', providesTags: ['Todo'] }),
 *        addTodo: b.mutation({ query: (body) => ({ url: 'todos', method: 'POST', body }),
 *                              invalidatesTags: ['Todo'] }) }) });
 *    + Far less code. - Another concept set; overlaps with TanStack Query.
 *
 * B) Abort instead of condition: `const p = dispatch(fetchTodos()); return () => p.abort();`
 *    The StrictMode first run gets aborted (signal passed to fetch). Handle
 *    `action.meta.aborted` in rejected so it doesn't show as an error.
 *
 * C) createEntityAdapter: normalized { ids, entities } with CRUD reducers and
 *    selectors — better for large collections and updates by id.
 *
 * D) Listener middleware (createListenerMiddleware): react to actions with
 *    async side effects (like a lightweight saga).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 for "show me Redux async".
 * Mention that for real server data you'd use RTK Query (or TanStack Query).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "How can createSlice 'mutate' state?" -> Immer gives you a draft proxy;
 *    it records changes and produces a new immutable state. Either mutate the
 *    draft OR return a new value — not both.
 * 2. "What does createAsyncThunk dispatch?" -> pending, then fulfilled or
 *    rejected, with meta.requestId and meta.arg. dispatch(thunk) returns a
 *    promise with .unwrap() (throws on reject) and .abort().
 * 3. "reducers vs extraReducers?" -> reducers define this slice's own actions
 *    (and generate creators); extraReducers respond to actions defined
 *    elsewhere (thunks, other slices).
 * 4. "Why must reducers be pure?" -> Predictable state, time-travel debugging,
 *    and React may call reducers more than once. Side effects go in thunks.
 * 5. "Why does useSelector(s => s.todos.items.filter(...)) cause re-renders?"
 *    -> It returns a new array every time, and useSelector compares with ===,
 *    so every dispatch re-renders. Use createSelector or shallowEqual.
 * 6. "What does configureStore set up?" -> combineReducers, thunk middleware,
 *    Redux DevTools, and dev-only immutability/serializability checks.
 * 7. "Why not store Promises / class instances in Redux?" -> Not serializable:
 *    breaks DevTools, persistence and the serializability check.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating AND returning in Immer: `state.items.push(x); return state.items;`
 *    -> error ("An immer producer returned a new value *and* modified its draft").
 * 2. Selecting the whole state: useSelector(s => s) -> re-render on every action.
 * 3. try/catch around dispatch(thunk) expecting it to throw — it RESOLVES with
 *    a rejected action. Use .unwrap() or `thunk.fulfilled.match(result)`.
 * 4. Creating the store inside a component body without useState/useRef ->
 *    a new empty store each render.
 * 5. Putting server data in slices and hand-writing caching/refetch logic.
 * 6. Forgetting StrictMode's double effect -> duplicate requests.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, open the gallery, add todos (try a title with "fail").
function RequestLog({ title, children }) {
  return (
    <section>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export default function Demo() {
  const [naiveReqs, setNaiveReqs] = useState([]);
  const [rtkReqs, setRtkReqs] = useState([]);
  // onRequest is called from inside the fake API (outside render) -> safe.
  const [logNaive] = useState(() => (r) => setNaiveReqs((l) => [...l, r]));
  const [logRtk] = useState(() => (r) => setRtkReqs((l) => [...l, r]));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <RequestLog title="Approach 1: hand-written reducer + fetch in component">
        <NaiveReduxTodos onRequest={logNaive} />
        <p>Requests ({naiveReqs.length}): {naiveReqs.join(' · ')}</p>
      </RequestLog>
      <RequestLog title="Approach 2: createSlice + createAsyncThunk">
        <RtkTodos onRequest={logRtk} />
        <p>Requests ({rtkReqs.length}): {rtkReqs.join(' · ')}</p>
      </RequestLog>
    </div>
  );
}
