/**
 * ==========================================================================
 * Machine Coding | Q20: Shopping cart (useReducer, totals)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Show a product list and a cart:
 *      - "Add to cart" on a product; adding again increases its quantity.
 *      - In the cart: + / − buttons, a quantity input, Remove, Clear cart.
 *      - Quantity can't go below 1 (− at 1 removes, or is disabled — ask) and
 *        can't exceed the product's stock.
 *      - Show item count, subtotal, a 10% discount over ₹2000, tax 18%, total.
 *
 *    Example: add Shoes (₹1500) twice and a Cap (₹300) → count 3,
 *    subtotal ₹3300, discount ₹330, tax on ₹2970 = ₹534.60, total ₹3504.60.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: state design. The cart should store only
 *      { productId, qty } — NOT copies of price/name (they'd go stale) and
 *      NOT totals (derived). Many transitions (add, inc, dec, set, remove,
 *      clear) → useReducer is the natural fit.
 *    - Clarifying questions to ask:
 *        * Prices in what currency? Floats or integer paise/cents?
 *        * Stock limits? Discount/coupon rules? Tax on pre- or post-discount?
 *        * Persist the cart (localStorage)? Sync with a server?
 *        * Cart on the same page or a drawer/separate route?
 *    - Component tree:
 *        <ShopApp>  (CartProvider: reducer + context)
 *          <ProductList> <ProductCard/> × n </ProductList>   ← dispatch ADD
 *          <Cart> <CartLine/> × lines  <Totals/> </Cart>     ← reads state
 *    - State shape:
 *        products: { [id]: { id, name, price (in paise), stock } }  (catalog)
 *        cart:     { [productId]: qty }                              (reducer)
 *        derived:  lines, count, subtotal, discount, tax, total      (useMemo)
 *    - Suggested 60–90 min plan:
 *        0–10   clarify, data shape, write the reducer action list
 *        10–30  reducer + product list + add to cart
 *        30–50  cart lines with inc/dec/remove/quantity input
 *        50–65  totals (money in integer paise), discount, tax
 *        65–80  context so far-away components (header badge) can read it
 *        80–90  persistence, empty state, a11y labels
 *    - Edge cases: floating point (0.1 + 0.2), qty input "" or "abc" or 0,
 *      exceeding stock, removing a product from the catalog that's in the
 *      cart (skip it when deriving lines), empty cart message.
 */
import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react';

export const meta = {
  title: 'Shopping cart (useReducer, totals)',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// Prices in PAISE (integers) — never do money math in floating-point rupees.
export const PRODUCTS = [
  { id: 'p1', name: 'Running shoes', price: 150000, stock: 5 },
  { id: 'p2', name: 'Cap', price: 30000, stock: 10 },
  { id: 'p3', name: 'Water bottle', price: 45050, stock: 2 },
  { id: 'p4', name: 'Socks (3 pack)', price: 19900, stock: 0 },
];
const BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
export const formatINR = (paise) => `₹${(paise / 100).toFixed(2)}`;

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: useState array of full product copies
// ==========================================================================
/*
 * Logic: cart = array of { ...product, qty }. Add: find; if present, map
 * qty + 1; else append. Totals computed inline with reduce.
 *
 * Code explanation:
 *   add(p)       → setCart(c => exists ? c.map(...) : [...c, { ...p, qty: 1 }])
 *   changeQty    → map; filter out qty 0.
 *   total        → cart.reduce((s, i) => s + i.price * i.qty, 0)
 *
 * What's limited:
 *   - Copies of price/name live in the cart: if the catalog price changes,
 *     the cart shows the old price.
 *   - Update logic scattered across handlers; no stock checks; no discount
 *     or tax; can't be read by other components (no context).
 *   - Array lookups are O(n) per action.
 *
 * Dry run:
 *   add Shoes → [Shoes×1]; add Shoes → [Shoes×2]; add Cap → [Shoes×2, Cap×1]
 *   total = 150000×2 + 30000 = 330000 paise → "₹3300.00"
 *   − on Cap → qty 0 → filtered out → [Shoes×2]
 *
 * Renders: 1 per click. Time: O(n) per action, O(n) totals per render.
 */
export function SimpleCart() {
  const [cart, setCart] = useState([]);
  const add = (p) =>
    setCart((c) => (c.some((i) => i.id === p.id) ? c.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i)) : [...c, { ...p, qty: 1 }]));
  const changeQty = (id, delta) =>
    setCart((c) => c.map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0));
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <div>
      {PRODUCTS.map((p) => (
        <div key={p.id}>
          {p.name} {formatINR(p.price)} <button onClick={() => add(p)}>Add</button>
        </div>
      ))}
      <h4>Cart</h4>
      {cart.map((i) => (
        <div key={i.id}>
          {i.name} × {i.qty}{' '}
          <button onClick={() => changeQty(i.id, -1)} aria-label={`decrease ${i.name}`}>−</button>
          <button onClick={() => changeQty(i.id, 1)} aria-label={`increase ${i.name}`}>+</button>
        </div>
      ))}
      <p>Total: {formatINR(total)}</p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ROBUST: useReducer + normalized cart + derived totals + context
// ==========================================================================
/*
 * What changes and why:
 *   - Cart state = { [productId]: qty }. Price/name are looked up from the
 *     catalog when deriving → always current. Lookups O(1).
 *   - cartReducer is a PURE function: (state, action) → new state. All rules
 *     (stock cap, min 1, remove at 0, ignore unknown products) in one place,
 *     unit-testable without React.
 *   - Totals derived with useMemo in computeTotals(cart, catalog): integer
 *     paise, discount 10% over ₹2000, tax 18% on the discounted amount,
 *     Math.round at each money step.
 *   - CartContext provides { state, dispatch, totals }. dispatch is stable,
 *     so components that only dispatch could use a separate context to avoid
 *     re-renders (see follow-ups).
 *   - Quantity <input type="number"> keeps a local draft string so the user
 *     can clear it while typing; commits on blur/Enter (SET_QTY clamps).
 *   - Lazy init from localStorage + effect to save (guarded).
 *
 * Dry run:
 *   {} → ADD p1 → {p1:1} → ADD p1 → {p1:2} → ADD p2 → {p1:2, p2:1}
 *   totals: subtotal 330000, discount 33000 (≥ 200000), taxable 297000,
 *           tax 53460, total 350460 → "₹3504.60"
 *   ADD p3 ×3 → stock 2 → {…, p3:2} (third add ignored, button disabled)
 *   DECREMENT p2 at 1 → removed → {p1:2, p3:2}
 *
 * Renders: 1 per dispatch. Reducer O(1); totals O(lines) only when cart changes.
 */
export function cartReducer(state, action) {
  switch (action.type) {
    case 'ADD': {
      const p = action.catalog[action.id];
      if (!p) return state;
      const qty = Math.min((state[action.id] ?? 0) + 1, p.stock);
      if (qty === (state[action.id] ?? 0)) return state; // out of stock → same reference, no render
      return { ...state, [action.id]: qty };
    }
    case 'DECREMENT': {
      const qty = (state[action.id] ?? 0) - 1;
      if (qty <= 0) {
        const { [action.id]: _removed, ...rest } = state;
        return rest;
      }
      return { ...state, [action.id]: qty };
    }
    case 'SET_QTY': {
      const p = action.catalog[action.id];
      const n = Math.floor(Number(action.qty));
      if (!p || !Number.isFinite(n)) return state;
      if (n <= 0) return cartReducer(state, { type: 'REMOVE', id: action.id });
      return { ...state, [action.id]: Math.min(n, p.stock) };
    }
    case 'REMOVE': {
      const { [action.id]: _removed, ...rest } = state;
      return rest;
    }
    case 'CLEAR':
      return {};
    default:
      throw new Error(`Unknown action ${action.type}`);
  }
}

export function computeTotals(cart, catalog) {
  const lines = Object.entries(cart)
    .filter(([id]) => catalog[id]) // product removed from catalog → skip
    .map(([id, qty]) => ({ product: catalog[id], qty, lineTotal: catalog[id].price * qty }));
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const discount = subtotal >= 200000 ? Math.round(subtotal * 0.1) : 0;
  const tax = Math.round((subtotal - discount) * 0.18);
  return { lines, count, subtotal, discount, tax, total: subtotal - discount + tax };
}

const CartContext = createContext(null);
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}

const loadCart = (key) => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export function CartProvider({ children, catalog = BY_ID, storageKey = 'q20-cart' }) {
  const [cart, dispatch] = useReducer(cartReducer, storageKey, loadCart); // lazy init
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(cart)); } catch { /* ignore */ }
  }, [cart, storageKey]);
  const totals = useMemo(() => computeTotals(cart, catalog), [cart, catalog]);
  const value = useMemo(() => ({ cart, totals, catalog, dispatch }), [cart, totals, catalog]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

function CartBadge() {
  const { totals } = useCart();
  return <span aria-label={`${totals.count} items in cart`}>🛒 {totals.count}</span>;
}

function ProductList() {
  const { cart, catalog, dispatch } = useCart();
  return (
    <ul style={{ padding: 0 }}>
      {Object.values(catalog).map((p) => {
        const inCart = cart[p.id] ?? 0;
        const soldOut = p.stock === 0;
        const maxed = inCart >= p.stock;
        return (
          <li key={p.id} style={{ listStyle: 'none', display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
            <span style={{ flex: 1 }}>{p.name} — {formatINR(p.price)}</span>
            <button onClick={() => dispatch({ type: 'ADD', id: p.id, catalog })} disabled={maxed} aria-label={`Add ${p.name} to cart`}>
              {soldOut ? 'Sold out' : maxed ? 'Max in cart' : 'Add'}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function QtyInput({ line }) {
  const { catalog, dispatch } = useCart();
  const [draft, setDraft] = useState(null); // null → show the real qty
  const commit = () => {
    if (draft !== null) dispatch({ type: 'SET_QTY', id: line.product.id, qty: draft || 0, catalog });
    setDraft(null);
  };
  return (
    <input
      type="number"
      min={0}
      max={line.product.stock}
      aria-label={`Quantity of ${line.product.name}`}
      value={draft ?? line.qty}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      style={{ width: 48 }}
    />
  );
}

function Cart() {
  const { totals, catalog, dispatch } = useCart();
  if (totals.lines.length === 0) return <p>Your cart is empty.</p>;
  return (
    <div>
      <table style={{ width: '100%', fontSize: 14 }}>
        <tbody>
          {totals.lines.map((l) => (
            <tr key={l.product.id}>
              <td>{l.product.name}</td>
              <td>
                <button onClick={() => dispatch({ type: 'DECREMENT', id: l.product.id })} aria-label={`Decrease ${l.product.name}`}>−</button>
                <QtyInput line={l} />
                <button onClick={() => dispatch({ type: 'ADD', id: l.product.id, catalog })} disabled={l.qty >= l.product.stock} aria-label={`Increase ${l.product.name}`}>+</button>
              </td>
              <td style={{ textAlign: 'right' }}>{formatINR(l.lineTotal)}</td>
              <td><button onClick={() => dispatch({ type: 'REMOVE', id: l.product.id })} aria-label={`Remove ${l.product.name}`}>✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl style={{ display: 'grid', gridTemplateColumns: '1fr auto', margin: '8px 0' }}>
        <dt>Subtotal ({totals.count} items)</dt><dd>{formatINR(totals.subtotal)}</dd>
        <dt>Discount (10% over ₹2000)</dt><dd>−{formatINR(totals.discount)}</dd>
        <dt>Tax (18%)</dt><dd>{formatINR(totals.tax)}</dd>
        <dt><strong>Total</strong></dt><dd><strong>{formatINR(totals.total)}</strong></dd>
      </dl>
      <button onClick={() => dispatch({ type: 'CLEAR' })}>Clear cart</button>
    </div>
  );
}

export function ShopApp() {
  return (
    <CartProvider>
      <div style={{ textAlign: 'right' }}><CartBadge /></div>
      <ProductList />
      <h4>Cart</h4>
      <Cart />
    </CartProvider>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Redux Toolkit slice: same reducer logic with createSlice (Immer lets you
 *    write `state[id] += 1`). Selectors (createSelector) for totals. Best
 *    when the cart is read across many routes and persisted/synced.
 *
 * B) Zustand / external store: tiny API, components subscribe to slices
 *    (useCart(s => s.count)) so the badge doesn't re-render on qty changes.
 *
 * C) Server cart (React Query): the cart lives in the backend; mutations
 *    with optimistic updates; prices/tax computed by the server (the source
 *    of truth at checkout anyway).
 *
 * D) Array of { id, qty } instead of an object map: keeps insertion order
 *    explicitly; O(n) lookups. (Objects keep insertion order for string keys
 *    too, so the map is fine.)
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say: "store ids + qty,
 * derive everything, money in integer cents, the server re-validates prices
 * at checkout." Mention A if they ask how it scales.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why useReducer over useState?" → Many related transitions with rules;
 *    a pure reducer centralizes them, is testable, and dispatch is stable.
 * 2. "Why not store the total in state?" → It's derived; storing it means
 *    every action must remember to update it (bugs). useMemo if expensive.
 * 3. "Why integer paise?" → 0.1 + 0.2 !== 0.3. Floats accumulate errors;
 *    round only at defined steps (discount, tax).
 * 4. "Every component re-renders when the cart changes — fix?" → Split
 *    contexts (dispatch vs state), or use a store with selectors (3B).
 * 5. "Add coupons." → coupon in state; computeTotals applies rules
 *    (percentage, flat, min order) — still derived.
 * 6. "Persist and sync across tabs." → localStorage + 'storage' event →
 *    dispatch({ type: 'HYDRATE', cart }).
 * 7. "Price changed on the server since adding?" → Cart holds ids only, so
 *    the UI shows the new price; at checkout the server is the authority.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating in the reducer: `state[id]++; return state;` → same reference,
 *    no re-render (and StrictMode double-invokes reducers → counts twice!).
 * 2. Copying product objects into the cart → stale prices/names.
 * 3. Float money: `0.1 * 3` → 0.30000000000000004 shown as total.
 * 4. Controlled number input bound straight to qty → can't clear the field
 *    to type "12" (it snaps back). Keep a draft string; commit on blur.
 * 5. key={index} in cart lines → removing a line moves input drafts/focus
 *    to the wrong product.
 * 6. Side effects in the reducer (localStorage.setItem inside it) → reducers
 *    must be pure; persist in an effect.
 * 7. Forgetting stock/min checks in ONE place → each button re-implements them.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 24 }}>
      <section>
        <h3>Approach 1: useState + product copies</h3>
        <SimpleCart />
      </section>
      <section>
        <h3>Approach 2: useReducer + derived totals + context</h3>
        <ShopApp />
      </section>
    </div>
  );
}
