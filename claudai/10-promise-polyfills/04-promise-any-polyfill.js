/**
 * ==========================================================================
 * Promise Polyfills | Q04: Promise.any Polyfill
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement Promise.myAny(iterable).
 *
 *    Promise.myAny([fail(5, "a"), delay(20, "B"), delay(10, "C")]) -> "C"
 *    Promise.myAny([fail(5, "a"), fail(10, "b")])
 *       -> rejects with AggregateError, errors = ["a", "b"] (INPUT order)
 *    Promise.myAny([]) -> rejects immediately with AggregateError, errors = []
 *
 *    NATIVE SPEC BEHAVIOUR:
 *    - Fulfils with the FIRST value to fulfil (rejections are ignored while
 *      at least one item might still fulfil).
 *    - If ALL reject -> rejects with an AggregateError whose `.errors` array
 *      holds every reason in INPUT order (not the order they failed).
 *      message (V8): "All promises were rejected".
 *    - Empty iterable -> rejects with AggregateError (errors: []).
 *    - Non-iterable -> rejected TypeError.
 *    - Items are normalised with Promise.resolve (plain values fulfil).
 *    - ES2021. It is the "mirror image" of Promise.all:
 *        all: first REJECTION wins, otherwise collect all values
 *        any: first FULFILMENT wins, otherwise collect all errors
 *    - Use case: fastest mirror/CDN, fallback APIs.
 *
 *    WHY WE DON'T OVERWRITE NATIVE Promise.any:
 *    Libraries check `err instanceof AggregateError` and `err.errors`; a
 *    global replacement that differs in shape or ordering breaks them.
 *    A polyfill would only be installed if Promise.any is missing; we use
 *    Promise.myAny and compare.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "give me the first SUCCESS; only fail if
 *      everything fails".
 *    - Identifying the expected output: Promise<value> or AggregateError.
 *    - Thinking about a solution: Promise.all skeleton with roles swapped:
 *      fulfil -> resolve immediately; reject -> errors[index] = reason,
 *      remaining--, if 0 -> reject(new AggregateError(errors, msg)).
 *    - Edge cases: empty input, all reject, plain values, first settle is a
 *      rejection, non-iterable, environments without AggregateError.
 */
"use strict"; // strict mode: `this` stays null/undefined instead of becoming globalThis

// AggregateError exists in Node 15+ / modern browsers. Fallback for old
// environments (an interviewer may ask you to write it):
const AggregateErrorImpl =
  typeof AggregateError === "function"
    ? AggregateError
    : class AggregateErrorPolyfill extends Error {
        constructor(errors, message) {
          super(message);
          this.name = "AggregateError";
          this.errors = Array.from(errors);
        }
      };

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive first attempt)
// ==========================================================================
/*
 * Logic: count failures; when all failed, reject with an array of errors
 * pushed in FAILURE order.
 *
 * Problems:
 *   - Errors in failure order instead of input order.
 *   - Rejects with a plain array, not an AggregateError (callers checking
 *     err.errors or instanceof AggregateError break).
 *   - Empty array never settles (hangs).
 *
 * Dry run: [fail(10, "a"), fail(5, "b")]
 *   5ms  "b" -> errors ["b"]
 *   10ms "a" -> errors ["b", "a"] -> reject(["b","a"])  (native: ["a","b"])
 *
 * Time: O(n) setup. Space: O(n) errors.
 */
function anyNaive(promises) {
  return new Promise((resolve, reject) => {
    const errors = [];
    promises.forEach((p) =>
      Promise.resolve(p).then(resolve, (e) => {
        errors.push(e);
        if (errors.length === promises.length) reject(errors);
      })
    );
  });
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (spec-faithful implementation)
// ==========================================================================
/*
 * Logic:
 *   validate iterable -> items
 *   if items empty -> reject(new AggregateError([], msg))
 *   errors = new Array(n), remaining = n
 *   each item: Promise.resolve(item).then(
 *       resolve,                                  // first success wins
 *       reason => { errors[i] = reason; if (--remaining === 0) reject(new AggregateError(errors, msg)) })
 *
 * Dry run: [fail(5, "a"), delay(20, "B"), delay(10, "C")]
 *   5ms:  "a" rejected -> errors[0]="a", remaining 2
 *   10ms: "C" fulfilled -> resolve("C")  -> DONE
 *   20ms: "B" fulfilled -> resolve ignored
 *
 * Time: O(n) setup; settles at the first fulfilment or the last rejection.
 * Space: O(n) for errors.
 */
if (!Promise.myAny) {
  Promise.myAny = function myAny(iterable) {
    return new Promise((resolve, reject) => {
      let items;
      try {
        if (iterable == null || typeof iterable[Symbol.iterator] !== "function") {
          throw new TypeError(`${typeof iterable} is not iterable`);
        }
        items = [...iterable];
      } catch (err) {
        reject(err);
        return;
      }
      const message = "All promises were rejected";
      if (items.length === 0) {
        reject(new AggregateErrorImpl([], message));
        return;
      }
      const errors = new Array(items.length);
      let remaining = items.length;
      items.forEach((item, index) => {
        Promise.resolve(item).then(resolve, (reason) => {
          errors[index] = reason;
          remaining -= 1;
          if (remaining === 0) reject(new AggregateErrorImpl(errors, message));
        });
      });
    });
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) "Inverted Promise.all" trick:
 *      const invert = p => Promise.resolve(p).then(v => Promise.reject(v), e => e);
 *      Promise.all(items.map(invert)).then(
 *        errors => Promise.reject(new AggregateError(errors, msg)),  // all failed
 *        value  => value)                                            // first success
 *    Each success becomes a rejection, so Promise.all's fast-fail delivers
 *    the FIRST SUCCESS; if every item fails, all gives us errors in order.
 *    Pros: clever, short, great discussion point. Cons: harder to read.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (clear and explicit). Mention
 * the inversion trick as a bonus if time permits.
 */
function anyViaAll(iterable) {
  const invert = (p) => Promise.resolve(p).then((v) => Promise.reject(v), (e) => e);
  return Promise.all([...iterable].map(invert)).then(
    (errors) => Promise.reject(new AggregateErrorImpl(errors, "All promises were rejected")),
    (firstValue) => firstValue
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. any vs race? race settles with the first SETTLED (could be failure);
 *     any waits for the first SUCCESS.
 * Q2. What is AggregateError? An Error subclass with an `errors` array —
 *     used when multiple errors must be reported together.
 * Q3. Why does any([]) reject but all([]) resolve? all: "every one of zero
 *     succeeded" is true. any: "at least one of zero succeeded" is false.
 * Q4. Real use? Fastest of several mirrors / fallback endpoints; abort the
 *     rest with AbortController once one wins.
 * Q5. Errors order? Input order, regardless of when each failed.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Rejecting with a plain array instead of AggregateError.
 * 2. errors.push -> failure order instead of input order.
 * 3. Rejecting on the first rejection (that's race/all behaviour).
 * 4. Forgetting the empty-input case (must reject, not hang).
 * 5. Confusing any with some — some is sync, array-only, boolean result.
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
const fail = (ms, reason) => new Promise((_, rej) => setTimeout(() => rej(reason), ms));
const settle = (p) =>
  p.then(
    (v) => ["fulfilled", v],
    (e) => ["rejected", e && e.name, e && e.errors, e instanceof AggregateError]
  );

async function runTests() {
  const a = () => [fail(5, "a"), delay(20, "B"), delay(10, "C")];
  check("first fulfilment wins", await settle(Promise.myAny(a())), await settle(Promise.any(a())));
  const b = () => [fail(10, "a"), fail(5, "b")];
  check("all reject -> AggregateError, input order", await settle(Promise.myAny(b())), await settle(Promise.any(b())));
  check("empty -> AggregateError []", await settle(Promise.myAny([])), await settle(Promise.any([])));
  const c = () => [Promise.reject("x"), "plain"];
  check("plain value fulfils", await settle(Promise.myAny(c())), await settle(Promise.any(c())));
  check("non-iterable -> TypeError", await settle(Promise.myAny(1)), await settle(Promise.any(1)));

  const err = await Promise.myAny([fail(1, "x")]).catch((e) => e);
  check("message", err.message, "All promises were rejected");

  check("inverted-all alternative success", await settle(anyViaAll(a())), await settle(Promise.any(a())));
  check("inverted-all alternative failure", await settle(anyViaAll(b())), await settle(Promise.any(b())));

  check("naive: failure order + plain array (limitation)", await anyNaive(b()).catch((e) => e), ["b", "a"]);
}

runTests().catch((e) => console.log("FAIL - unexpected error", e));
