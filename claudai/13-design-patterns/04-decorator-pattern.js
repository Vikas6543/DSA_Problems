/**
 * ==========================================================================
 * Design Patterns | Q04: Decorator Pattern (function decorators: logging, timing, caching)
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Add extra behaviour to a function WITHOUT changing its code, by
 *    wrapping it. Write these decorators:
 *      withLogging(fn, logger)  -> logs arguments and result of every call
 *      withTiming(fn, report)   -> measures how long each call takes
 *      withCache(fn)            -> remembers results for the same arguments
 *    They must keep `this`, all arguments and the return value, and they
 *    must be STACKABLE: withLogging(withCache(slowSquare)).
 *
 *    Examples:
 *      const add = withLogging((a, b) => a + b, log);
 *      add(2, 3)        -> 5, and log receives 'add(2, 3) -> 5'
 *      const sq = withCache(slowSquare);
 *      sq(4); sq(4)     -> slowSquare actually runs only once
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a decorator is a function that takes a
 *      function and returns a NEW function with the same signature plus
 *      extra behaviour. (Higher-order function + closure.) In React the same
 *      idea is a Higher-Order Component: withAuth(Component).
 *      Ask: "Do methods need `this`?", "Async functions too?", "Cache key for
 *      object arguments?", "Should errors be logged and rethrown?"
 *    - Identifying the expected output: a wrapper function that behaves
 *      exactly like the original from the caller's point of view.
 *    - Thinking about a solution: copy-paste logging into each function
 *      (brute) -> extract the repeated part into a wrapper (decorator) ->
 *      make wrappers composable with a `compose`/`decorate` helper.
 *    - Edge cases: `this` (use a normal function + fn.apply, not an arrow),
 *      async functions (timing must wait for the promise), thrown errors
 *      (still log, then rethrow), cache keys (JSON.stringify fails on
 *      circular data / functions), unbounded cache growth, fn.name/length lost.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (edit every function by hand)
// ==========================================================================
/*
 * Logic: put the logging/timing code INSIDE each function.
 *
 * Problems:
 *   - Business logic mixed with cross-cutting concerns (logging, timing).
 *   - Same code repeated in every function (DRY violation).
 *   - Can't turn logging off without editing all functions.
 *
 * Dry run: addWithLogsInside(2, 3, logs)
 *   push 'add(2, 3)' -> compute 5 -> push '-> 5' -> return 5
 *
 * Time: O(1) extra per call. Space: O(1) extra.
 */
function addWithLogsInside(a, b, logs) {
  logs.push(`add(${a}, ${b})`);
  const result = a + b;
  logs.push(`-> ${result}`);
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (reusable, stackable function decorators)
// ==========================================================================
/*
 * Logic (shared by all three):
 *   return function wrapped(...args) {
 *     // before
 *     const result = fn.apply(this, args);   // keep `this` + all args
 *     // after
 *     return result;
 *   }
 *   A NORMAL function (not arrow) so `this` is whatever the caller used —
 *   then forwarded with apply. That makes decorators work on object methods.
 *
 *   withLogging: logs call + result; on error logs it and RETHROWS.
 *   withTiming: performance.now() before/after; if the result is a promise,
 *               measure when it settles (finally), so async timing is real.
 *   withCache:  Map keyed by JSON.stringify(args) (or a custom keyFn);
 *               `has` check so cached undefined/0 still count as hits.
 *               If the result is a promise that rejects, remove it from the
 *               cache so the next call can retry.
 *
 * Dry run: const fast = withLogging(withCache(square), log)
 *   | call      | withLogging     | withCache        | square runs? | result |
 *   |-----------|-----------------|------------------|--------------|--------|
 *   | fast(4)   | log 'square(4)' | miss -> compute  | yes          | 16     |
 *   | fast(4)   | log 'square(4)' | hit              | no           | 16     |
 *
 * Time: each wrapper adds O(1) work per call (cache adds O(k) to build a key
 *   from k argument characters). Space: withCache stores one entry per
 *   distinct argument list -> O(m) for m distinct calls.
 * WHY it works: closures keep `fn` (and the cache) private per decorated
 * function; because every wrapper has the same "args in, result out" shape,
 * they stack in any order.
 */
function withLogging(fn, logger = console.log) {
  const name = fn.name || 'anonymous';
  return function (...args) {
    const call = `${name}(${args.map((a) => JSON.stringify(a)).join(', ')})`;
    try {
      const result = fn.apply(this, args);
      logger(`${call} -> ${JSON.stringify(result)}`);
      return result;
    } catch (err) {
      logger(`${call} threw ${err.message}`);
      throw err;
    }
  };
}

function withTiming(fn, report = (name, ms) => console.log(`${name} took ${ms.toFixed(2)}ms`)) {
  const name = fn.name || 'anonymous';
  return function (...args) {
    const start = performance.now();
    const done = () => report(name, performance.now() - start);
    let result;
    try {
      result = fn.apply(this, args);
    } catch (err) {
      done();
      throw err;
    }
    if (result && typeof result.then === 'function') {
      return result.finally(done); // async: time until the promise settles
    }
    done();
    return result;
  };
}

function withCache(fn, keyFn = (...args) => JSON.stringify(args)) {
  const cache = new Map();
  function cached(...args) {
    const key = keyFn(...args);
    if (cache.has(key)) return cache.get(key);
    const result = fn.apply(this, args);
    cache.set(key, result);
    if (result && typeof result.catch === 'function') {
      result.catch(() => cache.delete(key)); // don't cache failures
    }
    return result;
  }
  cached.clear = () => cache.clear();
  cached.size = () => cache.size;
  return cached;
}

// Helper to apply many decorators in a readable way (right-to-left like compose).
const decorate = (fn, ...decorators) => decorators.reduceRight((acc, d) => d(acc), fn);

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Method decorator applied to a class prototype (works today without
 *     the TC39 decorator syntax). Replaces the method with a wrapped version.
 *     Pros: decorates all instances. Cons: mutates the prototype, and a
 *     withCache here is SHARED by all instances (key ignores `this`) — fine
 *     for pure methods, wrong if results depend on instance fields.
 */
function decorateMethod(Class, methodName, decorator) {
  const original = Class.prototype[methodName];
  Class.prototype[methodName] = decorator(original);
}

class PriceService {
  constructor(rate) { this.rate = rate; this.calls = 0; }
  convert(amount) { this.calls++; return amount * this.rate; }
}

/*
 * (b) Object decorator (classic GoF): wrap an OBJECT that has the same
 *     interface and forward calls, adding behaviour.
 *     Pros: decorate one instance, not all. Cons: must forward every method.
 */
function withRetryingFetcher(fetcher, retries = 2) {
  return {
    async get(url) {
      let lastError;
      for (let attempt = 0; attempt <= retries; attempt++) {
        try { return await fetcher.get(url); } catch (e) { lastError = e; }
      }
      throw lastError;
    },
  };
}

/*
 * (c) TC39 decorator syntax (TypeScript / Babel, Stage 3):
 *       class Api { @logged fetchUser(id) { ... } }
 *     Same idea; the `@` is sugar for "replace this method with decorator(method)".
 *     Not run here because Node doesn't support the syntax natively yet.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 — write withLogging/withCache with `function (...args)` and
 *   fn.apply(this, args). Explain that debounce/throttle/memoize/HOCs are all
 *   decorators. Mention class-method decoration if they ask about `@`.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Decorator vs inheritance?
 *     A: Decorators add behaviour at runtime and can be combined freely;
 *        inheritance fixes it at class-definition time and causes subclass
 *        explosion (LoggedCachedTimedService...).
 * Q2. What is a Higher-Order Component in React?
 *     A: A decorator for components: withAuth(Page) returns a component that
 *        checks auth then renders Page. Hooks replaced most HOCs.
 * Q3. How do you limit cache size?
 *     A: Use an LRU (see 11/05 LRU cache) or a TTL per entry.
 * Q4. Does the order of decorators matter?
 *     A: Yes. withLogging(withCache(f)) logs cache hits too;
 *        withCache(withLogging(f)) logs only real computations.
 * Q5. How to keep fn.name and fn.length?
 *     A: Object.defineProperty(wrapper, 'name', { value: fn.name }) —
 *        useful for debugging/stack traces.
 * Q6. Cache key problems?
 *     A: JSON.stringify ignores undefined in objects, fails on cycles and
 *        treats {a:1,b:2} and {b:2,a:1} differently. For one object argument,
 *        a WeakMap keyed by the object is often better.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using an arrow function as the wrapper -> `this` is lost for methods:
 *      return (...args) => fn(...args);   // obj.method() -> this undefined
 * 2. Calling fn(...args) instead of fn.apply(this, args).
 * 3. Forgetting to return the result -> decorated function returns undefined.
 * 4. Swallowing errors in the logging decorator (catch without rethrow).
 * 5. Timing an async function synchronously -> always reports ~0ms.
 * 6. `if (cache.get(key))` instead of cache.has(key) -> cached 0/''/false
 *    are recomputed every time.
 * 7. Caching rejected promises forever -> one network blip breaks the app.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

async function main() {
  console.log('--- Approach 1: inline logging ---');
  const inlineLogs = [];
  check('inline result', addWithLogsInside(2, 3, inlineLogs), 5);
  check('inline logs', inlineLogs, ['add(2, 3)', '-> 5']);

  console.log('--- Approach 2: decorators ---');
  const logs = [];
  const add = withLogging(function add(a, b) { return a + b; }, (m) => logs.push(m));
  check('logging keeps result', add(2, 3), 5);
  check('logging message', logs, ['add(2, 3) -> 5']);

  const failing = withLogging(function boom() { throw new Error('bad'); }, (m) => logs.push(m));
  let rethrown = false;
  try { failing(); } catch (e) { rethrown = e.message === 'bad'; }
  check('logging rethrows errors', [rethrown, logs[1]], [true, 'boom() threw bad']);

  let squareRuns = 0;
  function square(n) { squareRuns++; return n * n; }
  const cachedSquare = withCache(square);
  check('cache results', [cachedSquare(4), cachedSquare(4), cachedSquare(5)], [16, 16, 25]);
  check('cache: original ran once per distinct arg', squareRuns, 2);
  let zeroRuns = 0;
  const zero = withCache(() => { zeroRuns++; return 0; });
  zero(); zero();
  check('cache uses has(): falsy result still cached', zeroRuns, 1);

  const counterObj = { base: 10, addBase: withLogging(function addBase(n) { return this.base + n; }, () => {}) };
  check('`this` preserved for methods', counterObj.addBase(5), 15);

  const timings = [];
  const timedSync = withTiming(function work() { let s = 0; for (let i = 0; i < 1e5; i++) s += i; return s; }, (n, ms) => timings.push([n, ms >= 0]));
  check('timing sync result', timedSync(), 4999950000);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let asyncMs = 0;
  const timedAsync = withTiming(async function fetchData() { await sleep(30); return 'data'; }, (n, ms) => { asyncMs = ms; });
  check('timing async result', await timedAsync(), 'data');
  check('timing async waits for promise (>= 25ms)', asyncMs >= 25, true);
  check('timing report name', timings[0], ['work', true]);

  let calls = 0;
  const flaky = withCache(async function load(id) { calls++; if (calls === 1) throw new Error('net'); return `user${id}`; });
  await flaky(1).catch(() => {});
  await Promise.resolve();
  check('rejected promise not cached (retry works)', await flaky(1), 'user1');

  const stackLogs = [];
  squareRuns = 0;
  const fast = decorate(square, (f) => withLogging(f, (m) => stackLogs.push(m)), withCache);
  fast(3); fast(3);
  check('stacked: logged twice, computed once', [stackLogs.length, squareRuns], [2, 1]);

  console.log('--- Approach 3: alternatives ---');
  decorateMethod(PriceService, 'convert', withCache);
  const svc = new PriceService(80);
  check('method decorator keeps this', [svc.convert(2), svc.convert(2)], [160, 160]);
  check('method decorator cached', svc.calls, 1);
  let attempts = 0;
  const unreliable = { async get(url) { attempts++; if (attempts < 3) throw new Error('fail'); return `ok:${url}`; } };
  check('object decorator retries', await withRetryingFetcher(unreliable).get('/x'), 'ok:/x');
  check('object decorator attempts', attempts, 3);
}

main();
