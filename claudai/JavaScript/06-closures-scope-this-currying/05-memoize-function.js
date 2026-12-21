/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q05: Implement memoize(fn)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `memoize(fn)` that returns a function which caches results.
 *    If it is called again with the same arguments, return the cached result
 *    instead of recomputing.
 *
 *    Example:
 *      const slowSquare = (n) => { heavyWork(); return n * n; };
 *      const fastSquare = memoize(slowSquare);
 *      fastSquare(4) -> 16  (computed)
 *      fastSquare(4) -> 16  (from cache, fn NOT called)
 *
 *      const add = memoize((a, b) => a + b);
 *      add(1, 2) -> 3 (computed); add(1, 2) -> 3 (cached); add(2, 1) -> 3 (computed — different key)
 *
 *    Constraint: fn is PURE (same input -> same output, no side effects).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: cache = closure + Map. The real design
 *      question is "how do I build a KEY from the arguments?"
 *      Ask: single or multiple args? Primitive or object args? Should the
 *      cache be bounded? Should results expire?
 *    - Identifying the expected output: a wrapper function with identical
 *      inputs/outputs to fn, only faster on repeat calls.
 *    - Thinking about a solution:
 *        1) single primitive arg -> use it directly as Map key.
 *        2) multiple args -> build a key: JSON.stringify(args) or a custom
 *           resolver, or a nested Map (trie) keyed by each argument.
 *        3) then think about cache invalidation / size limits.
 *    - Edge cases: `undefined` results (use cache.has, not truthiness),
 *      1 vs '1' (object keys collide, Map keys don't), object arguments
 *      (JSON key: different objects with same content share a key; reference
 *      key: same content but different objects miss), `this`, recursion
 *      (memoized fibonacci must call the MEMOIZED version), unbounded memory.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (single argument, plain object cache)
// ==========================================================================
/*
 * Logic: cache = {}; key = the one argument.
 * Problems:
 *   - Object keys are strings: memo(1) and memo('1') collide.
 *   - Only the FIRST argument is used: add(1,2) and add(1,5) collide!
 *   - `if (cache[key])` fails for falsy results (0, '', false).
 *   - Prototype keys: memo('toString') finds Object.prototype.toString!
 *
 * Dry run square(4): cache {} -> miss -> compute 16 -> cache {'4':16}
 *                    square(4): hit -> 16
 * Time: O(1) lookup. Space: O(k) for k distinct inputs.
 */
function memoizeNaive(fn) {
  const cache = {};
  return function (...args) {
    const arg = args[0]; // key = first argument only
    if (cache[arg]) return cache[arg];
    const result = fn(...args);
    cache[arg] = result;
    return result;
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Map + multi-arg key + optional resolver)
// ==========================================================================
/*
 * Why improve: support many args, correct falsy results, no key collisions
 * between types, keep `this`, and allow the caller to customise the key.
 *
 * Logic:
 *   - Map cache (keys keep their type for single primitive args).
 *   - key = resolver ? resolver(...args)
 *         : args.length === 1 && primitive ? args[0]
 *         : JSON.stringify(args)
 *   - cache.has(key) (not truthiness) to detect a hit.
 *   - Expose `.cache` so callers can clear/inspect it (invalidation).
 *
 * Dry run: add = memoize((a,b) => a+b)
 *   | call      | key      | hit? | cache after             |
 *   |-----------|----------|------|-------------------------|
 *   | add(1,2)  | "[1,2]"  | no   | {"[1,2]":3}             |
 *   | add(1,2)  | "[1,2]"  | yes  | same                    |
 *   | add(2,1)  | "[2,1]"  | no   | {"[1,2]":3,"[2,1]":3}   |
 *
 * Time: O(1) Map lookup + O(size of args) to build the JSON key.
 * Space: O(k) for k distinct argument combinations (unbounded!).
 *
 * WHY it works: the Map lives in the closure, shared by every call of the
 * returned function; pure fn guarantees cached output == recomputed output.
 */
function memoize(fn, resolver) {
  const cache = new Map();
  function memoized(...args) {
    let key;
    if (resolver) key = resolver.apply(this, args);
    else if (args.length === 1 && (typeof args[0] !== 'object' || args[0] === null)) key = args[0];
    else key = JSON.stringify(args);

    if (cache.has(key)) return cache.get(key);
    const result = fn.apply(this, args);
    cache.set(key, result);
    return result;
  }
  memoized.cache = cache; // allows memoized.cache.clear() / .delete(key)
  return memoized;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Nested Map / WeakMap trie: each argument is a level of the tree.
 *     Works by REFERENCE for objects (no stringify cost, no collisions like
 *     JSON.stringify({a:undefined}) === '{}'), and objects keys go in a
 *     WeakMap so they can be garbage collected.
 *     Pros: correct identity semantics, handles functions/symbols.
 *     Cons: more code; same-content-different-object is a miss.
 */
function memoizeTrie(fn) {
  const RESULT = Symbol('result');
  const root = new Map();
  return function (...args) {
    let node = root;
    for (const arg of args) {
      // Map compares objects by REFERENCE (identity semantics).
      // A WeakMap per level for object keys would allow GC; we keep one Map
      // per level for simplicity and mention the trade-off.
      let next = node.get(arg);
      if (!next) {
        next = new Map();
        node.set(arg, next);
      }
      node = next;
    }
    if (node.has(RESULT)) return node.get(RESULT);
    const result = fn.apply(this, args);
    node.set(RESULT, result);
    return result;
  };
}

/*
 * (b) Bounded cache (LRU) — cache invalidation by SIZE.
 *     Map keeps insertion order: on hit, delete + re-set to mark as recent;
 *     when over the limit, delete the oldest (first) key.
 */
function memoizeLRU(fn, maxSize = 100) {
  const cache = new Map();
  return function (...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      const value = cache.get(key);
      cache.delete(key);
      cache.set(key, value);
      return value;
    }
    const result = fn.apply(this, args);
    cache.set(key, result);
    if (cache.size > maxSize) cache.delete(cache.keys().next().value);
    return result;
  };
}

/*
 * (c) Time-based invalidation (TTL) — good for API responses.
 */
function memoizeTTL(fn, ttlMs, now = () => Date.now()) {
  const cache = new Map();
  return function (...args) {
    const key = JSON.stringify(args);
    const entry = cache.get(key);
    if (entry && now() - entry.time < ttlMs) return entry.value;
    const value = fn.apply(this, args);
    cache.set(key, { value, time: now() });
    return value;
  };
}

/*
 * (d) Memoized recursion — fibonacci. The recursive call MUST go through the
 *     memoized function, otherwise only the top-level call is cached.
 *     O(2^n) -> O(n).
 */
const fib = memoize((n) => (n < 2 ? n : fib(n - 1) + fib(n - 2)));

/*
 * CACHE INVALIDATION THOUGHTS (the "hard problem")
 *   - Pure function: never needs invalidation, only size control (LRU).
 *   - Impure (API/data that changes): TTL, manual cache.clear(), or key
 *     includes a version number.
 *   - Object args: JSON key = value semantics (but slow for big objects and
 *     loses undefined/functions/order differences); reference key = identity
 *     semantics (React's useMemo / reselect use reference equality).
 *   - Memory: unbounded Map grows forever -> LRU or WeakMap for object keys.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (Map + JSON key + optional resolver). Then talk about
 *   invalidation: LRU for size, TTL for staleness, WeakMap for object keys.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why not memoize everything?
 *     A: Memory cost, key-building cost (JSON.stringify can be slower than
 *        the function itself), and wrong results for impure functions.
 * Q2. memoize vs React.memo vs useMemo?
 *     A: React.memo caches a component render by shallow-comparing props;
 *        useMemo caches ONE last value per component instance by deps.
 *        Our memoize caches ALL inputs forever.
 * Q3. JSON.stringify key problems?
 *     A: {a:1,b:2} vs {b:2,a:1} differ; undefined/functions dropped;
 *        circular objects throw; NaN -> null.
 * Q4. How to memoize an async function?
 *     A: Cache the PROMISE (dedupes concurrent calls). On rejection, delete
 *        the key so failures aren't cached forever.
 * Q5. How do you clear the cache?
 *     A: Expose it (memoized.cache.clear()) or return a clear() helper.
 * Q6. What's Lodash's default key?
 *     A: Only the FIRST argument, unless you pass a resolver.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `if (cache[key])` — falsy results (0, false, '') are recomputed.
 * 2. Using only args[0] as key for multi-arg functions -> wrong answers.
 * 3. Plain object cache -> 1 and '1' collide, 'constructor' hits the prototype.
 * 4. Memoizing impure functions (Date.now(), Math.random(), fetch) and
 *    getting stale data.
 * 5. Recursive fib calling the UN-memoized version internally.
 * 6. Forgetting `this` (fn.apply(this, args)) for methods.
 * 7. Unbounded cache in a long-running app -> memory leak.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1: naive ---');
let naiveCalls = 0;
const naiveSq = memoizeNaive((n) => { naiveCalls++; return n * n; });
naiveSq(4); naiveSq(4);
check('naive caches truthy results', naiveCalls, 1);
const naiveZero = memoizeNaive(() => { naiveCalls++; return 0; });
naiveCalls = 0; naiveZero(0); naiveZero(0);
check('naive recomputes falsy results (bug)', naiveCalls, 2);
const naiveAdd = memoizeNaive((a, b) => a + b);
check('naive multi-arg collision (bug: 1+5 returns 3)', [naiveAdd(1, 2), naiveAdd(1, 5)], [3, 3]);

console.log('--- Approach 2: memoize ---');
let calls = 0;
const square = memoize((n) => { calls++; return n * n; });
check('square(4)', square(4), 16);
check('square(4) cached', square(4), 16);
check('fn called once', calls, 1);

calls = 0;
const add = memoize((a, b) => { calls++; return a + b; });
check('add(1,2), add(1,2), add(2,1)', [add(1, 2), add(1, 2), add(2, 1)], [3, 3, 3]);
check('multi-arg distinct keys -> 2 calls', calls, 2);

calls = 0;
const typed = memoize((x) => { calls++; return typeof x; });
check('1 vs "1" are different keys', [typed(1), typed('1')], ['number', 'string']);

calls = 0;
const falsy = memoize(() => { calls++; return undefined; });
falsy(); falsy();
check('undefined result cached', calls, 1);

const byId = memoize((user) => user.name.toUpperCase(), (user) => user.id);
check('custom resolver', [byId({ id: 1, name: 'a' }), byId({ id: 1, name: 'zzz' })], ['A', 'A']);

square.cache.clear();
calls = 0; square(4);
check('cache.clear() invalidates', calls, 1);

const ctx = { factor: 3, times: memoize(function (n) { return n * this.factor; }) };
check('this forwarded', ctx.times(5), 15);

check('fib(50) fast via memoized recursion', fib(50), 12586269025);

console.log('--- Approach 3: alternatives ---');
calls = 0;
const objKey = { a: 1 };
const trie = memoizeTrie((o, n) => { calls++; return o.a + n; });
check('trie same reference hit', [trie(objKey, 1), trie(objKey, 1), calls], [2, 2, 1]);
check('trie different object same content = miss', [trie({ a: 1 }, 1), calls], [2, 2]);

calls = 0;
const lru = memoizeLRU((n) => { calls++; return n * 2; }, 2);
lru(1); lru(2); lru(1); lru(3); // 2 is least recently used -> evicted
lru(2);
check('LRU evicts least recently used', calls, 4);

let fakeNow = 0;
calls = 0;
const ttl = memoizeTTL(() => { calls++; return 'data'; }, 100, () => fakeNow);
ttl(); fakeNow = 50; ttl(); fakeNow = 200; ttl();
check('TTL expires after 100ms', calls, 2);
