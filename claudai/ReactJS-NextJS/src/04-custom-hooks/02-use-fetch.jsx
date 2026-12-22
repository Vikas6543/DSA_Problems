/**
 * ==========================================================================
 * Custom Hooks | Q02: useFetch — data, loading, error, abort and refetch
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write a hook `useFetch(url)` that returns `{ data, loading, error, refetch }`.
 *    It must:
 *      - start loading when the component mounts or when `url` changes;
 *      - cancel the in-flight request when `url` changes or the component
 *        unmounts (so an old response can never overwrite a newer one);
 *      - expose `refetch()` to load the same url again.
 *    Use it in a "user card" that lets you switch between users quickly.
 *
 *    Example (user 1 is slow: 900ms, user 2 is fast: 300ms):
 *      click "User 1", then at once click "User 2"
 *      naive version:  shows User 2 at 300ms, then User 1 at 900ms   (WRONG)
 *      useFetch:       shows User 2 at 300ms and stays on User 2      (RIGHT)
 *
 *    Constraints: no libraries. The "API" here is a fake (`fakeFetch`) that
 *    honours an AbortSignal exactly like the real `fetch` does.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: fetching is a SIDE EFFECT that depends on
 *      `url`, so it belongs in useEffect with `[url]` in the dependency array.
 *      The interesting part is not "how to call fetch", it is the RACE: two
 *      requests in flight, and the slower, older one finishes last.
 *    - Ask the interviewer: keep the old data while refetching (stale-while-
 *      revalidate) or clear it? Cache responses? Should a 404 be an error?
 *      What should happen when url is null (don't fetch yet)?
 *    - Expected output: a hook returning an object; a demo with loading,
 *      error and success states, a refetch button, and fast url switching.
 *    - Solution path: effect + AbortController. The effect's cleanup runs
 *      before the next effect (url changed) and on unmount, so `abort()` in the
 *      cleanup cancels exactly the request that is now out of date.
 *      Group the three related state values in useReducer so they always
 *      change together (never `loading: false` with no data and no error).
 *    - Edge cases: url changes mid-flight, unmount mid-flight, the AbortError
 *      itself must NOT be shown as an error, url = null, a fetcher that throws.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

export const meta = {
  title: 'useFetch — data, loading, error, abort and refetch',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// --------------------------------------------------------------------------
// The fake API. It behaves like fetch(): resolves later, rejects with an
// AbortError when the signal is aborted. Different users have different
// delays so the race condition is easy to see.
// --------------------------------------------------------------------------
const FAKE_USERS = {
  '/api/users/1': { id: 1, name: 'Ada Lovelace', role: 'Engineer' },
  '/api/users/2': { id: 2, name: 'Alan Turing', role: 'Researcher' },
  '/api/users/3': { id: 3, name: 'Grace Hopper', role: 'Admiral' },
};
const FAKE_DELAYS = { '/api/users/1': 900, '/api/users/2': 300 };

function abortError() {
  return new DOMException('The request was aborted', 'AbortError');
}

export function fakeFetch(url, { signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const id = setTimeout(() => {
      if (url in FAKE_USERS) resolve(FAKE_USERS[url]);
      else reject(new Error(`404: ${url} not found`));
    }, FAKE_DELAYS[url] ?? 500);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(id);
        reject(abortError());
      },
      { once: true }
    );
  });
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE (fetch in an effect, no cancel, no error state)
// ==========================================================================
/*
 * Logic: `useEffect(() => { fetcher(url).then(setUser) }, [url])`.
 *
 * What's wrong:
 *   a) RACE CONDITION: nothing cancels the old request. If it resolves after
 *      the new one, its setUser runs last and the screen shows the wrong user.
 *   b) No loading state after the first load: switching users keeps showing
 *      the old user with no hint that a request is running.
 *   c) No error handling: a 404 becomes an unhandled promise rejection.
 *
 * Dry run (user 1 = 900ms, user 2 = 300ms, click 1 then 2 at t=0):
 *   t=0    request A (/users/1) starts; url changes; request B (/users/2) starts
 *   t=300  B resolves -> setUser(Alan)        screen: Alan
 *   t=900  A resolves -> setUser(Ada)         screen: Ada   <- wrong, we asked for 2
 *
 * Time: O(1) work per url change. Space: O(k) requests in flight for k quick changes.
 */
export function NaiveUserCard({ userId, fetcher = fakeFetch }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetcher(`/api/users/${userId}`).then(setUser); // the old request is never cancelled
  }, [userId, fetcher]);

  return <p data-testid="naive-user">{user ? user.name : 'Loading...'}</p>;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED: useFetch with AbortController + useReducer
// ==========================================================================
/*
 * Why approach 1 can be improved: an out-of-date request must not be allowed
 * to set state. The effect cleanup is the exact moment a request becomes out
 * of date (url changed, or unmount), so we abort it there.
 *
 * Logic:
 *   - State lives in a reducer: { data, error, loading }, changed by three
 *     actions: start / success / error. They can't get out of sync.
 *   - The effect depends on [url, reloadKey]. `refetch()` just bumps
 *     reloadKey, which re-runs the same effect. No duplicated fetch code.
 *   - Each run creates an AbortController, passes its signal to the fetcher,
 *     and the cleanup calls controller.abort().
 *   - In .catch, ignore AbortError: cancelling is not a failure.
 *   - The fetcher is kept in a ref so an inline fetcher from the parent does
 *     not re-trigger the effect every render.
 *
 * Code explanation:
 *   dispatch({ type: 'start' })  -> loading: true, error cleared, OLD data kept
 *                                   (the UI can show it dimmed: stale-while-revalidate)
 *   if (controller.signal.aborted) return
 *                                -> extra guard for fetchers that resolve even
 *                                   after abort (e.g. `res.json()` already started).
 *
 * Dry run (same clicks as above):
 *   t=0    effect A: controller A, request A starts
 *          url changes -> cleanup A: abort A -> A rejects with AbortError (ignored)
 *          effect B: controller B, request B starts
 *   t=300  B resolves -> success(Alan)          screen: Alan, and it stays Alan
 *
 * WHY it works: only one controller is ever "live" — the one from the latest
 * effect run. Every older request has been aborted by its own cleanup.
 *
 * Time: O(1) per url change. Space: O(1), one live request.
 */
const initialFetchState = { data: null, error: null, loading: false };

function fetchReducer(state, action) {
  switch (action.type) {
    case 'start':
      return { ...state, loading: true, error: null };
    case 'success':
      return { data: action.data, error: null, loading: false };
    case 'error':
      return { ...state, error: action.error, loading: false };
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

export function useFetch(url, { fetcher = fakeFetch } = {}) {
  const [state, dispatch] = useReducer(fetchReducer, {
    ...initialFetchState,
    loading: Boolean(url), // first render already says "loading" if we will fetch
  });
  const [reloadKey, setReloadKey] = useState(0);

  // Latest fetcher without making it an effect dependency.
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (!url) return undefined; // nothing to fetch yet (e.g. id not chosen)

    const controller = new AbortController();
    dispatch({ type: 'start' });

    Promise.resolve() // so a fetcher that THROWS synchronously still lands in .catch
      .then(() => fetcherRef.current(url, { signal: controller.signal }))
      .then((data) => {
        if (!controller.signal.aborted) dispatch({ type: 'success', data });
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return;
        dispatch({ type: 'error', error });
      });

    return () => controller.abort();
  }, [url, reloadKey]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);

  return { ...state, refetch };
}

export function UserCard({ userId, fetcher }) {
  const url = userId ? `/api/users/${userId}` : null;
  const { data, loading, error, refetch } = useFetch(url, { fetcher });

  return (
    <div data-testid="user-card">
      {loading && <p>Loading...</p>}
      {error && <p role="alert">Error: {error.message}</p>}
      {data && (
        <p style={{ opacity: loading ? 0.5 : 1 }}>
          {data.name} ({data.role})
        </p>
      )}
      <button onClick={refetch} disabled={!url}>
        Refetch
      </button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) `ignore` flag instead of AbortController (the pattern in the React docs):
 *      useEffect(() => {
 *        let ignore = false;
 *        fetcher(url).then((d) => { if (!ignore) setData(d); });
 *        return () => { ignore = true; };
 *      }, [url]);
 *    + Works with ANY promise (even APIs that don't accept a signal).
 *    - The old request still runs to completion and uses bandwidth.
 *    Implemented below as useFetchIgnoreFlag for comparison.
 *
 * B) TanStack Query / SWR: `useQuery({ queryKey: ['user', id], queryFn })`.
 *    + Caching, dedupe, retries, background refetch, devtools.
 *    - A dependency. In real apps this is usually the right answer; in an
 *      interview, write the hook first and then mention it.
 *
 * C) React 19 `use(promise)` with Suspense: the component reads a promise
 *    created (and cached) outside render; Suspense shows the fallback and an
 *    Error Boundary catches failures.
 *    + No loading/error state in the component at all.
 *    - The promise must be cached (creating it in render loops forever).
 *
 * D) Next.js Server Components: `await fetch(url)` directly in the component.
 *    + No client effect, no waterfall from the browser.
 *    - Only for data needed at render time on the server.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say "AbortController in the
 * cleanup fixes the race and cancels the network request", then mention the
 * ignore flag as the fallback, and TanStack Query for production.
 */
export function useFetchIgnoreFlag(url, fetcher = fakeFetch) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let ignore = false;
    fetcher(url).then(
      (d) => {
        if (!ignore) setData(d);
      },
      () => {} // keep the comparison short: errors ignored here
    );
    return () => {
      ignore = true;
    };
  }, [url, fetcher]);
  return data;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Add a cache so going back to user 1 is instant."
 *    -> A module-level Map url -> data. Return the cached data at once (or as
 *       initial data) and still revalidate in the background.
 * 2. "Two components request the same url at the same time. Dedupe it."
 *    -> Cache the PROMISE (not just the data) in the Map while it's in flight.
 * 3. "Retry failed requests 3 times with backoff." -> loop in the effect with
 *    setTimeout delays 2^n * 100ms; check signal.aborted before each retry.
 * 4. "Why not make the effect callback async?" -> useEffect must return a
 *    cleanup function or nothing; an async function returns a Promise.
 *    Define an async function inside the effect and call it.
 * 5. "Why does the effect run twice in development?" -> StrictMode mounts,
 *    unmounts and remounts to prove the cleanup is correct. With abort in the
 *    cleanup, the first request is cancelled and only one completes.
 * 6. "How do you handle HTTP 404/500 with the real fetch?" -> fetch only
 *    rejects on network errors; check `res.ok` and throw yourself.
 * 7. "How would you test it?" -> Fake timers + a fake fetcher; switch url
 *    while the first request is pending and assert the final state.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `useEffect(async () => { ... })` -> React warns; the cleanup is lost.
 * 2. Showing AbortError as an error message after every url change.
 * 3. Missing `url` in the dependency array: the hook never refetches.
 * 4. Putting an inline object/function in the deps (e.g. `options`):
 *      useFetch(url, { headers: {...} })   // new object every render
 *    -> an infinite fetch loop if the deps include it. Use a ref or a
 *       stable/serialised key.
 * 5. Three separate useStates set in the wrong order, giving impossible
 *    states like loading=false, data=null, error=null for a moment.
 * 6. Forgetting `res.ok` with real fetch: a 500 page is parsed as "data".
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 02-use-fetch` (see 02-use-fetch.test.jsx).
export default function Demo() {
  const [userId, setUserId] = useState(1);
  const ids = [1, 2, 3, 404];

  return (
    <div>
      <p>
        User 1 takes 900ms, user 2 takes 300ms. Click "User 1" then quickly "User 2" and
        compare both cards.
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        {ids.map((id) => (
          <button key={id} onClick={() => setUserId(id)} aria-pressed={userId === id}>
            User {id}
          </button>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: naive (race condition)</h3>
          {userId === 404 ? <p>(404 skipped: the naive card has no error handling)</p> : <NaiveUserCard userId={userId} />}
        </section>
        <section>
          <h3>Approach 2: useFetch</h3>
          <UserCard userId={userId} />
        </section>
      </div>
    </div>
  );
}
