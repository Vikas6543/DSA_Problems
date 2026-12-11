/**
 * ==========================================================================
 * Polyfills | Q09: Function.prototype.call Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Function.prototype.myCall(thisArg, ...args) that invokes the
 *    function immediately with `this` set to thisArg.
 *
 *    function greet(greeting, mark) { return greeting + ", " + this.name + mark; }
 *    greet.myCall({ name: "Asha" }, "Hi", "!")   -> "Hi, Asha!"
 *    Math.max.myCall(null, 1, 5, 3)              -> 5
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - fn.call(thisArg, arg1, arg2, ...): calls fn NOW, args passed one by one.
 *    - Return value: whatever fn returns.
 *    - `this` inside fn:
 *        strict-mode function -> exactly thisArg (even null/undefined/primitive).
 *        sloppy-mode function -> null/undefined become globalThis, primitives
 *        are boxed (5 -> Number object).
 *    - Arrow functions ignore thisArg (lexical `this`), but args still pass.
 *    - Errors: TypeError if called on something that isn't callable
 *      (Function.prototype.call.call({}) -> TypeError). Errors thrown inside
 *      fn propagate to the caller.
 *
 *    WHY WE DON'T OVERWRITE NATIVE call:
 *    call is used internally by almost every library (and by our own Array
 *    polyfills!). If our version is wrong, everything built on it breaks —
 *    including the code we'd use to debug it. Also, a JS-level polyfill
 *    cannot be 100% exact (see the "temporary property" trick below), so
 *    we name it myCall and compare with native.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "How do I set `this` WITHOUT using call,
 *      apply or bind?" Key insight — the implicit binding rule:
 *      `obj.method()` runs method with this === obj. So: temporarily put the
 *      function ON thisArg, call it as a method, then remove it.
 *    - Identifying the expected output: the function's return value.
 *    - Thinking about a solution: thisArg.fn = this; thisArg.fn(...args);
 *      delete thisArg.fn. Then improve: unique Symbol key (no clashes),
 *      handle null/undefined/primitives.
 *    - Edge cases: thisArg null/undefined, primitive thisArg, object that
 *      already has a property with our temp name, frozen objects, fn
 *      throwing (must still clean up), arrow functions.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: context.fn = this; result = context.fn(...args); delete context.fn.
 *
 * Problems:
 *   - If context already has a property "fn", we overwrite and then DELETE it.
 *   - `fn` is visible during the call (e.g. Object.keys(this) inside fn
 *     shows "fn").
 *   - Crashes when context is null/undefined or a primitive.
 *   - If fn throws, "fn" is never deleted (no try/finally).
 *
 * Dry run: greet.myCallNaive({name:"A"}, "Hi", "!")
 *   context = {name:"A", fn: greet}
 *   context.fn("Hi", "!") -> implicit binding -> this = context -> "Hi, A!"
 *   delete context.fn -> {name:"A"}
 *
 * Time: O(n) in the number of args (spread). Space: O(n) for args.
 */
Object.defineProperty(Function.prototype, "myCallNaive", {
  value: function (context, ...args) {
    context.fn = this;
    const result = context.fn(...args);
    delete context.fn;
    return result;
  },
  writable: true, configurable: true, enumerable: false,
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (production-quality implementation)
// ==========================================================================
/*
 * Improvements:
 *   1. typeof this !== "function" -> TypeError.
 *   2. null/undefined thisArg -> globalThis (what a sloppy function sees;
 *      this is the classic interview expectation). Primitives -> Object(x)
 *      so we can attach a property ("abc" -> String object).
 *   3. Use a unique Symbol as the key -> can't clash with existing props and
 *      won't appear in Object.keys / for...in / JSON.stringify.
 *   4. try/finally so the temp property is removed even if fn throws.
 *
 * Dry run: greet.myCall({ name: "Asha" }, "Hi", "!")
 *   ctx = {name:"Asha"}, key = Symbol("fn")
 *   ctx[key] = greet  -> ctx[key]("Hi", "!") -> this = ctx -> "Hi, Asha!"
 *   finally: delete ctx[key]
 *
 * Time: O(n) in args. Space: O(n).
 * WHY it works: implicit binding — when a function is called as
 * `obj[key](...)`, the engine sets `this` to obj.
 * LIMITATION (say this in interviews!): strict functions called with a
 * primitive or null get a boxed object / globalThis instead of the raw value,
 * and frozen objects can't take the temp property. Native call has neither
 * limitation because it is implemented inside the engine.
 */
Object.defineProperty(Function.prototype, "myCall", {
  value: function myCall(thisArg, ...args) {
    if (typeof this !== "function") {
      throw new TypeError("Function.prototype.myCall called on non-function");
    }
    const ctx = thisArg === null || thisArg === undefined ? globalThis : Object(thisArg);
    const key = Symbol("fn");
    ctx[key] = this;
    try {
      return ctx[key](...args);
    } finally {
      delete ctx[key];
    }
  },
  writable: true, configurable: true, enumerable: false,
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Using Reflect.apply (ES2015): Reflect.apply(fn, thisArg, args)
 *    Pros: exact native semantics, works with frozen objects & strict primitives.
 *    Cons: interviewers usually say "no call/apply/bind/Reflect" — it's
 *    the same engine feature in a different form.
 *
 * B) ES5 version without spread (old interview classic): build a string
 *    like "ctx.fn(args[0], args[1])" and eval it. Only mention it —
 *    eval is slow and unsafe; spread replaced it.
 *
 * C) Object.defineProperty for the temp key with enumerable:false
 *    — the Symbol already hides it from normal enumeration, so this is
 *    only needed if you can't use Symbols.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — Symbol key + try/finally,
 * then mention Reflect.apply and the frozen-object limitation.
 */
function callWithReflect(fn, thisArg, ...args) {
  return Reflect.apply(fn, thisArg, args);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. call vs apply vs bind? call: args one by one, runs now. apply: args as
 *     array, runs now. bind: returns a new function with fixed `this` (+ args).
 * Q2. Why use a Symbol? Unique key — no collision with user properties, and
 *     not enumerable by Object.keys / for...in / JSON.
 * Q3. Can call change `this` of an arrow function? No — arrows capture `this`
 *     lexically. call only passes the arguments.
 * Q4. Can call change `this` of a bound function? No — bound `this` wins.
 * Q5. Borrowing methods: Array.prototype.slice.call(arguments) /
 *     Object.prototype.toString.call(x) for type checks ("[object Array]").
 * Q6. Implement apply using your call? fn.myCall(ctx, ...argsArray).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Writing myCall as an arrow function -> `this` is not the target function.
 * 2. Using a fixed key like "fn" -> overwrites & deletes user data.
 * 3. Forgetting to return the result.
 * 4. Not deleting the temp property (leaks onto the object).
 * 5. No try/finally -> leak when fn throws.
 * 6. Crashing on null/undefined/primitive thisArg ("Cannot set properties of null").
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}

function greet(greeting, mark) { return greeting + ", " + this.name + mark; }
const person = { name: "Asha" };
check("basic", greet.myCall(person, "Hi", "!"), greet.call(person, "Hi", "!"));
check("no args", (function () { return this.name; }).myCall(person), "Asha");
check("Math.max borrowed", Math.max.myCall(null, 1, 5, 3), Math.max.call(null, 1, 5, 3));
check("borrow slice on array-like", Array.prototype.slice.myCall({ 0: "a", 1: "b", length: 2 }), ["a", "b"]);
check("type check via toString", Object.prototype.toString.myCall([]), Object.prototype.toString.call([]));

function keysInside() { return Object.keys(this); }
check("temp key not visible inside fn", keysInside.myCall({ a: 1 }), keysInside.call({ a: 1 }));
const withFn = { fn: "mine" };
greet.myCall(withFn, "x", "y");
check("existing 'fn' prop kept", withFn.fn, "mine");
const withFn2 = { fn: "mine", name: "B" };
greet.myCallNaive(withFn2, "x", "y");
check("naive deletes user's 'fn' (limitation)", withFn2.fn === undefined, true);

const target = {};
function boom() { throw new Error("boom"); }
try { boom.myCall(target); } catch (e) { /* expected */ }
check("cleanup after throw", Object.getOwnPropertySymbols(target).length, 0);

function typeOfThis() { return typeof this; }
check("primitive this is boxed (polyfill)", typeOfThis.myCall("abc"), "object");
check("native strict keeps primitive (known difference)", typeOfThis.call("abc"), "string");

const arrow = (a) => [typeof this, a];
check("arrow ignores thisArg", arrow.myCall(person, 1), arrow.call(person, 1));
check("Reflect alternative", callWithReflect(greet, person, "Yo", "?"), "Yo, Asha?");

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("non-function TypeError", errName(() => Function.prototype.myCall.call({})), errName(() => Function.prototype.call.call({})));
