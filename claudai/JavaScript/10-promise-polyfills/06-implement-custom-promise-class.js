/**
 * ==========================================================================
 * Promise Polyfills | Q06: Implement a Custom Promise Class
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `MyPromise` so that it behaves like the native Promise:
 *
 *      new MyPromise((resolve, reject) => setTimeout(() => resolve(5), 10))
 *        .then((v) => v * 2)                 // 10
 *        .then((v) => MyPromise.resolve(v + 1)) // waits for it -> 11
 *        .then((v) => { throw new Error('x' + v); })
 *        .catch((e) => e.message)            // "x11"
 *        .finally(() => console.log('done')) // passes "x11" through
 *
 *    Must support:
 *      - 3 states: pending -> fulfilled | rejected (settles ONCE),
 *      - executor runs synchronously; a throw in it rejects the promise,
 *      - then(onFulfilled, onRejected) returns a NEW promise (chaining),
 *        multiple then() on the same promise,
 *      - callbacks ALWAYS run asynchronously as MICROTASKS
 *        (queueMicrotask), even when the promise is already settled,
 *      - resolving with a promise / thenable ADOPTS its state,
 *      - catch, finally, static resolve / reject,
 *      - callback ORDER must match native Promise exactly (we test this).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a promise is a small state machine plus
 *      a list of callbacks waiting for it.
 *          state:  'pending' | 'fulfilled' | 'rejected'
 *          value:  the result or the reason
 *          reactions: callbacks registered while pending
 *      Ask: "Spec-level (Promises/A+) or simplified? Need static
 *      all/race too? Must it interoperate with await and native promises?"
 *    - Identifying the expected output: a class with the native API surface.
 *    - Thinking about a solution: start with the naive version (store a
 *      callback, call it on resolve) and list what breaks: sync callbacks,
 *      single handler, no chaining, no promise adoption. Then fix each:
 *        async        -> queueMicrotask
 *        many handlers-> array of reactions
 *        chaining     -> then() returns new MyPromise whose resolve/reject
 *                        are called with the handler's result / error
 *        adoption     -> if resolved with a thenable, call its then() in a
 *                        microtask and pass our resolve/reject to it
 *    - Edge cases to consider: resolve/reject called twice, executor throws
 *      after resolve (ignored), non-function handlers (pass-through),
 *      resolving a promise with ITSELF (TypeError: chaining cycle),
 *      thenables that call both callbacks or throw, `then` getter that
 *      throws, handlers added after settlement, finally pass-through.
 */
'use strict';

// ==========================================================================
// 2. APPROACH 1 — NAIVE IMPLEMENTATION (what most first attempts look like)
// ==========================================================================
/*
 * Logic: store ONE success and ONE error callback. When resolve is called,
 * call the callback immediately. then() stores the callback and returns
 * `this` "for chaining".
 *
 * Dry run:
 *   p = new NaivePromise(r => r(1))   -> state fulfilled, value 1
 *   p.then(cb)                         -> already fulfilled -> cb(1) runs
 *                                        SYNCHRONOUSLY (native: microtask)
 *
 * What's wrong:
 *   - Callbacks run synchronously -> code after .then() runs AFTER the
 *     callback, unlike native (Zalgo: sometimes sync, sometimes async).
 *   - Only one handler: a second .then() overwrites the first.
 *   - then() returns `this`, so .then(v => v * 2).then(v => ...) gets the
 *     ORIGINAL value — the transformation is lost.
 *   - Returning a promise from a handler isn't awaited.
 *   - Throwing in a handler crashes instead of rejecting the chain.
 *
 * Time: O(1) per call. Space: O(1).
 */
class NaivePromise {
  constructor(executor) {
    this.state = 'pending';
    this.value = undefined;
    this.onFulfilled = null;
    this.onRejected = null;
    const resolve = (value) => {
      if (this.state !== 'pending') return;
      this.state = 'fulfilled';
      this.value = value;
      if (this.onFulfilled) this.onFulfilled(value);
    };
    const reject = (reason) => {
      if (this.state !== 'pending') return;
      this.state = 'rejected';
      this.value = reason;
      if (this.onRejected) this.onRejected(reason);
    };
    executor(resolve, reject);
  }
  then(onFulfilled, onRejected) {
    if (this.state === 'fulfilled' && onFulfilled) onFulfilled(this.value);
    else if (this.state === 'rejected' && onRejected) onRejected(this.value);
    else {
      this.onFulfilled = onFulfilled;
      this.onRejected = onRejected;
    }
    return this;
  }
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT IMPLEMENTATION (spec-faithful MyPromise)
// ==========================================================================
/*
 * Internal slots (private fields):
 *   #state      'pending' | 'fulfilled' | 'rejected'
 *   #value      result or reason
 *   #reactions  functions waiting for settlement (one per then() call)
 *
 * KEY PIECES (they mirror the ECMAScript spec algorithms):
 *
 * 1) Resolving functions (#createResolvingFunctions):
 *    resolve/reject pair sharing an `alreadyResolved` flag -> only the FIRST
 *    call counts. (Note: "resolved" != "settled". Once resolved with a
 *    pending thenable, the promise is locked to it but still pending.)
 *
 * 2) #resolve(x)  (spec: Promise Resolve Functions)
 *      x === this               -> reject TypeError (chaining cycle)
 *      x is an object/function  -> read x.then ONCE (getter may throw ->
 *                                  reject). If it's a function, x is a
 *                                  THENABLE: queue a microtask that calls
 *                                  then.call(x, resolve, reject) with FRESH
 *                                  resolving functions
 *                                  (spec: NewPromiseResolveThenableJob).
 *      anything else            -> fulfil with x.
 *    The microtask hop is why `return Promise.resolve(4)` from a then
 *    handler costs 2 extra ticks — and we reproduce that exactly.
 *
 * 3) #settle(state, value): set state/value ONCE, then queue every stored
 *    reaction as a microtask (spec: TriggerPromiseReactions).
 *
 * 4) then(onF, onR): create the derived promise. Build a reaction:
 *      handler = (fulfilled ? onF : onR)
 *      not a function -> pass through (resolve(value) / reject(reason))
 *      else try { resolveDerived(handler(value)) } catch (e) { rejectDerived(e) }
 *    If pending, store the reaction; if already settled, queue it NOW as a
 *    microtask. Return the derived promise.
 *
 * Dry run (microtask queue shown as Q):
 *   const p = MyPromise.resolve(1);     // p fulfilled(1)
 *   p.then(v => v + 1)                  // settled -> Q: [r1]     returns p2
 *    .then(v => log(v));                // p2 pending -> stored   returns p3
 *   log('sync');                        // prints "sync"
 *   -- microtasks --
 *   r1: handler(1) = 2 -> resolve p2 with 2 -> p2 fulfilled -> Q: [r2]
 *   r2: handler(2) -> prints 2
 *   Output: "sync", 2   (same as native)
 *
 * Time: O(1) per then/resolve (plus the handlers' own work); settling with
 *       k waiting reactions is O(k).
 * Space: O(k) for k registered reactions on a pending promise.
 */
class MyPromise {
  #state = 'pending';
  #value = undefined;
  #reactions = [];

  constructor(executor) {
    if (typeof executor !== 'function') {
      throw new TypeError(`Promise resolver ${String(executor)} is not a function`);
    }
    const { resolve, reject } = this.#createResolvingFunctions();
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error); // ignored automatically if resolve was already called
    }
  }

  #createResolvingFunctions() {
    let alreadyResolved = false;
    const resolve = (value) => {
      if (alreadyResolved) return;
      alreadyResolved = true;
      this.#resolve(value);
    };
    const reject = (reason) => {
      if (alreadyResolved) return;
      alreadyResolved = true;
      this.#settle('rejected', reason);
    };
    return { resolve, reject };
  }

  #resolve(x) {
    if (x === this) {
      this.#settle('rejected', new TypeError('Chaining cycle detected for promise'));
      return;
    }
    if (x !== null && (typeof x === 'object' || typeof x === 'function')) {
      let then;
      try {
        then = x.then; // read ONCE (it might be a getter with side effects)
      } catch (error) {
        this.#settle('rejected', error);
        return;
      }
      if (typeof then === 'function') {
        queueMicrotask(() => {
          const { resolve, reject } = this.#createResolvingFunctions();
          try {
            then.call(x, resolve, reject);
          } catch (error) {
            reject(error); // ignored if the thenable already called resolve
          }
        });
        return;
      }
    }
    this.#settle('fulfilled', x);
  }

  #settle(state, value) {
    if (this.#state !== 'pending') return;
    this.#state = state;
    this.#value = value;
    const reactions = this.#reactions;
    this.#reactions = [];
    for (const reaction of reactions) queueMicrotask(reaction);
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolveDerived, rejectDerived) => {
      const reaction = () => {
        const fulfilled = this.#state === 'fulfilled';
        const handler = fulfilled ? onFulfilled : onRejected;
        if (typeof handler !== 'function') {
          // pass-through: .then() with no matching handler forwards the outcome
          if (fulfilled) resolveDerived(this.#value);
          else rejectDerived(this.#value);
          return;
        }
        try {
          resolveDerived(handler(this.#value));
        } catch (error) {
          rejectDerived(error);
        }
      };
      if (this.#state === 'pending') this.#reactions.push(reaction);
      else queueMicrotask(reaction);
    });
  }

  catch(onRejected) {
    return this.then(undefined, onRejected);
  }

  finally(onFinally) {
    if (typeof onFinally !== 'function') return this.then(onFinally, onFinally);
    return this.then(
      (value) => MyPromise.resolve(onFinally()).then(() => value),
      (reason) =>
        MyPromise.resolve(onFinally()).then(() => {
          throw reason;
        })
    );
  }

  static resolve(value) {
    if (value instanceof MyPromise) return value; // already ours: return as-is (like native)
    return new MyPromise((resolve) => resolve(value));
  }

  static reject(reason) {
    return new MyPromise((_, reject) => reject(reason));
  }

  get [Symbol.toStringTag]() {
    return 'MyPromise';
  }

  // Debug helper (NOT part of the Promise API) so tests can peek at state.
  inspect() {
    return { state: this.#state, value: this.#value };
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Promises/A+ style with setTimeout instead of queueMicrotask.
 *     Old polyfills (before queueMicrotask / MutationObserver tricks) used
 *     setTimeout(fn, 0). It is still "async", so it passes Promises/A+, but
 *     callbacks become MACROTASKS: they run AFTER timers already queued and
 *     after rendering — so the ordering differs from native.
 *     Pros: works anywhere. Cons: slower, wrong ordering vs native.
 *     (Compact closure-based version; same algorithm, different scheduler.)
 */
function TimeoutPromise(executor) {
  let state = 'pending';
  let value;
  let reactions = [];
  let done = false;

  const settle = (s, v) => {
    if (state !== 'pending') return;
    state = s;
    value = v;
    reactions.forEach((r) => setTimeout(r, 0));
    reactions = [];
  };
  const resolve = (x) => {
    if (done) return;
    done = true;
    if (x && typeof x.then === 'function') x.then((v) => settle('fulfilled', v), (e) => settle('rejected', e));
    else settle('fulfilled', x);
  };
  const reject = (e) => {
    if (done) return;
    done = true;
    settle('rejected', e);
  };

  this.then = (onF, onR) =>
    new TimeoutPromise((res, rej) => {
      const reaction = () => {
        const handler = state === 'fulfilled' ? onF : onR;
        if (typeof handler !== 'function') return state === 'fulfilled' ? res(value) : rej(value);
        try {
          res(handler(value));
        } catch (e) {
          rej(e);
        }
      };
      if (state === 'pending') reactions.push(reaction);
      else setTimeout(reaction, 0);
    });

  try {
    executor(resolve, reject);
  } catch (e) {
    reject(e);
  }
}

/*
 * (b) Subclassing the native Promise: class MyP extends Promise {} — gives
 *     you everything for free (then/catch/finally return MyP via
 *     Symbol.species). Useful for adding methods (e.g. cancellation
 *     helpers) but it's NOT what "implement a promise" asks for.
 *
 * (c) Statics like all/race/allSettled/any can be built on top of
 *     MyPromise.resolve + then exactly like Q01–Q04 of this folder.
 *     Example all():
 */
MyPromise.all = function all(iterable) {
  return new MyPromise((resolve, reject) => {
    const items = [...iterable];
    const results = new Array(items.length);
    let remaining = items.length;
    if (remaining === 0) return resolve(results);
    items.forEach((item, i) => {
      MyPromise.resolve(item).then((v) => {
        results[i] = v;
        if (--remaining === 0) resolve(results);
      }, reject);
    });
  });
};

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2. Build it in this order and SAY each step out loud:
 *     1) state + value + executor with try/catch,
 *     2) then() returning a new promise, handlers run via queueMicrotask,
 *     3) reactions array for pending promises,
 *     4) resolving with a thenable (adoption) + self-resolution check,
 *     5) catch / finally / static resolve / reject as thin wrappers.
 *   If time is short, skip the thenable job hop (call then directly) and
 *   mention that native adds one extra microtask there.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why must then-callbacks ALWAYS be async, even if already resolved?
 *     Consistency: code after .then() always runs first. APIs that are
 *     sometimes sync and sometimes async ("Zalgo") cause subtle bugs.
 * Q2. Why microtasks and not setTimeout? Microtasks run right after the
 *     current synchronous code, before timers and rendering — the spec
 *     says so, and it keeps chains fast. See TimeoutPromise ordering test.
 * Q3. Why does `return Promise.resolve(4)` inside then take 2 extra ticks?
 *     Resolving with a thenable queues NewPromiseResolveThenableJob (tick 1)
 *     which calls then(); that then's reaction is queued (tick 2); then the
 *     derived promise fulfils and ITS reactions are queued (tick 3).
 * Q4. "resolved" vs "settled"? Resolved = locked in (maybe to another
 *     pending promise); settled = actually fulfilled or rejected.
 * Q5. How does await work with MyPromise? await calls our then() because
 *     MyPromise is a thenable — so `await new MyPromise(...)` just works.
 * Q6. How would you implement unhandled rejection tracking? When a
 *     promise rejects with no reactions, schedule a check (e.g.
 *     setTimeout); if still no handler was attached, report it. Node does
 *     this and by default crashes the process.
 * Q7. Cancellation? Not part of promises; use AbortController (Q12 in the
 *     async folder) and reject on 'abort'.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Calling handlers synchronously inside then() when already settled.
 * 2. then() returning `this` -> chaining doesn't transform values.
 * 3. Not wrapping the executor in try/catch -> a throw escapes instead of
 *    rejecting.
 * 4. Allowing state to change twice (resolve then reject).
 * 5. Not handling non-function arguments: p.then(null, onR) must pass the
 *    value through; p.then(5) must be ignored.
 * 6. Only checking `instanceof MyPromise` for adoption -> thenables (and
 *    native promises) aren't followed. Check for a callable `then`.
 * 7. Reading x.then twice (once to check, once to call) -> a getter can
 *    return different things; read it once.
 * 8. Forgetting the self-resolution case: p = p.then(() => p) must reject
 *    with TypeError, not hang forever.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Ordering scenarios: each is run with the native Promise and with MyPromise;
// the logs must be identical.
const scenarios = {
  'executor is sync, then is async'(P, log) {
    log('sync1');
    new P((r) => {
      log('executor');
      r('v');
    }).then((v) => log('then ' + v));
    P.resolve().then(() => log('then2'));
    log('sync2');
  },
  'two chains interleave'(P, log) {
    P.resolve().then(() => log('a1')).then(() => log('a2')).then(() => log('a3'));
    P.resolve().then(() => log('b1')).then(() => log('b2')).then(() => log('b3'));
  },
  'returning a promise from then costs 2 extra ticks'(P, log) {
    P.resolve()
      .then(() => {
        log(0);
        return P.resolve(4);
      })
      .then((x) => log(x));
    P.resolve()
      .then(() => log(1))
      .then(() => log(2))
      .then(() => log(3))
      .then(() => log(5))
      .then(() => log(6));
  },
  'reject, skip then, catch'(P, log) {
    P.reject('e')
      .then(() => log('never'))
      .catch((e) => log('caught ' + e))
      .then(() => log('after catch'));
    P.resolve().then(() => log('y1')).then(() => log('y2')).then(() => log('y3'));
  },
  'finally ordering and pass-through'(P, log) {
    P.resolve(1)
      .finally(() => log('finally'))
      .then((v) => log('value ' + v));
    P.reject('r')
      .finally(() => log('finally2'))
      .catch((e) => log('reason ' + e));
    P.resolve().then(() => log('x1')).then(() => log('x2')).then(() => log('x3')).then(() => log('x4'));
  },
  'thenable object is adopted one tick later'(P, log) {
    P.resolve({
      then(resolve) {
        log('thenable.then called');
        resolve('t');
      },
    }).then((v) => log('got ' + v));
    P.resolve().then(() => log('z1')).then(() => log('z2')).then(() => log('z3'));
  },
  'microtasks before timers'(P, log) {
    setTimeout(() => log('timeout'), 0);
    P.resolve().then(() => log('micro'));
    log('sync');
  },
  'multiple then on the same promise run in registration order'(P, log) {
    let resolveLater;
    const p = new P((r) => (resolveLater = r));
    p.then(() => log('h1'));
    p.then(() => log('h2'));
    p.then(() => log('h3'));
    resolveLater();
    log('resolved (sync)');
  },
};

async function runScenario(P, fn) {
  const out = [];
  fn(P, (x) => out.push(String(x)));
  await wait(10); // let microtasks AND the 0ms timers drain
  return out;
}

async function runTests() {
  // --- ordering vs native ---
  for (const [name, fn] of Object.entries(scenarios)) {
    const native = await runScenario(Promise, fn);
    const mine = await runScenario(MyPromise, fn);
    check(`ordering matches native: ${name}`, mine, native);
  }
  console.log('   e.g. "2 extra ticks" order:', (await runScenario(MyPromise, scenarios['returning a promise from then costs 2 extra ticks'])).join(' '));

  // --- the example from the problem statement ---
  const finalLog = [];
  const result = await new MyPromise((resolve) => setTimeout(() => resolve(5), 10))
    .then((v) => v * 2)
    .then((v) => MyPromise.resolve(v + 1))
    .then((v) => {
      throw new Error('x' + v);
    })
    .catch((e) => e.message)
    .finally(() => finalLog.push('done'));
  check('problem statement chain (await works on MyPromise)', [result, finalLog], ['x11', ['done']]);

  // --- states & settle-once ---
  const once = new MyPromise((resolve, reject) => {
    resolve(1);
    resolve(2);
    reject(3);
    throw new Error('ignored');
  });
  check('settles once; later calls and throws ignored', await once, 1);
  const thrown = new MyPromise(() => {
    throw new Error('boom');
  });
  check('executor throw -> rejected', thrown.inspect().state, 'rejected');
  check('catch receives executor error', await thrown.catch((e) => e.message), 'boom');
  check('pending state', new MyPromise(() => {}).inspect(), { state: 'pending' });

  let typeErr = '';
  try {
    new MyPromise(42);
  } catch (e) {
    typeErr = e.constructor.name;
  }
  check('non-function executor throws TypeError', typeErr, 'TypeError');

  // --- then semantics ---
  check('non-function handlers pass value through', await MyPromise.resolve(7).then(null).then(5).then(undefined, () => 'x'), 7);
  check('rejection passes through then without onRejected', await MyPromise.reject('r').then((v) => v).catch((e) => 'caught ' + e), 'caught r');
  check('onRejected recovers the chain', await MyPromise.reject('r').then(null, (e) => 'recovered ' + e), 'recovered r');
  check('throw in handler rejects derived', await MyPromise.resolve(1).then(() => { throw 'bad'; }).catch((e) => e), 'bad');

  const p = MyPromise.resolve(1);
  check('then returns a NEW promise', p.then() !== p, true);
  let syncFlag = 'before';
  MyPromise.resolve().then(() => (syncFlag = 'callback'));
  check('callback is not run synchronously', syncFlag, 'before');

  // --- adoption ---
  check('adopts a pending MyPromise', await MyPromise.resolve(new MyPromise((r) => setTimeout(() => r('late'), 5))), 'late');
  check('adopts a NATIVE promise', await new MyPromise((r) => r(Promise.resolve('native'))), 'native');
  check('native Promise adopts MyPromise', await Promise.resolve(MyPromise.resolve('mine')), 'mine');
  check('adopts a rejected thenable', await MyPromise.resolve({ then: (_, rej) => rej('nope') }).catch((e) => 'rej ' + e), 'rej nope');
  check(
    'thenable calling both callbacks: first wins',
    await MyPromise.resolve({
      then(res, rej) {
        res('first');
        rej('second');
        throw new Error('third');
      },
    }),
    'first'
  );
  const badThen = {};
  Object.defineProperty(badThen, 'then', {
    get() {
      throw new Error('getter exploded');
    },
  });
  check('throwing then-getter rejects', await MyPromise.resolve(badThen).catch((e) => e.message), 'getter exploded');
  let reads = 0;
  const countingThenable = {
    get then() {
      reads++;
      return (res) => res('ok');
    },
  };
  await MyPromise.resolve(countingThenable);
  check('then property read exactly once', reads, 1);

  const cyclic = MyPromise.resolve().then(() => cyclic);
  check('self-resolution rejects with TypeError', await cyclic.catch((e) => e.constructor.name), 'TypeError');

  // --- static helpers ---
  const existing = MyPromise.resolve(1);
  check('MyPromise.resolve(myPromise) returns the same object', MyPromise.resolve(existing) === existing, true);
  check('MyPromise.reject does NOT unwrap', (await MyPromise.reject(MyPromise.resolve(1)).catch((e) => e instanceof MyPromise)), true);
  check('toStringTag', Object.prototype.toString.call(existing), '[object MyPromise]');

  // --- finally edge cases ---
  check('finally waits for async cleanup and keeps value', await MyPromise.resolve('v').finally(() => new MyPromise((r) => setTimeout(r, 5))), 'v');
  check('finally throw overrides value', await MyPromise.resolve('v').finally(() => { throw 'cleanup failed'; }).catch((e) => e), 'cleanup failed');
  let finallyArgs = 'unset';
  const afterFinally = await MyPromise.resolve(1).finally((...args) => {
    finallyArgs = args;
    return 'ignored';
  });
  check('finally gets no args and its return value is ignored', [finallyArgs, afterFinally], [[], 1]);

  // --- all built on top ---
  check('MyPromise.all', await MyPromise.all([1, MyPromise.resolve(2), new MyPromise((r) => setTimeout(() => r(3), 3))]), [1, 2, 3]);
  check('MyPromise.all rejects fast', await MyPromise.all([MyPromise.reject('no'), 1]).catch((e) => e), 'no');
  check('MyPromise.all([])', await MyPromise.all([]), []);

  // --- naive limitations ---
  const naiveLog = [];
  new NaivePromise((r) => r(1)).then(() => naiveLog.push('callback'));
  naiveLog.push('after then');
  check('naive BUG: callback runs synchronously', naiveLog, ['callback', 'after then']);
  const naiveChain = [];
  new NaivePromise((r) => r(1)).then((v) => v * 10).then((v) => naiveChain.push(v));
  check('naive BUG: chaining loses transformation', naiveChain, [1]);
  const naiveMulti = [];
  let naiveResolve;
  const np = new NaivePromise((r) => (naiveResolve = r));
  np.then(() => naiveMulti.push('h1'));
  np.then(() => naiveMulti.push('h2'));
  naiveResolve();
  check('naive BUG: second then overwrites first', naiveMulti, ['h2']);

  // --- setTimeout-based alternative: correct values, different ordering ---
  check('TimeoutPromise chain works', await new TimeoutPromise((r) => r(2)).then((v) => v * 21), 42);
  const tpOrder = await runScenario(TimeoutPromise, (P, log) => {
    setTimeout(() => log('timeout'), 0);
    new P((r) => r()).then(() => log('then'));
  });
  const nativeOrder = await runScenario(Promise, (P, log) => {
    setTimeout(() => log('timeout'), 0);
    new P((r) => r()).then(() => log('then'));
  });
  check('native: then before earlier timer', nativeOrder, ['then', 'timeout']);
  check('TimeoutPromise: then AFTER earlier timer (macrotask)', tpOrder, ['timeout', 'then']);
}

runTests().catch((e) => console.log('FAIL - unexpected error', e));
