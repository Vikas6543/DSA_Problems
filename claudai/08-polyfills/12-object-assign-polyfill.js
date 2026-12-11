/**
 * ==========================================================================
 * Polyfills | Q12: Object.assign Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Object.myAssign(target, ...sources).
 *
 *    Object.myAssign({ a: 1 }, { b: 2 }, { a: 3 })  -> { a: 3, b: 2 } (same target object)
 *    Object.myAssign({}, null, "hi")                -> { 0: "h", 1: "i" }
 *    Object.myAssign(null, {})                      -> TypeError
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Static method (on Object, not on a prototype), so we add
 *      Object.myAssign — no callback, no thisArg, no holes concept.
 *    - target = ToObject(target): null/undefined -> TypeError; primitives
 *      get boxed (Object.assign(1) returns a Number object).
 *    - Sources processed LEFT to RIGHT; later sources overwrite earlier keys.
 *    - null/undefined sources are SKIPPED silently.
 *    - Copies only OWN, ENUMERABLE properties — both string keys AND symbol
 *      keys (Reflect.ownKeys order: integer keys, strings, then symbols).
 *    - Uses [[Get]] on the source (getters are INVOKED, the value is copied)
 *      and [[Set]] on the target (setters on the target are TRIGGERED).
 *    - Shallow copy: nested objects are shared by reference.
 *    - Returns the TARGET object itself (mutated), not a new object.
 *    - Errors: TypeError for null/undefined target; TypeError when writing
 *      to a read-only/frozen target property (assignment runs in strict mode).
 *      If an error occurs midway, earlier properties stay copied.
 *
 *    WHY WE DON'T OVERWRITE NATIVE Object.assign:
 *    Redux reducers, React props merging and countless libraries use it.
 *    Any small difference (symbols, getters, error behaviour) would silently
 *    change their output. Polyfills install only when missing
 *    (`if (typeof Object.assign !== "function")`). We use Object.myAssign.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "copy own enumerable props from sources
 *      into target, later wins". Ask: symbols? getters? deep or shallow?
 *    - Identifying the expected output: the mutated target.
 *    - Thinking about a solution: for each source, for...in + hasOwnProperty.
 *      Then improve: symbols are missed by for...in -> use Reflect.ownKeys
 *      + propertyIsEnumerable.
 *    - Edge cases: null target, null sources, string sources, symbol keys,
 *      non-enumerable props, inherited props, getters, frozen target.
 */
"use strict"; // strict mode: assignments to read-only props throw (like the spec)

function defineStatic(name, fn) {
  if (typeof Object[name] !== "function") {
    Object.defineProperty(Object, name, {
      value: fn, writable: true, configurable: true, enumerable: false,
    });
  }
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: for each source, for (key in source) target[key] = source[key].
 *
 * Problems:
 *   - for...in includes INHERITED enumerable props (wrong).
 *   - Symbol keys are skipped (wrong).
 *   - null target is not rejected.
 *
 * Dry run: ({a:1}, {b:2}, {a:3})
 *   source {b:2}: target.b = 2  -> {a:1, b:2}
 *   source {a:3}: target.a = 3  -> {a:3, b:2}
 *
 * Time: O(total keys across sources). Space: O(1) extra (mutates target).
 */
defineStatic("myAssignNaive", function (target, ...sources) {
  for (const src of sources) {
    for (const key in src) target[key] = src[key];
  }
  return target;
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Steps:
 *   1. target == null -> TypeError. to = Object(target).
 *   2. For each source (in order):
 *        skip if null/undefined
 *        from = Object(source)               // "hi" -> String {0:"h",1:"i"}
 *        for key of Reflect.ownKeys(from):   // strings + symbols, own only
 *          if propertyIsEnumerable(key): to[key] = from[key]
 *          (plain assignment = [[Set]] -> setters run; in strict mode a
 *           read-only prop throws TypeError just like native)
 *   3. Return to.
 *
 * Dry run: Object.myAssign({}, { a: 1, [s]: 2 }, null, "hi")
 *   src1 keys ["a", s] both enumerable -> {a:1, [s]:2}
 *   null -> skipped
 *   "hi" -> String object own keys ["0","1","length"]; length not enumerable
 *        -> {a:1, [s]:2, 0:"h", 1:"i"}
 *
 * Time: O(K), K = total own keys of all sources. Space: O(k) for the key
 * list of the current source.
 * WHY: Reflect.ownKeys + propertyIsEnumerable is exactly "own enumerable
 * string and symbol keys", the set the spec copies.
 */
defineStatic("myAssign", function myAssign(target, ...sources) {
  if (target === null || target === undefined) {
    throw new TypeError("Cannot convert undefined or null to object");
  }
  const to = Object(target);
  for (const source of sources) {
    if (source === null || source === undefined) continue;
    const from = Object(source);
    for (const key of Reflect.ownKeys(from)) {
      if (Object.prototype.propertyIsEnumerable.call(from, key)) {
        to[key] = from[key];
      }
    }
  }
  return to;
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Object.keys + Object.getOwnPropertySymbols (pre-Reflect style):
 *    keys = Object.keys(from).concat(Object.getOwnPropertySymbols(from)
 *           .filter(s => propertyIsEnumerable.call(from, s)))
 *    Same behaviour, more code.
 *
 * B) Spread {...a, ...b}: creates a NEW object, uses [[DefineOwnProperty]]
 *    (target setters NOT triggered). Great for immutability; not the same as assign.
 *
 * C) Copying descriptors (keeps getters as getters):
 *    Object.defineProperties(target, Object.getOwnPropertyDescriptors(src))
 *    Useful for mixins with accessors — assign would flatten getters to values.
 *
 * D) Deep merge — different problem (recursion for plain objects).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2; mention that assign is
 * SHALLOW and the spread / descriptor alternatives.
 */
function assignKeysSymbols(target, ...sources) {
  const to = Object(target);
  for (const s of sources) {
    if (s == null) continue;
    const from = Object(s);
    const syms = Object.getOwnPropertySymbols(from).filter((k) =>
      Object.prototype.propertyIsEnumerable.call(from, k)
    );
    for (const k of [...Object.keys(from), ...syms]) to[k] = from[k];
  }
  return to;
}

function assignWithDescriptors(target, ...sources) {
  for (const s of sources) {
    if (s != null) Object.defineProperties(target, Object.getOwnPropertyDescriptors(s));
  }
  return target;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Is Object.assign a deep copy? No — nested objects are shared.
 *     Use structuredClone for deep copies (no functions/DOM nodes).
 * Q2. Object.assign vs spread? assign mutates target and triggers setters;
 *     spread creates a new object and defines props.
 * Q3. How to avoid mutating the first argument? Object.assign({}, a, b).
 * Q4. What happens with getters in sources? They're called; the VALUE is copied.
 * Q5. Does it copy non-enumerable or inherited props? No.
 * Q6. Write a deepMerge. Recurse when both values are plain objects.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using for...in without hasOwnProperty -> copies inherited props.
 * 2. Forgetting symbol keys.
 * 3. Returning a new object instead of the target.
 * 4. Throwing on null/undefined SOURCES (they must be skipped).
 * 5. Expecting a deep copy: state.user.name changes leak between copies.
 * 6. Object.assign(state, changes) in Redux -> mutates state; use
 *    Object.assign({}, state, changes).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}
function describe(obj) { // includes symbols in a printable way
  return Reflect.ownKeys(obj).map((k) => [String(k), obj[k]]);
}

check("basic merge", Object.myAssign({ a: 1 }, { b: 2 }, { a: 3 }), Object.assign({ a: 1 }, { b: 2 }, { a: 3 }));
const t = {};
check("returns same target", Object.myAssign(t, { x: 1 }) === t, true);
check("null/undefined sources skipped", Object.myAssign({}, null, undefined, { z: 1 }), Object.assign({}, null, undefined, { z: 1 }));
check("string source", Object.myAssign({}, "hi"), Object.assign({}, "hi"));
check("number/boolean sources ignored", Object.myAssign({}, 5, true), Object.assign({}, 5, true));

const sym = Symbol("id");
check("symbol keys", describe(Object.myAssign({}, { [sym]: 7, a: 1 })), describe(Object.assign({}, { [sym]: 7, a: 1 })));

const proto = { inherited: true };
const child = Object.create(proto);
child.own = 1;
Object.defineProperty(child, "hidden", { value: 2, enumerable: false });
check("own enumerable only", Object.myAssign({}, child), Object.assign({}, child));
check("naive copies inherited (limitation)", Object.myAssignNaive({}, child), { own: 1, inherited: true });

const withGetter = { get now() { return "computed"; } };
check("getter value copied", Object.getOwnPropertyDescriptor(Object.myAssign({}, withGetter), "now").value, "computed");
const log = [];
const withSetter = { set v(x) { log.push(x); } };
Object.myAssign(withSetter, { v: 9 });
check("target setter triggered", log, [9]);

const nested = { inner: { n: 1 } };
const copy = Object.myAssign({}, nested);
copy.inner.n = 99;
check("shallow copy shares nested", nested.inner.n, 99);
check("primitive target boxed", typeof Object.myAssign(1), typeof Object.assign(1));
check("keys+symbols alternative", describe(assignKeysSymbols({}, { [sym]: 1, b: 2 })), describe(Object.assign({}, { [sym]: 1, b: 2 })));
const desc = assignWithDescriptors({}, withGetter);
check("descriptor alternative keeps getter", typeof Object.getOwnPropertyDescriptor(desc, "now").get, "function");

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("null target TypeError", errName(() => Object.myAssign(null, {})), errName(() => Object.assign(null, {})));
check("frozen target TypeError", errName(() => Object.myAssign(Object.freeze({ a: 1 }), { a: 2 })), errName(() => Object.assign(Object.freeze({ a: 1 }), { a: 2 })));
