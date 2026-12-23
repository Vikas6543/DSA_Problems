/**
 * ==========================================================================
 * Hooks | Q06: useReducer — a shopping cart as a state machine
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a cart: add item, increment/decrement quantity, remove item, apply
 *    a coupon, clear cart, and a checkout flow (idle → submitting → success |
 *    error). Show the total. Then explain when useReducer beats useState and
 *    why the reducer must be pure.
 *
 *    Example:
 *      add Apple → add Apple → add Pen → coupon SAVE10
 *      cart: Apple x2 ($2.00), Pen x1 ($1.50) → subtotal $3.50 → total $3.15
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: several pieces of state change TOGETHER
 *      (items, coupon, status, error). With useState, each handler must update
 *      several setters correctly; one forgotten setter = an impossible state
 *      (e.g. status "success" but items still in the cart).
 *    - Ask the interviewer: do we persist the cart? Is the coupon validated
 *      on the server? Can the same item be added twice (merge quantities)?
 *    - Expected output: one reducer `(state, action) => newState` with named
 *      actions; components only `dispatch({ type, ... })`.
 *    - Solution path: list the events (actions), design the state shape,
 *      write the reducer as a switch, derive totals during render (don't
 *      store derived data).
 *    - Edge cases: decrement to 0 removes the item, unknown action (throw),
 *      dispatch during "submitting" (ignore), invalid coupon.
 */
import { useReducer, useState } from 'react';

export const meta = {
  title: 'useReducer — a shopping cart as a state machine',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const PRODUCTS = [
  { id: 'apple', name: 'Apple', price: 1 },
  { id: 'pen', name: 'Pen', price: 1.5 },
  { id: 'book', name: 'Book', price: 12 },
];
const COUPONS = { SAVE10: 0.1, HALF: 0.5 };

// Fake API: "checkout" succeeds unless the cart contains a book (to show errors).
const fakeCheckout = (items) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (items.some((i) => i.id === 'book') ? reject(new Error('Book out of stock')) : resolve()), 400),
  );

const money = (n) => `$${n.toFixed(2)}`;

// ==========================================================================
// 2. APPROACH 1 — NAIVE: many useState calls, logic spread across handlers
// ==========================================================================
/*
 * Logic: one useState per piece of data; every handler updates what it thinks
 * it needs.
 *
 * What's wrong:
 *   - Business rules live in click handlers, hard to test or reuse.
 *   - Easy to forget a setter. Here: "clear" resets items but NOT the coupon,
 *     and decrement can go to quantity 0 (an item with qty 0 still shows).
 *   - It MUTATES: `existing.qty++` changes the object inside the old state; the
 *     new array is spread so it renders, but the previous state was changed
 *     too (breaks undo/time-travel, and memo'd children with the same object).
 *
 * Dry run:
 *   add Apple → items=[{apple,1}]
 *   decrement Apple → items=[{apple,0}]   ← bug: should be removed
 *   coupon SAVE10, clear → items=[], coupon still SAVE10  ← inconsistent
 *
 * Renders: 1 per setter batch (React 18+ batches setters in one handler).
 */
export function NaiveCart() {
  const [items, setItems] = useState([]);
  const [coupon, setCoupon] = useState(null);

  function add(p) {
    const existing = items.find((i) => i.id === p.id);
    if (existing) {
      existing.qty++; // mutation!
      setItems([...items]);
    } else setItems([...items, { ...p, qty: 1 }]);
  }
  const dec = (id) => setItems(items.map((i) => (i.id === id ? { ...i, qty: i.qty - 1 } : i)));
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const total = subtotal * (1 - (COUPONS[coupon] ?? 0));

  return (
    <div>
      {PRODUCTS.map((p) => (
        <button key={p.id} onClick={() => add(p)}>+ {p.name}</button>
      ))}
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            {i.name} x{i.qty} <button aria-label={`decrement ${i.name}`} onClick={() => dec(i.id)}>-</button>
          </li>
        ))}
      </ul>
      <button onClick={() => setCoupon('SAVE10')}>apply SAVE10</button>{' '}
      <button onClick={() => setItems([])}>clear</button>
      <p>Coupon: {coupon ?? '—'} · Total: {money(total)}</p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: one pure reducer + dispatch
// ==========================================================================
/*
 * Logic: describe WHAT happened (an action), let one pure function decide
 * how state changes.
 *
 * Code explanation:
 *   initialState            → the whole shape in one place.
 *   cartReducer(state, a)   → a switch on a.type; ALWAYS returns a new object
 *                             (or the same `state` for "nothing changed", which
 *                             lets React bail out of the re-render).
 *   status machine          → 'idle' | 'submitting' | 'success' | 'error'.
 *                             While submitting, cart edits are ignored, so the
 *                             UI can't reach "editing while paying".
 *   default: throw          → typo'd action types fail loudly.
 *   derived values          → subtotal/total are computed during render, not
 *                             stored, so they can never be out of sync.
 *   checkout()              → async work lives OUTSIDE the reducer; it
 *                             dispatches start / success / failure.
 *
 * Purity rules for a reducer: same input → same output; no mutation; no
 * fetch, no Date.now()/Math.random(), no setTimeout. In StrictMode dev React
 * calls the reducer TWICE to help you catch impurities.
 *
 * Dry run:
 *   dispatch add(apple)       → items [{apple,1}]
 *   dispatch add(apple)       → items [{apple,2}]   (new array + new object)
 *   dispatch dec(apple) x2    → qty 1 → removed (filter)
 *   dispatch coupon('BAD')    → couponError "Invalid coupon"
 *   checkout → submitting → (400ms) → success → items [] and coupon null
 *
 * Time: O(n) per action (map/filter over cart items). Renders: 1 per dispatch.
 */
const initialState = { items: [], coupon: null, couponError: null, status: 'idle', error: null };

export function cartReducer(state, action) {
  const editing = ['add', 'inc', 'dec', 'remove', 'coupon', 'clear'].includes(action.type);
  if (editing && state.status === 'submitting') return state; // guard: no edits mid-payment

  switch (action.type) {
    case 'add': {
      const exists = state.items.some((i) => i.id === action.product.id);
      const items = exists
        ? state.items.map((i) => (i.id === action.product.id ? { ...i, qty: i.qty + 1 } : i))
        : [...state.items, { ...action.product, qty: 1 }];
      return { ...state, items, status: 'idle', error: null };
    }
    case 'inc':
      return { ...state, items: state.items.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i)) };
    case 'dec':
      return {
        ...state,
        items: state.items
          .map((i) => (i.id === action.id ? { ...i, qty: i.qty - 1 } : i))
          .filter((i) => i.qty > 0),
      };
    case 'remove':
      return { ...state, items: state.items.filter((i) => i.id !== action.id) };
    case 'coupon':
      return action.code in COUPONS
        ? { ...state, coupon: action.code, couponError: null }
        : { ...state, couponError: `Invalid coupon "${action.code}"` };
    case 'clear':
      return { ...initialState };
    case 'checkout/start':
      return { ...state, status: 'submitting', error: null };
    case 'checkout/success':
      return { ...initialState, status: 'success' };
    case 'checkout/failure':
      return { ...state, status: 'error', error: action.error };
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

export function ReducerCart() {
  const [state, dispatch] = useReducer(cartReducer, initialState);
  const [code, setCode] = useState('SAVE10');

  const subtotal = state.items.reduce((s, i) => s + i.price * i.qty, 0);
  const total = subtotal * (1 - (COUPONS[state.coupon] ?? 0));
  const busy = state.status === 'submitting';

  async function checkout() {
    dispatch({ type: 'checkout/start' });
    try {
      await fakeCheckout(state.items);
      dispatch({ type: 'checkout/success' });
    } catch (e) {
      dispatch({ type: 'checkout/failure', error: e.message });
    }
  }

  return (
    <div>
      {PRODUCTS.map((p) => (
        <button key={p.id} disabled={busy} onClick={() => dispatch({ type: 'add', product: p })}>+ {p.name}</button>
      ))}
      <ul>
        {state.items.map((i) => (
          <li key={i.id}>
            {i.name} x{i.qty} ({money(i.price * i.qty)}){' '}
            <button aria-label={`increment ${i.name}`} onClick={() => dispatch({ type: 'inc', id: i.id })}>+</button>
            <button aria-label={`decrement ${i.name}`} onClick={() => dispatch({ type: 'dec', id: i.id })}>-</button>
            <button aria-label={`remove ${i.name}`} onClick={() => dispatch({ type: 'remove', id: i.id })}>x</button>
          </li>
        ))}
      </ul>
      <input aria-label="coupon code" value={code} onChange={(e) => setCode(e.target.value)} />
      <button onClick={() => dispatch({ type: 'coupon', code: code.trim().toUpperCase() })}>apply</button>{' '}
      <button onClick={() => dispatch({ type: 'clear' })}>clear</button>
      {state.couponError && <p style={{ color: 'crimson' }}>{state.couponError}</p>}
      <p>
        Subtotal {money(subtotal)} · Coupon {state.coupon ?? '—'} · <b>Total {money(total)}</b>
      </p>
      <button disabled={busy || state.items.length === 0} onClick={checkout}>
        {busy ? 'Paying…' : 'Checkout'}
      </button>
      <p>Status: {state.status}{state.error && ` — ${state.error}`}</p>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useState with a single object + helper functions. Fine for 2–3 fields;
 *    becomes a reducer in disguise as rules grow.
 *
 * B) useReducer + Context: put `state` and `dispatch` in two contexts so deep
 *    children can dispatch without prop drilling. `dispatch` is stable, so the
 *    dispatch context never causes re-renders.
 *
 * C) Redux Toolkit / Zustand: same reducer idea, but global, with devtools,
 *    middleware, and selectors. Use when many distant screens share the cart.
 *
 * D) XState / explicit state charts: when transitions are complex (multi-step
 *    wizards, retries, timeouts) and you want the machine visualised.
 *
 * useReducer vs useState:
 *   | useState                         | useReducer                              |
 *   |----------------------------------|-----------------------------------------|
 *   | independent, simple values       | related values that change together     |
 *   | logic lives in handlers          | logic centralised, testable without UI  |
 *   | setter per value                 | one stable dispatch                     |
 *   | next state depends on 1 value    | next state depends on previous + action |
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Name the actions first, show
 * the state shape, write the reducer, then say "I'd move it to context or
 * RTK if the cart is needed across pages".
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why must the reducer be pure?" → React may call it more than once
 *    (StrictMode, concurrent rendering, replay). Side effects would repeat.
 * 2. "Where do side effects go then?" → Event handlers (as in checkout) or
 *    effects that react to state.status.
 * 3. "Is dispatch stable?" → Yes, its identity never changes; safe to omit
 *    from deps and to pass to memo children.
 * 4. "What's the 3rd arg of useReducer?" → `init` for lazy initial state:
 *    useReducer(reducer, arg, init) calls init(arg) once — e.g. read
 *    localStorage only on mount.
 * 5. "How do you test it?" → Call cartReducer(state, action) directly — it's a
 *    pure function, no rendering needed.
 * 6. "Does returning the same state skip a render?" → Yes, if Object.is(old,
 *    new) React bails out (it may still call the component once).
 * 7. "Is the state updated right after dispatch?" → No; `state` in this render
 *    is a snapshot. The new state is visible on the next render.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating:  case 'add': state.items.push(p); return state;  // no re-render
 * 2. Async in the reducer:  case 'checkout': fetch(...)          // impure
 * 3. Storing derived data (total) in state and forgetting to update it.
 * 4. Forgetting `...state` → other fields disappear.
 * 5. Silent `default: return state` hides typos in action types.
 * 6. Reading state right after dispatch and expecting the new value.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: many useState + mutation</h3>
        <p>Try: add Apple, decrement twice (qty goes to 0/-1), apply coupon, clear (coupon stays).</p>
        <NaiveCart />
      </section>
      <section>
        <h3>Approach 2: useReducer state machine</h3>
        <p>Try: invalid coupon "BAD"; add a Book then checkout (fails); checkout without Book (success).</p>
        <ReducerCart />
      </section>
    </div>
  );
}
