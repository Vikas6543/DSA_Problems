/**
 * ==========================================================================
 * Async JavaScript | Q03: Promise Chaining & Error Handling — Predict the Output
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Predict what each promise chain prints / resolves to. Topics:
 *      - `return` vs no `return` inside `.then`
 *      - where `.catch` is placed (before or after a `.then`)
 *      - what `.finally` receives and passes on
 *      - `throw` inside `.then` / returning a rejected promise
 *      - the second argument of `.then(onFulfilled, onRejected)`
 *
 *    Example:
 *      Promise.resolve(1)
 *        .then(x => { x + 1 })          // no return!
 *        .then(x => console.log(x));    // prints: undefined
 *
 *      Promise.reject(new Error('boom'))
 *        .catch(e => 'recovered')
 *        .then(v => console.log(v));    // prints: recovered
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: every `.then/.catch/.finally` returns a NEW
 *      promise. What that new promise becomes depends ONLY on what your handler
 *      does:
 *        handler returns value v        -> new promise FULFILLS with v
 *        handler returns nothing        -> fulfills with undefined
 *        handler returns a promise p    -> new promise FOLLOWS p (waits for it)
 *        handler throws e               -> new promise REJECTS with e
 *        no matching handler            -> value/error passes THROUGH unchanged
 *    - `.catch(fn)` is just `.then(undefined, fn)`. After a catch HANDLES the
 *      error, the chain is back on the "success track".
 *    - `.finally(fn)`: fn gets NO argument; its return value is IGNORED (the
 *      original value/error passes through) — UNLESS fn throws or returns a
 *      rejected promise, which replaces the result.
 *    - Identifying the expected output: an ordered list of logs + final state.
 *    - Thinking about a solution: draw two tracks — "fulfilled" and "rejected".
 *      Walk the chain; each handler moves you to a track.
 *    - Edge cases: then with a non-function argument (ignored, value passes
 *      through), errors thrown inside catch, rejection inside onFulfilled is NOT
 *      caught by the onRejected of the SAME then.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (the naive way people write chains)
// ==========================================================================
/*
 * Naive code: forget `return`, nest promises, catch in the middle.
 * The function below "fetches" a user and then their posts, but because the
 * inner promise is not returned, the outer chain does not wait and receives
 * `undefined`. It also swallows errors with a catch placed too early.
 *
 * Dry run:
 *   | step              | what the chain holds            |
 *   |-------------------|---------------------------------|
 *   | fakeFetch('user') | fulfilled 'user-data'            |
 *   | then (no return)  | fulfilled undefined (immediately)|
 *   | then(result)      | logs undefined                   |
 *
 * Complexity: O(n) handlers for n steps; the bug is correctness, not speed.
 */
const fakeFetch = (what, fail = false) =>
  new Promise((res, rej) =>
    setTimeout(() => (fail ? rej(new Error(`${what} failed`)) : res(`${what}-data`)), 5)
  );

function loadNaive() {
  return fakeFetch('user')
    .then((user) => {
      fakeFetch('posts'); // BUG: not returned -> chain does not wait
    })
    .then((posts) => posts); // undefined
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (correct chaining rules)
// ==========================================================================
/*
 * Rules applied:
 *   1. Always RETURN from `.then` (value or promise).
 *   2. Keep the chain flat; one `.catch` at the end (or where you can truly recover).
 *   3. `.finally` for cleanup (loading flags), not for changing the value.
 *
 * Dry run (posts fails):
 *   fakeFetch('user') -> fulfilled 'user-data'
 *   then -> returns fakeFetch('posts', true) -> chain FOLLOWS it -> rejected
 *   then(combine) is SKIPPED (no onRejected)
 *   catch -> returns { error } -> chain fulfilled again
 *   finally -> sets loading=false, value passes through
 *
 * Time: O(n) handlers. Space: O(n) promise objects.
 */
function loadCorrect(failPosts = false) {
  const state = { loading: true };
  return fakeFetch('user')
    .then((user) => fakeFetch('posts', failPosts).then((posts) => ({ user, posts })))
    .catch((err) => ({ error: err.message }))
    .finally(() => {
      state.loading = false; // cleanup only; return value ignored
    })
    .then((result) => ({ ...result, loading: state.loading }));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (the output questions themselves)
// ==========================================================================
/*
 * Each case returns a promise of the log array. Read the comment, predict, then
 * look at the test output.
 */
const cases = [];
const addCase = (name, expected, fn) => cases.push({ name, expected, fn });

// C1 — return vs no return
addCase('C1 no return gives undefined', ['undefined', 2], (log) =>
  Promise.resolve(1)
    .then((x) => {
      x + 1; // no return!
    })
    .then((x) => log(String(x)))
    .then(() => Promise.resolve(1).then((x) => x + 1).then((x) => log(x)))
);

// C2 — a value passes through .then that has no handler for it
addCase('C2 non-function then is ignored', [1], (log) =>
  Promise.resolve(1)
    .then(2) // not a function -> ignored, value passes through
    .then(Promise.resolve(3)) // not a function either!
    .then((v) => log(v))
);

// C3 — throw inside then jumps to the next catch, skipping thens in between
addCase('C3 throw skips to catch', ['then1', 'catch: oops', 'after catch'], (log) =>
  Promise.resolve()
    .then(() => {
      log('then1');
      throw new Error('oops');
    })
    .then(() => log('then2 (skipped)'))
    .catch((e) => log('catch: ' + e.message))
    .then(() => log('after catch')) // catch recovered -> success track
);

// C4 — catch placement: catch BEFORE then vs AFTER then
addCase('C4 catch before then', ['catch A', 'then after catch: undefined'], (log) =>
  Promise.reject(new Error('A'))
    .catch((e) => {
      log('catch ' + e.message);
      // no return -> the chain continues FULFILLED with undefined
    })
    .then((v) => log('then after catch: ' + v))
);
addCase('C4b catch after then', ['catch A'], (log) =>
  Promise.reject(new Error('A'))
    .then(() => log('then (skipped)'))
    .catch((e) => log('catch ' + e.message))
);

// C5 — onRejected of the SAME then does NOT catch errors from its onFulfilled
addCase('C5 then(ok, fail) vs catch', ['ok threw', 'outer catch: from ok'], (log) =>
  Promise.resolve()
    .then(
      () => {
        log('ok threw');
        throw new Error('from ok');
      },
      () => log('fail handler (NOT called)')
    )
    .catch((e) => log('outer catch: ' + e.message))
);

// C6 — finally: no argument, return value ignored, value passes through
addCase('C6 finally passes value through', ['finally arg: undefined', 'value: 42'], (log) =>
  Promise.resolve(42)
    .finally((arg) => {
      log('finally arg: ' + arg);
      return 'ignored';
    })
    .then((v) => log('value: ' + v))
);

// C7 — finally passes ERRORS through too, unless it throws itself
addCase('C7 finally keeps or replaces error', ['caught: original', 'caught: from finally'], (log) =>
  Promise.reject(new Error('original'))
    .finally(() => {})
    .catch((e) => log('caught: ' + e.message))
    .then(() =>
      Promise.reject(new Error('original'))
        .finally(() => {
          throw new Error('from finally');
        })
        .catch((e) => log('caught: ' + e.message))
    )
);

// C8 — throwing inside catch: goes to the NEXT catch
addCase('C8 throw inside catch', ['c1: first', 'c2: second'], (log) =>
  Promise.reject(new Error('first'))
    .catch((e) => {
      log('c1: ' + e.message);
      throw new Error('second');
    })
    .then(() => log('skipped'))
    .catch((e) => log('c2: ' + e.message))
);

// C9 — returning an Error is NOT throwing it (fulfills with an Error object!)
addCase('C9 return new Error fulfills', ['then got Error: not thrown'], (log) =>
  Promise.resolve()
    .then(() => new Error('not thrown'))
    .then((v) => log('then got Error: ' + v.message))
    .catch(() => log('catch (NOT called)'))
);

// C10 — resolve called many times: only the first one counts
addCase('C10 settle once', ['first'], (log) =>
  new Promise((resolve, reject) => {
    resolve('first');
    resolve('second'); // ignored
    reject(new Error('third')); // ignored
  }).then(log, (e) => log('rejected ' + e.message))
);

// C11 — throw inside an async callback (setTimeout) in a promise executor is NOT
// turned into a rejection. Only synchronous throws in the executor are.
addCase('C11 sync throw in executor rejects', ['rejected: sync'], (log) =>
  new Promise(() => {
    throw new Error('sync');
  }).catch((e) => log('rejected: ' + e.message))
);

// C12 — returning a promise from then waits for it (timing order)
addCase('C12 returned promise is awaited', ['slow done', 'next then: slow'], (log) =>
  Promise.resolve()
    .then(() => new Promise((r) => setTimeout(() => { log('slow done'); r('slow'); }, 10)))
    .then((v) => log('next then: ' + v))
);

/*
 * WHICH ONE TO USE IN AN INTERVIEW: answer with the "two tracks" rule —
 * return = fulfilled track, throw = rejected track, no handler = pass through.
 * In real code prefer async/await + try/catch, but you MUST still understand
 * chains because libraries (fetch, axios) return promises.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Difference between .then(ok, fail) and .then(ok).catch(fail)?
 *    A: The second also catches errors thrown INSIDE ok (C5).
 * Q: What happens to an unhandled rejection?  A: Browser logs
 *    "Uncaught (in promise)"; Node >= 15 crashes the process by default
 *    ('unhandledRejection'). Always end chains with catch.
 * Q: What does .finally return?  A: A promise that settles like the original,
 *    unless finally's callback throws/rejects (C7).
 * Q: How do you keep a value from step 1 to step 3?  A: Nest one level and
 *    combine (`.then(u => getPosts(u).then(p => ({u, p})))`), use a variable
 *    in outer scope, or switch to async/await.
 * Q: Is `.catch` at the end enough for errors in `setTimeout` inside a then?
 *    A: No — that throw happens on a different call stack; it is not part of
 *    the chain unless you wrap the timer in a promise.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting `return` in `.then` (C1, loadNaive).
 * 2. `.then(Promise.resolve(3))` — passing a promise instead of a function (C2).
 * 3. Expecting the second arg of then to catch errors from the first (C5).
 * 4. `return new Error()` instead of `throw` (C9).
 * 5. Putting catch in the middle and being surprised the chain continues with
 *    undefined (C4).
 * 6. Using finally to transform the result (its return value is ignored, C6).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}

(async () => {
  check('naive load gets undefined', await loadNaive(), undefined);
  check('correct load success', await loadCorrect(false), {
    user: 'user-data',
    posts: 'posts-data',
    loading: false,
  });
  check('correct load with failure', await loadCorrect(true), {
    error: 'posts failed',
    loading: false,
  });

  for (const c of cases) {
    const out = [];
    await c.fn((x) => out.push(x));
    check(c.name, out, c.expected);
  }
})();
