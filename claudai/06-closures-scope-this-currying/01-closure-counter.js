/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q01: Closure Counter (increment / decrement / reset)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write a function `createCounter(initial = 0)` that returns an object with
 *    three methods: increment(), decrement(), reset() and getValue().
 *    The count must be PRIVATE: nobody outside can do `counter.count = 999`.
 *    Each call to createCounter() must create an INDEPENDENT counter.
 *
 *    Example:
 *      const c = createCounter(5);
 *      c.increment();   // 6
 *      c.increment();   // 7
 *      c.decrement();   // 6
 *      c.reset();       // 5   (back to the initial value)
 *
 *      const a = createCounter(); const b = createCounter();
 *      a.increment(); a.increment(); b.increment();
 *      a.getValue() -> 2, b.getValue() -> 1   (independent)
 *
 *    Then explain: WHAT is a closure? WHAT is a lexical environment?
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: The interviewer is not really testing a
 *      counter. They are testing whether you understand that a function
 *      "remembers" the variables of the scope where it was CREATED, even after
 *      that outer function has finished running. Ask: "Should reset go back to
 *      0 or to the initial value?", "Should methods return the new value?"
 *    - Identifying the expected output: an object of functions; each method
 *      returns the current number.
 *    - Thinking about a solution: simplest idea = a global variable. That
 *      works for ONE counter but leaks state and can't make many counters.
 *      Improve: put the variable inside a function and return inner functions
 *      that use it -> closure.
 *    - Edge cases: no initial value (default 0), negative numbers, many
 *      independent counters, trying to modify the private variable from
 *      outside, destructuring methods (`const { increment } = c`) — should
 *      still work because we do NOT rely on `this`.
 *
 *    WHAT IS A CLOSURE? (say this in the interview)
 *      "A closure is a function bundled together with a reference to its
 *       lexical environment — the variables that were in scope where the
 *       function was DEFINED. The function can keep reading and updating
 *       those variables even after the outer function has returned."
 *
 *    WHAT IS A LEXICAL ENVIRONMENT? (internal behaviour)
 *      - Every time a function is CALLED, the engine creates an execution
 *        context. Inside it there is a Lexical Environment = a record of
 *        local variables + a pointer [[OuterEnv]] to the parent environment.
 *      - When a function object is CREATED, it stores a hidden internal slot
 *        [[Environment]] that points to the environment it was created in.
 *      - When the inner function later runs and looks up `count`, it checks
 *        its own record, then follows the [[OuterEnv]] chain (scope chain).
 *      - Normally, when createCounter() returns, its environment would be
 *        garbage collected. But the returned functions still reference it via
 *        [[Environment]], so it stays alive. THAT kept-alive environment is
 *        the closure.
 *      - "Lexical" = decided by WHERE the code is written, not where it is
 *        called from.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (global variable — what NOT to do)
// ==========================================================================
/*
 * Logic: keep `globalCount` in the outer (module/global) scope and write
 * functions that change it.
 *
 * Problems:
 *   1. Anyone can write `globalCount = 1000` — no privacy.
 *   2. Only ONE counter can exist. Two counters would share the same number.
 *   3. Name collisions with other scripts on the page (in browsers, `var` at
 *      top level even becomes `window.globalCount`).
 *
 * Dry run:
 *   incrementGlobal() -> globalCount 0 -> 1
 *   incrementGlobal() -> 1 -> 2
 *   someone else: globalCount = 100   <- state corrupted, no protection
 *
 * Time: O(1) per operation. Space: O(1).
 */
let globalCount = 0;
function incrementGlobal() { return ++globalCount; }
function decrementGlobal() { return --globalCount; }
function resetGlobal() { globalCount = 0; return globalCount; }

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (closure)
// ==========================================================================
/*
 * Why improve: we want private, per-instance state.
 *
 * Logic:
 *   - `count` is a local variable of createCounter.
 *   - We return an object whose methods are created INSIDE createCounter, so
 *     each method's [[Environment]] points at THIS call's environment.
 *   - Calling createCounter() again creates a brand-new environment with its
 *     own `count` -> counters are independent.
 *
 * Code explanation:
 *   - `initial` is also captured, so reset() can restore it.
 *   - Methods don't use `this`, so `const { increment } = counter` still works.
 *
 * Dry run: const c = createCounter(5)
 *   | call          | count before | count after | returns |
 *   |---------------|--------------|-------------|---------|
 *   | increment()   | 5            | 6           | 6       |
 *   | increment()   | 6            | 7           | 7       |
 *   | decrement()   | 7            | 6           | 6       |
 *   | reset()       | 6            | 5           | 5       |
 *
 * Time: O(1) per call — just one addition.
 * Space: O(1) per counter — one small environment record kept alive.
 *
 * WHY it works: the returned functions hold a reference to the environment
 * record, so the GC cannot free it; nobody else holds a reference, so nobody
 * else can read/write `count` directly. Privacy for free.
 */
function createCounter(initial = 0) {
  let count = initial; // private — lives in createCounter's lexical environment

  return {
    increment() { count += 1; return count; },
    decrement() { count -= 1; return count; },
    reset() { count = initial; return count; },
    getValue() { return count; },
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Simplest closure: a function that returns a function.
 *     const next = makeIncrementer(); next(); next();
 *     Pros: shortest possible closure demo. Cons: only one operation.
 */
function makeIncrementer() {
  let count = 0;
  return function () { count += 1; return count; };
}

/*
 * (b) Class with a private field (#count) — ES2022.
 *     Pros: familiar OOP, real privacy enforced by the language.
 *     Cons: methods use `this`, so `const { increment } = c; increment()`
 *     throws (this is undefined). Not a closure — that's the point of
 *     the question, so mention it as an alternative only.
 */
class CounterClass {
  #count;
  #initial;
  constructor(initial = 0) { this.#count = initial; this.#initial = initial; }
  increment() { return ++this.#count; }
  decrement() { return --this.#count; }
  reset() { this.#count = this.#initial; return this.#count; }
  getValue() { return this.#count; }
}

/*
 * (c) Step support with a configurable step — still closure, more flexible.
 */
function createCounterWithStep(initial = 0, step = 1) {
  let count = initial;
  return {
    increment: () => (count += step),
    decrement: () => (count -= step),
    reset: () => (count = initial),
    getValue: () => count,
  };
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (createCounter returning an object of closures). It directly
 *   shows you understand closures, it is private, and it survives method
 *   destructuring. Mention the class + #private field as the modern OOP
 *   alternative.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Can closures cause memory leaks?
 *     A: Yes, if a long-lived function (event listener, timer, cache) closes
 *        over large objects you no longer need. Remove listeners / clear
 *        timers / null out references to let GC free them.
 *
 * Q2. Does each method get its own copy of `count`?
 *     A: No. All methods from ONE createCounter() call share the SAME
 *        environment record, so they see the same `count`. Different calls
 *        create different records.
 *
 * Q3. Is a closure created only when you return a function?
 *     A: No. Every function in JS forms a closure over its surrounding scope
 *        at creation time. Returning it just makes it visible/useful.
 *
 * Q4. Where are closures used in React?
 *     A: Every event handler and hook callback closes over props/state of
 *        that render. "Stale closure" bugs happen when a useEffect/interval
 *        captured an old state value. Fix with functional setState or deps.
 *
 * Q5. How do you make count readable but not writable?
 *     A: Expose only getValue() (a getter) — no setter. Or use
 *        `Object.freeze` on the returned object so methods can't be replaced.
 *
 * Q6. What does `counter.count` return?
 *     A: undefined — `count` is not a property, it's a variable in a hidden
 *        environment.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Declaring `count` outside createCounter -> all counters share it.
 *       let count = 0; function createCounter() { return { inc: () => ++count } }
 *
 * 2. Returning `count` instead of a function -> you return a NUMBER (a copy),
 *    not a live connection:  return { count, increment() { count++ } }
 *    `obj.count` stays at the initial value forever.
 *
 * 3. Using `this.count` in an object literal and then destructuring the
 *    method -> `this` is lost (undefined in strict mode).
 *
 * 4. reset() setting to 0 when the counter started at `initial` — clarify
 *    requirements first.
 *
 * 5. Saying "closure = function inside a function". Incomplete: it is the
 *    function PLUS its remembered lexical environment.
 *
 * 6. Thinking closures copy values. They keep a REFERENCE to the variable,
 *    so they always see the latest value.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1: global (brute) ---');
check('incrementGlobal', [incrementGlobal(), incrementGlobal()], [1, 2]);
check('decrementGlobal', decrementGlobal(), 1);
globalCount = 100; // anyone can corrupt it!
check('global state corrupted from outside', incrementGlobal(), 101);
check('resetGlobal', resetGlobal(), 0);

console.log('--- Approach 2: closure ---');
const c = createCounter(5);
check('increment', c.increment(), 6);
check('increment again', c.increment(), 7);
check('decrement', c.decrement(), 6);
check('reset to initial', c.reset(), 5);
check('private count not accessible', c.count, undefined);

const a = createCounter();
const b = createCounter();
a.increment(); a.increment(); b.increment();
check('independent counter a', a.getValue(), 2);
check('independent counter b', b.getValue(), 1);

const { increment, getValue } = createCounter(10);
increment();
check('destructured methods still work', getValue(), 11);

const neg = createCounter(0);
neg.decrement(); neg.decrement();
check('negative values', neg.getValue(), -2);

console.log('--- Approach 3: alternatives ---');
const next = makeIncrementer();
check('makeIncrementer', [next(), next(), next()], [1, 2, 3]);

const cc = new CounterClass(3);
check('class #private increment', cc.increment(), 4);
check('class reset', cc.reset(), 3);
const { increment: detached } = cc;
let threw = false;
try { detached(); } catch (e) { threw = true; }
check('class method loses `this` when destructured (throws)', threw, true);

const s = createCounterWithStep(0, 5);
check('step counter', [s.increment(), s.increment(), s.decrement(), s.reset()], [5, 10, 5, 0]);
