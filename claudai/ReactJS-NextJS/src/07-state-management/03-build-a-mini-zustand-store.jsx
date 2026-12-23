/**
 * ==========================================================================
 * State Management | Q03: Build a mini Zustand store (useSyncExternalStore)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `create(createState)` like Zustand:
 *      const useCounter = create((set, get) => ({
 *        bears: 0,
 *        fish: 0,
 *        addBear: () => set((s) => ({ bears: s.bears + 1 })),
 *        addFish: () => set({ fish: get().fish + 1 }),
 *      }));
 *      const bears = useCounter((s) => s.bears);  // re-renders only when bears changes
 *      useCounter.getState(), useCounter.setState(), useCounter.subscribe()
 *    No Provider. set() shallow-merges. Components re-render only when the
 *    value THEIR selector returns changes.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a store is just a closure: a `state`
 *      variable, a Set of listeners, getState/setState/subscribe. React's job
 *      is only to re-render a component when the part it reads changes.
 *      React 18 gives an official hook for exactly that:
 *        useSyncExternalStore(subscribe, getSnapshot)
 *      React calls getSnapshot on each store change and re-renders only if the
 *      result changed (Object.is). With getSnapshot = () => selector(state),
 *      you get per-selector updates for free.
 *    - Ask the interviewer: shallow merge or replace? Need middleware
 *      (persist/devtools)? SSR (getServerSnapshot)? Object selectors?
 *    - Expected output: ~20-line create(), a demo where the bear counter
 *      doesn't re-render when fish change.
 *    - Edge cases: selector returning a NEW object every call ({a, b}) ->
 *      infinite re-render warning ("getSnapshot should be cached") -> use
 *      separate selectors or a shallow-compare helper (Zustand's useShallow);
 *      set() with the same value -> no notification; unsubscribe on unmount.
 *    - Basics of the hook: src/03-hooks/11-usesyncexternalstore.jsx.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

export const meta = {
  title: 'Build a mini Zustand store (useSyncExternalStore)',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

function useCommitCount() {
  const count = useRef(0);
  const el = useRef(null);
  useEffect(() => {
    count.current += 1;
    if (el.current) el.current.textContent = String(count.current);
  });
  return el;
}
const Count = ({ el }) => <small style={{ color: '#a33' }}> [commits: <span ref={el}>0</span>]</small>;

// ==========================================================================
// 2. APPROACH 1 — NAIVE: store + useState/useEffect subscription to ALL state
// ==========================================================================
/*
 * Logic: a vanilla store; a hook copies the whole state into useState and
 * subscribes in useEffect.
 *
 * What's wrong:
 *   - No selectors: every subscriber gets the whole new state object, so every
 *     component re-renders on ANY change (fish change re-renders BearCounter).
 *   - Gap between render and subscribe: if the store changes after the first
 *     render but before the effect subscribes, that update is missed.
 *   - Tearing in concurrent rendering: during an interruptible render, two
 *     components can read different versions of the store.
 *     useSyncExternalStore exists to solve exactly this.
 *
 * Dry run:
 *   mount                  -> Bears 1, Fish 1
 *   click "add fish"       -> setState -> listeners get new object -> both setS
 *                             -> Bears 2 (wasted), Fish 2
 *
 * Renders per update: every subscribed component. O(subscribers).
 */
function createNaiveStore(createState) {
  let state;
  const listeners = new Set();
  const set = (partial) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    state = { ...state, ...next };
    listeners.forEach((l) => l(state));
  };
  const get = () => state;
  state = createState(set, get);
  return { getState: get, setState: set, subscribe: (l) => (listeners.add(l), () => listeners.delete(l)) };
}

export const naiveStore = createNaiveStore((set) => ({
  bears: 0,
  fish: 0,
  addBear: () => set((s) => ({ bears: s.bears + 1 })),
  addFish: () => set((s) => ({ fish: s.fish + 1 })),
}));

export function useNaiveStore(store) {
  const [s, setS] = useState(store.getState());
  useEffect(() => store.subscribe(setS), [store]);
  return s; // whole state -> re-render on every change
}

function NaiveBears() {
  const { bears, addBear } = useNaiveStore(naiveStore);
  const el = useCommitCount();
  return <div>🐻 {bears} <button onClick={addBear}>add bear</button><Count el={el} /></div>;
}
function NaiveFish() {
  const { fish, addFish } = useNaiveStore(naiveStore);
  const el = useCommitCount();
  return <div>🐟 {fish} <button onClick={addFish}>add fish</button><Count el={el} /></div>;
}

// ==========================================================================
// 3. APPROACH 2 — create(set, get) + selector hook on useSyncExternalStore
// ==========================================================================
/*
 * Code explanation:
 *   create(createState):
 *     state, listeners (Set)        -> the store lives in a closure, outside React
 *     setState(partial, replace)    -> partial may be an object or (state) => object;
 *                                      shallow-merge into a NEW object (immutability!),
 *                                      skip if Object.is(next, state); notify listeners.
 *     getState()                    -> current state (usable outside React too)
 *     subscribe(listener)           -> returns an unsubscribe function
 *     state = createState(setState, getState, api) -> actions close over set/get
 *     useStore(selector)            -> useSyncExternalStore(subscribe,
 *                                        () => selector(getState()))
 *       React subscribes once, and after each notification calls the snapshot
 *       function; it re-renders this component only if the selected value
 *       changed (Object.is). Actions are stable functions inside state, so
 *       selecting them never causes re-renders.
 *     Object.assign(useStore, api)  -> useStore.getState() etc., like Zustand.
 *
 * Dry run:
 *   mount            -> Bears 1, Fish 1 (each subscribed with its own selector)
 *   click "add fish" -> setState -> state = {...state, fish: 1} -> notify
 *                       Bears: selector -> 0 === 0 -> NO render
 *                       Fish : selector -> 1 !== 0 -> render (Fish 2)
 *   useCounter.setState({ bears: 5 }) from a plain button/timer -> Bears renders.
 *
 * Renders per update: only components whose selected slice changed.
 * Time: O(subscribers) selector calls per update (cheap), O(changed) renders.
 */
export function create(createState) {
  let state;
  const listeners = new Set();

  const setState = (partial, replace = false) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    if (Object.is(next, state)) return;
    const prev = state;
    state = replace ? next : Object.assign({}, state, next);
    listeners.forEach((listener) => listener(state, prev));
  };
  const getState = () => state;
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const api = { setState, getState, subscribe };
  state = createState(setState, getState, api);

  const identity = (s) => s;
  function useStore(selector = identity) {
    const getSnapshot = () => selector(getState());
    return useSyncExternalStore(subscribe, getSnapshot, getSnapshot); // 3rd arg: server snapshot
  }
  return Object.assign(useStore, api);
}

export const useCounter = create((set, get) => ({
  bears: 0,
  fish: 0,
  addBear: () => set((s) => ({ bears: s.bears + 1 })),
  addFish: () => set({ fish: get().fish + 1 }),
  reset: () => set({ bears: 0, fish: 0 }),
}));

function Bears() {
  const bears = useCounter((s) => s.bears);
  const addBear = useCounter((s) => s.addBear); // stable function -> never triggers renders
  const el = useCommitCount();
  return <div>🐻 {bears} <button onClick={addBear}>add bear</button><Count el={el} /></div>;
}
function Fish() {
  const fish = useCounter((s) => s.fish);
  const addFish = useCounter((s) => s.addFish);
  const el = useCommitCount();
  return <div>🐟 {fish} <button onClick={addFish}>add fish</button><Count el={el} /></div>;
}
function Controls() {
  // No selector needed: call the store API directly, outside of render.
  return (
    <div>
      <button onClick={() => useCounter.setState({ bears: 10 })}>setState bears=10 (outside a hook)</button>{' '}
      <button onClick={() => useCounter.getState().reset()}>reset</button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS / EXTENSIONS
// ==========================================================================
/*
 * A) Object selectors + shallow equality (Zustand's useShallow):
 *      const { bears, fish } = useCounter(useShallow((s) => ({ bears: s.bears, fish: s.fish })));
 *    Our version would loop: a new object each snapshot is never Object.is-equal.
 *    Fix: cache the last result and return it if shallowEqual(prev, next) — see
 *    useShallowSelector below.
 *
 * B) Middleware = functions that wrap the config (set, get, api):
 *      const logger = (config) => (set, get, api) =>
 *        config((...args) => { set(...args); console.log('new state', get()); }, get, api);
 *      const persist = (key, config) => (set, get, api) => { ...read localStorage,
 *        wrap set to write on change... };
 *      create(logger(persist('counter', (set) => ({ ... }))));
 *    Real Zustand ships persist, devtools, immer, subscribeWithSelector.
 *
 * C) Store per component tree (testing, SSR in Next.js): create the store in a
 *    Provider with useState(() => createStore()) and pass it via context; the
 *    context value (the store) never changes, so no context re-renders.
 *    Module-level singletons leak state between requests on the server.
 *
 * D) Real Zustand: `import { create } from 'zustand'` — same API as above
 *    (not installed in this repo). Redux works the same way under the hood:
 *    react-redux's useSelector is built on useSyncExternalStore.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Explain "closure store +
 * listeners + useSyncExternalStore with a selector snapshot", then mention
 * useShallow and middleware as follow-ups.
 */
function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => Object.is(a[k], b[k]));
}
export function useShallowSelector(useStore, selector) {
  const last = useRef();
  return useStore((s) => {
    const next = selector(s);
    if (last.current !== undefined && shallowEqual(last.current, next)) return last.current;
    last.current = next;
    return next;
  });
}

function BothCounts() {
  const { bears, fish } = useShallowSelector(useCounter, (s) => ({ bears: s.bears, fish: s.fish }));
  const el = useCommitCount();
  return <div>Total animals: {bears + fish}<Count el={el} /></div>;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why useSyncExternalStore instead of useState + useEffect?" -> No missed
 *    updates between render and subscribe, no tearing under concurrent
 *    rendering, and built-in snapshot comparison for selectors.
 * 2. "Why doesn't Zustand need a Provider?" -> The store is a module-level
 *    closure; components subscribe to it directly. Context isn't needed to
 *    pass it down (but can be used for per-request stores in SSR).
 * 3. "Why must set() create a new object?" -> Selectors and React compare by
 *    reference; mutating in place would make `s => s` snapshots look unchanged.
 * 4. "What's the 'getSnapshot should be cached' warning?" -> getSnapshot
 *    returned a different value on two calls without a store change (e.g. a
 *    new object/array). React would re-render forever. Return stable values.
 * 5. "How would you use the store outside React (websocket handler)?" ->
 *    useCounter.getState().addFish() / useCounter.setState(...).
 * 6. "Zustand vs Context?" -> Zustand: selectors, no provider, outside-React
 *    access. Context: built in, but all consumers re-render on value change.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Selecting the whole store: const s = useCounter() -> re-renders on any change.
 * 2. Inline object selector without shallow: useCounter(s => ({ a: s.a })) -> loop.
 * 3. Mutating: set((s) => { s.bears++; return s; }) -> same reference, no update.
 * 4. Forgetting to unsubscribe (in a hand-rolled useEffect version) -> leaks
 *    and setState on unmounted components.
 * 5. Module-level stores in SSR (Next.js) -> state shared across users' requests.
 * 6. Putting server data in the store instead of a query cache.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, open the gallery, click "add fish" and watch the bear counter.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: subscribe to all state (useState + useEffect)</h3>
        <NaiveBears />
        <NaiveFish />
      </section>
      <section>
        <h3>Approach 2: create() + selectors (useSyncExternalStore)</h3>
        <Bears />
        <Fish />
        <BothCounts />
        <Controls />
      </section>
    </div>
  );
}
