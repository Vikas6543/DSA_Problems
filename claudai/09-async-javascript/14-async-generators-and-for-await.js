/**
 * ==========================================================================
 * Async JavaScript | Q14: Async Generators and for await...of
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    An API returns users in PAGES:
 *
 *      GET /users?page=1  ->  { data: [u1, u2, u3], nextPage: 2 }
 *      GET /users?page=2  ->  { data: [u4, u5, u6], nextPage: 3 }
 *      GET /users?page=3  ->  { data: [u7],         nextPage: null }
 *
 *    Write `fetchAllUsers()` so callers can simply do:
 *
 *      for await (const user of fetchAllUsers()) {
 *        console.log(user.name);
 *        if (user.id === 5) break;   // should STOP fetching more pages
 *      }
 *
 *    Requirements:
 *      - pages are fetched LAZILY (page 2 is requested only when the
 *        consumer needs an item from it),
 *      - `break` stops further requests (no wasted network calls),
 *      - errors from fetch propagate into the consumer's try/catch.
 *    We use a FAKE fetch (setTimeout-based) so the file runs in Node.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: we need a stream of values that ARRIVE
 *      OVER TIME. Arrays are all-at-once; promises are one-value; an async
 *      iterator is "many values, each awaited".
 *        sync generator  function*        -> yields values
 *        async generator async function*  -> can `await` inside AND `yield`;
 *                                           .next() returns a PROMISE of
 *                                           { value, done }
 *        for await...of                    -> calls .next(), awaits it,
 *                                           repeats until done; calls
 *                                           .return() on break/throw.
 *      Ask: "Should it yield pages or individual items? Is there a page
 *      limit? Retry on failure? Should we prefetch the next page?"
 *    - Identifying the expected output: an async iterable of user objects.
 *    - Thinking about a solution: naive = loop over all pages, collect
 *      everything into an array, return it (simple but eager). Better = an
 *      async generator that fetches one page, yields its items one by one,
 *      then moves to the next page.
 *    - Edge cases to consider: empty first page, last page detection,
 *      consumer breaks early, fetch throws mid-way, cleanup in `finally`,
 *      calling the generator twice (each call = fresh iterator), sync
 *      iterables of promises with for await.
 */

// ---------------------------------------------------------------------------
// Fake paginated API (shared by all approaches)
// ---------------------------------------------------------------------------
const ALL_USERS = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, name: `User${i + 1}` }));
const PAGE_SIZE = 3;

function createFakeApi({ failOnPage = null, latency = 5 } = {}) {
  const log = []; // which pages were requested (to prove laziness)
  function fakeFetch(page) {
    log.push(page);
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (page === failOnPage) return reject(new Error(`Network error on page ${page}`));
        const start = (page - 1) * PAGE_SIZE;
        const data = ALL_USERS.slice(start, start + PAGE_SIZE);
        const nextPage = start + PAGE_SIZE < ALL_USERS.length ? page + 1 : null;
        resolve({ data, nextPage });
      }, latency);
    });
  }
  return { fakeFetch, log };
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (fetch every page eagerly into an array)
// ==========================================================================
/*
 * Logic: while there is a next page, await it and push its items.
 * Return the full array at the end.
 *
 * Dry run:
 *   page=1 -> push u1..u3, next=2
 *   page=2 -> push u4..u6, next=3
 *   page=3 -> push u7,     next=null -> stop, return 7 users
 *
 * Problems:
 *   - The caller waits for ALL pages before seeing the first user.
 *   - If the caller only needed the first 5 users, page 3 was wasted.
 *   - Memory: everything is held at once (bad for 1M rows).
 *
 * Time: O(P) requests (P = number of pages) + O(N) items, ALWAYS.
 * Space: O(N) — all items in memory.
 */
async function fetchAllUsersEager(fetchPage) {
  const users = [];
  let page = 1;
  while (page !== null) {
    const { data, nextPage } = await fetchPage(page);
    users.push(...data);
    page = nextPage;
  }
  return users;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (async generator, lazy, cancellable)
// ==========================================================================
/*
 * Logic:
 *   async function* fetchAllUsers(fetchPage) {
 *     let page = 1;
 *     while (page !== null) {
 *       const { data, nextPage } = await fetchPage(page);   // await...
 *       yield* data;                                        // ...then yield items
 *       page = nextPage;
 *     }
 *   }
 *
 * HOW IT RUNS INTERNALLY:
 *   - Calling fetchAllUsers() runs NOTHING yet; it returns an async
 *     generator object (it has next/return/throw and [Symbol.asyncIterator]).
 *   - for await calls it.next() -> the body runs until the first `yield`,
 *     the promise from next() resolves with { value: u1, done: false }.
 *   - The body is PAUSED at the yield. Nothing else is fetched until the
 *     consumer asks for the next item. That's laziness.
 *   - On `break`, for await calls it.return() -> the generator resumes as if
 *     `return` happened at the paused yield -> `finally` blocks run -> no
 *     more fetches.
 *   - If fetchPage rejects, the `await` throws inside the generator; it's
 *     not caught there, so next() rejects and for await re-throws in the
 *     consumer (catchable with try/catch).
 *   - `yield* data` delegates to the array (yields each element). In an
 *     async generator, yield* also works with async iterables.
 *
 * Dry run with `break` at id 5:
 *   | consumer asks | generator does                    | pages fetched |
 *   |---------------|-----------------------------------|---------------|
 *   | next()        | fetch p1, yield u1                | [1]           |
 *   | next() x2     | yield u2, u3                      | [1]           |
 *   | next()        | fetch p2, yield u4                | [1,2]         |
 *   | next()        | yield u5 -> consumer breaks       | [1,2]         |
 *   | return()      | finally runs, page 3 NEVER fetched| [1,2]         |
 *
 * Time: O(pages actually needed) requests; O(1) work per yielded item.
 * Space: O(PAGE_SIZE) — only the current page is in memory.
 */
async function* fetchAllUsers(fetchPage, hooks = {}) {
  let page = 1;
  try {
    while (page !== null) {
      const { data, nextPage } = await fetchPage(page);
      yield* data;
      page = nextPage;
    }
  } finally {
    // runs on normal completion, on break (return()) and on errors
    if (hooks.onCleanup) hooks.onCleanup();
  }
}

// Pages instead of items (sometimes the consumer wants to batch-process).
async function* fetchPages(fetchPage) {
  let page = 1;
  while (page !== null) {
    const result = await fetchPage(page);
    yield result.data;
    page = result.nextPage;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Hand-written async iterator (what the generator compiles to, roughly).
 *     An object with [Symbol.asyncIterator]() returning { next, return }.
 *     Pros: shows you understand the protocol. Cons: lots of state-machine
 *     code; easy to get wrong (concurrent next() calls, buffering).
 */
function fetchAllUsersManual(fetchPage) {
  return {
    [Symbol.asyncIterator]() {
      let buffer = [];
      let page = 1;
      let finished = false;
      return {
        async next() {
          while (buffer.length === 0 && page !== null && !finished) {
            const { data, nextPage } = await fetchPage(page);
            buffer = data.slice();
            page = nextPage;
          }
          if (buffer.length === 0 || finished) {
            finished = true;
            return { value: undefined, done: true };
          }
          return { value: buffer.shift(), done: false };
        },
        async return() {
          finished = true; // called by for await on break
          buffer = [];
          return { value: undefined, done: true };
        },
      };
    },
  };
}

/*
 * (b) Composable async-iterator helpers (like array map/filter/take, but
 *     lazy and async). Each is itself an async generator.
 *     Pros: build pipelines: take(filter(fetchAllUsers(), ...), 2).
 */
async function* mapAsync(iterable, fn) {
  for await (const item of iterable) yield fn(item);
}
async function* filterAsync(iterable, predicate) {
  for await (const item of iterable) if (await predicate(item)) yield item;
}
async function* take(iterable, n) {
  if (n <= 0) return;
  let count = 0;
  for await (const item of iterable) {
    yield item;
    if (++count >= n) return; // return -> closes the SOURCE iterator too
  }
}
async function toArray(iterable) {
  const out = [];
  for await (const item of iterable) out.push(item);
  return out;
}

/*
 * (c) Prefetching: start fetching page k+1 while the consumer processes
 *     page k. Faster when the consumer is slow; costs one possibly-wasted
 *     request on break.
 */
async function* fetchAllUsersPrefetch(fetchPage) {
  let pending = fetchPage(1);
  while (pending) {
    const { data, nextPage } = await pending;
    pending = nextPage !== null ? fetchPage(nextPage) : null; // start next now
    yield* data;
  }
}

/*
 * (d) for await over a SYNC iterable of promises: for await awaits each
 *     element. Different from Promise.all: items are handled in order as
 *     each one resolves, not all at once (but all were already started).
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   The async generator (approach 2). Explain: lazy, one page in memory,
 *   break stops fetching via return(), errors flow into the consumer's
 *   try/catch, finally for cleanup. Mention the manual protocol only if
 *   they ask "how does it work under the hood".
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Difference between for...of with await inside, and for await...of?
 *     for (const p of promises) { await p } is fine for arrays of promises;
 *     for await is REQUIRED for async iterables (they don't have
 *     Symbol.iterator, only Symbol.asyncIterator).
 * Q2. What does for await do on break? Calls iterator.return(), which runs
 *     the generator's finally blocks (close DB cursors, abort requests).
 * Q3. Can you use for await at the top level? In ES modules, yes (top-level
 *     await). In CommonJS, wrap it in an async function.
 * Q4. Real-world async iterables? Node streams (for await (const chunk of
 *     fs.createReadStream(...))), fetch response.body readers, readline
 *     interfaces, events.on(emitter, 'data'), DB cursors.
 * Q5. How to add a retry per page? Wrap fetchPage with a retry helper
 *     (see Q09 retry with backoff) — the generator doesn't change.
 * Q6. Is it parallel? No — strictly sequential (that's the point for
 *     cursor-based APIs). Use prefetching or a concurrency pool for speed.
 * Q7. Array.fromAsync(asyncIterable)? ES2024 built-in equivalent of our
 *     toArray (available in Node 22+).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using plain for...of on an async generator:
 *      for (const u of fetchAllUsers()) {}  // TypeError: not iterable
 * 2. Forgetting `await` in front of fetchPage(...) inside the generator ->
 *    destructuring a Promise gives data = undefined.
 * 3. Collecting everything into an array "to be safe" -> loses laziness
 *    and cancellation (approach 1).
 * 4. Writing `yield data` when you meant `yield* data` -> consumer gets
 *    whole arrays instead of items.
 * 5. Putting cleanup after the loop instead of in `finally` -> it never
 *    runs when the consumer breaks early or an error is thrown.
 * 6. Reusing one generator object twice: the second for await sees
 *    nothing (it's already done). Call the function again for a new one.
 * 7. Calling .next() several times without awaiting in a hand-written
 *    iterator -> race conditions (async generators queue them for you).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}
const ids = (users) => users.map((u) => u.id);

async function runTests() {
  // Approach 1: eager
  {
    const api = createFakeApi();
    const users = await fetchAllUsersEager(api.fakeFetch);
    check('eager: all users', ids(users), [1, 2, 3, 4, 5, 6, 7]);
    check('eager: always fetches every page', api.log, [1, 2, 3]);
  }

  // Approach 2: async generator — full iteration
  {
    const api = createFakeApi();
    let cleaned = 0;
    const seen = [];
    for await (const user of fetchAllUsers(api.fakeFetch, { onCleanup: () => cleaned++ })) {
      seen.push(user.id);
    }
    check('generator: all users in order', seen, [1, 2, 3, 4, 5, 6, 7]);
    check('generator: pages fetched', api.log, [1, 2, 3]);
    check('generator: finally ran once', cleaned, 1);
  }

  // Laziness + break
  {
    const api = createFakeApi();
    let cleaned = 0;
    const seen = [];
    for await (const user of fetchAllUsers(api.fakeFetch, { onCleanup: () => cleaned++ })) {
      seen.push(user.id);
      if (user.id === 5) break;
    }
    check('break: stops at id 5', seen, [1, 2, 3, 4, 5]);
    check('break: page 3 never requested', api.log, [1, 2]);
    check('break: finally ran (return() was called)', cleaned, 1);
  }

  // Nothing runs until iteration starts
  {
    const api = createFakeApi();
    const gen = fetchAllUsers(api.fakeFetch);
    check('lazy: creating the generator fetches nothing', api.log, []);
    const first = await gen.next();
    check('lazy: first next() fetches page 1 only', [first, api.log], [{ value: { id: 1, name: 'User1' }, done: false }, [1]]);
    await gen.return();
    check('after return(), done', await gen.next(), { done: true });
  }

  // Error propagation
  {
    const api = createFakeApi({ failOnPage: 2 });
    let cleaned = 0;
    const seen = [];
    let caught = '';
    try {
      for await (const user of fetchAllUsers(api.fakeFetch, { onCleanup: () => cleaned++ })) seen.push(user.id);
    } catch (e) {
      caught = e.message;
    }
    check('error: items before failure delivered', seen, [1, 2, 3]);
    check('error: consumer try/catch receives it', caught, 'Network error on page 2');
    check('error: finally still ran', cleaned, 1);
  }

  // Pages
  {
    const api = createFakeApi();
    const pages = await toArray(fetchPages(api.fakeFetch));
    check('fetchPages yields arrays', pages.map(ids), [[1, 2, 3], [4, 5, 6], [7]]);
  }

  // Manual iterator
  {
    const api = createFakeApi();
    check('manual iterator: all', ids(await toArray(fetchAllUsersManual(api.fakeFetch))), [1, 2, 3, 4, 5, 6, 7]);
    const api2 = createFakeApi();
    const seen = [];
    for await (const u of fetchAllUsersManual(api2.fakeFetch)) {
      seen.push(u.id);
      if (u.id === 2) break;
    }
    check('manual iterator: break is lazy', [seen, api2.log], [[1, 2], [1]]);
  }

  // Helpers pipeline
  {
    const api = createFakeApi();
    const evensUpper = take(
      mapAsync(filterAsync(fetchAllUsers(api.fakeFetch), (u) => u.id % 2 === 0), (u) => u.name.toUpperCase()),
      2
    );
    check('pipeline filter -> map -> take', await toArray(evensUpper), ['USER2', 'USER4']);
    check('pipeline: take(2) stopped the source early', api.log, [1, 2]);
    check('take(0) yields nothing', await toArray(take(fetchAllUsers(createFakeApi().fakeFetch), 0)), []);
  }

  // Prefetch
  {
    const api = createFakeApi();
    const seen = [];
    for await (const u of fetchAllUsersPrefetch(api.fakeFetch)) {
      seen.push(u.id);
      if (u.id === 1) break;
    }
    check('prefetch: page 2 requested while consuming page 1', [seen, api.log], [[1], [1, 2]]);
    await new Promise((r) => setTimeout(r, 15)); // let the wasted request settle
  }

  // for await over a sync iterable of promises
  {
    const delayed = (v, ms) => new Promise((r) => setTimeout(() => r(v), ms));
    const out = [];
    for await (const v of [delayed('a', 10), 'b', delayed('c', 1)]) out.push(v);
    check('for await over array of promises keeps order', out, ['a', 'b', 'c']);
  }

  // Generator objects are single-use
  {
    const gen = fetchAllUsers(createFakeApi().fakeFetch);
    const firstRun = await toArray(gen);
    const secondRun = await toArray(gen);
    check('single-use generator', [firstRun.length, secondRun.length], [7, 0]);
  }

  // Plain for...of on an async generator is a TypeError
  {
    let err = '';
    try {
      for (const u of fetchAllUsers(createFakeApi().fakeFetch)) void u;
    } catch (e) {
      err = e.constructor.name;
    }
    check('for...of on async iterable throws', err, 'TypeError');
  }

  if (typeof Array.fromAsync === 'function') {
    check('Array.fromAsync equivalent', ids(await Array.fromAsync(fetchAllUsers(createFakeApi().fakeFetch))), [1, 2, 3, 4, 5, 6, 7]);
  }
}

runTests().catch((e) => console.log('FAIL - unexpected error', e));
