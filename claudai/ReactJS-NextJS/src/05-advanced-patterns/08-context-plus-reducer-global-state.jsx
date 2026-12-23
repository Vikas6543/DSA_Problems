/**
 * ==========================================================================
 * Advanced Patterns | Q08: Context + useReducer as a global store
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build an app-wide store for a shop WITHOUT a state library:
 *      - auth: { user } with login / logout
 *      - cart: { items } with add / remove / clear
 *    Any component in the tree can read and update it. Then explain how to
 *    stop unrelated components from re-rendering, and when this approach stops
 *    scaling and you should reach for Redux Toolkit / Zustand / TanStack Query.
 *
 *    Example:
 *      <Header/>      shows "Hi, Asha" and the cart count
 *      <ProductList/> has "Add" buttons (only dispatches, never reads cart)
 *      click "Add"  -> cart count updates; ProductList should NOT re-render
 *      click "Login"-> header updates;    ProductList should NOT re-render
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: useReducer gives you "Redux in one
 *      component" (state + dispatch + pure reducer). Context is only a
 *      TRANSPORT: it carries a value down the tree. It is not a state manager
 *      and it has no selectors — every consumer of a context re-renders when
 *      the context VALUE changes (compared with Object.is).
 *    - Ask the interviewer: how many slices? How often do they update? Is any
 *      of it server data (products list)? Does it need persistence/devtools?
 *    - Expected output: providers, a reducer per slice, custom hooks
 *      (useCart(), useCartDispatch()) that throw outside the provider.
 *    - Solution path: (1) reducer per domain, (2) one provider per domain,
 *      (3) split each provider into STATE and DISPATCH contexts — dispatch from
 *      useReducer is stable forever, so "write-only" components never re-render.
 *    - Edge cases: using a hook outside its provider, adding the same product
 *      twice (increase qty), unknown action types (throw — catches typos),
 *      StrictMode calling reducers twice (they must be pure).
 *    - Related: basics of each hook in src/03-hooks/06-usereducer.jsx and
 *      src/03-hooks/07-usecontext.jsx; perf deep-dive in
 *      src/06-performance/03-splitting-context-for-performance.jsx.
 */
import { createContext, memo, useContext, useEffect, useReducer, useRef } from 'react';

export const meta = {
  title: 'Context + useReducer as a global store',
  difficulty: 'Advanced',
  importance: 'Frequently Asked',
};

// ---------- shared: reducers, data and a commit counter ----------
const PRODUCTS = [
  { id: 'p1', name: 'Keyboard', price: 40 },
  { id: 'p2', name: 'Mouse', price: 20 },
];

export const initialCart = { items: [] };
export function cartReducer(state, action) {
  switch (action.type) {
    case 'added': {
      const found = state.items.find((i) => i.id === action.product.id);
      const items = found
        ? state.items.map((i) => (i.id === found.id ? { ...i, qty: i.qty + 1 } : i))
        : [...state.items, { ...action.product, qty: 1 }];
      return { ...state, items };
    }
    case 'removed':
      return { ...state, items: state.items.filter((i) => i.id !== action.id) };
    case 'cleared':
      return initialCart;
    default:
      throw new Error(`cartReducer: unknown action ${action.type}`);
  }
}

export const initialAuth = { user: null };
export function authReducer(state, action) {
  switch (action.type) {
    case 'login':
      return { user: action.user };
    case 'logout':
      return initialAuth;
    default:
      throw new Error(`authReducer: unknown action ${action.type}`);
  }
}

// Counts COMMITS (not render calls) and writes into a <span> without causing
// another render. Under StrictMode the mount effect runs twice, so a fresh
// component may start at 2 — watch how the number GROWS, not where it starts.
function useCommitCount() {
  const count = useRef(0);
  const el = useRef(null);
  useEffect(() => {
    count.current += 1;
    if (el.current) el.current.textContent = String(count.current);
  });
  return el;
}
const Badge = ({ el }) => (
  <small style={{ color: '#a33' }}> (commits: <span ref={el}>0</span>)</small>
);

// ==========================================================================
// 2. APPROACH 1 — NAIVE: one AppContext holding everything
// ==========================================================================
/*
 * Logic: one provider with two reducers; put everything in ONE object:
 *   value={{ cart, auth, dispatchCart, dispatchAuth }}
 *
 * Code explanation:
 *   - The object literal is created on every render of AppProvider, so its
 *     identity changes whenever AppProvider re-renders (any cart OR auth change).
 *   - Every useContext(AppContext) consumer re-renders — including ProductList,
 *     which only needed dispatchCart, and Header-auth parts that only need user.
 *   - Note: the children are passed as `children`, so they are NOT re-rendered
 *     because their parent re-rendered. The extra renders you see are caused
 *     purely by context. (memo() does not help: context bypasses memo.)
 *
 * Dry run:
 *   mount           -> Header 1, CartBadge 1, ProductList 1
 *   click Add       -> cart changes -> new value object -> ALL 3 re-render
 *   click Login     -> auth changes -> new value object -> ALL 3 re-render
 *
 * Renders: every state change re-renders every consumer: O(consumers).
 */
const AppContext = createContext(null);

export function NaiveAppProvider({ children }) {
  const [cart, dispatchCart] = useReducer(cartReducer, initialCart);
  const [auth, dispatchAuth] = useReducer(authReducer, initialAuth);
  return (
    <AppContext.Provider value={{ cart, auth, dispatchCart, dispatchAuth }}>
      {children}
    </AppContext.Provider>
  );
}

const NaiveHeader = memo(function NaiveHeader() {
  const { auth, dispatchAuth } = useContext(AppContext);
  const el = useCommitCount();
  return (
    <div>
      {auth.user ? `Hi, ${auth.user}` : 'Guest'}{' '}
      <button onClick={() => dispatchAuth(auth.user ? { type: 'logout' } : { type: 'login', user: 'Asha' })}>
        {auth.user ? 'Logout' : 'Login'}
      </button>
      <Badge el={el} />
    </div>
  );
});

const NaiveCartBadge = memo(function NaiveCartBadge() {
  const { cart } = useContext(AppContext);
  const el = useCommitCount();
  const count = cart.items.reduce((n, i) => n + i.qty, 0);
  return <div>Cart: {count} item(s)<Badge el={el} /></div>;
});

const NaiveProductList = memo(function NaiveProductList() {
  const { dispatchCart } = useContext(AppContext); // only needs dispatch...
  const el = useCommitCount();
  return (
    <div>
      {PRODUCTS.map((p) => (
        <button key={p.id} onClick={() => dispatchCart({ type: 'added', product: p })}>
          Add {p.name}
        </button>
      ))}
      <Badge el={el} />
    </div>
  );
});

export function NaiveShop() {
  return (
    <NaiveAppProvider>
      <NaiveHeader />
      <NaiveCartBadge />
      <NaiveProductList />
    </NaiveAppProvider>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: one provider per domain, split state/dispatch
// ==========================================================================
/*
 * Why approach 1 can be improved: a context consumer re-renders when the
 * VALUE it reads changes. So make each value as narrow and as stable as
 * possible:
 *   1) Split by DOMAIN: AuthProvider and CartProvider. A cart change no longer
 *      touches auth consumers.
 *   2) Split STATE from DISPATCH: `dispatch` from useReducer has a stable
 *      identity for the life of the component, so DispatchContext's value
 *      never changes -> write-only components never re-render.
 *   3) Pass the reducer state object itself as the value: it only gets a new
 *      identity when the reducer returns a new object (no inline {...}).
 *   4) Wrap useContext in custom hooks that throw outside the provider, so a
 *      missing provider fails loudly instead of returning null.
 *
 * Dry run:
 *   mount       -> Header 1, CartBadge 1, ProductList 1
 *   click Add   -> CartState changes -> only CartBadge re-renders
 *                  (Header reads AuthState, ProductList reads CartDispatch: unchanged)
 *   click Login -> AuthState changes -> only Header re-renders
 *
 * Renders: a change re-renders only consumers of THAT slice's state context.
 * Still O(consumers of that slice) — there are no selectors (see Approach 3).
 */
function createStore(name, reducer, initialState) {
  const StateCtx = createContext(undefined);
  const DispatchCtx = createContext(undefined);
  StateCtx.displayName = `${name}State`; // nicer names in React DevTools
  DispatchCtx.displayName = `${name}Dispatch`;

  function Provider({ children }) {
    const [state, dispatch] = useReducer(reducer, initialState);
    return (
      <DispatchCtx.Provider value={dispatch}>
        <StateCtx.Provider value={state}>{children}</StateCtx.Provider>
      </DispatchCtx.Provider>
    );
  }
  function useStoreState() {
    const v = useContext(StateCtx);
    if (v === undefined) throw new Error(`use${name}State must be used inside <${name}Provider>`);
    return v;
  }
  function useStoreDispatch() {
    const v = useContext(DispatchCtx);
    if (v === undefined) throw new Error(`use${name}Dispatch must be used inside <${name}Provider>`);
    return v;
  }
  return [Provider, useStoreState, useStoreDispatch];
}

export const [CartProvider, useCart, useCartDispatch] = createStore('Cart', cartReducer, initialCart);
export const [AuthProvider, useAuth, useAuthDispatch] = createStore('Auth', authReducer, initialAuth);

const Header = memo(function Header() {
  const { user } = useAuth();
  const dispatch = useAuthDispatch();
  const el = useCommitCount();
  return (
    <div>
      {user ? `Hi, ${user}` : 'Guest'}{' '}
      <button onClick={() => dispatch(user ? { type: 'logout' } : { type: 'login', user: 'Asha' })}>
        {user ? 'Logout' : 'Login'}
      </button>
      <Badge el={el} />
    </div>
  );
});

const CartBadge = memo(function CartBadge() {
  const { items } = useCart();
  const el = useCommitCount();
  const count = items.reduce((n, i) => n + i.qty, 0);
  const total = items.reduce((n, i) => n + i.qty * i.price, 0);
  return <div>Cart: {count} item(s), ${total}<Badge el={el} /></div>;
});

const ProductList = memo(function ProductList() {
  const dispatch = useCartDispatch(); // stable -> never re-renders on cart change
  const el = useCommitCount();
  return (
    <div>
      {PRODUCTS.map((p) => (
        <button key={p.id} onClick={() => dispatch({ type: 'added', product: p })}>
          Add {p.name}
        </button>
      ))}
      <button onClick={() => dispatch({ type: 'cleared' })}>Clear cart</button>
      <Badge el={el} />
    </div>
  );
});

export function Shop() {
  return (
    <AuthProvider>
      <CartProvider>
        <Header />
        <CartBadge />
        <ProductList />
      </CartProvider>
    </AuthProvider>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) One context with a memoized value: value={useMemo(() => ({state, dispatch}), [state])}.
 *    + Fixes "parent re-rendered for an unrelated reason".
 *    - Every consumer still re-renders on any state change. Half a fix.
 *
 * B) Bound actions instead of raw dispatch:
 *      const actions = useMemo(() => ({ add: (p) => dispatch({type:'added', product: p}) }), []);
 *    + Nicer API (cart.add(p)); still stable because it only closes over dispatch.
 *
 * C) use-context-selector library / React's future context selectors.
 *    + Subscribe to part of a context. - Extra dependency; not core React today.
 *
 * D) An external store (Zustand, Redux Toolkit) read via useSyncExternalStore.
 *    + Selectors: a component re-renders only when ITS selected slice changes.
 *    + Devtools, middleware, persistence, no provider nesting (Zustand).
 *    See src/07-state-management/02-redux-toolkit-with-async-thunk.jsx and
 *    03-build-a-mini-zustand-store.jsx.
 *
 * WHEN CONTEXT + useReducer STOPS SCALING
 *   - Big objects read by many components that each need a small part
 *     (no selectors -> wide re-renders).
 *   - High-frequency updates (typing, drag, timers, websockets) in a context.
 *   - "Provider hell": 8 nested providers, order-dependent.
 *   - You need devtools/time travel, middleware, persistence, or logic outside
 *     React (e.g. call the store from a websocket handler).
 *   - Server data (lists, caching, refetching): use TanStack Query, not context
 *     (src/07-state-management/04-server-state-with-tanstack-query.jsx).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say: "Context is transport,
 * useReducer is state. Split by domain and split state/dispatch; when slices
 * get big or hot, I move to Zustand/RTK for selectors and to TanStack Query
 * for server state."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why doesn't React.memo stop the context re-render?"
 *    -> memo compares PROPS. Context is a separate input: when the provider's
 *       value changes, React schedules every consumer below regardless of memo.
 * 2. "Is dispatch really stable?" -> Yes, React guarantees useReducer's
 *    dispatch (and useState's setter) keep the same identity across renders.
 * 3. "Why is the default value `undefined` and not an empty object?"
 *    -> So the hook can detect "used outside the provider" and throw.
 * 4. "How would you persist the cart?" -> useReducer's 3rd arg (lazy init)
 *    reads localStorage once; an effect writes it on change (guard for SSR).
 * 5. "How do you do async (checkout API call) with useReducer?" -> Reducers
 *    are pure; do the async work in an event handler or a custom hook, then
 *    dispatch 'checkoutStarted' / 'checkoutSucceeded' / 'checkoutFailed'.
 * 6. "Context vs Redux — isn't Redux also context?" -> react-redux passes the
 *    STORE (stable) through context, and components subscribe with selectors
 *    via useSyncExternalStore. Context carries the store, not the state.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Inline value object: value={{ state, dispatch }} — new identity each render.
 * 2. One mega-context for the whole app: every change re-renders everyone.
 * 3. Mutating in the reducer: state.items.push(x); return state;
 *    -> same reference, React bails out, UI doesn't update.
 * 4. Side effects in the reducer (fetch, localStorage, Math.random): StrictMode
 *    calls reducers twice in dev, and reducers must be pure.
 * 5. Putting the provider inside a component that re-mounts (e.g. in a route
 *    element) -> the "global" state resets on navigation.
 * 6. Storing server data (products, user profile) in context and refetching by
 *    hand — no caching, dedup or invalidation.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery and click Add / Login.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: one AppContext (everyone re-renders)</h3>
        <NaiveShop />
      </section>
      <section>
        <h3>Approach 2: split by domain + state/dispatch</h3>
        <Shop />
      </section>
    </div>
  );
}
