/**
 * ==========================================================================
 * Machine Coding | Q11: Progress Bars Queue (one at a time, then max N concurrently)
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    An "Add" button appends a progress bar. Each bar fills from 0% to 100%
 *    in `duration` ms (e.g. 2000ms).
 *      Part 1: bars fill ONE AT A TIME — a new bar waits until all earlier
 *              bars are full.
 *      Part 2 (the usual follow-up): allow at most N bars filling at the
 *              same time; the rest wait in a FIFO queue.
 *
 *    Examples (duration 1000ms):
 *      limit 1: add A, B, C      -> A fills 0..1000ms, B 1000..2000, C 2000..3000
 *      limit 2: add A, B, C      -> A and B fill together, C starts when one finishes
 *      add D after everything is done -> D starts immediately
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * Duration per bar? Same for all bars?
 *        * Is the animation purely visual (CSS) or must JS know the progress
 *          (e.g. to show "45%")?
 *        * Pause / resume / reset? Remove a queued bar?
 *        * Does changing N at runtime affect running bars?
 *    - COMPONENT / STATE DESIGN:
 *        state = { bars: [{ id, progress (0-100), status: 'queued'|'running'|'done' }],
 *                  limit, duration, nextId }
 *        DERIVED: running count, queued count, "all done".
 *        actions: ADD, TICK(dt) — time passes, SET_LIMIT(n)
 *        Rule after every action: "fill free slots" = start queued bars in
 *        FIFO order while running < limit.
 *    - Thinking about a solution: Part 1 alone is a promise chain —
 *      queue = queue.then(() => fillBar()) (Approach 1). It can't do "N at
 *      a time", so model it as a small scheduler (Approach 2). A generic
 *      async pool is the reusable version (Approach 3).
 *    - Edge cases: adding while all are done (must restart the loop),
 *      limit 0 or negative (treat as 1), raising the limit (start more now),
 *      lowering it (running bars keep going, no new starts), progress
 *      overshooting 100 on a big dt, background tab (big dt — fine because
 *      progress is computed from elapsed time).
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>.bar{height:14px;background:#eee;margin:4px 0;width:300px}
 *      .bar>div{height:100%;background:#4caf50;width:0}</style>
 *    <button id="pb-add">Add bar</button>
 *    <label>Max concurrent <input id="pb-limit" type="number" min="1" value="1"></label>
 *    <div id="pb-root"></div>
 *    <script src="11-progress-bars-queue.js"></script>
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowMs = () => performance.now();

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (promise chain: strictly one at a time)
// ==========================================================================
/*
 * Logic: keep a promise `chain`. add() creates a bar and does
 *   chain = chain.then(() => fillBar(bar))
 * fillBar returns a promise that resolves when the bar reaches 100%, so the
 * next .then waits automatically. fillBar updates progress from elapsed
 * time (timestamps, not "+1% per tick" — that would drift).
 *
 * Dry run (duration 30ms):
 *   | t   | event   | chain                          |
 *   | 0   | add A   | then(fill A) -> A starts       |
 *   | 1   | add B   | then(fill B) waits for A       |
 *   | 30  | A done  | B starts                       |
 *   | 60  | B done  |                                |
 *
 * Time: O(1) per add; O(duration / step) updates per bar. Space: O(bars).
 * Limitation: concurrency is hard-wired to 1; no way to change it, inspect
 * the queue, or pause — the "queue" is hidden inside a promise chain.
 */
function createSerialBarQueue({ duration, step = 10, onUpdate = () => {} }) {
  const bars = [];
  let chain = Promise.resolve();
  const fillBar = (bar) => new Promise((resolve) => {
    const start = nowMs();
    const timer = setInterval(() => {
      bar.progress = Math.min(100, ((nowMs() - start) / duration) * 100);
      onUpdate(bar);
      if (bar.progress >= 100) { clearInterval(timer); resolve(); }
    }, step);
  });
  return {
    bars,
    add() {
      const bar = { id: bars.length + 1, progress: 0 };
      bars.push(bar);
      chain = chain.then(() => fillBar(bar));
      return chain; // resolves when THIS bar is full
    },
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (pure scheduler reducer + a tiny runner)
// ==========================================================================
/*
 * Reducer (pure, tested without waiting):
 *   ADD       -> push { status: 'queued', progress: 0 }, then fillSlots
 *   TICK dt   -> every running bar: progress += dt / duration * 100
 *                (capped at 100 -> status 'done'), then fillSlots
 *   SET_LIMIT -> new limit (min 1), then fillSlots
 *   fillSlots -> while running < limit, start the OLDEST queued bar
 *
 * Runner: owns ONE setInterval that exists only while something is running;
 * each tick dispatches TICK with the REAL elapsed time since the last tick
 * (so a throttled background tab still finishes on time).
 *
 * Dry run (limit 2, duration 1000):
 *   | action    | A (status, %) | B          | C          |
 *   | ADD x3    | running 0     | running 0  | queued 0   |
 *   | TICK 600  | running 60    | running 60 | queued 0   |
 *   | TICK 400  | done 100      | done 100   | running 0  |  <- C starts on the freed slot
 *   | TICK 500  | done          | done       | running 50 |
 *   (A bar started by fillSlots begins at the NEXT tick; leftover time from
 *    the finishing tick is not carried over — simpler, and invisible at 16ms ticks.)
 *
 * Time: TICK O(bars) (could keep only active bars to make it O(limit));
 * ADD O(bars) for fillSlots' scan. Space: O(bars).
 * WHY: the queue is explicit data, so "N at a time", changing N, pausing,
 * showing "3 waiting" and testing are all trivial.
 */
const createBarState = ({ limit = 1, duration = 2000 } = {}) => ({ bars: [], limit: Math.max(1, limit), duration, nextId: 1 });
const runningCount = (s) => s.bars.filter((b) => b.status === 'running').length;
const queuedCount = (s) => s.bars.filter((b) => b.status === 'queued').length;
const isIdle = (s) => runningCount(s) === 0 && queuedCount(s) === 0;

function fillSlots(state) {
  let free = state.limit - runningCount(state);
  if (free <= 0 || !queuedCount(state)) return state;
  const bars = state.bars.map((b) => {
    if (free > 0 && b.status === 'queued') { free--; return { ...b, status: 'running' }; }
    return b;
  });
  return { ...state, bars };
}

function barReducer(state, action) {
  switch (action.type) {
    case 'ADD':
      return fillSlots({ ...state, bars: [...state.bars, { id: state.nextId, progress: 0, status: 'queued' }], nextId: state.nextId + 1 });
    case 'TICK': {
      if (!(action.dt > 0) || !runningCount(state)) return state;
      const inc = (action.dt / state.duration) * 100;
      const bars = state.bars.map((b) => {
        if (b.status !== 'running') return b;
        const progress = Math.min(100, b.progress + inc);
        return { ...b, progress, status: progress >= 100 ? 'done' : 'running' };
      });
      return fillSlots({ ...state, bars });
    }
    case 'SET_LIMIT':
      return fillSlots({ ...state, limit: Math.max(1, Math.floor(action.limit) || 1) });
    default:
      return state;
  }
}

function createBarRunner({ limit = 1, duration = 2000, every = 16, onChange = () => {}, now = nowMs } = {}) {
  let state = createBarState({ limit, duration });
  let timer = null;
  let last = 0;
  let idleWaiters = [];
  const dispatch = (action) => {
    const next = barReducer(state, action);
    if (next === state) return;
    state = next;
    onChange(state);
    if (runningCount(state) && timer === null) { last = now(); timer = setInterval(tick, every); }
    if (!runningCount(state) && timer !== null) { clearInterval(timer); timer = null; }
    if (isIdle(state)) { idleWaiters.forEach((r) => r()); idleWaiters = []; }
  };
  function tick() {
    const t = now();
    const dt = t - last;
    last = t;
    dispatch({ type: 'TICK', dt });
  }
  return {
    add: () => dispatch({ type: 'ADD' }),
    setLimit: (n) => dispatch({ type: 'SET_LIMIT', limit: n }),
    getState: () => state,
    whenIdle: () => (isIdle(state) ? Promise.resolve() : new Promise((r) => idleWaiters.push(r))),
    destroy() { clearInterval(timer); timer = null; },
  };
}

function renderBars(state) {
  return state.bars.map((b) =>
    `<div class="bar" role="progressbar" aria-label="Bar ${b.id} (${b.status})" aria-valuemin="0" aria-valuemax="100"` +
    ` aria-valuenow="${Math.round(b.progress)}"><div style="width:${b.progress.toFixed(1)}%"></div></div>`).join('') +
    `<p>${runningCount(state)} running, ${queuedCount(state)} waiting</p>`;
}

function mountProgressBars(addBtn, limitInput, root) {
  // Patch only the changed bars' widths instead of re-rendering everything each frame.
  const runner = createBarRunner({
    limit: Number(limitInput.value) || 1,
    duration: 2000,
    onChange: (s) => {
      if (root.children.length - 1 !== s.bars.length) { root.innerHTML = renderBars(s); return; }
      s.bars.forEach((b, i) => {
        const el = root.children[i];
        el.firstChild.style.width = `${b.progress.toFixed(1)}%`;
        el.setAttribute('aria-valuenow', String(Math.round(b.progress)));
      });
      root.lastElementChild.textContent = `${runningCount(s)} running, ${queuedCount(s)} waiting`;
    },
  });
  addBtn.addEventListener('click', () => runner.add());
  limitInput.addEventListener('change', () => runner.setLimit(Number(limitInput.value)));
  return runner;
}

if (typeof document !== 'undefined' && document.getElementById('pb-root')) {
  mountProgressBars(document.getElementById('pb-add'), document.getElementById('pb-limit'), document.getElementById('pb-root'));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Generic async pool: runWithConcurrency(tasks, limit) where each task is
 *    a function returning a promise (e.g. "fill this bar", "upload this
 *    file"). Start `limit` workers; each worker pulls the next task index
 *    until none are left. Results keep the input order. Pros: reusable for
 *    uploads / API calls (this is the real-world version of the question).
 *    Cons: bars added AFTER it started need a different API (a queue).
 *
 * B) Pure CSS animation: each bar gets `transition: width 2s linear`;
 *    start it by setting width:100%, and listen for `transitionend` to start
 *    the next queued bar. Pros: smooth, zero JS per frame. Cons: JS doesn't
 *    know the % (no "45%" label) and pausing needs getComputedStyle tricks.
 *
 * C) requestAnimationFrame instead of setInterval for the runner: syncs with
 *    the display and pauses in hidden tabs (time math still correct).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start with Approach 1 for "one at a
 * time" (2 minutes), then refactor to Approach 2 when they say "now N at a
 * time". Mention A as the same pattern used for upload queues.
 */
async function runWithConcurrency(tasks, limit) {
  const results = new Array(tasks.length);
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const i = next++; // safe: JS is single-threaded between awaits
      results[i] = await tasks[i]();
    }
  }
  const workers = Array.from({ length: Math.min(Math.max(1, limit), tasks.length) }, worker);
  await Promise.all(workers);
  return results;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS INTERVIEWERS ASK FOR:
 * 1. Pause / resume all -> runner stops dispatching TICK (clear interval);
 *    on resume reset `last = now()` so the paused time isn't counted.
 * 2. Different durations per bar -> store duration on each bar.
 * 3. Remove a queued bar / cancel a running one -> REMOVE id, then fillSlots.
 * 4. Priority queue -> pick the highest-priority queued bar in fillSlots.
 * 5. Retry failed tasks (real uploads) -> status 'error', retry count, backoff.
 * 6. Show total progress -> average of all bars' progress (derived).
 *
 * ACCESSIBILITY: role="progressbar" with aria-valuemin/max/now and a label
 * ("Bar 3 (queued)"); a text summary "2 running, 3 waiting"; don't make it
 * an aria-live region updated 60 times per second — announce completion only.
 * PERFORMANCE: one interval for ALL bars (not one per bar); stop it when
 * nothing is running; update width/transform only for changed bars instead
 * of re-rendering the list each frame; prefer transform: scaleX() for
 * animation (no layout).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. One setInterval per bar that's never cleared -> leaks, CPU burn.
 * 2. progress += 1 per tick -> duration depends on tick speed (drift);
 *    compute from elapsed time.
 * 3. Starting the next bar inside a forEach over running bars and
 *    exceeding the limit -> count free slots first (fillSlots).
 * 4. Forgetting to restart the loop when a bar is added after everything
 *    finished (the "timer is null" case).
 * 5. Not capping progress at 100 -> width: 103%.
 * 6. Promise-chain version used for "N at a time" -> it's inherently serial.
 * 7. Lowering the limit and killing running bars -> usually unexpected; ask.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const view = (s) => s.bars.map((b) => `${b.status[0]}${Math.round(b.progress)}`); // e.g. r60 = running 60%

async function runTests() {
  // Approach 1 (real timers, short)
  {
    const log = [];
    const q = createSerialBarQueue({ duration: 30, step: 5, onUpdate: (b) => { if (b.progress >= 100) log.push(b.id); } });
    let overlap = false;
    const watch = setInterval(() => { if (q.bars.filter((b) => b.progress > 0 && b.progress < 100).length > 1) overlap = true; }, 3);
    q.add(); q.add(); const last = q.add();
    await last;
    clearInterval(watch);
    check('Serial: finished in order 1,2,3', log, [1, 2, 3]);
    check('Serial: never two bars filling at once', overlap, false);
  }

  // Approach 2 — reducer (deterministic, no waiting)
  {
    let s = createBarState({ limit: 1, duration: 1000 });
    s = ['ADD', 'ADD', 'ADD'].reduce((st, type) => barReducer(st, { type }), s);
    check('limit 1: first runs, others queued', view(s), ['r0', 'q0', 'q0']);
    s = barReducer(s, { type: 'TICK', dt: 500 });
    check('tick 500 -> 50%', view(s), ['r50', 'q0', 'q0']);
    s = barReducer(s, { type: 'TICK', dt: 700 });
    check('overshoot capped at 100, next starts', view(s), ['d100', 'r0', 'q0']);
    s = barReducer(s, { type: 'SET_LIMIT', limit: 3 });
    check('raising limit starts waiting bars now', view(s), ['d100', 'r0', 'r0']);
    s = barReducer(s, { type: 'TICK', dt: 5000 });
    check('all done', [view(s), isIdle(s)], [['d100', 'd100', 'd100'], true]);
    s = barReducer(s, { type: 'ADD' });
    check('add after all done starts immediately', view(s).at(-1), 'r0');
  }
  {
    let s = createBarState({ limit: 2, duration: 1000 });
    s = ['ADD', 'ADD', 'ADD'].reduce((st, type) => barReducer(st, { type }), s);
    s = barReducer(s, { type: 'TICK', dt: 600 });
    check('limit 2: two fill together', view(s), ['r60', 'r60', 'q0']);
    s = barReducer(s, { type: 'TICK', dt: 400 });
    s = barReducer(s, { type: 'TICK', dt: 500 });
    check('third starts when a slot frees', view(s), ['d100', 'd100', 'r50']);
    s = barReducer(s, { type: 'SET_LIMIT', limit: 0 });
    check('limit 0 treated as 1', s.limit, 1);
    const same = barReducer(s, { type: 'TICK', dt: -5 });
    check('invalid dt ignored', same === s, true);
    check('render: progressbar ARIA + summary', [renderBars(s).includes('role="progressbar"'), renderBars(s).includes('1 running, 0 waiting')], [true, true]);
  }

  // Approach 2 — real runner (short durations)
  {
    let maxRunning = 0;
    const runner = createBarRunner({ limit: 2, duration: 50, every: 5, onChange: (s) => { maxRunning = Math.max(maxRunning, runningCount(s)); } });
    const t0 = nowMs();
    runner.add(); runner.add(); runner.add(); runner.add();
    await runner.whenIdle();
    const took = nowMs() - t0;
    check('runner: never more than 2 at once', maxRunning, 2);
    check('runner: all 4 done', runner.getState().bars.every((b) => b.status === 'done' && b.progress === 100), true);
    check('runner: ~2 rounds of 50ms (not 4)', took >= 95 && took < 400, true);
    runner.add(); // restart after idle
    check('runner: restarts loop after idle', runningCount(runner.getState()), 1);
    await runner.whenIdle();
    runner.destroy();
  }

  // Approach 3 — async pool
  {
    let active = 0;
    let peak = 0;
    const task = (v, ms) => async () => { active++; peak = Math.max(peak, active); await sleep(ms); active--; return v; };
    const res = await runWithConcurrency([task('a', 30), task('b', 10), task('c', 10), task('d', 5)], 2);
    check('pool: results in input order', res, ['a', 'b', 'c', 'd']);
    check('pool: peak concurrency 2', peak, 2);
    check('pool: empty list', await runWithConcurrency([], 3), []);
  }
}

runTests();
