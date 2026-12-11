/**
 * ==========================================================================
 * Polyfills | Q11: Function.prototype.bind Polyfill
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Function.prototype.myBind(thisArg, ...presetArgs).
 *
 *    const user = { name: "Neha" };
 *    function hi(greet, punct) { return `${greet} ${this.name}${punct}`; }
 *    const f = hi.myBind(user, "Hello");
 *    f("!")                    -> "Hello Neha!"     (partial application)
 *
 *    function Point(x, y) { this.x = x; this.y = y; }
 *    const P5 = Point.myBind(null, 5);
 *    new P5(7)                 -> Point { x: 5, y: 7 }  (`new` ignores bound this)
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Returns a NEW function ("bound function exotic object"); does NOT call.
 *    - When called: `this` = thisArg, args = presetArgs followed by callArgs.
 *    - Calling bound again with .call/.apply/.bind cannot change `this`
 *      (the first bind wins). Extra args from later binds still append.
 *    - With `new`: the bound thisArg is IGNORED; a new object is created
 *      from the ORIGINAL function's prototype; preset args still apply.
 *      `instanceof` works against the original constructor.
 *    - bound.name === "bound " + original.name
 *      bound.length === max(0, original.length - presetArgs.length)
 *    - Bound functions have NO .prototype property.
 *    - Errors: TypeError if the target is not callable.
 *
 *    WHY WE DON'T OVERWRITE NATIVE bind:
 *    React class components, event handlers and many libraries depend on
 *    bind. A JS polyfill can't perfectly replicate everything (e.g. the
 *    bound function has no prototype, exotic `new` behaviour), so replacing
 *    it would subtly change instanceof / prototype behaviour for everyone.
 *    We use the name myBind.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "return a function that remembers fn,
 *      thisArg and the first args" -> CLOSURE.
 *    - Identifying the expected output: a function.
 *    - Thinking about a solution: return (...later) => fn.apply(thisArg,
 *      [...preset, ...later]). Then ask: "what if someone uses `new`?" —
 *      the arrow can't be `new`-ed. Use a regular function and detect `new`
 *      via `new.target` (or `this instanceof bound`).
 *    - Edge cases: no thisArg, partial args, `new`, double bind, non-function
 *      target, name/length, methods returning values.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: closure + apply, args merged.
 *
 * Problems:
 *   - Returns an arrow function -> `new bound()` throws "not a constructor".
 *   - name/length not set.
 *
 * Dry run: hi.myBindNaive(user, "Hello")("!")
 *   closure: fn=hi, ctx=user, preset=["Hello"]
 *   call with ["!"] -> hi.apply(user, ["Hello", "!"]) -> "Hello Neha!"
 *
 * Time: O(p + c) per call (p preset args, c call args) to merge arrays.
 * Space: O(p) stored in the closure.
 */
Object.defineProperty(Function.prototype, "myBindNaive", {
  value: function (ctx, ...preset) {
    const fn = this;
    return (...later) => fn.apply(ctx, [...preset, ...later]);
  },
  writable: true, configurable: true, enumerable: false,
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (production-quality implementation)
// ==========================================================================
/*
 * Steps:
 *   1. target = this; if not a function -> TypeError.
 *   2. Return a REGULAR function `bound`:
 *        if called with new (new.target !== undefined):
 *          -> Reflect.construct(target, args, new.target)
 *             creates an instance of target (bound thisArg ignored).
 *        else
 *          -> target.apply(thisArg, args)
 *   3. Copy metadata: name "bound x", length.
 *
 *   Why Reflect.construct? It runs `target` exactly as `new target(...)`
 *   would, including classes (which can't be called with apply). Passing
 *   new.target keeps subclassing working.
 *
 *   ES5-style alternative used in MDN's old polyfill (also shown below):
 *     bound.prototype = Object.create(target.prototype)
 *     and inside: `this instanceof bound ? this : thisArg`.
 *
 * Dry run: const P5 = Point.myBind(null, 5); new P5(7)
 *   args = [5, 7]; new.target = P5 (defined -> this is a `new` call)
 *   Reflect.construct uses newTarget.prototype for the new object, and the
 *   bound function itself has no useful prototype, so when
 *   new.target === bound we pass the ORIGINAL target instead:
 *     Reflect.construct(Point, [5, 7], Point)
 *   -> Point { x: 5, y: 7 }, instanceof Point is true, ctx untouched.
 *   Normal call: P5(7) -> Point.apply(null, [5, 7]) (this = bound thisArg).
 *
 * Time: O(p + c) per call. Space: O(p).
 */
Object.defineProperty(Function.prototype, "myBind", {
  value: function myBind(thisArg, ...presetArgs) {
    const target = this;
    if (typeof target !== "function") {
      throw new TypeError("Bind must be called on a function");
    }
    const bound = function (...laterArgs) {
      const args = [...presetArgs, ...laterArgs];
      if (new.target !== undefined) {
        // `new bound()` -> construct the original; if someone subclassed the
        // bound function, keep their new.target.
        const nt = new.target === bound ? target : new.target;
        return Reflect.construct(target, args, nt);
      }
      return target.apply(thisArg, args);
    };
    Object.defineProperty(bound, "name", { value: "bound " + target.name });
    Object.defineProperty(bound, "length", {
      value: Math.max(0, target.length - presetArgs.length),
    });
    // Make `x instanceof bound` behave like native (delegates to target).
    Object.defineProperty(bound, Symbol.hasInstance, {
      value: (obj) => obj instanceof target,
    });
    return bound;
  },
  writable: true, configurable: true, enumerable: false,
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Classic ES5 polyfill (no new.target / Reflect): detect `new` with
 *    `this instanceof bound`, and link prototypes so instances inherit from
 *    the target's prototype.
 *    Pros: works in very old engines; the version most interviewers know.
 *    Cons: can be fooled (calling bound with a `this` that happens to be an
 *    instance), doesn't support ES6 classes as targets.
 *
 * B) Arrow-function closure (Approach 1) — fine if the interviewer only
 *    wants `this` + partial args, but say "it won't support new".
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start with Approach 1 (30 seconds),
 * then upgrade to the ES5 version (A) or Approach 2 when asked about `new`.
 * Explaining WHY bound this is ignored under `new` is the key signal:
 * the `new` binding rule has higher priority than explicit binding.
 */
function bindES5(target, thisArg) {
  const preset = Array.prototype.slice.call(arguments, 2);
  if (typeof target !== "function") throw new TypeError("Bind must be called on a function");
  function bound() {
    const args = preset.concat(Array.prototype.slice.call(arguments));
    const isNew = this instanceof bound;
    return target.apply(isNew ? this : thisArg, args);
  }
  if (target.prototype) {
    bound.prototype = Object.create(target.prototype);
    bound.prototype.constructor = target;
  }
  return bound;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What does fn.bind(a).bind(b)() use as `this`? a — first bind wins.
 * Q2. Does bind work on arrow functions? Args yes, `this` no (lexical).
 * Q3. Precedence of `this` rules? new > explicit (bind/call/apply) >
 *     implicit (obj.fn()) > default (undefined in strict / globalThis).
 * Q4. Why bind in React class components? Passing this.handleClick as a
 *     callback loses `this` (default binding). bind or class-field arrows fix it.
 * Q5. bind vs arrow wrapper? Similar; bind also fixes name/length and
 *     supports partial args without a closure you write by hand.
 * Q6. Implement currying with bind? f.bind(null, a).bind(null, b) — each
 *     bind adds preset args.
 * Q7. Memory: bound functions keep thisArg alive (closure) -> careful with
 *     event listeners: keep a reference to remove them later.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Calling the function immediately instead of returning a new function.
 * 2. Forgetting later args (only passing presetArgs).
 * 3. Returning an arrow -> `new` throws.
 * 4. Under `new`, still using thisArg -> instance properties land on thisArg.
 * 5. Not linking the prototype (ES5 version) -> instanceof fails.
 * 6. Using `arguments` inside an arrow (it refers to the outer function).
 * 7. `removeEventListener("click", fn.bind(this))` — a NEW function each
 *    time, so it never removes the listener.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}

const user = { name: "Neha" };
function hi(greet, punct) { return `${greet} ${this.name}${punct}`; }

check("this + partial args", hi.myBind(user, "Hello")("!"), hi.bind(user, "Hello")("!"));
check("all args later", hi.myBind(user)("Hey", "?"), hi.bind(user)("Hey", "?"));
check("call cannot override", hi.myBind(user, "Yo").call({ name: "X" }, "."), hi.bind(user, "Yo").call({ name: "X" }, "."));
check(
  "double bind: first this wins, args append",
  hi.myBind(user, "A").myBind({ name: "Z" }, "#")(),
  hi.bind(user, "A").bind({ name: "Z" }, "#")()
);
check("name", hi.myBind(user).name, hi.bind(user).name);
check("length", [hi.myBind(user).length, hi.myBind(user, 1).length, hi.myBind(user, 1, 2, 3).length],
  [hi.bind(user).length, hi.bind(user, 1).length, hi.bind(user, 1, 2, 3).length]);

function Point(x, y) { this.x = x; this.y = y; }
const ctx = {};
const MyP5 = Point.myBind(ctx, 5);
const NatP5 = Point.bind(ctx, 5);
const a = new MyP5(7);
const b = new NatP5(7);
check("new: properties", a, b);
check("new: instanceof original", a instanceof Point, b instanceof Point);
check("new: instanceof bound", a instanceof MyP5, b instanceof NatP5);
check("new: bound this ignored", ctx, {});

class Animal { constructor(n) { this.n = n; } speak() { return this.n + " speaks"; } }
const BoundAnimal = Animal.myBind(null, "Rex");
check("works with ES6 class + new", new BoundAnimal().speak(), new (Animal.bind(null, "Rex"))().speak());

const e5 = bindES5(Point, ctx, 1);
const p = new e5(2);
check("ES5 version: new", [p.x, p.y, p instanceof Point, ctx.x === undefined], [1, 2, true, true]);
check("ES5 version: normal call", bindES5(hi, user, "Hi")("~"), "Hi Neha~");

function errName(fn) { try { fn(); return "no error"; } catch (e) { return e.name; } }
check("naive can't be new-ed (limitation)", errName(() => new (Point.myBindNaive(null, 1))()), "TypeError");
check("non-function TypeError", errName(() => Function.prototype.myBind.call({})), errName(() => Function.prototype.bind.call({})));

// setTimeout use-case: losing `this`, fixed with myBind
const counter = {
  count: 41,
  inc() { this.count++; return this.count; },
};
const detached = counter.inc;
check("detached method loses this", errName(() => detached()), "TypeError");
setTimeout(() => {
  check("myBind fixes callback this", counter.inc.myBind(counter)(), 42);
}, 0);
