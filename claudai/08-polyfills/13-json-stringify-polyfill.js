/**
 * ==========================================================================
 * Polyfills | Q13: JSON.stringify Polyfill
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement JSON.myStringify(value) (and, as an upgrade, support the
 *    `replacer` function/array and `space` arguments).
 *
 *    JSON.myStringify({ a: 1, b: [true, null] })   -> '{"a":1,"b":[true,null]}'
 *    JSON.myStringify({ f() {}, u: undefined })    -> '{}'
 *    JSON.myStringify([undefined, () => 1, NaN])   -> '[null,null,null]'
 *    JSON.myStringify(undefined)                   -> undefined (not a string!)
 *
 *    NATIVE SPEC BEHAVIOUR (the rules interviewers test):
 *    - Strings: wrapped in double quotes; escape " \ and control chars
 *      (\n \t \b \f \r, others as \u00XX); lone surrogates -> \uXXXX.
 *    - Numbers: finite -> String(n); NaN / Infinity / -Infinity -> "null".
 *      -0 -> "0".
 *    - Booleans -> "true"/"false"; null -> "null".
 *    - undefined, functions, symbols:
 *        as an object property -> the property is OMITTED
 *        inside an array       -> written as null
 *        at the top level      -> returns undefined (the value, not a string)
 *    - BigInt -> TypeError ("Do not know how to serialize a BigInt").
 *    - Objects with toJSON(key) -> toJSON's result is serialized (Date does this).
 *    - Boxed primitives (new String("x")) are unwrapped.
 *    - Only OWN ENUMERABLE STRING keys; symbol keys ignored.
 *    - Map / Set / RegExp -> "{}" (no own enumerable props).
 *    - Circular reference -> TypeError ("Converting circular structure to JSON").
 *    - Array holes -> null.
 *    - replacer(key, value) called with `this` = holder object, first with
 *      key "" for the root. Array replacer = allow-list of keys.
 *    - space: number (max 10) or string (first 10 chars) for indentation.
 *
 *    WHY WE DON'T OVERWRITE NATIVE JSON.stringify:
 *    Every fetch body, localStorage write and logging library relies on it.
 *    Native is implemented in C++ and is much faster; a JS version with any
 *    small difference would corrupt data sent to servers. We use myStringify
 *    and compare outputs with the native one.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: convert any value to a JSON string by
 *      checking its TYPE. It's a recursive "switch on type" problem.
 *    - Identifying the expected output: a string, or undefined.
 *    - Thinking about a solution: handle primitives first, then arrays
 *      (recurse each item), then objects (recurse each own key). Then add
 *      the special rules: undefined/function omission, NaN, toJSON, cycles.
 *    - Edge cases: nested arrays/objects, empty {} and [], Date, NaN,
 *      undefined in array vs object, strings with quotes/newlines, cycles,
 *      BigInt, symbols, toJSON, sparse arrays.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

function defineStatic(name, fn) {
  if (typeof JSON[name] !== "function") {
    Object.defineProperty(JSON, name, { value: fn, writable: true, configurable: true, enumerable: false });
  }
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: typeof switch + recursion, no special cases.
 *
 * Problems:
 *   - Strings not escaped: 'say "hi"' produces broken JSON.
 *   - undefined/functions printed as "undefined" (invalid JSON).
 *   - NaN printed as "NaN" (invalid JSON).
 *   - Dates become "{}" (no toJSON support).
 *   - Circular objects -> infinite recursion -> RangeError.
 *
 * Dry run: { a: 1, b: [true] }
 *   object -> keys a, b
 *   a: 1 -> "1"; b: array -> [ "true" ] -> "[true]"
 *   -> '{"a":1,"b":[true]}'
 *
 * Time: O(N) where N = total number of values in the structure.
 * Space: O(N) for the output + O(d) recursion depth.
 */
function stringifyNaive(value) {
  if (value === null) return "null";
  if (typeof value === "string") return `"${value}"`;
  if (typeof value !== "object") return String(value);
  if (Array.isArray(value)) return `[${value.map(stringifyNaive).join(",")}]`;
  return `{${Object.keys(value).map((k) => `"${k}":${stringifyNaive(value[k])}`).join(",")}}`;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Structure (mirrors spec SerializeJSONProperty):
 *   serialize(holder, key):
 *     value = holder[key]
 *     1. if value has toJSON function -> value = value.toJSON(key)
 *     2. if replacerFn -> value = replacerFn.call(holder, key, value)
 *     3. unwrap boxed Number/String/Boolean
 *     4. null -> "null"; true/false; string -> quote(value)
 *        number -> isFinite ? String(value) : "null"
 *        bigint -> TypeError
 *        object (not callable) -> array ? serializeArray : serializeObject
 *        anything else (undefined, function, symbol) -> undefined
 *   serializeArray: each item -> serialize(arr, i) ?? "null"
 *   serializeObject: each own enumerable string key (or allow-list) ->
 *       skip if serialize returns undefined
 *   Cycle detection: a `stack` of objects currently being serialized.
 *   Indentation: track `indent` (current) and `gap` (one level).
 *
 * Dry run: JSON.myStringify({ d: [1, undefined], f() {} })
 *   root wrapper {"": obj} -> serialize(wrapper, "")
 *   obj is object -> keys ["d", "f"]
 *     d: array -> 1 -> "1"; undefined -> undefined -> "null" => "[1,null]"
 *     f: function -> undefined -> key skipped
 *   => '{"d":[1,null]}'
 *
 * Time: O(N) values visited once (+ string escaping cost per character).
 * Space: O(N) output, O(d) for the recursion and the cycle stack.
 * WHY: each special case is handled exactly where the spec handles it,
 * so array vs object treatment of undefined comes out right automatically.
 */
const ESCAPES = { '"': '\\"', "\\": "\\\\", "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t" };

function quote(str) {
  let out = '"';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (ESCAPES[ch]) {
      out += ESCAPES[ch];
    } else if (code < 0x20) {
      out += "\\u" + code.toString(16).padStart(4, "0");
    } else if (code >= 0xd800 && code <= 0xdfff) {
      // keep valid surrogate pairs; escape lone surrogates (well-formed JSON.stringify)
      const next = str.charCodeAt(i + 1);
      if (code <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) {
        out += ch + str[i + 1];
        i++;
      } else {
        out += "\\u" + code.toString(16);
      }
    } else {
      out += ch;
    }
  }
  return out + '"';
}

defineStatic("myStringify", function myStringify(value, replacer, space) {
  let replacerFn = null;
  let allowList = null;
  if (typeof replacer === "function") {
    replacerFn = replacer;
  } else if (Array.isArray(replacer)) {
    allowList = [];
    for (const item of replacer) {
      let k;
      if (typeof item === "string") k = item;
      else if (typeof item === "number" || item instanceof Number || item instanceof String) k = String(item);
      if (k !== undefined && !allowList.includes(k)) allowList.push(k);
    }
  }

  if (space instanceof Number) space = Number(space);
  else if (space instanceof String) space = String(space);
  let gap = "";
  if (typeof space === "number") gap = " ".repeat(Math.min(10, Math.max(0, Math.trunc(space) || 0)));
  else if (typeof space === "string") gap = space.slice(0, 10);

  const stack = [];
  let indent = "";

  function serialize(holder, key) {
    let val = holder[key];
    if (val !== null && (typeof val === "object" || typeof val === "bigint")) {
      const toJSON = val.toJSON;
      if (typeof toJSON === "function") val = toJSON.call(val, key);
    }
    if (replacerFn) val = replacerFn.call(holder, key, val);

    if (typeof val === "object" && val !== null) {
      if (val instanceof Number) val = Number(val);
      else if (val instanceof String) val = String(val);
      else if (val instanceof Boolean) val = val.valueOf();
    }

    if (val === null) return "null";
    if (val === true) return "true";
    if (val === false) return "false";
    if (typeof val === "string") return quote(val);
    if (typeof val === "number") return Number.isFinite(val) ? String(val) : "null";
    if (typeof val === "bigint") throw new TypeError("Do not know how to serialize a BigInt");
    if (typeof val === "object") return Array.isArray(val) ? serializeArray(val) : serializeObject(val);
    return undefined; // undefined, function, symbol
  }

  function enter(obj) {
    if (stack.includes(obj)) throw new TypeError("Converting circular structure to JSON");
    stack.push(obj);
    const stepback = indent;
    indent += gap;
    return stepback;
  }

  function wrap(open, parts, close, stepback) {
    let res;
    if (parts.length === 0) res = open + close;
    else if (gap === "") res = open + parts.join(",") + close;
    else res = `${open}\n${indent}${parts.join(`,\n${indent}`)}\n${stepback}${close}`;
    stack.pop();
    indent = stepback;
    return res;
  }

  function serializeObject(obj) {
    const stepback = enter(obj);
    const keys = allowList || Object.keys(obj);
    const parts = [];
    for (const k of keys) {
      const str = serialize(obj, k);
      if (str !== undefined) parts.push(quote(k) + (gap ? ": " : ":") + str);
    }
    return wrap("{", parts, "}", stepback);
  }

  function serializeArray(arr) {
    const stepback = enter(arr);
    const parts = [];
    for (let i = 0; i < arr.length; i++) {
      const str = serialize(arr, String(i)); // keys are always strings ("0"), like native
      parts.push(str === undefined ? "null" : str);
    }
    return wrap("[", parts, "]", stepback);
  }

  return serialize({ "": value }, "");
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Cycle detection with a WeakSet instead of an array stack:
 *    O(1) lookup instead of O(depth). BUT you must delete on exit, otherwise
 *    a shared (non-circular) object referenced twice — {a: x, b: x} — would
 *    be wrongly reported as circular. Shown below in a compact version.
 *
 * B) Safe stringify that REPLACES cycles with "[Circular]" instead of
 *    throwing — common follow-up for logging. Done with a replacer + WeakSet
 *    (note: that simple version also marks shared non-circular refs).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: a compact version of Approach 2
 * covering primitives, NaN, undefined-in-array vs object, toJSON and
 * cycles. Add replacer/space only if asked.
 */
function stringifyCompact(value, seen = new WeakSet()) {
  if (value && typeof value.toJSON === "function") value = value.toJSON();
  if (value === null) return "null";
  switch (typeof value) {
    case "string": return quote(value);
    case "number": return Number.isFinite(value) ? String(value) : "null";
    case "boolean": return String(value);
    case "bigint": throw new TypeError("Do not know how to serialize a BigInt");
    case "object": {
      if (seen.has(value)) throw new TypeError("Converting circular structure to JSON");
      seen.add(value);
      let res;
      if (Array.isArray(value)) {
        res = "[" + Array.from(value, (v) => stringifyCompact(v, seen) ?? "null").join(",") + "]";
      } else {
        const parts = [];
        for (const k of Object.keys(value)) {
          const s = stringifyCompact(value[k], seen);
          if (s !== undefined) parts.push(quote(k) + ":" + s);
        }
        res = "{" + parts.join(",") + "}";
      }
      seen.delete(value);
      return res;
    }
    default: return undefined;
  }
}

function safeStringify(value) {
  const seen = new WeakSet();
  return JSON.stringify(value, (k, v) => {
    if (typeof v === "object" && v !== null) {
      if (seen.has(v)) return "[Circular]";
      seen.add(v);
    }
    return v;
  });
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why is JSON.parse(JSON.stringify(x)) a bad deep clone? Loses
 *     undefined, functions, symbols, Dates become strings, Map/Set become {},
 *     NaN -> null, throws on cycles and BigInt. Use structuredClone.
 * Q2. How do Dates serialize? Date.prototype.toJSON -> toISOString().
 * Q3. How to serialize a Map? JSON.stringify([...map]) or a replacer that
 *     converts Map to Object.fromEntries(map).
 * Q4. How do you handle circular refs? Track the current path (stack/WeakSet).
 * Q5. Order of keys? Integer-like keys ascending first, then string keys in
 *     insertion order (same as Object.keys).
 * Q6. Implement JSON.parse? Recursive-descent parser (much bigger question).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not escaping quotes/newlines -> invalid JSON.
 * 2. Treating undefined the same in arrays and objects.
 * 3. Printing NaN/Infinity as-is.
 * 4. typeof null === "object" — must check null BEFORE the object branch.
 * 5. Forgetting toJSON (Dates come out as {}).
 * 6. Cycle detection with a "seen" set that is never cleared -> false
 *    positives for shared references.
 * 7. Returning the string "undefined" for top-level undefined.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}
const U = (v) => (v === undefined ? "<undefined>" : v);

const shared = { s: 1 };
const samples = {
  "plain object": { a: 1, b: "x", c: [true, null] },
  "nested": { a: { b: { c: [1, [2, { d: 3 }]] } } },
  "empty": [{}, []],
  "undefined/function/symbol in object": { u: undefined, f() {}, s: Symbol("s"), ok: 1 },
  "undefined/function/symbol in array": [undefined, () => 1, Symbol("s")],
  "NaN/Infinity/-0": [NaN, Infinity, -Infinity, -0],
  "escaping": { q: 'say "hi"\n\ttab\\ \u0001', emoji: "😀", lone: "\ud800" },
  "Date (toJSON)": { when: new Date(0) },
  "boxed primitives": [new String("s"), new Number(5), new Boolean(false)],
  "Map/Set/RegExp": [new Map([[1, 2]]), new Set([1]), /x/g],
  "sparse array": [1, , 3],
  "symbol keys ignored": { [Symbol("k")]: 1, v: 2 },
  "shared (non-circular) ref": { a: shared, b: shared },
  "integer keys order": { b: 1, 2: "x", a: 2, 1: "y" },
  "custom toJSON": { toJSON(key) { return "key=" + key; } },
  "top-level string": "hello",
  "top-level number": 42,
  "top-level null": null,
};
for (const [label, v] of Object.entries(samples)) {
  check(`myStringify ${label}`, U(JSON.myStringify(v)), U(JSON.stringify(v)));
}
check("top-level undefined", U(JSON.myStringify(undefined)), U(JSON.stringify(undefined)));
check("top-level function", U(JSON.myStringify(() => 1)), U(JSON.stringify(() => 1)));

const data = { name: "A", age: 30, pass: "secret", tags: ["x", "y"] };
const hide = (k, v) => (k === "pass" ? undefined : v);
check("replacer function", JSON.myStringify(data, hide), JSON.stringify(data, hide));
check("replacer allow-list", JSON.myStringify(data, ["name", "tags", 0]), JSON.stringify(data, ["name", "tags", 0]));
check("space number", JSON.myStringify(data, null, 2), JSON.stringify(data, null, 2));
check("space string", JSON.myStringify({ a: [1, {}] }, null, "--"), JSON.stringify({ a: [1, {}] }, null, "--"));
check("space > 10 clamped", JSON.myStringify({ a: 1 }, null, 20), JSON.stringify({ a: 1 }, null, 20));
const keyLog = [];
JSON.myStringify({ a: [1] }, function (k, v) { keyLog.push(k); return v; });
check("replacer key order (root key '')", keyLog, ["", "a", "0"]);

for (const [label, v] of Object.entries(samples).slice(0, 7)) {
  check(`compact ${label}`, U(stringifyCompact(v)), U(JSON.stringify(v)));
}
check("compact shared ref ok", stringifyCompact({ a: shared, b: shared }), JSON.stringify({ a: shared, b: shared }));
check("naive breaks on quotes (limitation)", stringifyNaive({ q: 'a"b' }) === JSON.stringify({ q: 'a"b' }), false);

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
const circ = { name: "loop" };
circ.self = circ;
check("circular TypeError", errName(() => JSON.myStringify(circ)), errName(() => JSON.stringify(circ)));
check("compact circular TypeError", errName(() => stringifyCompact(circ)), "TypeError");
check("BigInt TypeError", errName(() => JSON.myStringify({ n: 1n })), errName(() => JSON.stringify({ n: 1n })));
check("safe stringify replaces cycles", safeStringify(circ), '{"name":"loop","self":"[Circular]"}');
