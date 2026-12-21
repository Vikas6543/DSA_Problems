/**
 * ==========================================================================
 * Machine Coding | Q06: Stopwatch and Countdown Timer
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build (a) a STOPWATCH with Start / Pause / Resume / Reset / Lap, shown
 *    as mm:ss.cc, and (b) a COUNTDOWN timer (e.g. from 01:30) with the same
 *    controls that fires "done" exactly once at 00:00.
 *    The time must stay ACCURATE even if the tab is in the background or the
 *    main thread is busy (setInterval is NOT a clock — it only "pings").
 *
 *    Examples:
 *      start, wait 1.25s, pause                -> "00:01.25"
 *      resume, wait 0.5s, lap                  -> lap 1 = 00:01.75
 *      countdown 1500ms, start, wait 2s        -> "00:00.00", onDone called once
 *      reset                                   -> "00:00.00", laps []
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * Display precision (seconds? centiseconds?) and hours support?
 *        * Laps: show total time or split (time since previous lap)? Both?
 *        * Countdown input format (mm:ss)? Sound/notification at zero?
 *        * Should it survive a page reload (persist start timestamp)?
 *        * Multiple timers on one page? (-> a factory, not globals)
 *    - COMPONENT / STATE DESIGN (the key insight):
 *        DON'T store "elapsed" and add 10 to it every tick. STORE TIMESTAMPS:
 *        stopwatch = { status: 'idle'|'running'|'paused', startedAt, accumulated, laps }
 *        elapsed(now) = accumulated + (running ? now - startedAt : 0)   <- DERIVED
 *        countdown = { status, durationMs, endAt, remainingMs }
 *        remaining(now) = running ? max(0, endAt - now) : remainingMs   <- DERIVED
 *        The interval/rAF only REPAINTS; it never changes the time.
 *    - Thinking about a solution: naive counter (Approach 1) -> drifts.
 *      Timestamp-based pure functions with an injected `now` (Approach 2)
 *      -> accurate AND unit-testable without waiting.
 *    - Edge cases: double Start (must not create 2 intervals), Pause while
 *      idle, Lap while paused, Reset while running (clear interval),
 *      countdown reaching 0 between ticks, onDone firing twice, negative
 *      remaining, durations over 1 hour.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <div id="sw-display" role="timer" aria-live="off">00:00.00</div>
 *    <button id="sw-toggle">Start</button> <button id="sw-lap">Lap</button>
 *    <button id="sw-reset">Reset</button>
 *    <ol id="sw-laps"></ol>
 *    <script src="06-stopwatch-and-countdown-timer.js"></script>
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const realNow = () => performance.now(); // monotonic: not affected by system clock changes

// mm:ss.cc (adds h: when >= 1 hour). Floors, so 59.999s never shows "60".
function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms));
  const cs = Math.floor((total % 1000) / 10);
  const s = Math.floor(total / 1000) % 60;
  const m = Math.floor(total / 60000) % 60;
  const h = Math.floor(total / 3600000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${h ? `${h}:` : ''}${pad(m)}:${pad(s)}.${pad(cs)}`;
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (count ticks: elapsed += 10 every 10ms)
// ==========================================================================
/*
 * Logic: setInterval(tick, 10); tick does elapsed += 10. Pause = clearInterval.
 *
 * Why it's wrong: setInterval only promises "NOT EARLIER than 10ms". Busy
 * main thread, background tabs (throttled to 1/sec or worse), or a slow
 * device -> ticks arrive late or get skipped, and every late tick is time
 * LOST forever. The display drifts behind the real time.
 *
 * Dry run (each tick actually arrives after 12ms instead of 10ms):
 *   | ticks | naive elapsed | real elapsed | drift  |
 *   | 1     | 10            | 12           | 2ms    |
 *   | 50    | 500           | 600          | 100ms  |
 *   | 100   | 1000          | 1200         | 200ms  |  -> 20% wrong
 *
 * Time: O(1) per tick. Space: O(1). Correctness: NOT accurate.
 * (The tick function is injected so we can simulate late ticks in Node.)
 */
function createNaiveStopwatch() {
  let elapsed = 0;
  let running = false;
  return {
    start() { running = true; },
    pause() { running = false; },
    tick() { if (running) elapsed += 10; }, // called by setInterval(…, 10)
    reset() { elapsed = 0; running = false; },
    get elapsed() { return elapsed; },
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (timestamps + pure functions + repaint loop)
// ==========================================================================
/*
 * Stopwatch: start records startedAt = now. Pause adds (now - startedAt)
 * into `accumulated`. Elapsed is always computed from the clock, so a late
 * or skipped tick only delays the REPAINT, never the time itself.
 *
 * Dry run (now values in ms):
 *   | action      | now  | status  | startedAt | accumulated | elapsed |
 *   | start       | 1000 | running | 1000      | 0           | 0       |
 *   | (read)      | 2250 | running | 1000      | 0           | 1250    |
 *   | pause       | 2250 | paused  | null      | 1250        | 1250    |
 *   | resume      | 5000 | running | 5000      | 1250        | 1250    |
 *   | lap         | 5500 | running | 5000      | 1250        | 1750 -> lap {total 1750, split 1750}
 *   | lap         | 6000 |         |           |             | 2250 -> lap {total 2250, split 500}
 *
 * Countdown: start sets endAt = now + remainingMs. remaining = endAt - now.
 * Pause saves remainingMs. "Done" = remaining hits 0; the controller fires
 * onDone once and stops its interval.
 *
 * Time: every action O(1); lap O(1) amortised. Space: O(laps).
 * WHY it works: the source of truth is the system's monotonic clock, not
 * how many times our callback happened to run.
 */
const initialStopwatch = { status: 'idle', startedAt: null, accumulated: 0, laps: [] };

const swElapsed = (s, now) => s.accumulated + (s.status === 'running' ? now - s.startedAt : 0);

function swStart(s, now) { // also "resume"
  if (s.status === 'running') return s; // double start is a no-op
  return { ...s, status: 'running', startedAt: now };
}
function swPause(s, now) {
  if (s.status !== 'running') return s;
  return { ...s, status: 'paused', startedAt: null, accumulated: swElapsed(s, now) };
}
function swLap(s, now) {
  if (s.status !== 'running') return s;
  const total = swElapsed(s, now);
  const prev = s.laps.length ? s.laps[s.laps.length - 1].total : 0;
  return { ...s, laps: [...s.laps, { n: s.laps.length + 1, total, split: total - prev }] };
}
const swReset = () => initialStopwatch;

function createCountdown(durationMs) {
  return { status: 'idle', durationMs, endAt: null, remainingMs: durationMs };
}
const cdRemaining = (s, now) => (s.status === 'running' ? Math.max(0, s.endAt - now) : s.remainingMs);
function cdStart(s, now) {
  if (s.status === 'running' || s.status === 'done' || s.remainingMs <= 0) return s;
  return { ...s, status: 'running', endAt: now + s.remainingMs };
}
function cdPause(s, now) {
  if (s.status !== 'running') return s;
  return { ...s, status: 'paused', endAt: null, remainingMs: cdRemaining(s, now) };
}
function cdTick(s, now) { // turns a finished running countdown into 'done'
  if (s.status === 'running' && cdRemaining(s, now) === 0) return { ...s, status: 'done', endAt: null, remainingMs: 0 };
  return s;
}
const cdReset = (s) => createCountdown(s.durationMs);

// Controller: owns the interval; the interval ONLY repaints / checks done.
function createCountdownController(durationMs, { onRender = () => {}, onDone = () => {}, now = realNow, every = 16 } = {}) {
  let state = createCountdown(durationMs);
  let timer = null;
  const stopLoop = () => { clearInterval(timer); timer = null; };
  const update = () => {
    const prev = state;
    state = cdTick(state, now());
    onRender(cdRemaining(state, now()), state);
    if (prev.status === 'running' && state.status === 'done') { stopLoop(); onDone(); } // exactly once
  };
  return {
    start() { state = cdStart(state, now()); if (state.status === 'running' && !timer) timer = setInterval(update, every); update(); },
    pause() { state = cdPause(state, now()); stopLoop(); update(); },
    reset() { stopLoop(); state = cdReset(state); update(); },
    getState: () => state,
    remaining: () => cdRemaining(state, now()),
  };
}

function renderLaps(laps) {
  return laps.slice().reverse().map((l) =>
    `<li>Lap ${l.n} — ${formatTime(l.split)} (total ${formatTime(l.total)})</li>`).join('');
}

function mountStopwatch(display, toggleBtn, lapBtn, resetBtn, lapList) {
  let state = initialStopwatch;
  let rafId = null;
  const paint = () => {
    display.textContent = formatTime(swElapsed(state, realNow()));
    toggleBtn.textContent = state.status === 'running' ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Start';
    lapBtn.disabled = state.status !== 'running';
    lapList.innerHTML = renderLaps(state.laps);
  };
  const loop = () => { display.textContent = formatTime(swElapsed(state, realNow())); rafId = requestAnimationFrame(loop); };
  toggleBtn.addEventListener('click', () => {
    if (state.status === 'running') { state = swPause(state, realNow()); cancelAnimationFrame(rafId); rafId = null; }
    else { state = swStart(state, realNow()); if (!rafId) loop(); }
    paint();
  });
  lapBtn.addEventListener('click', () => { state = swLap(state, realNow()); paint(); });
  resetBtn.addEventListener('click', () => { cancelAnimationFrame(rafId); rafId = null; state = swReset(); paint(); });
  paint();
}

if (typeof document !== 'undefined' && document.getElementById('sw-display')) {
  mountStopwatch(document.getElementById('sw-display'), document.getElementById('sw-toggle'),
    document.getElementById('sw-lap'), document.getElementById('sw-reset'), document.getElementById('sw-laps'));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Self-correcting setTimeout: schedule each tick at the EXPECTED time
 *    (start + n*interval) minus now, so lateness doesn't accumulate. Good for
 *    "do something every second" (metronome, polling). Still use timestamps
 *    for the displayed time.
 *
 * B) requestAnimationFrame loop for the display (used in mountStopwatch):
 *    paints in sync with the screen (~60fps), pauses automatically in
 *    background tabs (saves battery). Not usable for "fire at 00:00" in a
 *    hidden tab -> pair it with a setTimeout(endAt - now) for the alarm.
 *
 * C) Web Worker timer: background tabs throttle main-thread timers less in
 *    workers. Overkill for interviews; mention only.
 *
 * D) Date.now() vs performance.now(): Date.now() jumps if the user changes
 *    the system clock / NTP sync; performance.now() is monotonic. Use
 *    Date.now() only if you must PERSIST across reloads.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (timestamps + derived
 * elapsed) with rAF or a 16-100ms interval for repainting. Say "the interval
 * is for painting, not for counting".
 */
function selfCorrectingInterval(fn, interval, now = realNow) {
  const start = now();
  let n = 0;
  let timer = null;
  const step = () => {
    n++;
    fn(n);
    const nextAt = start + (n + 1) * interval;
    timer = setTimeout(step, Math.max(0, nextAt - now()));
  };
  timer = setTimeout(step, interval);
  return () => clearTimeout(timer);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS INTERVIEWERS ASK FOR:
 * 1. Persist across reload -> save { status, startedAt (Date.now based), accumulated }
 *    in localStorage; on load, elapsed is still correct because it's derived.
 * 2. Keyboard shortcuts: Space = start/pause, L = lap, R = reset.
 * 3. Best / worst lap highlighting -> derived min/max of splits.
 * 4. Countdown input "mm:ss" -> parse + validate; disable Start for 0.
 * 5. Notify at zero in a background tab -> setTimeout(endAt - now) +
 *    Notification API / audio; rAF won't run while hidden.
 * 6. Multiple independent timers -> factory functions; no globals.
 * 7. Why is setInterval inaccurate? -> min delay only, clamping (>=4ms when
 *    nested), background throttling, long tasks block the event loop.
 *
 * ACCESSIBILITY: role="timer" with aria-live="off" (announcing 100 times a
 * second is noise); announce only on actions/done via a separate polite
 * live region. Buttons with clear text (Start/Pause/Resume), Lap disabled
 * when not running, laps in an <ol>.
 * PERFORMANCE: repaint with rAF, update only textContent of the display
 * (not the whole component), stop the loop when paused/idle/hidden.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. elapsed += 10 in setInterval -> drift (Approach 1).
 * 2. Clicking Start twice -> two intervals, timer runs 2x fast and one is
 *    never cleared. Guard: if (timer) return.
 * 3. Reset without clearInterval -> display keeps changing after reset.
 * 4. Countdown `if (remaining === 0)` with ms arithmetic -> may jump from 3
 *    to -13 and never equal 0. Use <= 0 / Math.max(0, …).
 * 5. Firing onDone from every tick after zero (alert spam). Fire on the
 *    running -> done TRANSITION only.
 * 6. Math.round in formatting -> 59.996s shows "01:00.00" too early. Floor.
 * 7. Using Date.now() for durations -> breaks when the system clock changes.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

async function runTests() {
  check('formatTime 0', formatTime(0), '00:00.00');
  check('formatTime 61.239s', formatTime(61239), '01:01.23');
  check('formatTime floors 59.999s', formatTime(59999), '00:59.99');
  check('formatTime hours', formatTime(3723450), '1:02:03.45');
  check('formatTime negative -> 0', formatTime(-50), '00:00.00');

  // Approach 1: simulate 100 ticks that each arrive 12ms apart
  {
    const naive = createNaiveStopwatch();
    naive.start();
    let realElapsed = 0;
    for (let i = 0; i < 100; i++) { realElapsed += 12; naive.tick(); }
    check('Naive drifts: shows 1000ms while 1200ms really passed', [naive.elapsed, realElapsed], [1000, 1200]);
  }

  // Approach 2: stopwatch with a FAKE clock (instant, deterministic)
  {
    let s = initialStopwatch;
    s = swStart(s, 1000);
    check('elapsed while running', swElapsed(s, 2250), 1250);
    s = swPause(s, 2250);
    check('paused time stays frozen', swElapsed(s, 9999), 1250);
    s = swStart(s, 5000);
    s = swLap(s, 5500);
    s = swLap(s, 6000);
    check('laps: total + split', s.laps, [{ n: 1, total: 1750, split: 1750 }, { n: 2, total: 2250, split: 500 }]);
    check('double start is a no-op', swStart(s, 7000) === s, true);
    check('pause when idle is a no-op', swPause(initialStopwatch, 10) === initialStopwatch, true);
    const paused = swPause(s, 6100);
    check('lap while paused is ignored', swLap(paused, 7000) === paused, true);
    check('reset', swReset(), initialStopwatch);
    check('drift-free: late "ticks" do not matter', formatTime(swElapsed(swStart(initialStopwatch, 0), 1200)), '00:01.20');
  }

  // Countdown with a fake clock
  {
    let c = createCountdown(1500);
    c = cdStart(c, 0);
    check('countdown remaining', cdRemaining(c, 400), 1100);
    c = cdPause(c, 400);
    check('paused countdown frozen', cdRemaining(c, 5000), 1100);
    c = cdStart(c, 10000);
    check('resumed: endAt = now + remaining', c.endAt, 11100);
    check('never negative', cdRemaining(c, 20000), 0);
    c = cdTick(c, 20000);
    check('tick after end -> done', c.status, 'done');
    check('cannot start a done countdown', cdStart(c, 0) === c, true);
    check('reset restores duration', cdReset(c), createCountdown(1500));
  }

  // Countdown controller with REAL timers (short) — onDone exactly once, loop stops
  {
    let done = 0;
    let renders = 0;
    const ctl = createCountdownController(80, { onDone: () => done++, onRender: () => renders++, every: 10 });
    ctl.start();
    ctl.start(); // double start must not create a 2nd interval
    await sleep(150);
    const rendersAtEnd = renders;
    await sleep(40);
    check('controller: onDone fired once at 0', [done, ctl.getState().status, ctl.remaining()], [1, 'done', 0]);
    check('controller: interval stopped after done', renders, rendersAtEnd);
  }
  {
    const ctl = createCountdownController(1000, { every: 10 });
    ctl.start(); await sleep(50); ctl.pause();
    const r1 = ctl.remaining();
    await sleep(40);
    check('controller: pause freezes remaining', ctl.remaining() === r1 && r1 < 1000 && r1 > 800, true);
    ctl.reset();
    check('controller: reset', ctl.remaining(), 1000);
  }

  // Approach 3: self-correcting interval
  {
    const ticks = [];
    const t0 = realNow();
    const stop = selfCorrectingInterval((n) => ticks.push(n), 20);
    await sleep(115);
    stop();
    const ok = ticks.length >= 3 && ticks.length <= 6 && realNow() - t0 >= 100;
    check('self-correcting interval: ~5 ticks in ~110ms, stops cleanly', ok, true);
  }

  // Render
  check('renderLaps newest first', renderLaps([{ n: 1, total: 1000, split: 1000 }, { n: 2, total: 1500, split: 500 }]),
    '<li>Lap 2 — 00:00.50 (total 00:01.50)</li><li>Lap 1 — 00:01.00 (total 00:01.00)</li>');
}

runTests();
