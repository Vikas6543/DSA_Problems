/**
 * ==========================================================================
 * Async JavaScript | Q12: Cancel Requests with AbortController (latest request wins)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A search box calls `search(query)` on every keystroke. Network responses
 *    can arrive OUT OF ORDER: the request for "re" may finish AFTER the one for
 *    "react", and then the UI shows stale results ("race condition").
 *
 *    Build `createSearch(fetchFn)` that returns `search(query)` such that:
 *      - only the LATEST query's result is ever applied ("latest request wins"),
 *      - the previous in-flight request is CANCELLED with AbortController,
 *      - cancelled requests do not show up as errors to the user.
 *
 *    Example (slow 'r', fast 'react'):
 *      search('r')       // takes 60ms
 *      search('react')   // takes 10ms
 *      -> UI shows only results for 'react'; the 'r' request is aborted.
 *
 *    NOTE: Node 24 has AbortController and fetch built in, but we do not hit
 *    the network here — `fakeFetch(url, { signal })` simulates fetch and
 *    respects the signal exactly like the real one (rejects with AbortError).
 *    In the browser you would pass the same `{ signal }` to the real fetch.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: two separate problems:
 *        (1) correctness: never render a stale response,
 *        (2) efficiency: stop work nobody needs (free network/CPU).
 *      AbortController solves both: `controller.abort()` makes the signal
 *      fire 'abort'; fetch rejects with a DOMException named 'AbortError'.
 *      Ask: "Debounce too? Show loading state? What to do with errors?"
 *    - Identifying the expected output: search returns a promise of results,
 *      or `null` when superseded (so callers can ignore it).
 *    - Thinking about a solution: keep the current controller in a closure;
 *      on each call abort the previous one, create a new one, pass its signal.
 *    - Edge cases: abort before the request starts; an AbortError must be
 *      treated as "ignored", not as a failure; real errors must still surface;
 *      empty query (cancel and clear results).
 */

// --------------------------------------------------------------------------
// Fake fetch that respects AbortSignal (same contract as window.fetch)
// --------------------------------------------------------------------------
const LATENCY = { r: 60, re: 40, react: 10, err: 5 };
function fakeFetch(url, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const q = new URL(url, 'http://x').searchParams.get('q');
    const abortError = () =>
      signal.reason ?? new DOMException('This operation was aborted', 'AbortError');
    if (signal?.aborted) return reject(abortError());

    const id = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      if (q === 'err') return reject(new Error('500 Server Error'));
      resolve({ json: async () => [`${q} result 1`, `${q} result 2`] });
    }, LATENCY[q] ?? 20);

    function onAbort() {
      clearTimeout(id); // the "network request" stops
      reject(abortError());
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (no cancellation -> stale results bug)
// ==========================================================================
/*
 * Logic: every call fetches and writes into `ui.results` when done.
 *
 * Dry run (search('r') 60ms, then search('react') 10ms):
 *   | t  | event                 | ui.results            |
 *   |----|-----------------------|-----------------------|
 *   | 0  | start r, start react  | []                    |
 *   | 10 | react done            | react results         |
 *   | 60 | r done (stale!)       | r results  <- BUG     |
 *
 * Time: O(1) per call. Space: all requests stay in flight (wasted work).
 */
function createSearchNaive(fetchFn, ui) {
  return async function search(query) {
    const res = await fetchFn(`/api/search?q=${encodeURIComponent(query)}`);
    ui.results = await res.json();
    return ui.results;
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (AbortController, latest wins)
// ==========================================================================
/*
 * Logic:
 *   - Closure variable `controller` holds the in-flight request's controller.
 *   - On each search: `controller?.abort()` cancels the previous request, then
 *     create a fresh controller and pass `signal` to fetch.
 *   - In catch: if err.name === 'AbortError' return null (ignore quietly);
 *     otherwise rethrow / show error.
 *   - Extra safety: after await, compare `controller === myController`, in case
 *     the fetch implementation does not support abort (belt and braces).
 *
 * Dry run (same as above):
 *   t=0  search('r'): ctrlR, fetch r
 *        search('react'): ctrlR.abort() -> r rejects AbortError -> returns null
 *                         ctrlReact, fetch react
 *   t=10 react done -> ui.results = react results  (correct, final)
 *
 * Time: O(1) per call. Space: O(1) — only one request alive at a time.
 * WHY it works: abort() synchronously dispatches 'abort' on the signal; the
 * fetch listener rejects its promise and frees the connection.
 */
function createSearch(fetchFn, ui) {
  let controller = null;

  return async function search(query) {
    controller?.abort(); // cancel the previous request (no-op if finished)
    if (!query) {
      ui.results = [];
      controller = null;
      return ui.results;
    }
    const myController = new AbortController();
    controller = myController;
    ui.loading = true;

    try {
      const res = await fetchFn(`/api/search?q=${encodeURIComponent(query)}`, {
        signal: myController.signal,
      });
      const data = await res.json();
      if (controller !== myController) return null; // superseded meanwhile
      ui.results = data;
      ui.error = null;
      return data;
    } catch (err) {
      if (err.name === 'AbortError') return null; // expected, not a failure
      ui.error = err.message;
      throw err;
    } finally {
      if (controller === myController) ui.loading = false;
    }
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Request-id / "ignore stale" pattern (no real cancel): increment a counter
 *     per call; apply the response only if its id is the latest.
 *     Pros: works with any promise API (even ones that can't be aborted).
 *     Cons: the stale request still runs to completion (wasted bandwidth).
 *
 * (b) Debounce + abort: wait until the user stops typing for N ms, THEN
 *     search (abort still needed for the in-flight case). Fewer requests.
 *
 * (c) One controller for MANY requests: pass the same signal to several
 *     fetches; one abort() cancels them all (e.g. on page unmount). Also
 *     `AbortSignal.any([a, b])` combines signals, `AbortSignal.timeout(ms)`
 *     makes a timeout signal.
 *
 * React note: in useEffect create a controller, pass its signal to fetch, and
 * call controller.abort() in the cleanup function.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, mention (a) as the fallback for
 * non-abortable APIs, and debounce to cut requests.
 */
function createSearchLatestId(fetchFn, ui) {
  let latestId = 0;
  return async function search(query) {
    const id = ++latestId;
    const res = await fetchFn(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    if (id !== latestId) return null; // a newer search started -> ignore
    ui.results = data;
    return data;
  };
}

function debounceAsync(fn, wait) {
  let timer = null;
  let pendingResolve = null;
  return (...args) =>
    new Promise((resolve, reject) => {
      clearTimeout(timer);
      pendingResolve?.(null); // previous caller gets null (skipped)
      pendingResolve = resolve;
      timer = setTimeout(() => {
        pendingResolve = null;
        fn(...args).then(resolve, reject);
      }, wait);
    });
}

function fetchManyWithOneSignal(fetchFn, queries, signal) {
  return Promise.all(
    queries.map((q) => fetchFn(`/api/search?q=${q}`, { signal }).then((r) => r.json()))
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Can an AbortController be reused?  A: No. Once aborted, its signal stays
 *    aborted forever. Create a new one per request.
 * Q: What does fetch reject with on abort?  A: DOMException name 'AbortError'
 *    (or the custom reason passed to abort(reason)).
 * Q: Does abort stop the server work?  A: It closes the connection; the server
 *    may or may not notice. Client side it frees the request.
 * Q: How to cancel axios?  A: axios supports `{ signal }` too (CancelToken is
 *    deprecated).
 * Q: Make your own async function abortable?  A: Accept `{ signal }`, check
 *    `signal.aborted` at steps, listen to 'abort' to clean up (see fakeFetch).
 * Q: Race condition without abort support?  A: Latest-id pattern (3a).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Showing "Something went wrong" for AbortError — it is expected, ignore it.
 * 2. Reusing one controller for every request (after the first abort all new
 *    requests fail immediately).
 * 3. Forgetting to pass `signal` to fetch — abort() then does nothing.
 * 4. Only debouncing: a slow earlier request can still arrive last.
 * 5. Setting `loading = false` from a cancelled request while the newer one
 *    is still loading.
 * 6. Not removing the 'abort' listener when your custom task finishes (leaks).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const REACT = ['react result 1', 'react result 2'];

  // Naive: stale result overwrites
  const ui1 = { results: [] };
  const naive = createSearchNaive(fakeFetch, ui1);
  await Promise.all([naive('r'), naive('react')]);
  check('naive: stale "r" overwrote "react" (bug)', ui1.results, ['r result 1', 'r result 2']);

  // Optimized: latest wins, earlier aborted
  const ui2 = { results: [], loading: false, error: null };
  const search = createSearch(fakeFetch, ui2);
  const t = Date.now();
  const [a, b, c] = await Promise.all([search('r'), search('re'), search('react')]);
  check('abort: superseded calls return null', [a, b], [null, null]);
  check('abort: latest result returned', c, REACT);
  check('abort: UI shows latest', ui2.results, REACT);
  check('abort: loading false at end', ui2.loading, false);
  check('abort: finished fast (slow ones cancelled)', Date.now() - t < 55, true);

  // Real errors still surface
  const err = await search('err').catch((e) => e.message);
  check('abort: real error surfaces', [err, ui2.error], ['500 Server Error', '500 Server Error']);

  // Empty query clears results and cancels in-flight
  const inflight = search('r');
  const cleared = await search('');
  check('abort: empty query clears', [cleared, await inflight], [[], null]);

  // fakeFetch behaves like fetch on abort
  const ac = new AbortController();
  const p = fakeFetch('/api/search?q=r', { signal: ac.signal });
  ac.abort();
  check('fakeFetch rejects with AbortError', await p.catch((e) => e.name), 'AbortError');
  check('already-aborted signal rejects immediately', await fakeFetch('/x?q=r', { signal: AbortSignal.abort() }).catch((e) => e.name), 'AbortError');
  check('controller stays aborted', ac.signal.aborted, true);

  // Latest-id pattern
  const ui3 = { results: [] };
  const latest = createSearchLatestId(fakeFetch, ui3);
  const r3 = await Promise.all([latest('r'), latest('react')]);
  check('latest-id: stale ignored', [r3[0], ui3.results], [null, REACT]);

  // Debounce + abort
  const ui4 = { results: [] };
  const debounced = debounceAsync(createSearch(fakeFetch, ui4), 15);
  const typed = Promise.all([debounced('r'), debounced('re'), debounced('react')]);
  check('debounce: only last request sent', await typed, [null, null, REACT]);

  // One signal, many requests
  const many = new AbortController();
  const manyP = fetchManyWithOneSignal(fakeFetch, ['r', 're'], many.signal);
  await sleep(5);
  many.abort();
  check('one signal cancels all', await manyP.catch((e) => e.name), 'AbortError');
})();
