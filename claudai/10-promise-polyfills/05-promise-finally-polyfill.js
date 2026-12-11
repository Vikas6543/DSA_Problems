/**
 * ==========================================================================
 * Promise Polyfills | Q05: Promise.prototype.finally Polyfill
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Promise.prototype.myFinally(onFinally).
 *
 *    Promise.resolve(5).myFinally(() => console.log("cleanup"))  -> fulfils 5
 *    Promise.reject("e").myFinally(() => 99)                    -> rejects "e"
 *    Promise.resolve(5).myFinally(() => delay(20))              -> waits 20ms, fulfils 5
 *    Promise.resolve(5).myFinally(() => { throw "oops" })      -> rejects "oops"
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - onFinally is called with NO arguments (it can't see the value/reason;
 *      it's for cleanup: hide spinner, close connection).
 *    - It runs on BOTH fulfilment and rejection.
 *    - PASS-THROUGH: the returned promise settles with the ORIGINAL outcome
 *      (same value or same reason). The return value of onFinally is ignored...
 *    - ...EXCEPT: if onFinally throws or returns a rejected promise, the
 *      result rejects with THAT new reason (overrides the original).
 *    - If onFinally returns a promise/thenable, the chain WAITS for it
 *      before passing the original outcome through.
 *    - If onFinally is not a function, it behaves like then(onFinally,
 *      onFinally) -> plain pass-through.
 *    - Returns a NEW promise (chainable). Runs asynchronously (microtask).
 *    - Uses this.constructor (species) so subclasses keep their type —
 *      we mention this but use Promise.resolve for simplicity.
 *
 *    WHY WE DON'T OVERWRITE NATIVE finally:
 *    Async code all over an app (loading states, locks) relies on its exact
 *    pass-through and timing rules. Monkey-patching Promise.prototype affects
 *    every promise in the process, including those created by Node/browser
 *    internals. We add myFinally (non-enumerable) and compare with native.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "run cleanup no matter what, but don't
 *      change the result" — like `finally {}` in try/catch.
 *    - Identifying the expected output: a new promise with the same outcome.
 *    - Thinking about a solution: this.then(onFulfilled, onRejected) where
 *      both call onFinally, then re-return the value / re-throw the reason.
 *      Then improve: WAIT for onFinally's returned promise
 *      (Promise.resolve(onFinally()).then(...)).
 *    - Edge cases: onFinally returns a promise (wait), throws (override),
 *      returns a value (ignored), not a function, chained multiple times.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

function definePromiseMethod(name, fn) {
  if (!Promise.prototype[name]) {
    Object.defineProperty(Promise.prototype, name, {
      value: fn, writable: true, configurable: true, enumerable: false,
    });
  }
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: this.then(() => onFinally(), () => onFinally())
 *
 * Problems:
 *   - Value is LOST: fulfils with onFinally's return value (e.g. undefined).
 *   - Rejection is SWALLOWED: a rejected promise becomes fulfilled.
 *   - Doesn't wait for an async onFinally.
 *
 * Dry run: Promise.reject("e").myFinallyNaive(() => 99)
 *   onRejected -> onFinally() -> 99 -> the chain FULFILS with 99 (native: rejects "e")
 *
 * Time: O(1) per call (just attaches handlers). Space: O(1).
 */
definePromiseMethod("myFinallyNaive", function (onFinally) {
  return this.then(() => onFinally(), () => onFinally());
});

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic:
 *   if onFinally is not a function -> return this.then(onFinally, onFinally)
 *   return this.then(
 *     value  => Promise.resolve(onFinally()).then(() => value),
 *     reason => Promise.resolve(onFinally()).then(() => { throw reason; })
 *   )
 *
 *   Why it works:
 *   - Calling onFinally() with NO args.
 *   - Promise.resolve(result) waits if result is a promise/thenable.
 *   - `.then(() => value)` ignores onFinally's value and passes the
 *     ORIGINAL value through; `throw reason` re-rejects with the ORIGINAL reason.
 *   - If onFinally() throws synchronously, the throw happens inside our
 *     then-callback -> the outer promise rejects with that error. If it
 *     returns a rejected promise, Promise.resolve(...) rejects and the
 *     `.then(() => value)` is skipped -> new reason wins. Exactly the spec.
 *
 * Dry run: Promise.resolve(5).myFinally(() => delay(20, "ignored"))
 *   this fulfils 5 -> onFulfilled(5)
 *   onFinally() returns a promise P (20ms)
 *   Promise.resolve(P).then(() => 5) -> waits 20ms -> fulfils 5
 *
 * Time: O(1) setup. Space: O(1). Adds a few extra microtask hops.
 */
definePromiseMethod("myFinally", function myFinally(onFinally) {
  if (typeof onFinally !== "function") {
    return this.then(onFinally, onFinally);
  }
  return this.then(
    (value) => Promise.resolve(onFinally()).then(() => value),
    (reason) =>
      Promise.resolve(onFinally()).then(() => {
        throw reason;
      })
  );
});

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) async/await version (as a helper function, very readable):
 *      async function withFinally(promise, onFinally) {
 *        try { return await promise; }
 *        finally { await onFinally(); }
 *      }
 *    JS `finally` blocks have the same semantics: a throw inside finally
 *    overrides; otherwise the original return/throw passes through.
 *    Pros: mirrors try/finally exactly. Cons: not a prototype method.
 *
 * B) Species-aware version (spec-exact): use `const C = this.constructor`
 *    and C.resolve(onFinally()) so subclasses of Promise stay subclasses.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — it's short and every line
 * maps to a rule. Explain "pass-through unless cleanup fails".
 */
async function withFinally(promise, onFinally) {
  try {
    return await promise;
  } finally {
    await onFinally();
  }
}

definePromiseMethod("myFinallySpecies", function (onFinally) {
  const C = (this && this.constructor) || Promise;
  if (typeof onFinally !== "function") return this.then(onFinally, onFinally);
  return this.then(
    (value) => C.resolve(onFinally()).then(() => value),
    (reason) => C.resolve(onFinally()).then(() => { throw reason; })
  );
});

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. finally vs then(fn, fn)? then(fn, fn) replaces the outcome with fn's
 *     result and turns rejections into fulfilments; finally passes through.
 * Q2. Can finally see the value? No — no arguments by design.
 * Q3. What if finally returns 42? Ignored. What if it throws? The chain
 *     rejects with the new error (original is lost).
 * Q4. Typical use? setLoading(false), releasing locks, closing DB/file handles.
 * Q5. Ordering: how many microtasks does finally add? More than then
 *     (it chains through an extra promise), so in tricky "predict the output"
 *     questions finally callbacks can appear later than you'd expect.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning onFinally's result instead of the original value.
 * 2. Not re-throwing the reason -> rejections silently become successes.
 * 3. Passing value/reason into onFinally.
 * 4. Not waiting for a promise returned by onFinally.
 * 5. Using an arrow function for the prototype method -> wrong `this`.
 * 6. Using try { } finally { } around a promise WITHOUT await — finally runs
 *    immediately, before the promise settles.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
  if (!ok) console.log("   expected:", expected, " got:", actual);
}
const delay = (ms, value) => new Promise((res) => setTimeout(() => res(value), ms));
const settle = (p) => p.then((v) => ["fulfilled", v], (e) => ["rejected", e]);

async function runTests() {
  const scenarios = {
    "value passes through": [() => Promise.resolve(5), () => "ignored"],
    "reason passes through": [() => Promise.reject("e"), () => 99],
    "throw overrides": [() => Promise.resolve(5), () => { throw "oops"; }],
    "rejected promise overrides": [() => Promise.reject("e"), () => Promise.reject("cleanup failed")],
    "async cleanup, value kept": [() => Promise.resolve(1), () => delay(10, "x")],
    "non-function arg": [() => Promise.resolve(7), () => undefined, true],
  };
  for (const [label, [make, fin, passRaw]] of Object.entries(scenarios)) {
    const arg = passRaw ? "not a function" : fin;
    check(label, await settle(make().myFinally(arg)), await settle(make().finally(arg)));
  }

  let args = "unset";
  await Promise.resolve(1).myFinally((...a) => { args = a; });
  check("called with no args", args, []);

  const start = Date.now();
  const v = await Promise.resolve("done").myFinally(() => delay(30));
  check("waits for async cleanup", [v, Date.now() - start >= 25], ["done", true]);

  const order = [];
  await Promise.resolve()
    .then(() => order.push("work"))
    .myFinally(() => order.push("cleanup"))
    .then(() => order.push("after"));
  check("runs in chain order", order, ["work", "cleanup", "after"]);

  check("async/await alternative (value)", await settle(withFinally(Promise.resolve(3), () => 0)), ["fulfilled", 3]);
  check("async/await alternative (reason)", await settle(withFinally(Promise.reject("r"), () => 0)), ["rejected", "r"]);

  class MyP extends Promise {}
  const sub = MyP.resolve(1).myFinallySpecies(() => {});
  check("species-aware keeps subclass", sub instanceof MyP, true);

  check("naive loses value (limitation)", await settle(Promise.resolve(5).myFinallyNaive(() => undefined)), ["fulfilled", null]);
  check("naive swallows rejection (limitation)", await settle(Promise.reject("e").myFinallyNaive(() => 99)), ["fulfilled", 99]);
}

runTests().catch((e) => console.log("FAIL - unexpected error", e));
