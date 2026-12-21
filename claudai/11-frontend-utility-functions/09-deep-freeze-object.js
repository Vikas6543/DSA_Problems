/**
 * ==========================================================================
 * Frontend Utility Functions | Q09: deepFreeze(obj) — make an object fully immutable
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Object.freeze() is SHALLOW: it locks the top-level properties, but
 *    nested objects/arrays can still be changed. Implement `deepFreeze(obj)`
 *    that freezes the object and every object reachable from it, and
 *    returns the same object.
 *
 *    Examples:
 *      const cfg = deepFreeze({ api: { url: '/v1' }, flags: ['a'] });
 *      cfg.api.url = '/v2';      // ignored (throws TypeError in strict mode)
 *      cfg.flags.push('b');      // TypeError: Cannot add property 1
 *      Object.isFrozen(cfg.api)  -> true
 *
 *    Must handle: nested objects, arrays, circular references
 *    (a.self = a), primitives / null passed in (return as-is), functions.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "freeze every node of a graph". Ask:
 *      "Should symbol keys and non-enumerable props be frozen too?",
 *      "Freeze functions (they are objects)?", "What about Map/Set — freeze
 *      doesn't stop map.set()" (good thing to mention).
 *    - Identifying the expected output: the SAME reference (frozen in place),
 *      not a copy. Return it so it can be chained: const x = deepFreeze({...}).
 *    - Thinking about a solution: recursion — freeze this, then recurse into
 *      each property value that is an object. Then improve: circular refs
 *      would recurse forever, so track visited objects.
 *    - Edge cases: null (typeof null === 'object'!), primitives, circular
 *      references, already-frozen subtrees, symbol keys, getters (reading a
 *      getter runs code — use property descriptors), very deep nesting
 *      (stack overflow -> iterative version), typed arrays (freeze throws on
 *      non-empty ones).
 */

'use strict'; // so writes to frozen objects THROW instead of failing silently

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (Object.freeze only / naive recursion)
// ==========================================================================
/*
 * First attempt A: just Object.freeze(obj) -> nested data still mutable.
 *
 * First attempt B: naive recursion with Object.keys.
 *   Logic: freeze obj; for each key, if value is an object, recurse.
 *   Problems:
 *     - Circular reference: a.self = a -> a is frozen, recurse into a.self
 *       (same a) -> forever -> "Maximum call stack size exceeded",
 *       because nothing records "this object is already done".
 *     - Object.keys skips symbol keys and non-enumerable properties.
 *
 * Dry run (no cycle): { a: { b: 1 }, c: [2] }
 *   freeze root -> key a -> freeze {b:1} -> key b is 1 (skip)
 *               -> key c -> freeze [2]   -> index 0 is 2 (skip)
 *
 * Time: O(n), n = total number of properties (each visited once).
 * Space: O(d) recursion stack, d = nesting depth.
 */
function shallowFreezeOnly(obj) {
  return Object.freeze(obj);
}

function deepFreezeNaive(obj) {
  Object.freeze(obj);
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    if (value !== null && typeof value === 'object') deepFreezeNaive(value);
  }
  return obj;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (WeakSet for cycles, all own keys, descriptors)
// ==========================================================================
/*
 * Improvements over the naive version:
 *   1. `seen` WeakSet: if we've visited this object, stop -> no infinite loop
 *      on cycles, and shared sub-objects are processed only once.
 *      (WeakSet doesn't keep objects alive -> no memory leak.)
 *   2. Reflect.ownKeys -> strings + symbols + non-enumerable keys.
 *   3. Read via Object.getOwnPropertyDescriptor -> we take `.value` and do
 *      NOT trigger getters (which could run side effects). Getters/setters
 *      themselves are functions; we freeze them too.
 *   4. Primitives / null -> return as-is.
 *   5. Functions are objects too, so they are frozen as well.
 *
 * Why freeze BEFORE recursing? Either order works for correctness; adding to
 * `seen` first is what matters for cycles.
 *
 * Dry run: a = { name: 'a', child: { parent: a } }
 *   | step | object  | seen before? | action                         |
 *   |------|---------|--------------|--------------------------------|
 *   | 1    | a       | no           | add, freeze, visit name, child |
 *   | 2    | child   | no           | add, freeze, visit parent      |
 *   | 3    | a       | YES          | return immediately (cycle!)    |
 *
 * Time: O(n) — every object and property is touched once, even with cycles.
 * Space: O(n) for the WeakSet + O(d) recursion depth.
 * WHY it works: the WeakSet turns a graph walk into a tree walk — each
 * node is entered at most once, so cycles can't loop.
 */
function isObjectLike(value) {
  return value !== null && (typeof value === 'object' || typeof value === 'function');
}

function deepFreeze(obj, seen = new WeakSet()) {
  if (!isObjectLike(obj) || seen.has(obj)) return obj;
  seen.add(obj);
  Object.freeze(obj);

  for (const key of Reflect.ownKeys(obj)) {
    const desc = Object.getOwnPropertyDescriptor(obj, key);
    if ('value' in desc) {
      deepFreeze(desc.value, seen);
    } else {
      deepFreeze(desc.get, seen); // accessor: freeze the functions, don't call them
      deepFreeze(desc.set, seen);
    }
  }
  return obj;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Iterative with an explicit stack — no recursion limit for very deep
 *     data (e.g. a 100k-level linked list).
 *     Pros: no stack overflow. Cons: a bit more code.
 */
function deepFreezeIterative(root) {
  if (!isObjectLike(root)) return root;
  const seen = new WeakSet();
  const stack = [root];
  while (stack.length) {
    const current = stack.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    Object.freeze(current);
    for (const key of Reflect.ownKeys(current)) {
      const desc = Object.getOwnPropertyDescriptor(current, key);
      const values = 'value' in desc ? [desc.value] : [desc.get, desc.set];
      for (const v of values) if (isObjectLike(v) && !seen.has(v)) stack.push(v);
    }
  }
  return root;
}

/*
 * (b) "Skip already-frozen" shortcut: if (Object.isFrozen(value)) return.
 *     Pros: no WeakSet. Cons: WRONG for a shallow-frozen object with mutable
 *     children (Object.freeze({ inner: {} }) -> inner would be skipped).
 *     Shown here so you can explain why it's a trap.
 */
function deepFreezeSkipFrozen(obj) {
  if (!isObjectLike(obj) || Object.isFrozen(obj)) return obj;
  Object.freeze(obj);
  for (const key of Reflect.ownKeys(obj)) {
    const desc = Object.getOwnPropertyDescriptor(obj, key);
    if ('value' in desc) deepFreezeSkipFrozen(desc.value);
  }
  return obj;
}

/*
 * (c) Immutability without freezing: Immer / structural sharing / a Proxy
 *     that throws on set. Freezing is a dev-time safety net; Redux Toolkit
 *     and Immer freeze state in development for exactly this reason.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (recursive + WeakSet). Say why Object.freeze alone is shallow,
 *   handle null, cycles via WeakSet, and mention the iterative version for
 *   deep data and the Map/Set limitation.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. freeze vs seal vs preventExtensions?
 *     A: preventExtensions: no new props. seal: + no delete/reconfigure.
 *        freeze: + no value changes. Each is shallow.
 * Q2. Does freezing a Map stop map.set()?
 *     A: No — Map data lives in an internal slot, not in properties. You'd
 *        need a wrapper/Proxy that throws in set/delete/clear.
 * Q3. Why does `cfg.a = 1` sometimes throw and sometimes not?
 *     A: Strict mode (ES modules, classes, 'use strict') throws TypeError;
 *        sloppy mode fails silently.
 * Q4. Is `const` the same as freezing?
 *     A: No. const stops re-assigning the VARIABLE; the object is still mutable.
 * Q5. Performance concerns?
 *     A: Freezing big trees costs O(n) each time; libraries freeze only in
 *        development (Immer autoFreeze, RTK).
 * Q6. How do you "update" frozen state?
 *     A: Create copies: { ...state, user: { ...state.user, name } } — which
 *        is exactly the Redux immutable-update pattern.
 * Q7. Freezing a non-empty typed array (new Uint8Array(2))?
 *     A: Object.freeze throws TypeError — typed array elements can't be frozen.
 *        Skip ArrayBuffer views (ArrayBuffer.isView) in production code.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Thinking Object.freeze is deep.
 * 2. `typeof value === 'object'` without null check -> Object.freeze(null)
 *    is fine actually, but Reflect.ownKeys(null) THROWS.
 * 3. No cycle detection -> "Maximum call stack size exceeded".
 * 4. Skipping recursion when Object.isFrozen(value) -> misses mutable
 *    children of a shallow-frozen object.
 * 5. Reading obj[key] on getters -> runs code, can throw or have side effects.
 * 6. Testing in sloppy mode and concluding "freeze didn't work" because no
 *    error was thrown — check the VALUE afterwards, or use strict mode.
 * 7. Using a normal Set/array for `seen` in a long-lived helper — WeakSet
 *    avoids holding references.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

function throwsOnWrite(fn) {
  try { fn(); return false; } catch (e) { return e instanceof TypeError; }
}

console.log('--- Approach 1: shallow / naive ---');
const shallow = shallowFreezeOnly({ api: { url: '/v1' } });
shallow.api.url = '/v2'; // allowed! nested object not frozen
check('Object.freeze is shallow', shallow.api.url, '/v2');
check('naive works without cycles', Object.isFrozen(deepFreezeNaive({ a: { b: {} } }).a.b), true);
const cyc1 = { name: 'x' }; cyc1.self = cyc1;
let overflow = false;
try { deepFreezeNaive(cyc1); } catch (e) { overflow = e instanceof RangeError; }
check('naive overflows on cycle', overflow, true);

console.log('--- Approach 2: deepFreeze ---');
const cfg = deepFreeze({ api: { url: '/v1' }, flags: ['a'] });
check('returns same object, frozen', Object.isFrozen(cfg), true);
check('nested object frozen', Object.isFrozen(cfg.api), true);
check('nested write throws (strict)', throwsOnWrite(() => { cfg.api.url = '/v2'; }), true);
check('value unchanged', cfg.api.url, '/v1');
check('array push throws', throwsOnWrite(() => cfg.flags.push('b')), true);
const a = { name: 'a' }; a.child = { parent: a };
check('circular ref handled', Object.isFrozen(deepFreeze(a).child), true);
check('primitives returned as-is', [deepFreeze(5), deepFreeze('s'), deepFreeze(null)], [5, 's', null]);
const sym = Symbol('secret');
const withSym = deepFreeze({ [sym]: { inner: 1 } });
check('symbol key values frozen', Object.isFrozen(withSym[sym]), true);
const hidden = {}; Object.defineProperty(hidden, 'h', { value: { x: 1 }, enumerable: false });
deepFreeze(hidden);
check('non-enumerable values frozen', Object.isFrozen(hidden.h), true);
let getterCalls = 0;
deepFreeze({ get lazy() { getterCalls++; return {}; } });
check('getters are not invoked', getterCalls, 0);
const fnHolder = deepFreeze({ fn() {} });
check('functions frozen too', Object.isFrozen(fnHolder.fn), true);
const m = deepFreeze({ map: new Map() });
m.map.set('k', 1);
check('Map contents are NOT protected by freeze', m.map.get('k'), 1);

console.log('--- Approach 3: alternatives ---');
let deep = {}; const deepRoot = deep;
for (let i = 0; i < 20000; i++) { deep.next = {}; deep = deep.next; }
deepFreezeIterative(deepRoot);
check('iterative handles very deep nesting', Object.isFrozen(deep), true);
const cyc2 = { list: [] }; cyc2.list.push(cyc2);
check('iterative handles cycles', Object.isFrozen(deepFreezeIterative(cyc2).list), true);
const trap = Object.freeze({ inner: { v: 1 } });
deepFreezeSkipFrozen(trap);
check('skip-frozen trap: inner NOT frozen', Object.isFrozen(trap.inner), false);
check('deepFreeze fixes the trap', Object.isFrozen(deepFreeze(trap).inner), true);
