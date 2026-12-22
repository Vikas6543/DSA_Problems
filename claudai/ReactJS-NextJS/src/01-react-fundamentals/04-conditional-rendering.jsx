/**
 * ==========================================================================
 * React Fundamentals | Q04: Conditional rendering
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build two small pieces of an order page:
 *      a) `CartSummary({ items })`: shows "N items in your cart" when there
 *         are items, and NOTHING at all when the cart is empty.
 *      b) `RequestStatus({ status, results, error })`: renders one UI per
 *         request status:
 *            'idle'    -> "Type a query to search"
 *            'loading' -> "Loading…"
 *            'error'   -> "Error: <message>" plus a role="alert"
 *            'success' -> the results list, or "No results found" if empty
 *
 *    Example:
 *      <CartSummary items={[]} />                 ->  (renders nothing)
 *      <CartSummary items={['pen']} />            ->  "1 item in your cart"
 *      <RequestStatus status="idle" />            ->  "Type a query to search"
 *      <RequestStatus status="success" results={[]} /> -> "No results found"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: JSX is an expression, so you use normal JS
 *      to choose what to return: `if`/early return, the ternary `a ? b : c`,
 *      and `cond && <X />`. Returning `null` renders nothing.
 *    - The classic trap: `{items.length && <p>…</p>}`. When length is 0, `&&`
 *      returns 0 (the left operand), and React RENDERS NUMBERS. You get a
 *      stray "0" on the page (same bug as Q02's unread badge).
 *    - Ask the interviewer: is there an 'idle' state before the first request?
 *      What should an unknown status show? Should an error keep old results?
 *    - Expected output: each status shows exactly one UI; an empty cart shows
 *      no text at all.
 *    - Solution path: make the condition a real boolean (`items.length > 0`);
 *      handle each status with an early return (or a lookup object), and
 *      keep the "happy path" JSX at the bottom.
 *    - Edge cases: status not in the list, results undefined, 1 item (singular
 *      "item"), NaN counts.
 */
import { useState } from 'react';

export const meta = {
  title: 'Conditional rendering',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE (`length &&` and a nested ternary)
// ==========================================================================
/*
 * Logic: `items.length && <p>`, and one big nested ternary for the status:
 *   status === 'loading' ? … : status === 'error' ? … : <results list>
 *
 * Why it's wrong:
 *   1. `0 && <p/>` evaluates to 0, and React renders 0 as text: the empty
 *      cart shows "0".
 *   2. The nested ternary has a catch-all last branch. 'idle' (and any
 *      unknown status) falls into the "success" branch, so before the user
 *      even searches the page says "No results found". Nested ternaries hide
 *      which branch handles which case.
 *
 * Dry run:
 *   CartSummary items=[]       -> 0 && <p>  -> 0   -> page shows "0"
 *   RequestStatus status='idle', results=[]
 *     'idle' === 'loading'? no -> 'idle' === 'error'? no -> results branch
 *     -> "No results found"   (wrong: nothing was searched yet)
 *
 * Complexity: O(1) per render (plus O(n) to render the list).
 */
export function NaiveCartSummary({ items = [] }) {
  return (
    <div data-testid="naive-cart">
      {items.length && <p>{items.length} items in your cart</p>}
    </div>
  );
}

export function NaiveRequestStatus({ status, results = [], error }) {
  return (
    <div data-testid="naive-status">
      {status === 'loading' ? (
        <p>Loading…</p>
      ) : status === 'error' ? (
        <p>Error: {error}</p>
      ) : results.length === 0 ? (
        <p>No results found</p>
      ) : (
        <ul>
          {results.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: boolean conditions and early returns
// ==========================================================================
/*
 * Why approach 1 can be improved: make every `&&` condition a real boolean,
 * and give every status its own explicit branch.
 *
 * Logic:
 *   - CartSummary: `if (items.length === 0) return null;` (or `count > 0 &&`).
 *     Returning null from a component renders nothing, and the component
 *     still exists in the tree (hooks above the return still run).
 *   - RequestStatus: one early return per status, then the success JSX last.
 *     A final fallback catches unknown statuses instead of guessing.
 *
 * Code explanation:
 *   items.length > 0 && <p/>   -> false && ... is false; React renders nothing
 *                                 for false/null/undefined/true.
 *   if (status === 'idle') return <p>…</p>
 *                              -> reads like a spec; each case is one line.
 *
 * Dry run:
 *   CartSummary items=[]  -> early return null -> empty
 *   RequestStatus 'idle'  -> first if matches -> "Type a query to search"
 *   RequestStatus 'error', error='Timeout' -> "Error: Timeout" (role=alert)
 *   RequestStatus 'success', results=['a'] -> list with one item
 *   RequestStatus 'weird' -> "Unknown status: weird"
 *
 * WHY it is better: no falsy-number leaks, and every state is handled on
 * purpose. Adding a new status means adding one `if`, not re-nesting a ternary.
 *
 * Complexity: O(1) to choose the branch, O(n) to render n results.
 */
export function CartSummary({ items = [] }) {
  if (items.length === 0) return null;
  const word = items.length === 1 ? 'item' : 'items';
  return (
    <p data-testid="cart">
      {items.length} {word} in your cart
    </p>
  );
}

export function RequestStatus({ status, results = [], error }) {
  if (status === 'idle') return <p>Type a query to search</p>;
  if (status === 'loading') return <p aria-busy="true">Loading…</p>;
  if (status === 'error') return <p role="alert">Error: {error}</p>;
  if (status !== 'success') return <p>Unknown status: {String(status)}</p>;

  if (results.length === 0) return <p>No results found</p>;
  return (
    <ul aria-label="results">
      {results.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Lookup object: map each status to a render function.
 *      const VIEWS = { idle: () => <p/>, loading: () => <Spinner/>, ... };
 *      return (VIEWS[status] ?? VIEWS.unknown)(props);
 *    + Flat, data-driven, easy to add statuses; great for "map status to UI".
 *    - Slightly indirect; each view needs the same props shape.
 *
 * B) `switch (status)` with `return` in each case.
 *    + Familiar; works like the early returns.
 *    - More lines; forgetting `return` falls through.
 *
 * C) Ternary for two-way choices inside JSX:
 *      <button>{isOpen ? 'Close' : 'Open'}</button>
 *    + Perfect for exactly two outcomes inline.
 *    - Becomes unreadable once nested.
 *
 * D) Hide with CSS (`hidden` attribute / display:none) instead of unmounting.
 *    + Keeps the child's state and DOM (e.g. a half-filled form in a tab).
 *    - The child still renders and runs its effects; not for heavy subtrees.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: early returns (Approach 2) for a
 * component whose whole output depends on a status; `cond > 0 &&` or a
 * ternary for small inline bits; mention the lookup object (A) when there are
 * many statuses, and D when the question is "keep state while hidden".
 */
const STATUS_VIEWS = {
  idle: () => <p>Type a query to search</p>,
  loading: () => <p aria-busy="true">Loading…</p>,
  error: ({ error }) => <p role="alert">Error: {error}</p>,
  success: ({ results = [] }) =>
    results.length === 0 ? (
      <p>No results found</p>
    ) : (
      <ul aria-label="results">
        {results.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    ),
};

export function RequestStatusLookup({ status, ...rest }) {
  const View = STATUS_VIEWS[status];
  if (!View) return <p>Unknown status: {String(status)}</p>;
  return <View {...rest} />;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why does `{count && <Badge/>}` show 0 but `{name && <Hi/>}` with an
 *    empty string shows nothing?" -> React renders numbers (incl. 0, NaN) as
 *    text but renders '' as an empty text node, which is invisible.
 * 2. "Can a component return nothing?" -> Yes, `return null`. Returning
 *    `undefined` is also allowed since React 18, but null is clearer.
 * 3. "Early return before a hook — allowed?" -> No. Hooks must run in the
 *    same order every render, so put all hooks ABOVE the first early return.
 * 4. "Conditional rendering vs `hidden`: what happens to state?" ->
 *    Unmounting (`cond && <Form/>`) destroys the Form's state; hiding keeps it.
 * 5. "`cond ? <A/> : <A/>` with different props — does A remount?" -> No,
 *    same type at the same position = same component instance; state is kept.
 *    Use a `key` to force a reset (see 02-state/07).
 * 6. "How would you show a skeleton for 300ms minimum?" -> Track a separate
 *    `showSpinner` state with a timer; don't fold timing into the status.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `{list.length && …}` / `{count && …}` -> stray "0". Use `> 0` or `!!`.
 * 2. Nested ternaries three deep: unreadable and easy to give the wrong
 *    branch a catch-all (Approach 1's 'idle' bug).
 * 3. `if` statements inside JSX braces: `{if (x) <A/>}` is a syntax error —
 *    braces take expressions only. Compute before `return`, or use a ternary.
 * 4. Early return placed above a hook call -> "Rendered fewer hooks than
 *    expected" error when the condition flips.
 * 5. Using separate booleans `isLoading`, `isError`, `isSuccess` that can be
 *    true at the same time. One `status` string makes impossible states
 *    impossible.
 * 6. Forgetting the empty-success case ("No results") and showing a blank page.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 04-conditional-rendering` (see 04-conditional-rendering.test.jsx).
const STATUSES = ['idle', 'loading', 'error', 'success', 'success-empty'];

export default function Demo() {
  const [items, setItems] = useState(['pen', 'notebook']);
  const [choice, setChoice] = useState('idle');
  const status = choice === 'success-empty' ? 'success' : choice;
  const results = choice === 'success' ? ['React docs', 'React blog'] : [];
  const statusProps = { status, results, error: 'Request timed out' };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Cart</h3>
        <button onClick={() => setItems((l) => [...l, `item ${l.length + 1}`])}>add item</button>{' '}
        <button onClick={() => setItems([])}>empty cart</button>
        <h4>Approach 1: items.length &amp;&amp;</h4>
        <NaiveCartSummary items={items} />
        <h4>Approach 2: early return null</h4>
        <div data-testid="cart-box">
          <CartSummary items={items} />
        </div>
      </section>
      <section>
        <h3>Request status</h3>
        <div role="group" aria-label="status">
          {STATUSES.map((s) => (
            <button key={s} aria-pressed={choice === s} onClick={() => setChoice(s)}>
              {s}
            </button>
          ))}
        </div>
        <h4>Approach 1: nested ternary</h4>
        <NaiveRequestStatus {...statusProps} />
        <h4>Approach 2: early returns</h4>
        <div data-testid="status-box">
          <RequestStatus {...statusProps} />
        </div>
        <h4>Approach 3A: lookup object</h4>
        <div data-testid="lookup-box">
          <RequestStatusLookup {...statusProps} />
        </div>
      </section>
    </div>
  );
}
