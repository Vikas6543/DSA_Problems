/**
 * ==========================================================================
 * Async JavaScript | Q11: Implement setInterval using setTimeout (+ clear)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `mySetInterval(callback, delay, ...args)` that calls `callback`
 *    every `delay` ms using ONLY setTimeout, and `myClearInterval(id)` that
 *    stops it. The id must stay the same for the whole life of the interval
 *    (each internal setTimeout gets a NEW timer id, so you can't just return
 *    the first one!).
 *
 *    Examples:
 *      const id = mySetInterval(() => console.log('tick'), 20);
 *      setTimeout(() => myClearInterval(id), 70);   // prints 'tick' 3 times
 *
 *      mySetInterval((a, b) => log(a + b), 10, 2, 3) // logs 5 each tick
 *
 *      // callback can stop itself
 *      const id2 = mySetInterval(() => { if (++n === 3) myClearInterval(id2); }, 10);
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "recursive setTimeout": each tick schedules
 *      the next tick. The hard part is CLEARING: we need a stable handle that
 *      maps to the CURRENT inner timeout id.
 *      Ask: "Should it handle drift (keep a fixed rhythm) or just wait `delay`
 *      after each callback? Pass extra args? What if callback throws?"
 *    - Identifying the expected output: an id (number) or a handle object, and a
 *      clear function that prevents ANY further calls.
 *    - Thinking about a solution: keep a Map<myId, currentTimeoutId>. Each tick:
 *      run callback, then (if still active) schedule the next and update the map.
 *      Clearing = clearTimeout(current) + delete from map.
 *    - Edge cases: clear called INSIDE the callback (must not reschedule);
 *      clear called twice / with an unknown id; callback throws (should the
 *      interval continue? native setInterval continues); delay 0 or negative.
 *
 *    Bonus understanding — recursive setTimeout vs native setInterval:
 *      - setInterval schedules ticks at fixed rhythm; if the callback is slow,
 *        ticks can pile up / run back-to-back.
 *      - recursive setTimeout guarantees a GAP of `delay` between the END of
 *        one run and the START of the next. Often preferred for polling APIs.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (returns the first timeout id — broken clear)
// ==========================================================================
/*
 * Logic: define `tick` that calls callback and schedules itself; return the id
 * of the FIRST setTimeout.
 *
 * Bug: after the first tick a new setTimeout is created with a different id.
 * clearTimeout(firstId) does nothing then — the interval runs forever.
 * (In tests below we stop it with a safety flag so the process can exit.)
 *
 * Dry run:
 *   id=firstId -> tick1 runs, schedules timer #2 -> clearTimeout(firstId) ->
 *   no effect, timer #2 still fires -> tick2 ... forever.
 *
 * Time: O(1) per tick. Space: O(1).
 */
function setIntervalBroken(callback, delay, stopFlag) {
  function tick() {
    if (stopFlag.stop) return; // safety for the demo only
    callback();
    setTimeout(tick, delay);
  }
  return setTimeout(tick, delay);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (stable id + registry Map)
// ==========================================================================
/*
 * Logic:
 *   - `nextId` counter gives each interval a stable public id.
 *   - `timers` Map: publicId -> current setTimeout id.
 *   - tick(): run callback(...args) inside try/finally; in finally, if the
 *     interval is STILL in the map (not cleared during callback), schedule the
 *     next tick and store the new timeout id.
 *   - myClearInterval(id): clearTimeout(current id), delete entry. Safe to call
 *     twice or with unknown ids.
 *
 * Code explanation: using `timers.has(id)` AFTER the callback is what makes
 * "clear inside the callback" work. try/finally keeps the interval alive even
 * if the callback throws (like native setInterval); here we simply log the
 * error (a real library might re-report it with reportError / an onError hook).
 *
 * Dry run (delay 20, cleared at 70):
 *   | t  | event            | map[1]   | ticks |
 *   |----|------------------|----------|-------|
 *   | 0  | schedule         | tA       | 0     |
 *   | 20 | tick, schedule   | tB       | 1     |
 *   | 40 | tick, schedule   | tC       | 2     |
 *   | 60 | tick, schedule   | tD       | 3     |
 *   | 70 | clear -> clearTimeout(tD), delete | - | 3 |
 *
 * Time: O(1) per tick / clear. Space: O(k) for k active intervals.
 */
const intervalTimers = new Map();
let nextIntervalId = 1;

function mySetInterval(callback, delay = 0, ...args) {
  const id = nextIntervalId++;
  const safeDelay = Math.max(0, Number(delay) || 0);

  function tick() {
    try {
      callback(...args);
    } catch (err) {
      console.error('  [mySetInterval] callback error:', err.message);
    } finally {
      if (intervalTimers.has(id)) {
        intervalTimers.set(id, setTimeout(tick, safeDelay));
      }
    }
  }

  intervalTimers.set(id, setTimeout(tick, safeDelay));
  return id;
}

function myClearInterval(id) {
  if (!intervalTimers.has(id)) return; // unknown or already cleared
  clearTimeout(intervalTimers.get(id));
  intervalTimers.delete(id);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Closure-based handle (no global Map): return `{ clear() }`.
 *     Pros: no shared state, easy to GC. Cons: different API than native.
 *
 * (b) Drift-corrected interval: compute the NEXT expected time
 *     (start + n * delay) and set the timeout to `expected - now`. Keeps a
 *     steady rhythm (useful for clocks/countdowns). Cons: if the thread was
 *     blocked longer than delay, you must decide to skip or catch up.
 *
 * (c) Reverse question: implement setTimeout using setInterval — start an
 *     interval and clear it on the first tick.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (matches the native API). Then
 * mention (b) when they ask about accuracy/drift.
 */
function createInterval(callback, delay) {
  let timeoutId = null;
  let active = true;
  const tick = () => {
    callback();
    if (active) timeoutId = setTimeout(tick, delay);
  };
  timeoutId = setTimeout(tick, delay);
  return {
    clear() {
      active = false;
      clearTimeout(timeoutId);
    },
  };
}

function createAccurateInterval(callback, delay) {
  const start = Date.now();
  let count = 0;
  let timeoutId;
  let active = true;
  const schedule = () => {
    count++;
    const target = start + count * delay;
    timeoutId = setTimeout(() => {
      callback(count);
      if (active) schedule();
    }, Math.max(0, target - Date.now()));
  };
  schedule();
  return () => {
    active = false;
    clearTimeout(timeoutId);
  };
}

function mySetTimeoutViaInterval(callback, delay, ...args) {
  const id = setInterval(() => {
    clearInterval(id);
    callback(...args);
  }, delay);
  return id;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: Why prefer recursive setTimeout for polling?  A: Guarantees a gap after
 *    each request finishes; no overlapping requests if the server is slow.
 * Q: Does setInterval(fn, 1000) run exactly every 1000ms?  A: No — minimum
 *    delay; it drifts and browsers throttle background tabs.
 * Q: How would you make an async callback (polling fetch) wait before the next
 *    tick?  A: `const tick = async () => { await fn(); if (active)
 *    timeoutId = setTimeout(tick, delay) }`.
 * Q: Why doesn't the Map leak?  A: We delete on clear. If users never clear,
 *    it's a leak just like a never-cleared native interval.
 * Q: React: where do you clear an interval?  A: In the useEffect cleanup.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning the first timeout id (Approach 1).
 * 2. Scheduling the next tick BEFORE checking if the callback cleared it.
 * 3. `setTimeout(tick(), delay)` — calls tick immediately, infinite recursion.
 * 4. Forgetting to forward `...args`.
 * 5. Letting a throwing callback kill the interval silently (no finally).
 * 6. Not clearing intervals -> Node process never exits / memory leaks in SPA.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // Broken version: clearing the first id does not stop it
  let brokenTicks = 0;
  const flag = { stop: false };
  const brokenId = setIntervalBroken(() => brokenTicks++, 10, flag);
  await sleep(25);
  clearTimeout(brokenId);
  const before = brokenTicks;
  await sleep(40);
  check('broken: clear by first id does NOT stop it', brokenTicks > before, true);
  flag.stop = true;
  await sleep(20);

  // Optimized: ticks, then clear
  let ticks = 0;
  const id = mySetInterval(() => ticks++, 20);
  await sleep(110);
  myClearInterval(id);
  const after = ticks;
  check('optimized: ticked several times', after >= 3 && after <= 6, true);
  await sleep(50);
  check('optimized: no ticks after clear', ticks, after);
  check('optimized: id stays the same number', typeof id, 'number');

  // Extra args
  const sums = [];
  const id2 = mySetInterval((a, b) => sums.push(a + b), 5, 2, 3);
  await sleep(30);
  myClearInterval(id2);
  check('optimized: forwards args', sums.length > 0 && sums.every((s) => s === 5), true);

  // Clear from inside the callback
  let n = 0;
  const id3 = mySetInterval(() => {
    n++;
    if (n === 3) myClearInterval(id3);
  }, 5);
  await sleep(80);
  check('optimized: self-clear inside callback', n, 3);

  // Clear twice / unknown id is safe
  myClearInterval(id3);
  myClearInterval(9999);
  check('optimized: registry empty', intervalTimers.size, 0);

  // Throwing callback keeps going
  let calls = 0;
  const id4 = mySetInterval(() => {
    calls++;
    if (calls === 1) throw new Error('first tick failed');
  }, 5);
  await sleep(50);
  myClearInterval(id4);
  check('optimized: survives a throwing callback', calls >= 2, true);

  // Closure handle
  let c = 0;
  const handle = createInterval(() => c++, 10);
  await sleep(55);
  handle.clear();
  const cAfter = c;
  await sleep(30);
  check('closure handle: stops', c === cAfter && cAfter >= 2, true);

  // Accurate interval
  const counts = [];
  const stop = createAccurateInterval((k) => counts.push(k), 15);
  await sleep(100);
  stop();
  check('accurate interval: counts 1..k in order', counts.every((k, i) => k === i + 1) && counts.length >= 4, true);

  // setTimeout via setInterval
  const once = await new Promise((r) => mySetTimeoutViaInterval((v) => r(v), 5, 'fired once'));
  check('setTimeout via setInterval', once, 'fired once');
})();
