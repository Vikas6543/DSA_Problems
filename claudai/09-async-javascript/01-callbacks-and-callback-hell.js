/**
 * ==========================================================================
 * Async JavaScript | Q01: Callbacks and Callback Hell (refactor to Promises & async/await)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You are given three callback-based (Node style: `cb(err, result)`) async
 *    functions that must run one after another, because each step needs the
 *    result of the previous step:
 *
 *      getUser(userId, cb)          -> { id, name }
 *      getOrders(user, cb)          -> [ { id, total }, ... ]
 *      getOrderDetails(order, cb)   -> { orderId, items: [...] }
 *
 *    Task: write `loadFirstOrderDetails(userId)` three ways:
 *      (a) nested callbacks ("callback hell"),
 *      (b) a Promise chain,
 *      (c) async/await,
 *    and handle errors correctly in each version.
 *
 *    Examples:
 *      loadFirstOrderDetails(1)  -> { orderId: 101, items: ['Keyboard', 'Mouse'] }
 *      loadFirstOrderDetails(99) -> error "User 99 not found"
 *      loadFirstOrderDetails(2)  -> error "User 2 has no orders"
 *
 *    Constraints: no libraries; steps must stay sequential (step 2 needs step 1).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a "callback" is just a function you pass to
 *      another function so it can call you back later. "Callback hell" (pyramid of
 *      doom) is what happens when async step N+1 lives INSIDE the callback of step N.
 *      Ask: "Are callbacks Node-style (err first)? Should errors stop the chain?
 *      Can I wrap the old APIs, or must I change them?"
 *    - Identifying the expected output: callback version -> calls `done(err, data)`;
 *      promise/async versions -> return a Promise that resolves to the details
 *      object or rejects with an Error.
 *    - Thinking about a solution: first write the nested version (it works but is
 *      hard to read, errors must be checked at EVERY level). Then "promisify" each
 *      step so it returns a Promise. A Promise chain flattens the pyramid; async/await
 *      makes it read like synchronous code with a single try/catch.
 *    - Edge cases to consider: error at step 1, 2 or 3; empty orders list; a
 *      callback being called twice (bad library); synchronous throw inside a callback
 *      (NOT caught by an outer try/catch!).
 */

// --------------------------------------------------------------------------
// Fake "database" + callback-style APIs (simulate network with short timers)
// --------------------------------------------------------------------------
const USERS = { 1: { id: 1, name: 'Asha' }, 2: { id: 2, name: 'Ravi' } };
const ORDERS = { 1: [{ id: 101, total: 2500 }, { id: 102, total: 900 }], 2: [] };
const DETAILS = { 101: ['Keyboard', 'Mouse'], 102: ['Monitor'] };

function getUser(userId, cb) {
  setTimeout(() => {
    const user = USERS[userId];
    if (!user) return cb(new Error(`User ${userId} not found`));
    cb(null, user);
  }, 5);
}

function getOrders(user, cb) {
  setTimeout(() => cb(null, ORDERS[user.id] || []), 5);
}

function getOrderDetails(order, cb) {
  setTimeout(() => cb(null, { orderId: order.id, items: DETAILS[order.id] }), 5);
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (nested callbacks = callback hell)
// ==========================================================================
/*
 * Logic: call getUser; inside its callback call getOrders; inside that callback
 * call getOrderDetails; inside that callback finally call `done`.
 *
 * Code explanation:
 *   - Every level must do `if (err) return done(err)`. Forget ONE check and the
 *     error is silently swallowed or the next step crashes on `undefined`.
 *   - The code drifts to the right -> the "pyramid of doom".
 *
 * Problems with callback hell (say these in the interview):
 *   1. Readability: logic is nested, hard to follow.
 *   2. Error handling repeated at every level; try/catch does NOT work across
 *      async boundaries (the callback runs later, on a new call stack).
 *   3. Inversion of control: you hand your continuation to someone else's code.
 *      It might call it twice, never, or synchronously.
 *   4. Hard to compose: running things in parallel or adding a timeout is painful.
 *
 * Dry run (userId = 1):
 *   | time  | what happens                               |
 *   |-------|--------------------------------------------|
 *   | 0ms   | getUser(1) scheduled                       |
 *   | ~5ms  | cb(null, Asha) -> getOrders(Asha) scheduled |
 *   | ~10ms | cb(null, [101,102]) -> getOrderDetails(101) |
 *   | ~15ms | cb(null, details) -> done(null, details)    |
 *
 * Time complexity: O(k) for k sequential steps (each step waits for the previous).
 * Space complexity: O(k) closures kept alive until the chain finishes.
 */
function loadFirstOrderDetailsCallbacks(userId, done) {
  getUser(userId, (err, user) => {
    if (err) return done(err);
    getOrders(user, (err2, orders) => {
      if (err2) return done(err2);
      if (orders.length === 0) return done(new Error(`User ${userId} has no orders`));
      getOrderDetails(orders[0], (err3, details) => {
        if (err3) return done(err3);
        done(null, details);
      });
    });
  });
}

// Small improvement while still using callbacks: NAMED functions flatten the
// pyramid (no nesting), but error checks are still repeated.
function loadFirstOrderDetailsNamedCallbacks(userId, done) {
  getUser(userId, onUser);

  function onUser(err, user) {
    if (err) return done(err);
    getOrders(user, onOrders);
  }
  function onOrders(err, orders) {
    if (err) return done(err);
    if (orders.length === 0) return done(new Error(`User ${userId} has no orders`));
    getOrderDetails(orders[0], onDetails);
  }
  function onDetails(err, details) {
    if (err) return done(err);
    done(null, details);
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Promises + async/await)
// ==========================================================================
/*
 * Step 1: "promisify" each callback API — wrap it in `new Promise` and map
 *   cb(err)        -> reject(err)
 *   cb(null, data) -> resolve(data)
 *
 * Step 2a: Promise chain. Each `.then` RETURNS the next promise, so the chain
 *   waits for it. One `.catch` at the end handles an error from ANY step,
 *   because a rejection skips all following `.then` handlers.
 *
 * Step 2b: async/await. `await` pauses the async function (not the thread!)
 *   until the promise settles. A rejected promise makes `await` THROW, so a
 *   normal try/catch works again. Under the hood, after each await the rest of
 *   the function is scheduled as a microtask when the promise settles.
 *
 * Why it is better: flat code, a single error path, promises can only settle
 * ONCE (fixes "callback called twice"), and they compose (Promise.all, race...).
 *
 * Dry run (userId = 99): getUserP rejects -> `await` throws -> no more steps run
 *   -> the async function's promise rejects with "User 99 not found".
 *
 * Time: same O(k) steps; we did not make it faster, we made it correct & readable.
 * Space: O(1) extra per step (one promise object each).
 */
const getUserP = (id) =>
  new Promise((resolve, reject) => getUser(id, (err, u) => (err ? reject(err) : resolve(u))));
const getOrdersP = (user) =>
  new Promise((resolve, reject) => getOrders(user, (err, o) => (err ? reject(err) : resolve(o))));
const getOrderDetailsP = (order) =>
  new Promise((resolve, reject) =>
    getOrderDetails(order, (err, d) => (err ? reject(err) : resolve(d)))
  );

// 2a. Promise chain
function loadFirstOrderDetailsPromise(userId) {
  return getUserP(userId)
    .then((user) => getOrdersP(user)) // RETURN the promise -> chain waits
    .then((orders) => {
      if (orders.length === 0) throw new Error(`User ${userId} has no orders`);
      return getOrderDetailsP(orders[0]);
    });
  // no .catch here: we let the caller decide. Errors propagate to the caller.
}

// 2b. async/await (what you should write in an interview)
async function loadFirstOrderDetailsAsync(userId) {
  const user = await getUserP(userId);
  const orders = await getOrdersP(user);
  if (orders.length === 0) throw new Error(`User ${userId} has no orders`);
  return getOrderDetailsP(orders[0]); // returning a promise from async is fine
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Generic promisify helper (Node has util.promisify built in):
 *       const promisify = fn => (...args) => new Promise((res, rej) =>
 *         fn(...args, (err, data) => err ? rej(err) : res(data)));
 *     Pros: write once, wrap every API. Cons: assumes err-first callbacks.
 *
 * (b) async/await with a local try/catch to convert errors to a fallback value.
 *     Pros: caller always gets a value. Cons: hides errors if overused.
 *
 * (c) A tiny "waterfall" runner (like async.waterfall) — keeps callbacks but
 *     removes nesting. Pros: no promises needed. Cons: still callback-based,
 *     extra abstraction.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: async/await on top of promisified functions.
 * Mention the callback version first to show you understand the problem, then
 * refactor. Mention named functions as the "cheap" fix in legacy code.
 */
const promisify =
  (fn) =>
  (...args) =>
    new Promise((resolve, reject) =>
      fn(...args, (err, data) => (err ? reject(err) : resolve(data)))
    );

async function loadFirstOrderDetailsWithFallback(userId) {
  try {
    return await loadFirstOrderDetailsAsync(userId); // `return await` so catch works
  } catch (e) {
    return { orderId: null, items: [], error: e.message };
  }
}

function waterfall(tasks, done) {
  let i = 0;
  function next(err, ...results) {
    if (err || i === tasks.length) return done(err, ...results);
    const task = tasks[i++];
    task(...results, next);
  }
  next(null);
}

function loadFirstOrderDetailsWaterfall(userId, done) {
  waterfall(
    [
      (cb) => getUser(userId, cb),
      (user, cb) => getOrders(user, cb),
      (orders, cb) =>
        orders.length ? getOrderDetails(orders[0], cb) : cb(new Error(`User ${userId} has no orders`)),
    ],
    done
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why can't try/catch catch an error thrown inside a setTimeout callback?
 *    A: The callback runs later on a fresh call stack; the try block already
 *       finished. Use err-first callbacks, or promises (`await` rethrows).
 * Q: What is "inversion of control"?
 *    A: You give your continuation to third-party code and trust it to call it
 *       exactly once. Promises fix this: they settle only once and you attach
 *       handlers yourself.
 * Q: How would you load details for ALL orders in parallel?
 *    A: `await Promise.all(orders.map(getOrderDetailsP))`.
 * Q: Is a callback always async?
 *    A: No. `[1,2].map(cb)` calls cb synchronously. Mixing sync & async calls in
 *       one API ("Zalgo") is a bug source; promises are ALWAYS async.
 * Q: What does `async` return if you `return 5`?  A: Promise resolved with 5.
 * Q: Does `await` block the main thread?  A: No, only the current async function
 *    pauses; the event loop keeps running other work.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting `return` before the error callback:
 *      if (err) done(err);   // continues running and calls done twice!
 * 2. Forgetting to RETURN the promise inside `.then`:
 *      .then(user => { getOrdersP(user) })  // next .then gets undefined
 * 3. Nesting .then inside .then (promise hell) instead of returning & chaining.
 * 4. Wrapping async code in try/catch with callbacks and expecting it to catch.
 * 5. Forgetting `await` -> you get a Promise object, not the data.
 * 6. `return promise` inside try in an async fn without `await` -> the catch
 *    block will NOT catch its rejection. Use `return await` inside try.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}

// convert a callback-style fn into a promise of {ok, value/error} just for testing
const settleCb = (fn, id) =>
  new Promise((res) => fn(id, (err, data) => res(err ? { error: err.message } : data)));
const settleP = (p) => p.then((d) => d, (e) => ({ error: e.message }));

const EXPECTED_1 = { orderId: 101, items: ['Keyboard', 'Mouse'] };

(async () => {
  for (const [name, fn] of [
    ['nested callbacks', loadFirstOrderDetailsCallbacks],
    ['named callbacks', loadFirstOrderDetailsNamedCallbacks],
    ['waterfall', loadFirstOrderDetailsWaterfall],
  ]) {
    check(`${name}: user 1`, await settleCb(fn, 1), EXPECTED_1);
    check(`${name}: user 99`, await settleCb(fn, 99), { error: 'User 99 not found' });
    check(`${name}: user 2`, await settleCb(fn, 2), { error: 'User 2 has no orders' });
  }

  for (const [name, fn] of [
    ['promise chain', loadFirstOrderDetailsPromise],
    ['async/await', loadFirstOrderDetailsAsync],
  ]) {
    check(`${name}: user 1`, await settleP(fn(1)), EXPECTED_1);
    check(`${name}: user 99`, await settleP(fn(99)), { error: 'User 99 not found' });
    check(`${name}: user 2`, await settleP(fn(2)), { error: 'User 2 has no orders' });
  }

  check('fallback: user 99', await loadFirstOrderDetailsWithFallback(99), {
    orderId: null,
    items: [],
    error: 'User 99 not found',
  });

  const getUserViaHelper = promisify(getUser);
  check('generic promisify', await getUserViaHelper(2), { id: 2, name: 'Ravi' });

  // Demonstrate: try/catch does NOT catch errors thrown later in a callback
  let caught = false;
  try {
    setTimeout(() => {
      try {
        throw new Error('late');
      } catch {
        /* must catch INSIDE the callback */
      }
    }, 1);
  } catch {
    caught = true;
  }
  check('outer try/catch cannot see async throw', caught, false);
})();
