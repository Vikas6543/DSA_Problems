/**
 * ==========================================================================
 * Async JavaScript | Q02: Event Loop — "Predict the Output" Questions
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    The interviewer shows a snippet mixing console.log, setTimeout,
 *    Promise.then, queueMicrotask, async/await (and in Node, process.nextTick)
 *    and asks: "In what order are the lines printed? WHY?"
 *
 *    Example:
 *      console.log('A');
 *      setTimeout(() => console.log('B'), 0);
 *      Promise.resolve().then(() => console.log('C'));
 *      console.log('D');
 *    Output: A D C B
 *
 *    Constraints: you must explain the order using the call stack, the
 *    microtask queue and the macrotask (task) queue.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: JS runs on ONE thread with ONE call stack.
 *      Async APIs (timers, network) are handled by the host (browser / Node /
 *      libuv). When they finish, their callbacks are put in a QUEUE. The event
 *      loop moves callbacks from queues onto the stack ONLY when the stack is empty.
 *    - The two queues you must know:
 *        MICROTASKS: Promise.then/catch/finally callbacks, code after `await`,
 *                    queueMicrotask, MutationObserver. (Node: process.nextTick
 *                    has its OWN queue that runs even before promise microtasks.)
 *        MACROTASKS: setTimeout, setInterval, setImmediate (Node), I/O, UI events,
 *                    MessageChannel.
 *    - THE ALGORITHM (memorise this):
 *        1. Run all synchronous code (the current script = first macrotask).
 *        2. Stack empty -> drain the WHOLE microtask queue (including microtasks
 *           added while draining).
 *        3. (Browser may render here.)
 *        4. Take ONE macrotask from the queue, run it, go to step 2.
 *    - Identifying the expected output: an ordered list of logs. In code below
 *      every snippet pushes into an array so we can test the order.
 *    - Thinking about a solution: walk the code top to bottom with three columns:
 *      "printed now", "microtask queue", "macrotask queue". Then drain.
 *    - Edge cases: the Promise executor runs SYNCHRONOUSLY; code before the first
 *      `await` runs synchronously; `.then` chains interleave one step at a time;
 *      setTimeout(fn, 0) is "at least 0ms", never immediate; a long sync loop
 *      delays all timers.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (the naive mental model, and why it fails)
// ==========================================================================
/*
 * Naive model: "Code runs top to bottom; setTimeout(fn, 0) runs immediately;
 * promises run when they 'resolve'". With that model you would predict
 * A B C D for the example above — WRONG.
 *
 * Slightly better naive model: "All async stuff runs after sync code, in the
 * order it was scheduled." That predicts A D B C — still WRONG, because
 * microtasks (C) always beat macrotasks (B).
 *
 * The function below encodes the naive "in scheduling order" model, so you can
 * see it disagree with reality in the tests.
 */
function predictNaive(events) {
  // events: [{type:'sync'|'micro'|'macro', label}] in source order
  const sync = events.filter((e) => e.type === 'sync').map((e) => e.label);
  const asyncInOrder = events.filter((e) => e.type !== 'sync').map((e) => e.label);
  return [...sync, ...asyncInOrder];
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (the correct model: queues + the loop)
// ==========================================================================
/*
 * Correct model for a FLAT snippet (no nested scheduling):
 *   sync logs first -> then ALL microtasks in FIFO order -> then macrotasks
 *   in order of (delay, scheduling order).
 *
 * Time complexity: O(n) to predict n events (one pass + grouping).
 * Space: O(n) for the queues.
 * WHY it works: the microtask queue is drained completely every time the
 * stack becomes empty, BEFORE the event loop picks the next macrotask.
 */
function predictCorrect(events) {
  const sync = [];
  const micro = [];
  const macro = [];
  for (const e of events) {
    if (e.type === 'sync') sync.push(e.label);
    else if (e.type === 'micro') micro.push(e.label);
    else macro.push(e);
  }
  // stable sort by delay keeps scheduling order for equal delays
  macro.sort((a, b) => (a.delay || 0) - (b.delay || 0));
  return [...sync, ...micro, ...macro.map((e) => e.label)];
}

// For NESTED snippets, a tiny event-loop simulator models the real algorithm.
class MiniEventLoop {
  constructor() {
    this.output = [];
    this.microtasks = [];
    this.macrotasks = [];
  }
  log(x) { this.output.push(x); }
  queueMicro(fn) { this.microtasks.push(fn); }
  queueMacro(fn) { this.macrotasks.push(fn); }
  run(script) {
    script(this); // step 1: synchronous script
    this.drainMicrotasks(); // step 2
    while (this.macrotasks.length) {
      this.macrotasks.shift()(this); // step 4: ONE macrotask
      this.drainMicrotasks(); // back to step 2
    }
    return this.output;
  }
  drainMicrotasks() {
    // while-loop (not for-of on a copy) so microtasks added during draining also run
    while (this.microtasks.length) this.microtasks.shift()(this);
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (the real snippets, explained)
// ==========================================================================
/*
 * Each snippet below is REAL code run by Node. `log` pushes into an array.
 * Read the explanation, predict, then check the test output.
 */
const snippets = [];
const snippet = (name, expected, fn) => snippets.push({ name, expected, fn });

// S1 — the classic
snippet('S1 sync vs micro vs macro', ['A', 'D', 'C', 'B'], (log) => {
  log('A');
  setTimeout(() => log('B'), 0); // macrotask queue
  Promise.resolve().then(() => log('C')); // microtask queue
  log('D');
  // Stack empties after D -> drain microtasks (C) -> next macrotask (B)
});

// S2 — the Promise executor is synchronous
snippet('S2 executor runs sync', [1, 2, 4, 3], (log) => {
  new Promise((resolve) => {
    log(1); // executor runs immediately, inside the constructor
    resolve();
    log(2); // resolve() does NOT stop the executor
  }).then(() => log(3)); // microtask
  log(4);
});

// S3 — code before the first await is synchronous
snippet('S3 async fn before/after await', ['start', 'f1', 'end', 'f2'], (log) => {
  async function f() {
    log('f1'); // runs synchronously when f() is called
    await null; // rest of f becomes a microtask
    log('f2');
  }
  log('start');
  f();
  log('end');
});

// S4 — the most famous one (async1/async2)
snippet(
  'S4 async1/async2 classic',
  ['script start', 'async1 start', 'async2', 'promise1', 'script end', 'async1 end', 'promise2', 'setTimeout'],
  (log) => {
    async function async1() {
      log('async1 start');
      await async2(); // async2 runs SYNC; continuation queued as microtask
      log('async1 end');
    }
    async function async2() {
      log('async2');
    }
    log('script start');
    setTimeout(() => log('setTimeout'), 0);
    async1();
    new Promise((resolve) => {
      log('promise1');
      resolve();
    }).then(() => log('promise2'));
    log('script end');
    // Microtask queue after sync code: [async1-continuation, promise2] -> FIFO.
    // (Very old engines printed promise2 first; modern V8 = 'async1 end' first.)
  }
);

// S5 — microtasks scheduled inside a macrotask, macrotasks inside a microtask
snippet('S5 nesting', ['p1', 't1', 'p-in-t1', 't2', 't-in-p1'], (log) => {
  setTimeout(() => {
    log('t1');
    Promise.resolve().then(() => log('p-in-t1')); // runs right after t1, before t2
  }, 0);
  setTimeout(() => log('t2'), 0);
  Promise.resolve().then(() => {
    log('p1');
    setTimeout(() => log('t-in-p1'), 0); // goes to the END of the macrotask queue
  });
});

// S6 — queueMicrotask shares the same FIFO queue with promise callbacks
snippet('S6 queueMicrotask FIFO', ['then1', 'qm', 'then2'], (log) => {
  Promise.resolve().then(() => log('then1'));
  queueMicrotask(() => log('qm'));
  Promise.resolve().then(() => log('then2'));
});

// S7 — two chains interleave: each .then only queues the NEXT step when it runs
snippet('S7 chains interleave', ['a1', 'b1', 'a2', 'b2', 'a3'], (log) => {
  Promise.resolve().then(() => log('a1')).then(() => log('a2')).then(() => log('a3'));
  Promise.resolve().then(() => log('b1')).then(() => log('b2'));
});

// S8 — timer delays: smaller delay first, regardless of source order
snippet('S8 timer delays', ['sync', 't0', 't15'], (log) => {
  setTimeout(() => log('t15'), 15);
  setTimeout(() => log('t0'), 0);
  log('sync');
});

// S9 — a long synchronous task delays a 0ms timer (timers are "at least" delays)
snippet('S9 blocking loop delays timer', ['loop done', 'timer (late)'], (log) => {
  const start = Date.now();
  setTimeout(() => log(Date.now() - start >= 20 ? 'timer (late)' : 'timer (on time?)'), 0);
  while (Date.now() - start < 20) {
    /* busy wait 20ms: blocks the only thread */
  }
  log('loop done');
});

// S10 — async function return value and then
snippet('S10 async return', ['a', 'sync', 'x', 'p'], (log) => {
  async function a() {
    log('a');
    return 'x'; // resolves the returned promise
  }
  a().then((v) => log(v));
  Promise.resolve().then(() => log('p'));
  log('sync');
});

// S11 — a microtask that keeps scheduling microtasks starves macrotasks
snippet('S11 microtask starvation (bounded)', ['m1', 'm2', 'm3', 'timeout'], (log) => {
  setTimeout(() => log('timeout'), 0);
  let n = 0;
  function again() {
    n++;
    log('m' + n);
    if (n < 3) queueMicrotask(again); // if unbounded, 'timeout' would NEVER print
  }
  queueMicrotask(again);
});

// S12 — Node only: process.nextTick runs BEFORE promise microtasks
// (We run snippets from inside a timer callback, where Node drains the nextTick
//  queue first, then the promise microtask queue.)
snippet('S12 Node nextTick vs promise', ['sync', 'nextTick', 'promise'], (log) => {
  Promise.resolve().then(() => log('promise'));
  process.nextTick(() => log('nextTick'));
  log('sync');
  // setImmediate vs setTimeout(0): in the main module their order is NOT
  // guaranteed; inside an I/O callback setImmediate always runs first.
});

/*
 * WHICH ONE TO USE IN AN INTERVIEW: always narrate with three columns
 * (output / microtasks / macrotasks) and the 4-step algorithm. For nested code
 * simulate step by step like MiniEventLoop does. Never guess.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why do microtasks exist?  A: So promise reactions run as soon as possible
 *    (before rendering / next event), keeping state consistent.
 * Q: Can microtasks block rendering?  A: Yes — an endless microtask loop (S11
 *    unbounded) freezes the page; rendering happens only between macrotasks.
 * Q: Where does requestAnimationFrame fit?  A: Browser only; runs before the
 *    next paint, after microtasks, not part of the macrotask queue.
 * Q: Is setTimeout(fn, 0) really 0ms?  A: No — "at least" 0ms; nested timers
 *    in browsers get clamped to >= 4ms after 5 levels.
 * Q: nextTick vs setImmediate in Node?  A: nextTick = before promises, right
 *    after the current operation; setImmediate = check phase of the next loop.
 * Q: What does `await` actually do?  A: Converts the value to a promise, then
 *    suspends the function; the continuation is queued as a microtask when the
 *    promise settles.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Thinking the Promise constructor callback is async (it's sync — S2).
 * 2. Thinking `await f()` delays calling f (f runs immediately — S4 'async2').
 * 3. Thinking setTimeout 0 beats a resolved promise (never — S1).
 * 4. Draining only ONE microtask per loop (all of them are drained — S11).
 * 5. Assuming `.then` chains run whole chain before another chain (they
 *    interleave — S7).
 * 6. Assuming setTimeout vs setImmediate order is fixed in Node main module.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}

// Model-vs-reality test for S1
const s1Events = [
  { type: 'sync', label: 'A' },
  { type: 'macro', label: 'B', delay: 0 },
  { type: 'micro', label: 'C' },
  { type: 'sync', label: 'D' },
];
const naive = predictNaive(s1Events);
console.log('Naive model predicts S1 as:', naive.join(' '), '(wrong)');
check('naive model is wrong for S1', JSON.stringify(naive) !== JSON.stringify(['A', 'D', 'C', 'B']), true);
check('correct model for S1', predictCorrect(s1Events), ['A', 'D', 'C', 'B']);

// MiniEventLoop reproduces S5 (nesting)
const simulated = new MiniEventLoop().run((loop) => {
  loop.queueMacro((l) => {
    l.log('t1');
    l.queueMicro((l2) => l2.log('p-in-t1'));
  });
  loop.queueMacro((l) => l.log('t2'));
  loop.queueMicro((l) => {
    l.log('p1');
    l.queueMacro((l2) => l2.log('t-in-p1'));
  });
});
check('MiniEventLoop simulates S5', simulated, ['p1', 't1', 'p-in-t1', 't2', 't-in-p1']);

// Run each real snippet in its own macrotask, wait for it to finish, compare.
function runSnippet({ name, expected, fn }) {
  return new Promise((done) => {
    const out = [];
    setTimeout(() => fn((x) => out.push(x)), 0);
    setTimeout(() => {
      check(name, out, expected);
      done();
    }, 50);
  });
}

(async () => {
  for (const s of snippets) await runSnippet(s);
})();
