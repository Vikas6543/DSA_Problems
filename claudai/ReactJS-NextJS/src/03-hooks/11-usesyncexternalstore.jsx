/**
 * ==========================================================================
 * Hooks | Q11: useSyncExternalStore — subscribe to data React doesn't own
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Read three "external" sources in components:
 *      - window width (changes on resize)
 *      - online/offline status (navigator.onLine + events)
 *      - a tiny hand-written global store (createStore with get/set/subscribe)
 *    Write the classic useState+useEffect version, explain "tearing", then
 *    rewrite it with useSyncExternalStore.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "external" = state living outside React
 *      (browser APIs, a Redux/Zustand store, a WebSocket cache). React needs
 *      two things: how to READ the current value (getSnapshot) and how to be
 *      TOLD when it changes (subscribe).
 *    - Tearing: with concurrent rendering, React can pause halfway through a
 *      render. If the external value changes during the pause, components
 *      rendered before the pause show the old value and those after show the
 *      new one — the UI "tears". useSyncExternalStore detects that and
 *      re-renders synchronously so everyone sees the same snapshot.
 *    - Ask the interviewer: SSR? (need getServerSnapshot). Is the store
 *      immutable (new object per change)?
 *    - Expected output: hooks `useWindowWidth`, `useOnlineStatus`, `useStore`.
 *    - Solution path: write subscribe(callback) → returns unsubscribe; write
 *      getSnapshot() → returns a cached/primitive value; pass both to the hook.
 *    - Edge cases: getSnapshot returning a NEW object each call (infinite
 *      loop), subscribe defined inline (re-subscribes every render), missing
 *      window/navigator in tests/SSR.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

export const meta = {
  title: 'useSyncExternalStore — subscribe to data React doesn\'t own',
  difficulty: 'Advanced',
  importance: 'Less Common',
};

const hasWindow = typeof window !== 'undefined';
const hasNavigator = typeof navigator !== 'undefined';

// A tiny external store (what Zustand/Redux look like at their core).
export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    getState: () => state,
    setState(updater) {
      const next = typeof updater === 'function' ? updater(state) : updater;
      if (Object.is(next, state)) return;
      state = next; // replace, never mutate → snapshot identity changes
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const counterStore = createStore({ count: 0, step: 1 });

// ==========================================================================
// 2. APPROACH 1 — NAIVE: copy external state into useState in an effect
// ==========================================================================
/*
 * Logic: useState(initial read) + useEffect that subscribes and calls
 * setState on change.
 *
 * What's wrong / limited:
 *   - Missed updates: the value can change between render and the effect
 *     subscribing (the effect runs after paint). Fix needs a re-read inside
 *     the effect — easy to forget.
 *   - Tearing under concurrent rendering (transitions/Suspense): different
 *     components may render with different versions of the store.
 *   - Boilerplate in every consumer; no SSR story (window is undefined).
 *   - Every consumer keeps its own copy of the value.
 *
 * Dry run (resize):
 *   render 1: width = 1024 → paint → effect subscribes
 *   resize → listener → setWidth(800) → render 2 → paint
 *   (if a resize fired between render 1 and the effect, it's lost)
 */
export function useWindowWidthNaive() {
  const [width, setWidth] = useState(hasWindow ? window.innerWidth : 0);
  useEffect(() => {
    if (!hasWindow) return;
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

export function useNaiveStore(store) {
  const [state, setState] = useState(store.getState());
  useEffect(() => store.subscribe(() => setState(store.getState())), [store]);
  return state;
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
// ==========================================================================
/*
 * Code explanation:
 *   subscribe(cb)  → defined at MODULE level so its identity is stable (an
 *                    inline function would make React unsubscribe/resubscribe
 *                    every render). Must return an unsubscribe function.
 *   getSnapshot()  → returns the current value. Must return the SAME value
 *                    (Object.is) if nothing changed — primitives are easy;
 *                    for objects, return the store's stored reference, never
 *                    `{ ...state }`.
 *   getServerSnapshot() → used during SSR and hydration (no window there).
 *
 *   Selector hook: useStore(store, selector) → getSnapshot = () =>
 *   selector(store.getState()). Selecting a primitive (s.count) means the
 *   component re-renders only when THAT field changes.
 *
 * Dry run (click "+step" in the store demo):
 *   setState → listeners called → React calls getSnapshot for each subscriber
 *   → count consumer: 3 !== 2 → re-render; step-only consumer: 1 === 1 → skip.
 *
 * Renders: one per actual snapshot change per subscriber. Concurrent-safe.
 */
function subscribeResize(cb) {
  if (!hasWindow) return () => {};
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
}
export function useWindowWidth() {
  return useSyncExternalStore(
    subscribeResize,
    () => (hasWindow ? window.innerWidth : 0),
    () => 0, // server snapshot
  );
}

function subscribeOnline(cb) {
  if (!hasWindow) return () => {};
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}
export function useOnlineStatus() {
  return useSyncExternalStore(
    subscribeOnline,
    () => (hasNavigator ? navigator.onLine : true),
    () => true, // assume online on the server
  );
}

export function useStore(store, selector = (s) => s) {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState()),
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Libraries: Redux (react-redux useSelector), Zustand, Jotai, TanStack
 *    Query all use useSyncExternalStore under the hood (react-redux v8+).
 *    + Selectors with equality fns, devtools.  - Dependency.
 *
 * B) Context + useState: fine for low-frequency data, but every consumer
 *    re-renders on any change (no selectors).
 *
 * C) useSyncExternalStoreWithSelector (from the `use-sync-external-store`
 *    package): lets selectors return objects with a custom isEqual.
 *
 * D) matchMedia instead of width: subscribe to `matchMedia('(max-width: 600px)')`
 *    change events and snapshot `.matches` — fewer updates than every resize.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write useOnlineStatus with
 * useSyncExternalStore (the React docs' canonical example), explain stable
 * subscribe + cached snapshot, then mention "this is how react-redux works".
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What is tearing?" → Different parts of one UI showing different versions
 *    of the same external data in one commit, possible because concurrent
 *    renders can yield mid-way.
 * 2. "Why can't getSnapshot return a new object?" → React compares snapshots
 *    with Object.is; a fresh object each call looks like a change every time
 *    → infinite re-render loop ("The result of getSnapshot should be cached").
 * 3. "Does updating an external store inside a transition stay non-blocking?"
 *    → No. External store updates are always synchronous (that's how tearing
 *    is avoided), so they can't be marked as transitions.
 * 4. "Why the server snapshot?" → On the server there's no window; and during
 *    hydration React must render what the server rendered, then switch to the
 *    client snapshot.
 * 5. "How would you build Zustand in 15 lines?" → createStore above + useStore
 *    with a selector.
 * 6. "Why not useEffect + useState?" → Missed updates, tearing, no SSR snapshot.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. getSnapshot: () => ({ ...store.getState() })   // new object → loop
 * 2. Inline subscribe: useSyncExternalStore((cb) => {...}, ...) → resubscribes
 *    every render (works, but wasteful; can miss events).
 * 3. Mutating store state in place: snapshot identity doesn't change → no
 *    re-render.
 * 4. Forgetting to return unsubscribe → leaked listeners.
 * 5. Accessing window in getServerSnapshot → crashes SSR.
 * 6. Selector returning a new array (`s.items.filter(...)`) → loop; select
 *    the raw slice and derive in render (or useMemo).
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
function NaiveCountView() {
  const { count } = useNaiveStore(counterStore);
  return <p>count: {count}</p>;
}

function CountView() {
  const count = useStore(counterStore, (s) => s.count);
  return <p>count: {count}</p>;
}

function NaiveSide() {
  const width = useWindowWidthNaive();
  return (
    <section>
      <h3>Approach 1: useState + useEffect</h3>
      <p>window width: {width}px (resize the window)</p>
      <NaiveCountView />
    </section>
  );
}

function GoodSide() {
  const width = useWindowWidth();
  const online = useOnlineStatus();
  const step = useStore(counterStore, (s) => s.step);
  return (
    <section>
      <h3>Approach 2: useSyncExternalStore</h3>
      <p>window width: {width}px</p>
      <p>status: {online ? 'online' : 'offline'} (toggle offline in DevTools → Network)</p>
      <CountView />
      <p>step: {step}</p>
    </section>
  );
}

export default function Demo() {
  return (
    <div>
      <div>
        <button onClick={() => counterStore.setState((s) => ({ ...s, count: s.count + s.step }))}>store: +step</button>{' '}
        <button onClick={() => counterStore.setState((s) => ({ ...s, step: s.step + 1 }))}>store: step +1</button>{' '}
        <small>(both columns read the same external store)</small>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <NaiveSide />
        <GoodSide />
      </div>
    </div>
  );
}
