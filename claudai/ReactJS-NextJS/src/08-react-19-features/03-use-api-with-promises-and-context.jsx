/**
 * ==========================================================================
 * React 19 Features | Q03: The use() API — reading promises and context
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Show a user's profile card that needs data from an async API.
 *      a) Write it the classic way with useEffect + loading/error state.
 *      b) Rewrite it with React 19's `use(promise)` + <Suspense> + an Error
 *         Boundary, and explain why the promise must be CACHED (created
 *         outside render) and what goes wrong if it isn't.
 *      c) Show that `use(Context)` — unlike useContext — may be called
 *         conditionally (after an early return, inside an if).
 *
 *    Example:
 *      <UserCard id={1}/>  → "Loading user…" → "Ada Lovelace (admin)"
 *      <UserCard id={99}/> → "Loading user…" → "Something went wrong: User 99 not found"
 *
 *    Constraints: each user is fetched once, even if the card re-renders or
 *    appears twice; switching ids shows the fallback, not stale data.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `use(promise)` reads the value of a
 *      promise during render. If it's not ready, the component SUSPENDS
 *      (React shows the nearest <Suspense fallback>); if it rejected, the
 *      error is thrown to the nearest Error Boundary. So loading/error UI
 *      moves OUT of the component into its parents.
 *    - The trap they're testing: React does not cache the promise for you.
 *      When a component suspends, React throws away that render and calls
 *      the component again when the promise resolves. If the component
 *      creates the promise itself (`use(fetchUser(id))`), the retry creates a
 *      NEW pending promise → suspends again → forever. The promise must come
 *      from somewhere stable: a cache, a parent's state, a router loader, a
 *      Server Component, or a library (TanStack Query, Relay).
 *    - Ask the interviewer: client-only or Server Components? Can I use a
 *      library? How should errors and retries look?
 *    - Solution path: cache promises by key (Map id → promise); wrap the
 *      reader in <ErrorBoundary><Suspense>; key the boundary by id so a new
 *      id resets the error.
 *    - Edge cases: rejected promise (error boundary), same id used twice
 *      (one request), id changes (new fallback), cache invalidation/refresh.
 */
import { Component, Suspense, createContext, use, useContext, useEffect, useState } from 'react';

export const meta = {
  title: 'The use() API — reading promises and context',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

// Fake API — never touches the network.
const USERS = {
  1: { id: 1, name: 'Ada Lovelace', role: 'admin' },
  2: { id: 2, name: 'Alan Turing', role: 'editor' },
  3: { id: 3, name: 'Grace Hopper', role: 'viewer' },
};
export function fakeFetchUser(id, delay = 500) {
  return new Promise((resolve, reject) => {
    setTimeout(() => (USERS[id] ? resolve(USERS[id]) : reject(new Error(`User ${id} not found`))), delay);
  });
}

// A tiny error boundary (React still has no hook for this).
export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) return <p role="alert">Something went wrong: {this.state.error.message}</p>;
    return this.props.children;
  }
}

// ==========================================================================
// 2. APPROACH 1 — CLASSIC: useEffect + loading / error state
// ==========================================================================
/*
 * Logic: render once with "loading", fetch in an effect, store the result or
 * the error in state. The `ignore` flag stops an old request from
 * overwriting a newer one when `id` changes quickly (race condition).
 *
 * Limitations:
 *   - Every data component re-implements loading/error/data state.
 *   - Fetching starts AFTER the first render + commit (later than needed).
 *   - Nested components fetch one after another (a "waterfall") because a
 *     child only mounts after its parent's data arrives.
 *   - No shared cache: two cards with the same id = two requests.
 *
 * Dry run (id=1):
 *   render #1: loading=true → "Loading user…"
 *   effect: fetch(1) starts
 *   500ms: setState({ user }) → render #2 → "Ada Lovelace (admin)"
 */
export function EffectUserCard({ id, fetchUser = fakeFetchUser }) {
  const [state, setState] = useState({ status: 'loading', user: null, error: null });

  useEffect(() => {
    let ignore = false;
    setState({ status: 'loading', user: null, error: null });
    fetchUser(id).then(
      (user) => !ignore && setState({ status: 'success', user, error: null }),
      (error) => !ignore && setState({ status: 'error', user: null, error }),
    );
    return () => {
      ignore = true;
    };
  }, [id, fetchUser]);

  if (state.status === 'loading') return <p>Loading user…</p>;
  if (state.status === 'error') return <p role="alert">Something went wrong: {state.error.message}</p>;
  return (
    <p>
      {state.user.name} ({state.user.role})
    </p>
  );
}

// ==========================================================================
// 3. APPROACH 2 — use(promise) + Suspense + Error Boundary, with a cache
// ==========================================================================
/*
 * THE WRONG WAY FIRST (not exported, never rendered — it would hang):
 *
 *   function BrokenUserCard({ id }) {
 *     const user = use(fakeFetchUser(id));   // ❌ new promise on every render
 *     return <p>{user.name}</p>;
 *   }
 *
 *   render 1: new promise P1 (pending) → suspend
 *   P1 resolves → React retries the render
 *   render 2: new promise P2 (pending) → suspend again … forever.
 *   React 19 also warns: "A component was suspended by an uncached promise.
 *   Creating promises inside a Client Component or hook is not yet supported."
 *
 * THE RIGHT WAY: create the promise ONCE per key, outside render.
 *
 *   createUserCache(fetchUser) returns getUser(id):
 *     - first call for an id: start the request, store the promise in a Map
 *     - later calls: return the SAME promise object
 *   React remembers the result of a promise it has already seen, so on the
 *   retry `use(samePromise)` returns the value synchronously.
 *
 * Code explanation:
 *   - CachedUserCard only describes the success UI. No status checks.
 *   - <Suspense fallback> shows "Loading user…" while it suspends.
 *   - <ErrorBoundary> catches the rejection. `key={id}` resets the boundary
 *     (and the Suspense) when the id changes, so an old error doesn't stick.
 *   - The cache lives outside the component (module level in real apps, or
 *     created once with useState(() => createUserCache()) as in the Demo).
 *     A failed promise STAYS cached (so the retry render sees the same
 *     rejected promise and throws to the boundary); getUser.invalidate(id)
 *     removes it when the user explicitly retries.
 *
 * Dry run (id=1, then a second card with id=1):
 *   card A: getUser(1) → P (new) → use(P) suspends → fallback
 *   card B: getUser(1) → P (same) → suspends on the same promise
 *   P resolves → both retry → use(P) returns Ada → ONE request total
 *
 * WHY it's better: components read data like a synchronous value; loading
 * and error UI are declared once by the parent; requests can start before
 * the component renders (preload by calling getUser(id) on hover).
 */
export function createUserCache(fetchUser = fakeFetchUser) {
  const cache = new Map();
  function getUser(id) {
    if (!cache.has(id)) {
      const promise = fetchUser(id);
      promise.catch(() => {}); // avoid an "unhandled rejection"; use() still sees the error
      cache.set(id, promise);
    }
    return cache.get(id);
  }
  // Do NOT evict a failed promise automatically: React re-renders after the
  // rejection, and an evicted entry would hand use() a NEW pending promise →
  // it suspends again forever and the Error Boundary never shows. Evict
  // explicitly when the user clicks "Retry".
  getUser.invalidate = (id) => cache.delete(id);
  getUser.clear = () => cache.clear();
  return getUser;
}

export function CachedUserCard({ id, getUser }) {
  const user = use(getUser(id)); // same promise object on every call for this id
  return (
    <p>
      {user.name} ({user.role})
    </p>
  );
}

export function UserCardWithBoundaries({ id, getUser }) {
  return (
    <ErrorBoundary key={id}>
      <Suspense fallback={<p>Loading user…</p>}>
        <CachedUserCard id={id} getUser={getUser} />
      </Suspense>
    </ErrorBoundary>
  );
}

/*
 * Part (c): use(Context) can be conditional.
 *
 *   useContext must follow the Rules of Hooks: top level, never after an
 *   early return. `use` is NOT a hook in that sense — React allows it inside
 *   if-blocks and loops. (It still can't be called in event handlers or
 *   try/catch blocks, only during render.)
 *
 *   Below, the badge reads the theme only when it's actually shown. With
 *   useContext you would read it unconditionally at the top.
 */
export const ThemeContext = createContext('light');

export function RoleBadge({ role }) {
  if (!role) return null; // early return BEFORE reading context — fine with use()
  const theme = use(ThemeContext);
  return (
    <span data-testid="badge" data-theme={theme}>
      {role} badge ({theme})
    </span>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Promise created in an EVENT HANDLER and stored in state:
 *      const [userPromise, setUserPromise] = useState(null);
 *      onClick={() => setUserPromise(fetchUser(id))}   → <Child promise={userPromise}/>
 *    + Fetch starts at the click, not after render; the promise is stable
 *      because it lives in state. (Component below.)
 *    - You manage "which promise is current" yourself.
 *
 * B) Server Components (Next.js App Router): an async Server Component starts
 *    `const p = db.getUser(id)` and passes the promise as a prop to a Client
 *    Component, which calls `use(p)`. Streaming fills it in when ready.
 *    + The recommended pattern in React's docs; the server owns the cache.
 *
 * C) TanStack Query `useSuspenseQuery({ queryKey: ['user', id], queryFn })`.
 *    + A real cache: dedupe, stale time, refetch, invalidation.
 *    - A dependency; but in production client apps this is the usual answer.
 *
 * D) useEffect (Approach 1) — still fine for simple, non-Suspense code.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: explain Approach 2 and especially the
 * "uncached promise" trap. Then say: "In a real client app I'd let a library
 * own the cache (useSuspenseQuery) or pass promises from Server Components."
 */
export function LoadOnClick({ fetchUser = fakeFetchUser }) {
  const [userPromise, setUserPromise] = useState(null);
  return (
    <div>
      <button type="button" onClick={() => setUserPromise(fetchUser(2))}>
        Load user 2
      </button>
      {userPromise && (
        <ErrorBoundary>
          <Suspense fallback={<p>Loading user…</p>}>
            <UserFromPromise promise={userPromise} />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}

function UserFromPromise({ promise }) {
  const user = use(promise);
  return <p>Loaded: {user.name}</p>;
}

// For comparison: the hook version must read context unconditionally.
export function RoleBadgeWithUseContext({ role }) {
  const theme = useContext(ThemeContext); // must be above the early return
  if (!role) return null;
  return (
    <span>
      {role} badge ({theme})
    </span>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Is `use` a hook?"
 *    -> It's an API that can only be called during render (component or hook),
 *       but unlike hooks it may be called conditionally and in loops.
 * 2. "Why can't I create the promise inside the component?"
 *    -> Suspending discards the render; the retry would create a new pending
 *       promise. React tracks the result per promise object, so it must be the
 *       same object across retries.
 * 3. "How does React know the promise resolved?"
 *    -> It attaches .then to the promise, and stores status/value on it. On
 *       resolve it schedules a re-render of the suspended tree.
 * 4. "How do you handle errors?" -> An Error Boundary above the component.
 *    Or `promise.catch(() => fallbackValue)` before passing it to use().
 * 5. "Can use() replace useContext everywhere?" -> Yes, use(Context) reads the
 *    same value; prefer it when you need conditional reads.
 * 6. "Can you call use inside try/catch?" -> No; React throws a special
 *    "Suspense Exception" that must not be caught. Use an Error Boundary.
 * 7. "How do you avoid showing the fallback again when the id changes?"
 *    -> Start the change in a transition (startTransition / useTransition):
 *       React keeps the old UI on screen until the new data is ready.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `use(fetch(url).then(r => r.json()))` directly in render → endless suspend.
 * 2. Caching in useMemo: `useMemo(() => fetchUser(id), [id])` — the memo is
 *    thrown away when the component suspends on its FIRST render (nothing
 *    was committed), so it's not a reliable cache.
 * 3. No Suspense boundary above → the whole app (or the nearest boundary far
 *    up) shows the fallback.
 * 4. No Error Boundary → a rejected promise crashes the tree.
 * 5. Evicting a failed promise inside .catch → the retry render gets a new
 *    pending promise and suspends forever (no error UI). Keep it cached and
 *    invalidate it when the user clicks Retry.
 * 6. Wrapping `use` in try/catch.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 03-use-api-with-promises-and-context`.
export default function Demo() {
  const [id, setId] = useState(1);
  const [getUser] = useState(() => createUserCache((userId) => fakeFetchUser(userId, 900)));
  const [theme, setTheme] = useState('light');

  return (
    <div>
      <p>
        User id:{' '}
        {[1, 2, 3, 99].map((n) => (
          <button key={n} type="button" onClick={() => setId(n)} aria-pressed={id === n}>
            {n}
          </button>
        ))}{' '}
        (99 fails; ids you've seen load instantly from the cache)
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: useEffect</h3>
          <EffectUserCard id={id} />
        </section>
        <section>
          <h3>Approach 2: use(cachedPromise)</h3>
          <UserCardWithBoundaries id={id} getUser={getUser} />
        </section>
      </div>
      <h3>Approach 3A: promise started in an event handler</h3>
      <LoadOnClick />
      <h3>Conditional use(Context)</h3>
      <button type="button" onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>
        Toggle theme
      </button>{' '}
      <ThemeContext value={theme}>
        <RoleBadge role="admin" /> <RoleBadge role={null} />
      </ThemeContext>
    </div>
  );
}
