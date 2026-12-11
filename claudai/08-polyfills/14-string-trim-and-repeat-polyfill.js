/**
 * ==========================================================================
 * Polyfills | Q14: String.prototype.trim and repeat Polyfills
 * Difficulty: Beginner
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement String.prototype.myTrim (plus myTrimStart / myTrimEnd) and
 *    String.prototype.myRepeat(count).
 *
 *    "  hello world \n".myTrim()   -> "hello world"
 *    "ab".myRepeat(3)              -> "ababab"
 *    "ab".myRepeat(0)              -> ""
 *    "ab".myRepeat(-1)             -> RangeError
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    trim:
 *    - Removes WhiteSpace and LineTerminator characters from both ends:
 *      space, \t, \n, \v, \f, \r,   (non-breaking space), ﻿ (BOM),
 *       ,  - ,  ,  ,  ,  , 　.
 *      (This is exactly the set matched by regex \s in JS.)
 *    - Inner whitespace is kept. Returns a NEW string (strings are immutable).
 *    - `this` is converted with ToString: works on numbers via call
 *      (String.prototype.trim.call(42) -> "42").
 *    - TypeError if `this` is null/undefined.
 *    repeat:
 *    - count converted to integer (ToIntegerOrInfinity): "2" -> 2, 2.9 -> 2,
 *      NaN/undefined -> 0.
 *    - count < 0 or count === Infinity -> RangeError("Invalid count value").
 *    - count 0 -> "". Empty string repeated any finite count -> "".
 *    - Result too long (> max string length) -> RangeError.
 *    - No callbacks/thisArg/holes for string methods.
 *
 *    WHY WE DON'T OVERWRITE NATIVE trim / repeat:
 *    They are used for form validation, formatting and padding everywhere.
 *    Getting the whitespace set slightly wrong (e.g. forgetting  )
 *    would break input validation across the whole app. We use "my" names
 *    and install with `if (!String.prototype.myTrim)`.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: trim = find first and last non-space
 *      characters and slice between them. repeat = build a string of `count`
 *      copies. Ask: what counts as whitespace? negative counts?
 *    - Identifying the expected output: a new string.
 *    - Thinking about a solution: trim -> two pointers or regex.
 *      repeat -> loop concatenating (O(n) steps), then improve with
 *      "doubling" (exponentiation by squaring) for O(log n) steps.
 *    - Edge cases: all whitespace, empty string, unicode spaces, no
 *      whitespace; repeat with 0, negative, Infinity, fractional, string count.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

function define(name, fn) {
  if (!String.prototype[name]) {
    Object.defineProperty(String.prototype, name, {
      value: fn, writable: true, configurable: true, enumerable: false,
    });
  }
}
function thisToString(self, name) {
  if (self == null) throw new TypeError(`String.prototype.${name} called on null or undefined`);
  return String(self);
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * trim naive: only check " " (a plain space) from both ends.
 *   Problem: tabs, newlines, non-breaking spaces are not removed.
 * repeat naive: loop count times concatenating.
 *   Problem: no validation (negative -> "" silently, Infinity -> infinite loop!).
 *
 * Dry run trim("  hi ") : start=2 (s[0], s[1] are spaces), end=4 (s[4] space)
 *   -> slice(2, 4) = "hi"
 * Dry run repeat("ab", 3): "" -> "ab" -> "abab" -> "ababab"
 *
 * Time: trim O(n) (n = string length); repeat O(count) iterations, each
 * concatenation may copy, so up to O(count * len) characters written.
 * Space: O(n) for the result.
 */
define("myTrimNaive", function () {
  const s = String(this);
  let start = 0;
  let end = s.length - 1;
  while (start <= end && s[start] === " ") start++;
  while (end >= start && s[end] === " ") end--;
  return s.slice(start, end + 1);
});
define("myRepeatNaive", function (count) {
  let out = "";
  for (let i = 0; i < count; i++) out += this;
  return out;
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * trim: two pointers with the FULL whitespace set (stored in a Set for O(1)
 * lookups). myTrimStart / myTrimEnd move only one pointer.
 *
 * repeat with "doubling":
 *   validate count -> RangeError for negative/Infinity
 *   result = "", piece = str
 *   while (count > 0):
 *     if (count is odd) result += piece
 *     count = floor(count / 2)
 *     if (count) piece += piece      // piece doubles: s, ss, ssss, ...
 *
 * Dry run repeat("ab", 5)  (5 = binary 101)
 *   count 5 odd -> result "ab";           count 2, piece "abab"
 *   count 2 even ->                       count 1, piece "abababab"
 *   count 1 odd -> result "ab"+"abababab"; count 0
 *   -> "ababababab" (10 chars = 5 copies)
 *
 * Time: trim O(n). repeat O(log count) concatenation steps (the final string
 * is still O(count * len) characters, but far fewer operations).
 * Space: O(result length).
 * WHY: doubling is the same trick as fast exponentiation — every number is a
 * sum of powers of 2, so we combine pieces of size 1, 2, 4, 8...
 */
const WHITESPACE = new Set(
  " \t\n\v\f\r ﻿                　"
);

define("myTrimStart", function myTrimStart() {
  const s = thisToString(this, "myTrimStart");
  let i = 0;
  while (i < s.length && WHITESPACE.has(s[i])) i++;
  return s.slice(i);
});
define("myTrimEnd", function myTrimEnd() {
  const s = thisToString(this, "myTrimEnd");
  let j = s.length;
  while (j > 0 && WHITESPACE.has(s[j - 1])) j--;
  return s.slice(0, j);
});
define("myTrim", function myTrim() {
  const s = thisToString(this, "myTrim");
  let i = 0;
  let j = s.length;
  while (i < j && WHITESPACE.has(s[i])) i++;
  while (j > i && WHITESPACE.has(s[j - 1])) j--;
  return s.slice(i, j);
});

define("myRepeat", function myRepeat(count) {
  const str = thisToString(this, "myRepeat");
  let n = Number(count);
  n = Number.isNaN(n) ? 0 : Math.trunc(n);
  if (n < 0 || n === Infinity) throw new RangeError("Invalid count value: " + count);
  if (str.length === 0 || n === 0) return "";
  if (str.length * n > 2 ** 29 - 24) throw new RangeError("Invalid string length");
  let result = "";
  let piece = str;
  while (n > 0) {
    if (n % 2 === 1) result += piece;
    n = Math.floor(n / 2);
    if (n) piece += piece;
  }
  return result;
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Regex trim (the classic MDN polyfill):
 *      s.replace(/^[\s﻿\xA0]+|[\s﻿\xA0]+$/g, "")
 *    Pros: one line. Cons: regex engine overhead; harder to explain.
 *
 * B) repeat via Array: new Array(n + 1).join(str)  (old ES5 trick)
 *    or Array(n).fill(str).join("")
 *    Pros: short. Cons: allocates an array of n elements.
 *
 * C) Recursive repeat: n === 0 ? "" : str + repeat(str, n - 1)
 *    Cons: O(n) stack depth -> stack overflow for large n.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: two-pointer trim (shows you know the
 * algorithm) and the simple loop for repeat, then upgrade to doubling if
 * the interviewer asks "can you do better than O(n) concatenations?".
 */
function trimRegex(s) {
  return String(s).replace(/^[\s﻿\xA0]+|[\s﻿\xA0]+$/g, "");
}
function repeatJoin(str, n) {
  return new Array(n + 1).join(str);
}
function repeatRecursive(str, n) {
  return n <= 0 ? "" : str + repeatRecursive(str, n - 1);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Implement padStart(targetLength, padString) using repeat:
 *     need = target - s.length; pad = pad.repeat(ceil(need / pad.length)).slice(0, need).
 * Q2. Collapse inner whitespace too? s.trim().replace(/\s+/g, " ").
 * Q3. Why does trim return a new string? Strings are immutable primitives.
 * Q4. Is " ".trim() truthy? No — "" is falsy; good for "is blank" checks.
 * Q5. Why does "abc".repeat(-1) throw but "abc".repeat(0.5) return ""?
 *     0.5 truncates to 0 (valid); negative is explicitly a RangeError.
 * Q6. Complexity of += on strings in a loop? Engines use ropes so it's
 *     usually fine, but doubling reduces the number of operations to log n.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Only trimming " " — forgetting \t, \n,   (very common from HTML &nbsp;).
 * 2. Using the regex /\s+/g without anchors -> removes INNER spaces too.
 * 3. repeat(Infinity) with a naive loop -> page freezes.
 * 4. Not throwing RangeError for negative counts.
 * 5. Arrow function as the method -> `this` is not the string.
 * 6. Forgetting String(this): in sloppy mode `this` is a String OBJECT,
 *    so `this === "abc"` is false.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}

const trimCases = ["  hello world \n", "\t\r\n x \v\f", " nbsp ", "﻿bom", "　ideo ", "   ", "", "none", " a b "];
for (const s of trimCases) {
  check(`trim ${JSON.stringify(s)}`, s.myTrim(), s.trim());
  check(`trimStart ${JSON.stringify(s)}`, s.myTrimStart(), s.trimStart());
  check(`trimEnd ${JSON.stringify(s)}`, s.myTrimEnd(), s.trimEnd());
  check(`regex trim ${JSON.stringify(s)}`, trimRegex(s), s.trim());
}
check("trim on number via call", String.prototype.myTrim.call(42), String.prototype.trim.call(42));
check("naive trim misses tabs (limitation)", "\thi\t".myTrimNaive(), "\thi\t");

for (const c of [0, 1, 3, 5, 8, 2.9, "2", NaN, undefined]) {
  check(`repeat ${String(c)}`, "ab".myRepeat(c), "ab".repeat(c));
}
check("empty string repeat", "".myRepeat(5), "".repeat(5));
check("repeat via join", repeatJoin("xy", 3), "xyxyxy");
check("repeat recursive", repeatRecursive("z", 4), "zzzz");
check("large repeat length", "abc".myRepeat(100000).length, 300000);

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("negative -> RangeError", errName(() => "a".myRepeat(-1)), errName(() => "a".repeat(-1)));
check("Infinity -> RangeError", errName(() => "a".myRepeat(Infinity)), errName(() => "a".repeat(Infinity)));
check("huge -> RangeError", errName(() => "a".myRepeat(2 ** 40)), errName(() => "a".repeat(2 ** 40)));
check("null this -> TypeError", errName(() => String.prototype.myTrim.call(null)), errName(() => String.prototype.trim.call(null)));
