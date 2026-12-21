/**
 * ==========================================================================
 * Design Patterns | Q07: Build a mini Redux store (createStore, combineReducers, applyMiddleware)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement the core of Redux from scratch:
 *      createStore(reducer, preloadedState?, enhancer?) -> store
 *        store.getState()          -> current state
 *        store.dispatch(action)    -> runs reducer, notifies subscribers,
 *                                     returns the action
 *        store.subscribe(listener) -> returns unsubscribe()
 *      combineReducers({ todos, filter }) -> one root reducer
 *      applyMiddleware(...mws)     -> enhancer, e.g. logger, thunk (optional)
 *
 *    Example:
 *      const store = createStore(counter);          // state 0
 *      const unsub = store.subscribe(() => log(store.getState()));
 *      store.dispatch({ type: 'INC' });             // logs 1
 *      unsub();
 *      store.dispatch({ type: 'INC' });             // state 2, no log
 *
 *    Rules (same as real Redux):
 *      - Reducers are pure: (state, action) => newState.
 *      - Store dispatches an internal '@@INIT' action at creation so each
 *        reducer returns its default state.
 *      - Actions must be plain objects with a `type`.
 *      - Dispatching inside a reducer is forbidden.
 *      - Listeners are called after EVERY dispatch (pull model: they call getState()).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a store = closure holding `state` and a
 *      list of listeners (observer pattern, see 03-observer-pattern.js) +
 *      a reducer that computes the next state. Ask: "Do you want middleware/
 *      thunk?", "combineReducers too?", "Should I validate actions?"
 *    - Identifying the expected output: an object with 3 methods; state only
 *      changes through dispatch.
 *    - Thinking about a solution: build in layers:
 *        1. createStore with getState/dispatch/subscribe
 *        2. combineReducers: call each slice reducer with its slice
 *        3. applyMiddleware: wrap dispatch (decorator + pipeline ideas
 *           from 04 and 06)
 *    - Edge cases: unsubscribe during dispatch (snapshot listeners), calling
 *      unsubscribe twice, dispatch non-object action, reducer returning
 *      undefined, combineReducers keeping the SAME reference if nothing
 *      changed (important for React re-renders), dispatch during middleware
 *      setup, getState from inside a reducer.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (a mutable global object + manual re-render)
// ==========================================================================
/*
 * Logic: one global object; functions mutate it directly; you remember to
 * call render() afterwards.
 *
 * Problems:
 *   - Anyone can mutate state from anywhere -> no single source of change.
 *   - No subscription: every mutation must remember to re-render.
 *   - No history/devtools/undo because old state is overwritten in place.
 *   - React can't detect changes (same reference).
 *
 * Dry run: increment() -> appState.count 0 -> 1 (same object) -> render()
 *
 * Time: O(1) per update. Space: O(1).
 */
function createNaiveState() {
  const appState = { count: 0 };
  const renders = [];
  const render = () => renders.push(appState.count);
  return {
    appState,
    renders,
    increment() { appState.count++; render(); },
    forgetfulIncrement() { appState.count++; /* forgot render() -> UI is stale */ },
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (createStore + combineReducers + applyMiddleware)
// ==========================================================================
/*
 * createStore logic:
 *   - If an enhancer is passed, let it build the store:
 *       return enhancer(createStore)(reducer, preloadedState)
 *   - state, listeners (Set), isDispatching flag in a closure.
 *   - dispatch(action):
 *       validate plain object + type; forbid nested dispatch from reducer;
 *       state = reducer(state, action) inside try/finally (reset flag);
 *       notify a SNAPSHOT of listeners; return action.
 *   - subscribe(fn): add, return idempotent unsubscribe.
 *   - dispatch({ type: '@@redux/INIT' }) once to fill default state.
 *
 * combineReducers logic:
 *   - For each key: nextSlice = reducers[key](state[key], action).
 *   - Throw if a slice reducer returns undefined (common bug).
 *   - Track `hasChanged`; if no slice changed, return the OLD state object
 *     so subscribers/React see "same reference -> nothing to do".
 *
 * applyMiddleware logic (store => next => action):
 *   - Create the store normally.
 *   - Give each middleware { getState, dispatch: (a) => dispatch(a) } — the
 *     arrow calls the FINAL wrapped dispatch, so thunks can dispatch through
 *     the full chain.
 *   - dispatch = compose all middleware around store.dispatch (reduceRight).
 *
 * Dry run: store = createStore(combineReducers({ count, todos }))
 *   | step                 | action        | count | todos          | listeners called |
 *   |----------------------|---------------|-------|----------------|------------------|
 *   | create               | @@redux/INIT  | 0     | []             | none yet         |
 *   | dispatch INC         | {type:'INC'}  | 1     | [] (same ref)  | yes              |
 *   | dispatch ADD_TODO    | {type:'ADD'}  | 1     | ['milk']       | yes              |
 *   | dispatch UNKNOWN     | {type:'X'}    | 1     | same           | yes, but state ref unchanged |
 *
 * Time: dispatch is O(r + l): r = reducers run, l = listeners notified.
 *   subscribe/unsubscribe O(1). getState O(1).
 * Space: O(l) listeners + the state itself (old states are garbage
 *   collected unless someone keeps them, e.g. devtools/undo).
 * WHY it works: state is private in a closure, the ONLY way to change it is
 * dispatch -> reducer, so every change is predictable, loggable and
 * replayable; immutable updates make change detection a cheap === check.
 */
function isPlainObject(obj) {
  if (typeof obj !== 'object' || obj === null) return false;
  const proto = Object.getPrototypeOf(obj);
  return proto === Object.prototype || proto === null;
}

function createStore(reducer, preloadedState, enhancer) {
  if (typeof preloadedState === 'function' && enhancer === undefined) {
    enhancer = preloadedState; // createStore(reducer, enhancer)
    preloadedState = undefined;
  }
  if (enhancer) return enhancer(createStore)(reducer, preloadedState);
  if (typeof reducer !== 'function') throw new TypeError('Reducer must be a function');

  let state = preloadedState;
  const listeners = new Set();
  let isDispatching = false;

  function getState() {
    if (isDispatching) throw new Error('Cannot call getState() while the reducer is running');
    return state;
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') throw new TypeError('Listener must be a function');
    listeners.add(listener);
    let subscribed = true;
    return function unsubscribe() {
      if (!subscribed) return;
      subscribed = false;
      listeners.delete(listener);
    };
  }

  function dispatch(action) {
    if (!isPlainObject(action)) throw new Error('Actions must be plain objects. Use middleware (thunk) for functions.');
    if (typeof action.type === 'undefined') throw new Error('Actions must have a "type" property');
    if (isDispatching) throw new Error('Reducers may not dispatch actions');

    try {
      isDispatching = true;
      state = reducer(state, action);
    } finally {
      isDispatching = false;
    }
    [...listeners].forEach((listener) => listener());
    return action;
  }

  function replaceReducer(nextReducer) {
    reducer = nextReducer;
    dispatch({ type: '@@redux/REPLACE' });
  }

  dispatch({ type: '@@redux/INIT' });
  return { getState, dispatch, subscribe, replaceReducer };
}

function combineReducers(reducers) {
  const keys = Object.keys(reducers).filter((k) => typeof reducers[k] === 'function');
  return function combination(state = {}, action) {
    let hasChanged = false;
    const nextState = {};
    for (const key of keys) {
      const prevSlice = state[key];
      const nextSlice = reducers[key](prevSlice, action);
      if (nextSlice === undefined) {
        throw new Error(`Reducer "${key}" returned undefined for action "${action.type}". Return the previous state or null.`);
      }
      nextState[key] = nextSlice;
      hasChanged = hasChanged || nextSlice !== prevSlice;
    }
    hasChanged = hasChanged || keys.length !== Object.keys(state).length;
    return hasChanged ? nextState : state;
  };
}

function applyMiddleware(...middlewares) {
  return (createStoreFn) => (reducer, preloadedState) => {
    const store = createStoreFn(reducer, preloadedState);
    let dispatch = () => {
      throw new Error('Dispatching while constructing middleware is not allowed');
    };
    const middlewareAPI = {
      getState: store.getState,
      dispatch: (action, ...args) => dispatch(action, ...args), // always the final dispatch
    };
    const chain = middlewares.map((mw) => mw(middlewareAPI));
    dispatch = chain.reduceRight((next, mw) => mw(next), store.dispatch);
    return { ...store, dispatch };
  };
}

// Common middleware (real Redux ecosystem equivalents)
const thunk = ({ dispatch, getState }) => (next) => (action) =>
  typeof action === 'function' ? action(dispatch, getState) : next(action);

const createLogger = (out) => ({ getState }) => (next) => (action) => {
  out.push(`prev ${JSON.stringify(getState())}`);
  out.push(`action ${action.type}`);
  const result = next(action);
  out.push(`next ${JSON.stringify(getState())}`);
  return result;
};

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Minimal store in ~10 lines (what you might write first in a live
 *     interview before adding validation/middleware).
 *     Pros: shows the core idea fast. Cons: no guards, no middleware.
 */
function createStoreMinimal(reducer, initialState) {
  let state = reducer(initialState, { type: '@@INIT' });
  const listeners = [];
  return {
    getState: () => state,
    dispatch(action) { state = reducer(state, action); listeners.slice().forEach((l) => l()); return action; },
    subscribe(l) { listeners.push(l); return () => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); }; },
  };
}

/*
 * (b) Zustand-style store: no actions/reducers, just set(partial) with merge.
 *     Pros: less boilerplate. Cons: no action log / time-travel by default.
 */
function createZustandLike(initializer) {
  let state;
  const listeners = new Set();
  const getState = () => state;
  const setState = (partial) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    if (Object.is(next, state)) return;
    const prev = state;
    state = { ...state, ...next };
    listeners.forEach((l) => l(state, prev));
  };
  const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
  state = initializer(setState, getState);
  return { getState, setState, subscribe };
}

/*
 * (c) Connecting to React (comment only — needs React):
 *       function useSelector(selector) {
 *         return useSyncExternalStore(store.subscribe, () => selector(store.getState()));
 *       }
 *     This is why combineReducers must keep references stable: the selector
 *     result is compared with Object.is to decide whether to re-render.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Start with the minimal store (a), then grow it into Approach 2:
 *   INIT action, snapshot listeners, isDispatching guard, combineReducers
 *   with hasChanged, and applyMiddleware + thunk if time allows.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why must reducers be pure and immutable?
 *     A: Change detection is a reference check (===). Mutation keeps the same
 *        reference, so UI doesn't update; and time-travel/replay breaks.
 * Q2. Why does the middleware API use `(a) => dispatch(a)` instead of
 *     `store.dispatch`?
 *     A: So a thunk's dispatch goes through ALL middleware again (e.g. a
 *        thunk dispatching another thunk), not straight to the raw store.
 * Q3. Why do listeners not receive the state as an argument?
 *     A: Redux uses a pull model — subscribers call getState(). react-redux
 *        then runs selectors and compares results.
 * Q4. How would you implement undo?
 *     A: A higher-order reducer: keep { past, present, future }; UNDO moves
 *        present into future and pops from past.
 * Q5. What does Redux Toolkit add?
 *     A: configureStore (thunk + devtools + immutability checks), createSlice
 *        (Immer lets you "mutate" safely), RTK Query.
 * Q6. How does the store work with SSR (Next.js)?
 *     A: Create a NEW store per request (makeStore()); a module-level store
 *        would share state across users.
 * Q7. Why snapshot listeners before notifying?
 *     A: A listener may unsubscribe/subscribe during notification; the
 *        snapshot makes each dispatch notify a stable set.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting the INIT dispatch -> getState() is undefined until the first
 *    action.
 * 2. Reducer mutating state: state.todos.push(x); return state.
 * 3. combineReducers always returning a new object -> every component
 *    re-renders on every action.
 * 4. Reducer returning undefined for unknown actions (missing `default:
 *    return state`).
 * 5. applyMiddleware passing store.dispatch to middleware -> thunks bypass
 *    other middleware.
 * 6. Not returning the unsubscribe function, or unsubscribe removing the
 *    wrong listener when called twice.
 * 7. Calling dispatch inside a reducer (side effects belong in middleware/thunks).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
function errorOf(fn) {
  try { fn(); return null; } catch (e) { return e.message; }
}

function counter(state = 0, action) {
  switch (action.type) {
    case 'INC': return state + 1;
    case 'ADD': return state + action.payload;
    default: return state;
  }
}
function todos(state = [], action) {
  switch (action.type) {
    case 'ADD_TODO': return [...state, action.payload];
    default: return state;
  }
}

async function main() {
  console.log('--- Approach 1: mutable global ---');
  const naive = createNaiveState();
  naive.increment(); naive.forgetfulIncrement();
  check('naive: UI stale after forgotten render', [naive.appState.count, naive.renders], [2, [1]]);

  console.log('--- Approach 2: createStore ---');
  const store = createStore(counter);
  check('INIT fills default state', store.getState(), 0);
  const seen = [];
  const unsub = store.subscribe(() => seen.push(store.getState()));
  check('dispatch returns action', store.dispatch({ type: 'INC' }), { type: 'INC' });
  store.dispatch({ type: 'ADD', payload: 5 });
  unsub(); unsub();
  store.dispatch({ type: 'INC' });
  check('subscribe/unsubscribe', [seen, store.getState()], [[1, 6], 7]);
  check('preloaded state', createStore(counter, 10).getState(), 10);
  check('non-plain action rejected', errorOf(() => store.dispatch(() => {})), 'Actions must be plain objects. Use middleware (thunk) for functions.');
  check('missing type rejected', errorOf(() => store.dispatch({})), 'Actions must have a "type" property');

  let badStore;
  const evil = (state = 0, action) => { if (action.type === 'EVIL') badStore.dispatch({ type: 'X' }); return state; };
  badStore = createStore(evil);
  check('dispatch inside reducer forbidden', errorOf(() => badStore.dispatch({ type: 'EVIL' })), 'Reducers may not dispatch actions');
  check('store still usable after error', badStore.dispatch({ type: 'OK' }), { type: 'OK' });

  const s2 = createStore(counter);
  const order = [];
  let unsubB;
  s2.subscribe(() => { order.push('A'); unsubB(); });
  unsubB = s2.subscribe(() => order.push('B'));
  s2.dispatch({ type: 'INC' }); s2.dispatch({ type: 'INC' });
  check('unsubscribe during dispatch is safe', order, ['A', 'B', 'A']);

  console.log('--- combineReducers ---');
  const root = createStore(combineReducers({ count: counter, todos }));
  check('combined initial state', root.getState(), { count: 0, todos: [] });
  const before = root.getState();
  root.dispatch({ type: 'UNKNOWN' });
  check('unchanged -> same reference', root.getState() === before, true);
  const todosBefore = root.getState().todos;
  root.dispatch({ type: 'INC' });
  check('changed slice -> new root, untouched slice same ref', [root.getState() !== before, root.getState().todos === todosBefore], [true, true]);
  root.dispatch({ type: 'ADD_TODO', payload: 'milk' });
  check('combined state', root.getState(), { count: 1, todos: ['milk'] });
  const broken = combineReducers({ bad: (state) => state });
  check('slice returning undefined throws', errorOf(() => createStore(broken)), 'Reducer "bad" returned undefined for action "@@redux/INIT". Return the previous state or null.');

  console.log('--- applyMiddleware (logger + thunk) ---');
  const logs = [];
  const mwStore = createStore(counter, applyMiddleware(thunk, createLogger(logs)));
  mwStore.dispatch({ type: 'INC' });
  check('logger middleware', logs, ['prev 0', 'action INC', 'next 1']);
  const incAsync = () => async (dispatch, getState) => {
    await new Promise((r) => setTimeout(r, 5));
    dispatch({ type: 'ADD', payload: getState() + 10 });
  };
  await mwStore.dispatch(incAsync());
  check('thunk async dispatch', mwStore.getState(), 12);
  check('thunk dispatch went through logger', logs.slice(3), ['prev 1', 'action ADD', 'next 12']);
  const early = () => ({ dispatch }) => { dispatch({ type: 'INC' }); return (next) => next; };
  check('dispatch during middleware setup throws', errorOf(() => createStore(counter, applyMiddleware(early()))), 'Dispatching while constructing middleware is not allowed');
  const swap = createStore(counter);
  swap.replaceReducer((state = 0, action) => (action.type === 'INC' ? state + 100 : state));
  swap.dispatch({ type: 'INC' });
  check('replaceReducer', swap.getState(), 100);

  console.log('--- Approach 3: alternatives ---');
  const mini = createStoreMinimal(counter);
  const miniSeen = [];
  const miniUnsub = mini.subscribe(() => miniSeen.push(mini.getState()));
  mini.dispatch({ type: 'INC' }); miniUnsub(); mini.dispatch({ type: 'INC' });
  check('minimal store', [mini.getState(), miniSeen], [2, [1]]);
  const bears = createZustandLike((set) => ({ count: 0, inc: () => set((s) => ({ count: s.count + 1 })) }));
  const zLog = [];
  bears.subscribe((s, p) => zLog.push(`${p.count}->${s.count}`));
  bears.getState().inc(); bears.getState().inc();
  check('zustand-like store', [bears.getState().count, zLog], [2, ['0->1', '1->2']]);
}

main();
