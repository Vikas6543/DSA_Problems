/**
 * ==========================================================================
 * JS Fundamentals | Q06: Shallow Copy vs Deep Clone (write deepClone)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Explain shallow vs deep copy, then implement deepClone(value) that
 *    returns a fully independent copy.
 *
 *      const a = { user: { name: 'A' }, tags: ['x'] };
 *      const b = deepClone(a);
 *      b.user.name = 'B'; b.tags.push('y');
 *      a.user.name -> 'A', a.tags -> ['x']           (original untouched)
 *
 *    Must handle: nested objects & arrays, Date, RegExp, Map, Set,
 *    circular references (obj.self = obj), and keep primitives/functions as is.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question:
 *        SHALLOW copy = new outer container, but nested objects are SHARED.
 *        DEEP clone   = new container AND new copies of everything inside,
 *                       recursively.
 *      Ask: Which types must be supported? Circular refs? Preserve
 *      prototypes (class instances)? Copy symbol keys? Functions?
 *    - Identifying the expected output: a new value, structurally equal,
 *      sharing NO mutable object with the input.
 *    - Thinking about a solution: "a value is either a primitive (return it)
 *      or a container (create an empty one of the same kind and fill it by
 *      cloning each child)". That is recursion. Then add special cases:
 *      Date, RegExp, Map, Set, and a WeakMap cache for cycles.
 *    - Edge cases: null (typeof 'object'!), arrays vs objects, Date,
 *      RegExp with flags/lastIndex, Map with object keys, Set, circular
 *      refs, same object referenced twice (should stay shared in the clone),
 *      symbol keys, undefined values, functions.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (shallow copies and the JSON trick)
// ==========================================================================
/*
 * Shallow copy options: {...obj}, Object.assign({}, obj), [...arr],
 * arr.slice(), Array.from(arr). All copy ONE level only.
 *
 * The JSON trick: JSON.parse(JSON.stringify(obj)) gives a deep copy for
 * pure JSON data, but has big limitations:
 *   | input                 | after JSON round trip          |
 *   |-----------------------|--------------------------------|
 *   | Date                  | ISO string (not a Date)        |
 *   | undefined / function  | key removed (null in arrays)   |
 *   | NaN / Infinity        | null                           |
 *   | Map / Set             | {} (empty object)              |
 *   | RegExp                | {}                             |
 *   | BigInt                | throws TypeError               |
 *   | circular reference    | throws TypeError               |
 *   | class instance        | plain object (prototype lost)  |
 *
 * Time: O(n) where n = total number of values (each visited once).
 * Space: O(n) — the JSON string plus the new object.
 */
function shallowCopy(obj) {
  return Array.isArray(obj) ? [...obj] : { ...obj };
}

function deepCloneJSON(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (recursive deepClone with WeakMap)
// ==========================================================================
/*
 * Why approach 1 can be improved: we need correct types (Date, Map, Set,
 * RegExp) and must survive circular references.
 *
 * Logic:
 *   1. Primitive or function -> return as is (functions are not cloned;
 *      they are usually treated as immutable behaviour).
 *   2. Already cloned this object? (WeakMap lookup) -> return that clone.
 *      This handles cycles AND keeps shared references shared.
 *   3. Date -> new Date(time). RegExp -> new RegExp(source, flags).
 *   4. Map -> new Map, clone keys and values. Set -> new Set, clone items.
 *   5. Array / object -> create empty container with the SAME prototype,
 *      REGISTER it in the WeakMap BEFORE recursing (crucial for cycles),
 *      then clone every own key (including symbol keys).
 *
 * Dry run on a = { x: 1, self: <a> }:
 *   | call            | seen (WeakMap)   | action                          |
 *   |-----------------|------------------|---------------------------------|
 *   | clone(a)        | {}               | create c = {}, seen[a] = c      |
 *   |  clone(1)       |                  | primitive -> 1, c.x = 1         |
 *   |  clone(a)       | { a -> c }       | found! return c, c.self = c     |
 *   Result: c = { x: 1, self: c } — a NEW cycle, no infinite loop.
 *
 * Time: O(n) — every value is visited once (the WeakMap stops repeats).
 *       Double the data, double the work.
 * Space: O(n) for the clone + WeakMap, plus O(d) recursion stack where d is
 *        the nesting depth.
 *
 * WHY WeakMap: keys are objects, and it holds them weakly, so the cache
 * doesn't prevent garbage collection. A Map would also work for one call.
 */
function deepClone(value, seen = new WeakMap()) {
  // 1. primitives (and functions) are returned as is
  if (value === null || typeof value !== 'object') return value;

  // 2. cycles / shared references
  if (seen.has(value)) return seen.get(value);

  // 3. special built-ins
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp) {
    const re = new RegExp(value.source, value.flags);
    re.lastIndex = value.lastIndex;
    return re;
  }

  // 4. Map and Set
  if (value instanceof Map) {
    const result = new Map();
    seen.set(value, result);
    value.forEach((v, k) => result.set(deepClone(k, seen), deepClone(v, seen)));
    return result;
  }
  if (value instanceof Set) {
    const result = new Set();
    seen.set(value, result);
    value.forEach((v) => result.add(deepClone(v, seen)));
    return result;
  }

  // 5. arrays and objects (keep the prototype so class instances survive)
  const result = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  seen.set(value, result); // register BEFORE recursing
  for (const key of Reflect.ownKeys(value)) {
    // Reflect.ownKeys includes symbol keys and non-enumerable ones;
    // we copy only enumerable own properties (like spread does)
    if (Object.prototype.propertyIsEnumerable.call(value, key)) {
      result[key] = deepClone(value[key], seen);
    }
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) structuredClone (built into browsers and Node 17+).
 *     Pros: native, fast, handles Date, RegExp, Map, Set, typed arrays,
 *     circular refs, BigInt, Error.
 *     Cons: THROWS on functions and DOM nodes; drops prototypes (class
 *     instances become plain objects); doesn't copy symbol keys or
 *     getters (it copies their values).
 *
 * (b) Simple recursive version (common first answer in interviews) —
 *     only objects & arrays, no cycles. Good to write first, then improve.
 */
function deepCloneSimple(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(deepCloneSimple);
  const out = {};
  for (const key in value) {
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      out[key] = deepCloneSimple(value[key]);
    }
  }
  return out;
}

/*
 * (c) Iterative version with an explicit stack — avoids "Maximum call stack
 *     size exceeded" on extremely deep data (e.g. 100k-level linked list).
 *     Handles objects/arrays + cycles.
 */
function deepCloneIterative(root) {
  if (root === null || typeof root !== 'object') return root;
  const seen = new Map();
  const rootCopy = Array.isArray(root) ? [] : {};
  seen.set(root, rootCopy);
  const stack = [[root, rootCopy]];
  while (stack.length) {
    const [src, dest] = stack.pop();
    for (const key of Object.keys(src)) {
      const v = src[key];
      if (v === null || typeof v !== 'object') {
        dest[key] = v;
      } else if (seen.has(v)) {
        dest[key] = seen.get(v);
      } else {
        const copy = Array.isArray(v) ? [] : {};
        seen.set(v, copy);
        dest[key] = copy;
        stack.push([v, copy]);
      }
    }
  }
  return rootCopy;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   1. Explain shallow vs deep with a nested example.
 *   2. Mention JSON trick + its limits, and structuredClone for real apps.
 *   3. Write deepCloneSimple, then UPGRADE it to deepClone: add Date/RegExp,
 *      Map/Set, and the WeakMap for cycles. Saying "register the clone in
 *      the WeakMap before recursing" shows real understanding.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Should functions be cloned?
 *     Usually no — share them. Cloning via fn.toString()/new Function loses
 *     closures and is unsafe.
 * Q2: How do you preserve class instances?
 *     Object.create(Object.getPrototypeOf(value)) as we did.
 * Q3: Why WeakMap instead of Map?
 *     Object keys held weakly -> no memory leak if the cache outlives the call.
 * Q4: Does Object.assign deep copy? No; it also triggers setters on target
 *     and copies getters' VALUES.
 * Q5: Is spread faster than deep clone? Yes — O(top-level keys) vs O(all
 *     nested values). Prefer shallow copies + immutable updates in React.
 * Q6: How to deep clone in React state updates without a full clone?
 *     Copy only the path you change: { ...s, a: { ...s.a, b: newB } }.
 * Q7: What about property descriptors (getters, non-writable)?
 *     Use Object.getOwnPropertyDescriptors + Object.defineProperties.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting `typeof null === 'object'` -> crash on null values.
 * 2. Treating arrays as objects -> clone becomes { '0': ..., '1': ... }.
 * 3. Using `for...in` without hasOwnProperty -> copies inherited props.
 * 4. Registering in the cache AFTER recursing -> infinite recursion on cycles.
 * 5. Cloning Date with {...date} -> {} (Date has no own enumerable props).
 * 6. Believing JSON clone is "deep clone" for all data (see table).
 * 7. Using structuredClone on objects with functions -> DataCloneError.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

// Shallow copy shares nested objects
const original = { user: { name: 'A' }, tags: ['x'] };
const shallow = shallowCopy(original);
shallow.user.name = 'changed';
check('shallow copy shares nested object', original.user.name, 'changed');

// JSON limits
const jsonInput = { d: new Date(0), u: undefined, n: NaN, m: new Map([[1, 2]]), f() {} };
const jsonOut = deepCloneJSON(jsonInput);
check('JSON: Date becomes string', typeof jsonOut.d, 'string');
check('JSON: undefined & function keys dropped', ['u' in jsonOut, 'f' in jsonOut], [false, false]);
check('JSON: NaN -> null, Map -> {}', [jsonOut.n, jsonOut.m], [null, {}]);
const cyc = { a: 1 };
cyc.self = cyc;
let jsonErr = null;
try {
  deepCloneJSON(cyc);
} catch (e) {
  jsonErr = e.constructor.name;
}
check('JSON: circular throws', jsonErr, 'TypeError');

// deepClone full test
class Point {
  constructor(x) {
    this.x = x;
  }
  getX() {
    return this.x;
  }
}
const sym = Symbol('id');
const shared = { s: 1 };
const src = {
  num: 1,
  str: 'a',
  nested: { deep: { arr: [1, { z: 2 }] } },
  date: new Date(1000),
  re: /ab+c/gi,
  map: new Map([[{ k: 1 }, { v: 1 }]]),
  set: new Set([1, { y: 2 }]),
  point: new Point(5),
  fn: () => 'hi',
  [sym]: 'symbolValue',
  a: shared,
  b: shared,
};
src.self = src;

const c = deepClone(src);
c.nested.deep.arr[1].z = 99;
check('deepClone: nested independent', src.nested.deep.arr[1].z, 2);
check('deepClone: Date copied', [c.date instanceof Date, c.date.getTime(), c.date !== src.date], [true, 1000, true]);
check('deepClone: RegExp copied', [c.re instanceof RegExp, c.re.source, c.re.flags, c.re !== src.re], [true, 'ab+c', 'gi', true]);
const [mk, mv] = [...c.map.entries()][0];
const [smk, smv] = [...src.map.entries()][0];
check('deepClone: Map keys/values cloned', [mk !== smk, mv !== smv, mv.v], [true, true, 1]);
const cSetObj = [...c.set][1];
check('deepClone: Set items cloned', [c.set.has(1), cSetObj !== [...src.set][1], cSetObj.y], [true, true, 2]);
check('deepClone: class prototype kept', [c.point instanceof Point, c.point.getX()], [true, 5]);
check('deepClone: function shared', c.fn === src.fn, true);
check('deepClone: symbol key copied', c[sym], 'symbolValue');
check('deepClone: circular ref preserved', [c.self === c, c.self !== src], [true, true]);
check('deepClone: shared refs stay shared', [c.a === c.b, c.a !== shared], [true, true]);
check('deepClone: primitives', [deepClone(5), deepClone(null), deepClone('x')], [5, null, 'x']);

// structuredClone
const sc = structuredClone({ d: new Date(0), m: new Map([[1, 'a']]), self: null });
check('structuredClone: Date & Map', [sc.d instanceof Date, sc.m.get(1)], [true, 'a']);
let scErr = null;
try {
  structuredClone({ f() {} });
} catch (e) {
  scErr = e.name;
}
check('structuredClone: functions throw', scErr, 'DataCloneError');
check('structuredClone: prototype lost', structuredClone(new Point(1)) instanceof Point, false);

// simple + iterative
const simpleSrc = { a: [1, { b: 2 }], c: { d: 3 } };
const simple = deepCloneSimple(simpleSrc);
simple.a[1].b = 100;
check('deepCloneSimple independent', simpleSrc.a[1].b, 2);
const iterSrc = { a: [1, { b: 2 }], c: { d: 3 } };
iterSrc.c.loop = iterSrc;
const iter = deepCloneIterative(iterSrc);
iter.a[1].b = 100;
check('deepCloneIterative independent + cycle', [iterSrc.a[1].b, iter.c.loop === iter], [2, true]);

// very deep nesting: iterative survives where recursion might not
let deep = {};
const head = deep;
for (let i = 0; i < 20000; i++) {
  deep.next = {};
  deep = deep.next;
}
let depth = 0;
let node = deepCloneIterative(head);
while (node.next) {
  node = node.next;
  depth++;
}
check('deepCloneIterative handles 20000 levels', depth, 20000);
