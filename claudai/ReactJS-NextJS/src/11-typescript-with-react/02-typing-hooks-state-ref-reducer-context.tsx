/**
 * ==========================================================================
 * TypeScript with React | Q02: Typing hooks: useState, useRef, useReducer and useContext
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Type the four hooks you use every day:
 *      - useState for a value that starts empty: `const [user, setUser] = useState(null)`
 *      - useRef for a DOM node (focus an input) AND for a mutable value (a render counter)
 *      - useReducer for a cart with actions add / remove / clear
 *      - useContext for an auth context, with a hook that throws outside its provider
 *    Show what goes wrong with loose types, then type each one correctly.
 *
 *    Example:
 *      useState(null)                      -> type is `null` forever: setUser({...}) is an error
 *      useState<User | null>(null)         -> OK, and `user.name` forces a null check
 *      dispatch({ type: 'ad', id: 1 })     -> compile error with a typed action union
 *      useAuth() outside <AuthProvider>    -> clear runtime error, no `!` needed in callers
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: inference handles most hooks. The interviewer
 *      wants to see that you know the FOUR places where inference is not enough:
 *      empty initial state, DOM refs, reducer actions, and context defaults.
 *    - Ask the interviewer: Can the context legitimately be missing (optional
 *      feature) or is it always provided? Does the codebase use an action
 *      creator library (Redux Toolkit) or hand-written unions?
 *    - Expected output: no `any`, no `as`, no `!` in consumer code. Invalid
 *      actions and nullable values are caught by the compiler.
 *    - Solution path: let inference work where the initial value says it all
 *      (`useState(0)`) -> pass a generic where it does not (`useState<User | null>`)
 *      -> `useRef<HTMLInputElement>(null)` for DOM, `useRef(0)` for values ->
 *      discriminated union for actions -> `createContext<T | null>(null)` + guard hook.
 *    - Edge cases: `useState([])` infers `never[]`; reading `ref.current` during
 *      render; context default value that lies (`{} as AuthValue`); a reducer
 *      that forgets a case.
 */
import type * as React from 'react';
import { createContext, useContext, useReducer, useRef, useState, type ReactNode } from 'react';

export const meta: {
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  importance: 'Frequently Asked' | 'Moderately Asked' | 'Less Common';
} = {
  title: 'Typing hooks: useState, useRef, useReducer and useContext',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

export interface User {
  id: number;
  name: string;
}

export interface CartItem {
  id: number;
  name: string;
  qty: number;
}

// ==========================================================================
// 2. APPROACH 1 — WRONG TYPING (any state, string actions, lying context default)
// ==========================================================================
/*
 * Logic: when TS complains, add `any` or a cast until it stops.
 *
 * What's wrong:
 *   - `useState<any>(null)`: `user.name` compiles even while user is null ->
 *     "Cannot read properties of null" at runtime. (Without the `<any>`,
 *     `useState(null)` infers the type `null`, so `setUser({...})` is an error —
 *     that's why people reach for `any`.)
 *   - Reducer action typed as `{ type: string; payload?: any }`: a typo like
 *     'ad' compiles, falls into `default`, and the click silently does nothing
 *     (see the demo).
 *   - `createContext({} as AuthValue)`: the default value LIES. A component
 *     rendered outside the provider gets `{}`; `auth.logout()` throws
 *     "auth.logout is not a function" far from the real cause.
 *
 * Code explanation:
 *   LooseCart -> dispatch({ type: 'ad' }) compiles, state never changes.
 *   LooseGreeting -> reads `user.name` with no null check (guarded here only so
 *                    the demo does not crash; the type let you skip it).
 *
 * Dry run (demo):
 *   click "Add apple (typo action)" -> type 'ad' -> default branch -> cart stays 0
 *
 * Complexity: zero runtime cost either way; the cost is bugs the compiler
 * could have caught.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseAction = { type: string; payload?: any };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function looseCartReducer(state: any[], action: LooseAction): any[] {
  switch (action.type) {
    case 'add':
      return [...state, action.payload];
    case 'clear':
      return [];
    default:
      return state; // typos land here silently
  }
}

export function LooseCart() {
  const [items, dispatch] = useReducer(looseCartReducer, []);
  return (
    <div>
      <button
        type="button"
        // 'ad' is a typo for 'add' — compiles fine with `type: string`
        onClick={() => dispatch({ type: 'ad', payload: { id: 1, name: 'apple', qty: 1 } })}
      >
        Add apple (typo action)
      </button>
      <p data-testid="loose-count">Items: {items.length}</p>
    </div>
  );
}

export function LooseGreeting() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [user] = useState<any>(null);
  // `user.name` would compile here without a check and crash. We use `?.`
  // only so the demo renders; the TYPE never asked us to.
  return <p data-testid="loose-greeting">Hello, {user?.name ?? '(no user — `any` never warned)'}</p>;
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT TYPING
// ==========================================================================
/*
 * Block by block:
 *
 * useState
 *   useState(0)                     -> inferred `number`. Don't annotate what TS infers.
 *   useState<User | null>(null)     -> needed: `null` alone would infer type `null`.
 *                                      Now `user.name` is an error until you narrow:
 *                                      `user ? user.name : 'Guest'`.
 *   useState<CartItem[]>([])        -> needed: `[]` alone infers `never[]`.
 *
 * useRef — two different overloads (@types/react 19):
 *   useRef<HTMLInputElement>(null)  -> RefObject<HTMLInputElement | null>. For the
 *                                      `ref={}` prop. `inputRef.current?.focus()`
 *                                      forces the null check (it IS null before mount).
 *   useRef(0)                       -> RefObject<number>, `current` is mutable and
 *                                      never null. For timers, previous values, counters.
 *   (In React 19 types, useRef REQUIRES an argument; `useRef<number>()` is an error.)
 *
 * useReducer
 *   type CartAction =
 *     | { type: 'add'; item: CartItem }
 *     | { type: 'remove'; id: number }
 *     | { type: 'clear' };          -> discriminated union on `type`.
 *   Inside `case 'remove':` TS NARROWS `action` so `action.id` exists and
 *   `action.item` does not. `dispatch({ type: 'ad' })` and
 *   `dispatch({ type: 'remove' })` (missing id) are compile errors.
 *   `default: { const _exhaustive: never = action; }` -> adding a new action
 *   type without handling it becomes a compile error (see Q05).
 *
 * useContext
 *   createContext<AuthValue | null>(null) -> honest default: "no provider".
 *   function useAuth(): AuthValue {
 *     const ctx = useContext(AuthContext);
 *     if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
 *     return ctx;                     -> narrowed to AuthValue. Callers get a
 *   }                                    non-null value with no `!` or `?.`.
 *
 * Dry run:
 *   click "Add apple" -> dispatch({ type: 'add', item }) -> case 'add' -> items.length 1
 *   click "Log in"    -> login('Ada') -> user = { id: 1, name: 'Ada' } -> "Hello, Ada"
 *   click "Focus"     -> inputRef.current?.focus() -> input is focused
 *
 * WHY it's better: every hook's misuse is caught in the editor, and consumers
 * of context never have to deal with `undefined`.
 */
export type CartAction =
  | { type: 'add'; item: CartItem }
  | { type: 'remove'; id: number }
  | { type: 'clear' };

export function cartReducer(state: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'add': {
      const existing = state.find((i) => i.id === action.item.id);
      if (existing) {
        return state.map((i) => (i.id === action.item.id ? { ...i, qty: i.qty + action.item.qty } : i));
      }
      return [...state, action.item];
    }
    case 'remove':
      return state.filter((i) => i.id !== action.id); // action.id exists only here
    case 'clear':
      return [];
    default: {
      // If a new action type is added to CartAction and not handled, this line errors.
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}

export function TypedCart() {
  // State type comes from cartReducer's signature: `[]` is checked as CartItem[].
  const [items, dispatch] = useReducer(cartReducer, []);
  const total = items.reduce((sum, i) => sum + i.qty, 0);
  return (
    <div>
      <button type="button" onClick={() => dispatch({ type: 'add', item: { id: 1, name: 'apple', qty: 1 } })}>
        Add apple
      </button>
      <button type="button" onClick={() => dispatch({ type: 'remove', id: 1 })}>
        Remove apple
      </button>
      <button type="button" onClick={() => dispatch({ type: 'clear' })}>
        Clear
      </button>
      <p data-testid="typed-count">Items: {total}</p>
    </div>
  );
}

export function FocusInput() {
  const inputRef = useRef<HTMLInputElement>(null); // DOM ref: current is HTMLInputElement | null
  const clicks = useRef(0); // mutable value: current is number, never null
  const [shownClicks, setShownClicks] = useState(0);

  function handleFocus() {
    inputRef.current?.focus(); // null before mount -> the `?.` is required
    clicks.current += 1; // no re-render on write
    setShownClicks(clicks.current);
  }

  return (
    <div>
      <input ref={inputRef} aria-label="focus target" />
      <button type="button" onClick={handleFocus}>
        Focus
      </button>
      <span data-testid="focus-clicks">Focused {shownClicks} times</span>
    </div>
  );
}

export interface AuthValue {
  user: User | null;
  login: (name: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const value: AuthValue = {
    user,
    login: (name) => setUser({ id: 1, name }), // `name` is inferred as string from AuthValue
    logout: () => setUser(null),
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function Greeting() {
  const { user, login, logout } = useAuth(); // no `!`, no `?.` on the context itself
  return (
    <div>
      {/* `user.name` without the check would be: 'user' is possibly 'null' */}
      <p data-testid="greeting">Hello, {user ? user.name : 'Guest'}</p>
      {user ? (
        <button type="button" onClick={logout}>
          Log out
        </button>
      ) : (
        <button type="button" onClick={() => login('Ada')}>
          Log in
        </button>
      )}
    </div>
  );
}

// Compile-time checks. Never called; `npx tsc --noEmit` fails if any of the
// expect-error lines below stops being an error.
function _compileTimeChecks() {
  /* eslint-disable react-hooks/rules-of-hooks */
  const [onlyNull, setOnlyNull] = useState(null);
  void onlyNull;
  // @ts-expect-error useState(null) infers `null`, so an object is rejected
  setOnlyNull({ id: 1, name: 'x' });

  const [maybeUser] = useState<User | null>(null);
  // @ts-expect-error 'maybeUser' is possibly 'null'
  void maybeUser.name;

  const [list] = useState([]);
  // @ts-expect-error useState([]) infers never[], so pushing a CartItem fails
  list.push({ id: 1, name: 'x', qty: 1 });

  const [, dispatch] = useReducer(cartReducer, []);
  // @ts-expect-error 'ad' is not a CartAction type
  dispatch({ type: 'ad' });
  // @ts-expect-error 'remove' requires an id
  dispatch({ type: 'remove' });

  const divRef = useRef<HTMLDivElement>(null);
  // @ts-expect-error a div ref cannot go on an <input>
  void (<input ref={divRef} />);
  // @ts-expect-error current may be null before mount
  divRef.current.focus();
  /* eslint-enable react-hooks/rules-of-hooks */
}
void _compileTimeChecks;

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Context with a non-null default instead of null + guard
 *      const ThemeContext = createContext<'light' | 'dark'>('light');
 *    + Fine when a sensible default really exists (theme, locale).
 *    - For auth/stores there is no honest default; `{} as AuthValue` lies.
 *
 * B) A generic createSafeContext helper
 *      function createSafeContext<T>(name: string) {
 *        const Ctx = createContext<T | null>(null);
 *        function useSafe() {
 *          const v = useContext(Ctx);
 *          if (v === null) throw new Error(`use${name} must be inside <${name}Provider>`);
 *          return v;
 *        }
 *        return [Ctx, useSafe] as const;
 *      }
 *    + One pattern for every context in the app. Good thing to mention.
 *
 * C) Redux Toolkit's createSlice
 *    + Action types and payloads are generated from the reducers; no hand-written
 *      union. Use in apps that already use RTK.
 *
 * D) Typing a reducer with `React.Reducer<State, Action>`
 *      const reducer: React.Reducer<CartItem[], CartAction> = (s, a) => ...
 *    Equivalent; annotating params directly is simpler and more common.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: generic only where inference fails,
 * `useRef<HTMLXElement>(null)` for DOM, action union + exhaustive `never`,
 * `createContext<T | null>(null)` + a throwing `useX()` hook.
 */
export type CartReducer = React.Reducer<CartItem[], CartAction>;

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "When do you need to pass a type to useState?"
 *    -> When the initial value doesn't describe all future values: null/undefined
 *       start, empty array, or a union ('idle' should allow 'loading').
 * 2. "What's the difference between useRef<HTMLInputElement>(null) and useRef(0)?"
 *    -> First is a DOM ref (current: HTMLInputElement | null, set by React).
 *       Second is a mutable box (current: number) you own.
 * 3. "How do you type a reducer's actions?"
 *    -> A discriminated union on `type`; TS narrows the payload per case.
 * 4. "Why createContext<T | null>(null) instead of a default object?"
 *    -> The default only applies without a provider; a fake default hides that
 *       bug. The guard hook turns it into a clear error and returns a non-null T.
 * 5. "How do you type a ref you forward to a child in React 19?"
 *    -> `ref` is a normal prop: `{ ref?: React.Ref<HTMLInputElement> }` or use
 *       `ComponentProps<'input'>` which already includes it.
 * 6. "How do you type a custom hook that returns a tuple?"
 *    -> `return [value, toggle] as const;` otherwise it's inferred as an array
 *       of a union (`(boolean | (() => void))[]`).
 * 7. "How do you type useState's setter as a prop?"
 *    -> `React.Dispatch<React.SetStateAction<number>>` (or a narrower
 *       `(n: number) => void` if the child shouldn't pass an updater function).
 */
export type SetCount = React.Dispatch<React.SetStateAction<number>>;

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `useState(null)` then fighting the `null` type with `any` or `as`.
 * 2. `useState([])` -> `never[]`; write `useState<Item[]>([])`.
 * 3. `useRef<HTMLInputElement>()` with no argument (error in React 19 types),
 *    or `useRef<HTMLInputElement>(null!)` to dodge null checks.
 * 4. `inputRef.current!.focus()` everywhere — use `?.` or check once.
 * 5. Action as `{ type: string; payload: any }` — typos compile.
 * 6. `createContext({} as Value)` — lies about the no-provider case.
 * 7. Returning a tuple from a custom hook without `as const`.
 * 8. Reading `ref.current` during render and expecting it to update the UI —
 *    refs don't trigger re-renders (that's a React bug, not a type bug).
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 02-typing-hooks-state-ref-reducer-context`
// Types: `npx tsc --noEmit -p .` (the @ts-expect-error lines prove the checks).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: any and string actions</h3>
        <LooseCart />
        <LooseGreeting />
      </section>
      <section>
        <h3>Approach 2: typed hooks</h3>
        <TypedCart />
        <FocusInput />
        <AuthProvider>
          <Greeting />
        </AuthProvider>
      </section>
    </div>
  );
}
