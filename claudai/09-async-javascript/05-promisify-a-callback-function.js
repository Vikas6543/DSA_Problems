/**
 * ==========================================================================
 * Async JavaScript | Q05: Promisify a Callback Function
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `promisify(fn)` (like Node's `util.promisify`). `fn` is a
 *    Node-style function whose LAST argument is a callback `(err, result)`.
 *    `promisify(fn)` returns a new function that takes the same arguments
 *    (without the callback) and returns a Promise.
 *
 *    Examples:
 *      function add(a, b, cb) { setTimeout(() => cb(null, a + b), 10); }
 *      const addAsync = promisify(add);
 *      await addAsync(2, 3)              -> 5
 *
 *      function fail(cb) { cb(new Error('nope')); }
 *      await promisify(fail)()           -> rejects with Error('nope')
 *
 *      // methods must keep `this`
 *      const counter = { n: 10, get(cb) { cb(null, this.n); } };
 *      counter.getAsync = promisify(counter.get);
 *      await counter.getAsync()          -> 10
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: we are building an ADAPTER between two
 *      async styles. Callback "err first" maps naturally to reject/resolve.
 *      Ask: "Always err-first? Callback always last? Should I keep `this`?
 *      What if the callback returns multiple values? What if fn throws
 *      synchronously?"
 *    - Identifying the expected output: a FUNCTION (higher-order function) that
 *      returns a Promise.
 *    - Thinking about a solution: return `(...args) => new Promise(...)`; inside,
 *      call fn with args + our own callback. Then improve: keep `this` (use a
 *      normal function, not arrow), catch sync throws, support multiple results.
 *    - Edge cases: err is a falsy non-null value (0, '') — Node treats any
 *      truthy err as error; callback called twice (promise ignores the 2nd
 *      call); sync throw inside fn (new Promise executor converts it to a
 *      rejection automatically); fn with zero args.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (arrow function, loses `this`)
// ==========================================================================
/*
 * Logic: return an arrow function; collect args; call fn(...args, callback).
 * The callback rejects on err, otherwise resolves with result.
 *
 * Problem: `fn(...args, cb)` calls fn with `this === undefined` (strict) or the
 * global object. For object methods that use `this`, it breaks. Also an arrow
 * function has no own `this`, so we can't forward the caller's `this`.
 *
 * Dry run: addAsync(2, 3)
 *   args = [2, 3] -> add(2, 3, cb) -> 10ms later cb(null, 5) -> resolve(5)
 *
 * Time: O(1) extra work per call. Space: O(n) for the copied args.
 */
function promisifyBrute(fn) {
  return (...args) =>
    new Promise((resolve, reject) => {
      fn(...args, (err, result) => {
        if (err) reject(err);
        else resolve(result);
      });
    });
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (keeps `this`, sync throws, guards)
// ==========================================================================
/*
 * Improvements:
 *   1. Return a regular `function` so the CALLER's `this` is available, and
 *      call `fn.call(this, ...args, cb)` -> methods keep working.
 *   2. Sync throws in fn: they happen inside the Promise executor, which
 *      automatically turns them into a rejection. (Mention this in interview.)
 *   3. Validate input: throw TypeError if fn is not a function (fail fast,
 *      synchronously, like util.promisify).
 *   4. A promise settles once, so a buggy fn calling cb twice is harmless.
 *
 * Dry run: counter.getAsync()
 *   `this` = counter (method call) -> counter.get.call(counter, cb)
 *   -> cb(null, 10) -> resolve(10)
 *
 * Time: O(1). Space: O(n) args.
 */
function promisify(fn) {
  if (typeof fn !== 'function') {
    throw new TypeError('promisify: argument must be a function');
  }
  return function promisified(...args) {
    return new Promise((resolve, reject) => {
      fn.call(this, ...args, (err, result) => {
        if (err) return reject(err);
        resolve(result);
      });
    });
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Multiple results: some callbacks call cb(err, a, b). Resolve with an
 *     array (or an object if names are given, like util.promisify.custom does
 *     for dns.lookup).
 * (b) promisifyAll(obj): promisify every method of an object into xxxAsync
 *     (Bluebird style). Pros: convenient. Cons: magic method names.
 * (c) Reverse direction: `callbackify(asyncFn)` turns a promise fn back into
 *     a callback fn (useful for old APIs). Note: call cb outside the promise
 *     chain (setTimeout/queueMicrotask) so an error thrown inside cb doesn't
 *     get swallowed as a rejection.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Then mention multi-arg and
 * callbackify as follow-ups. In real Node code just use `util.promisify`.
 */
function promisifyMulti(fn) {
  return function (...args) {
    return new Promise((resolve, reject) => {
      fn.call(this, ...args, (err, ...results) => {
        if (err) return reject(err);
        resolve(results.length <= 1 ? results[0] : results);
      });
    });
  };
}

function promisifyAll(obj) {
  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === 'function') {
      obj[key + 'Async'] = promisify(obj[key]);
    }
  }
  return obj;
}

function callbackify(asyncFn) {
  return function (...args) {
    const cb = args.pop();
    asyncFn.apply(this, args).then(
      (value) => queueMicrotask(() => cb(null, value)),
      (err) => queueMicrotask(() => cb(err || new Error('Rejected with falsy value')))
    );
  };
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why not an arrow function for the returned wrapper?  A: Arrows don't have
 *    their own `this`; we need the caller's `this` for methods.
 * Q: What if fn throws synchronously?  A: The Promise executor catches it and
 *    rejects. (Without new Promise, it would throw to the caller.)
 * Q: What if the callback is the FIRST arg (e.g. setTimeout(cb, ms))?
 *    A: Write a custom wrapper: `ms => new Promise(r => setTimeout(r, ms))`.
 *    util.promisify supports a `util.promisify.custom` symbol for such cases.
 * Q: Can you promisify an event (e.g. 'load')?  A: Yes, resolve in a once
 *    listener: `new Promise(r => el.addEventListener('load', r, { once: true }))`.
 *    Only for one-time events — a promise settles once.
 * Q: What happens if cb is called twice?  A: Second call ignored; promises are
 *    immutable once settled.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using an arrow wrapper / `fn(...args)` and losing `this`.
 * 2. `if (err) reject(err); resolve(result);` without return/else — harmless
 *    for promises, but shows sloppy control flow (and is a real bug in
 *    callback code).
 * 3. Putting the callback first: `fn(cb, ...args)` — Node convention is LAST.
 * 4. Promisifying a function that is already promise-based (double wrapping).
 * 5. Forgetting multi-value callbacks drop extra results with Approach 2.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}
const settle = (p) => p.then((v) => v, (e) => ({ error: e.message }));

function add(a, b, cb) {
  setTimeout(() => cb(null, a + b), 5);
}
function fail(cb) {
  setTimeout(() => cb(new Error('nope')), 5);
}
function throwsSync(cb) {
  throw new Error('sync boom');
}
function callsTwice(cb) {
  cb(null, 'first');
  cb(null, 'second');
}
function divmod(a, b, cb) {
  setTimeout(() => cb(null, Math.floor(a / b), a % b), 5);
}

(async () => {
  for (const [name, p] of [
    ['brute', promisifyBrute],
    ['optimized', promisify],
  ]) {
    check(`${name}: add`, await p(add)(2, 3), 5);
    check(`${name}: error`, await settle(p(fail)()), { error: 'nope' });
    check(`${name}: sync throw -> rejection`, await settle(p(throwsSync)()), { error: 'sync boom' });
    check(`${name}: cb twice`, await p(callsTwice)(), 'first');
  }

  const counterA = {
    n: 10,
    get(cb) {
      cb(null, this === counterA ? this.n : 'lost this');
    },
  };
  counterA.getAsync = promisifyBrute(counterA.get);
  check('brute loses this', await counterA.getAsync(), 'lost this');

  const counterB = { n: 10, get(cb) { cb(null, this.n); } };
  counterB.getAsync = promisify(counterB.get);
  check('optimized keeps this', await counterB.getAsync(), 10);

  let typeErr = null;
  try {
    promisify(42);
  } catch (e) {
    typeErr = e.constructor.name;
  }
  check('non-function throws TypeError', typeErr, 'TypeError');

  check('multi results', await promisifyMulti(divmod)(17, 5), [3, 2]);
  check('multi single result', await promisifyMulti(add)(1, 1), 2);

  const api = promisifyAll({ add, fail });
  check('promisifyAll addAsync', await api.addAsync(4, 4), 8);
  check('promisifyAll failAsync', await settle(api.failAsync()), { error: 'nope' });

  const cbAdd = callbackify(async (a, b) => a + b);
  const cbResult = await new Promise((r) => cbAdd(5, 6, (err, v) => r([err, v])));
  check('callbackify', cbResult, [null, 11]);
})();
