/**
 * ==========================================================================
 * Objects & Array Methods | Q09: Deep Merge Objects
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement deepMerge(target, ...sources). Nested plain objects are merged
 *    recursively; other values from later sources overwrite earlier ones.
 *
 *      deepMerge({ a: 1, b: { x: 1, y: 2 } }, { b: { y: 3, z: 4 }, c: 5 })
 *        -> { a: 1, b: { x: 1, y: 3, z: 4 }, c: 5 }
 *
 *      Spread is SHALLOW, which is why we need this:
 *      { ...{ b: { x: 1 } }, ...{ b: { y: 2 } } } -> { b: { y: 2 } }  (x lost)
 *
 *    Decide (and ask!) the rules:
 *      - arrays: replace (default here), concat, or merge by index?
 *      - undefined in source: skip or overwrite? (we skip, like lodash.merge)
 *      - mutate target or return new object? (we return a new object)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: for each key in source: if BOTH sides are
 *      plain objects -> recurse; else source wins. Real use: merging config
 *      (defaults + user options), theme objects, API patches.
 *    - Identifying the expected output: a new nested plain object.
 *    - Thinking about a solution: write a 2-argument merge first, then
 *      support many sources with reduce. Then handle arrays, safety, cycles.
 *    - Edge cases to consider: null (typeof null === "object"), arrays,
 *      Dates/Maps/class instances (treat as values, do not walk inside),
 *      "__proto__" keys from JSON.parse (prototype pollution!), circular
 *      references, symbols as keys, not mutating inputs.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive recursive merge into target)
// ==========================================================================
/*
 * Logic: for key in source: if source[key] is an "object", recurse into
 * target[key] (creating {} if needed); else assign.
 *
 * Dry run: naive({ b: { x: 1 } }, { b: { y: 2 } })
 *   key b: source.b is object -> target.b exists -> naive(target.b, {y:2})
 *     key y: primitive -> target.b.y = 2
 *   => { b: { x: 1, y: 2 } }   (and the ORIGINAL target is changed)
 *
 * Problems:
 *   - MUTATES target (and nested objects shared with other code).
 *   - typeof [] === "object" -> arrays merged by index into objects.
 *   - Dates become {} (no own keys), null crashes `for...in`? (no, but null
 *     is typeof "object" -> creates {} and loses null).
 *   - for...in walks inherited keys; "__proto__" from JSON pollutes.
 *
 * Time: O(N) total keys in sources. Space: O(d) recursion depth.
 */
function deepMergeNaive(target, source) {
  for (const key in source) {
    if (typeof source[key] === 'object') {
      if (!target[key]) target[key] = {};
      deepMergeNaive(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (pure, safe, configurable)
// ==========================================================================
/*
 * Rules implemented:
 *   1. Never mutate inputs: build a fresh result; clone plain objects/arrays
 *      that we copy over so the result does not share nested references.
 *   2. Only recurse when BOTH values are PLAIN objects (proto is
 *      Object.prototype or null). Dates, Maps, class instances, functions
 *      are copied by reference as whole values.
 *   3. Arrays: options.arrayMerge = "replace" | "concat" | "byIndex".
 *   4. Skip `undefined` source values (keep target's value).
 *   5. Ignore "__proto__", "constructor", "prototype" keys.
 *   6. Cycle-safe: a WeakMap caches source -> clone.
 *   7. Many sources: merge left to right with reduce.
 *
 * Dry run: deepMerge({ a: 1, b: { x: 1, y: 2 } }, { b: { y: 3, z: 4 }, c: 5 })
 *   result = clone(target) = { a:1, b:{x:1,y:2} }
 *   key b: both plain -> mergeTwo({x:1,y:2},{y:3,z:4}) -> {x:1,y:3,z:4}
 *   key c: 5 -> result.c = 5
 *   => { a:1, b:{x:1,y:3,z:4}, c:5 }
 *
 * Time: O(N) where N = total number of keys across all inputs (each visited
 * once + cloning). Space: O(N) for the new result + O(d) recursion.
 */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(v) {
  if (v === null || typeof v !== 'object') return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function deepMerge(...args) {
  // last arg may be options: deepMerge(a, b, { arrayMerge: 'concat', __options: true })
  let options = { arrayMerge: 'replace' };
  if (args.length && args[args.length - 1] && args[args.length - 1].__options === true) {
    options = { ...options, ...args.pop() };
  }

  const cache = new WeakMap();

  function cloneValue(value) {
    if (Array.isArray(value)) {
      if (cache.has(value)) return cache.get(value);
      const out = [];
      cache.set(value, out);
      for (const item of value) out.push(cloneValue(item));
      return out;
    }
    if (isPlainObject(value)) {
      if (cache.has(value)) return cache.get(value);
      const out = {};
      cache.set(value, out);
      for (const key of Reflect.ownKeys(value)) {
        if (UNSAFE_KEYS.has(key)) continue;
        out[key] = cloneValue(value[key]);
      }
      return out;
    }
    return value; // primitives, Dates, Maps, class instances, functions
  }

  function mergeArrays(a, b) {
    if (options.arrayMerge === 'concat') return [...cloneValue(a), ...cloneValue(b)];
    if (options.arrayMerge === 'byIndex') {
      const out = cloneValue(a);
      b.forEach((item, i) => {
        out[i] = isPlainObject(out[i]) && isPlainObject(item) ? mergeTwo(out[i], item) : cloneValue(item);
      });
      return out;
    }
    return cloneValue(b); // replace
  }

  // target is already a fresh clone owned by us -> safe to write into
  function mergeTwo(target, source) {
    for (const key of Reflect.ownKeys(source)) {
      if (UNSAFE_KEYS.has(key)) continue;
      const s = source[key];
      const t = target[key];
      if (s === undefined) continue;
      if (isPlainObject(t) && isPlainObject(s)) target[key] = mergeTwo(t, s);
      else if (Array.isArray(t) && Array.isArray(s)) target[key] = mergeArrays(t, s);
      else target[key] = cloneValue(s);
    }
    return target;
  }

  const sources = args.filter((a) => a != null);
  return sources.reduce((acc, src) => mergeTwo(acc, src), {});
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Short recursive functional version (common interview answer).
 *     Pros: compact, pure. Cons: arrays replaced only; no cycles; copies
 *     objects repeatedly via spread.
 */
function deepMergeShort(a, b) {
  const out = { ...a };
  for (const [key, value] of Object.entries(b)) {
    out[key] = isPlainObject(value) && isPlainObject(a[key]) ? deepMergeShort(a[key], value) : value;
  }
  return out;
}

/*
 * (b) structuredClone(target) + mutating merge. Pros: easy cloning of
 *     Dates/Maps too. Cons: structuredClone throws on functions and class
 *     instances lose their prototype.
 *
 * (c) Object.assign / spread — SHALLOW only. Fine when you know the shape
 *     is one level deep (e.g. React state: { ...state, user: { ...state.user, name } }).
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Start with deepMergeShort (5 lines, pure), state the rules you chose
 *   (arrays replace, plain objects only). Then upgrade: prototype pollution
 *   guard, undefined skipping, array strategy, cycles -> Approach 2.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why not JSON.parse(JSON.stringify(...)) then merge? -> drops
 *     undefined/functions, converts Dates to strings, throws on cycles/BigInt.
 * Q2. What is prototype pollution and how does merge cause it?
 *     -> JSON.parse('{"__proto__":{"admin":true}}') creates an OWN key
 *        "__proto__". A naive merge does target["__proto__"].admin = true,
 *        i.e. Object.prototype.admin = true. Skip unsafe keys.
 * Q3. Difference between lodash merge, mergeWith, defaultsDeep?
 *     -> merge: source wins; mergeWith: custom callback per key (e.g. concat
 *        arrays); defaultsDeep: fills only MISSING keys (target wins).
 * Q4. Should null in the source overwrite? -> Usually yes (explicit "clear").
 *     undefined is usually skipped. Clarify.
 * Q5. Handle symbols as keys? -> Reflect.ownKeys includes symbols;
 *     Object.keys/entries do not.
 * Q6. Complexity? -> O(N) total keys; recursion depth = nesting depth.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. typeof x === "object" as the recursion check -> includes null, arrays,
 *    Dates, Maps.
 * 2. Mutating the first argument (Object.assign(target, ...) style) and
 *    breaking the caller's defaults object for the next call.
 * 3. Using for...in without own-property checks -> merges inherited keys.
 * 4. Copying nested objects by reference -> result shares objects with
 *    source; later edits leak across.
 * 5. Forgetting `__proto__` guard (security issue).
 * 6. Assuming spread is deep.
 */

// ==========================================================================
// 7. RUN & TEST   (node 09-deep-merge-objects.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const a = { a: 1, b: { x: 1, y: 2 } };
const b = { b: { y: 3, z: 4 }, c: 5 };
const expected = { a: 1, b: { x: 1, y: 3, z: 4 }, c: 5 };

check('spread is shallow', { ...a, ...b }, { a: 1, b: { y: 3, z: 4 }, c: 5 });
check('short version', deepMergeShort(a, b), expected);
check('optimized', deepMerge(a, b), expected);
check('inputs untouched', a, { a: 1, b: { x: 1, y: 2 } });

const naiveTarget = { b: { x: 1 } };
deepMergeNaive(naiveTarget, { b: { y: 2 } });
check('naive mutates target', naiveTarget, { b: { x: 1, y: 2 } });
check('naive breaks null', deepMergeNaive({}, { n: null }), { n: {} });

check('three sources', deepMerge({ a: 1 }, { b: { c: 1 } }, { b: { d: 2 } }), { a: 1, b: { c: 1, d: 2 } });
check('skip undefined', deepMerge({ a: 1 }, { a: undefined }), { a: 1 });
check('null overwrites', deepMerge({ a: { x: 1 } }, { a: null }), { a: null });
check('arrays replace (default)', deepMerge({ l: [1, 2] }, { l: [3] }), { l: [3] });
check('arrays concat', deepMerge({ l: [1, 2] }, { l: [3] }, { arrayMerge: 'concat', __options: true }), { l: [1, 2, 3] });
check(
  'arrays byIndex',
  deepMerge({ l: [{ a: 1 }, { b: 1 }] }, { l: [{ a: 2, c: 3 }] }, { arrayMerge: 'byIndex', __options: true }),
  { l: [{ a: 2, c: 3 }, { b: 1 }] }
);

const d = new Date('2024-01-01T00:00:00Z');
check('Date copied as value', deepMerge({ when: { day: 1 } }, { when: d }).when === d, true);

const src = { nested: { deep: { v: 1 } } };
const merged = deepMerge({}, src);
merged.nested.deep.v = 99;
check('result does not share nested refs', src.nested.deep.v, 1);

const malicious = JSON.parse('{"__proto__": {"polluted": true}, "safe": 1}');
const res = deepMerge({}, malicious);
check('pollution blocked', [{}.polluted, res.safe], [undefined, 1]);

const sym = Symbol('id');
check('symbol keys kept', deepMerge({}, { [sym]: 7 })[sym], 7);

const cyclic = { name: 'c' };
cyclic.self = cyclic;
const mc = deepMerge({}, { root: cyclic });
check('cycle handled', mc.root.self === mc.root && mc.root !== cyclic, true);

check('no args', deepMerge(), {});
check('null sources ignored', deepMerge(null, { a: 1 }, undefined), { a: 1 });
