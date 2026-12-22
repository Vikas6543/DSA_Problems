/**
 * ==========================================================================
 * Machine Coding | Q11: Countdown timer (start / pause / reset, drift-safe)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a countdown timer. The user types hours, minutes and seconds,
 *    presses Start, and sees the time go down as hh:mm:ss. They can Pause,
 *    Resume and Reset. When it reaches 00:00:00 it stops and says "Time's up".
 *
 *    Example: input 00:01:05 → Start → 00:01:04 … 00:00:00 → "Time's up!"
 *             Pause at 00:00:40, wait 10s, Resume → continues from 00:00:40.
 *
 *    Constraints: the timer must stay accurate even if the browser delays the
 *    interval (busy main thread, background tab throttling to 1 tick/minute).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the real test is "where does the truth of
 *      the time live?" A counter decremented by setInterval trusts that the
 *      interval fires exactly every 1000ms. It doesn't. The truth must be a
 *      TIMESTAMP (endAt = Date.now() + remaining); the interval only asks
 *      "how much is left?" and re-renders. (Plain-JS version of the same idea:
 *      ../claudai/21-machine-coding/06-stopwatch-and-countdown-timer.js)
 *    - Clarifying questions to ask:
 *        * Max duration? (99:59:59 is a sane cap.) Validate negatives / NaN?
 *        * Can the user edit the time while it is running? (Usually no: disable inputs.)
 *        * Display precision: whole seconds or tenths? Round up or down?
 *        * What happens at zero: sound, callback, auto-reset?
 *        * One timer or many (a list of timers)?
 *    - Component tree:
 *        <CountdownTimer>
 *          <DurationInputs />   (3 labelled number inputs, disabled while active)
 *          <div role="timer">   (hh:mm:ss)
 *          <Controls />         (Start | Pause | Resume, Reset)
 *        useCountdown()  ← all timing logic in a hook, UI stays dumb
 *    - State shape:
 *        { status: 'idle' | 'running' | 'paused' | 'done', remainingMs: number }
 *        + endAtRef (a ref, not state: it never needs to cause a render)
 *        + the h/m/s input strings (UI state, owned by the component)
 *    - Suggested 60–90 min plan:
 *        0–10   clarify, sketch state machine idle→running⇄paused→done
 *        10–30  naive version working end to end (inputs, start, display)
 *        30–55  move to timestamps + hook, pause/resume/reset, done state
 *        55–75  validation, disabled states, a11y labels, onComplete
 *        75–90  talk about drift, tab throttling, StrictMode, tests
 *    - Edge cases: Start with 00:00:00 (ignore), pause right before zero,
 *      double-clicking Start, unmount while running (clear interval),
 *      StrictMode running the effect twice (cleanup must clear the interval).
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'Countdown timer (start / pause / reset, drift-safe)',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// ---- shared helpers ------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');

/** ms → "hh:mm:ss". Rounds UP so 4.2s left shows 00:00:05 (like a real timer). */
export function formatHMS(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** Input strings → ms, clamping garbage to valid ranges. */
export function toMs(h, m, s) {
  const clamp = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));
  return (clamp(h, 99) * 3600 + clamp(m, 59) * 60 + clamp(s, 59)) * 1000;
}

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: setInterval that decrements a counter
// ==========================================================================
/*
 * Logic: keep `seconds` in state. While running, an interval subtracts 1
 * every 1000ms. Stop when it hits 0.
 *
 * Code explanation:
 *   useEffect(..., [running]) → starts the interval only while running, and the
 *     cleanup clears it on pause/unmount (StrictMode's mount→unmount→mount
 *     is safe because of that cleanup).
 *   setSeconds(s => s - 1) → functional update, so no stale-closure bug.
 *   second effect → when seconds hits 0, set running=false.
 *
 * What's wrong / limited: it assumes "1 tick = 1 second". Browsers do not
 * promise that. A busy main thread delays ticks a little (drift adds up over
 * an hour), and background tabs throttle timers to as little as once a
 * minute. The counter then shows MORE time than is really left.
 *
 * Dry run (start at 10, tab goes to background for 5s, one tick fires):
 *   render 1: seconds=10, running=false → click Start
 *   render 2: running=true → interval set
 *   (5s pass with no ticks — throttled)  → 1 tick → render 3: seconds=9
 *   Real time left: 4s. Display: 00:00:09.  ← the bug
 *
 * Renders: 1 per second. Space: O(1).
 */
export function NaiveCountdown({ initialSeconds = 10 }) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (seconds === 0) setRunning(false);
  }, [seconds]);

  return (
    <div>
      <div role="timer" aria-label="naive time remaining" style={{ fontSize: 28 }}>
        {formatHMS(seconds * 1000)}
      </div>
      <button onClick={() => setRunning(true)} disabled={running || seconds === 0}>
        Start
      </button>
      <button onClick={() => setRunning(false)} disabled={!running}>
        Pause
      </button>
      <button
        onClick={() => {
          setRunning(false);
          setSeconds(initialSeconds);
        }}
      >
        Reset
      </button>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — DRIFT-SAFE: timestamps + a useCountdown hook
// ==========================================================================
/*
 * Why it is better: the interval no longer COUNTS time, it only SAMPLES it.
 * On start we store endAt = Date.now() + remainingMs in a ref. Every tick
 * computes remaining = endAt - Date.now(). If ticks are late or skipped, the
 * next tick still shows the correct value.
 *
 * Logic (a tiny state machine):
 *   idle    --start(ms)-->  running
 *   running --pause-->      paused   (save remaining, forget endAt)
 *   paused  --resume-->     running  (endAt = now + saved remaining)
 *   running --hits 0-->     done     (call onComplete once)
 *   any     --reset-->      idle
 *
 * Code explanation:
 *   endAtRef            → a ref, because changing it must not re-render.
 *   effect on [status]  → only while 'running' do we run an interval (250ms,
 *                         so the display never lags a full second). Cleanup
 *                         clears it on pause/done/unmount and in StrictMode.
 *   onCompleteRef       → latest callback without re-starting the interval.
 *   start/pause/resume  → each computes from Date.now(), never from tick counts.
 *   UI                  → inputs are disabled while active; Start is ignored
 *                         for 0; the button label follows the status.
 *
 * Dry run (input 00:00:10, same background-tab scenario):
 *   render 1: status=idle, display = inputs = 00:00:10 → click Start at t=0
 *   render 2: status=running, endAt=10000, remaining=10000
 *   (5s pass with no ticks) → tick at t=6000 → remaining = 10000-6000 = 4000
 *   render 3: 00:00:04   ✓ correct despite missed ticks
 *   click Pause at t=6000 → status=paused, remaining=4000 (frozen)
 *   wait 10s → still 00:00:04 → Resume → endAt = 16000+4000 …
 *   tick at t=20000 → remaining 0 → status=done, onComplete() → "Time's up!"
 *
 * Renders: ~4 per second while running (could be 1/sec, see Approach 3).
 * Time: O(1) per tick. Space: O(1).
 */
export function useCountdown({ onComplete, tickMs = 250 } = {}) {
  const [status, setStatus] = useState('idle');
  const [remainingMs, setRemainingMs] = useState(0);
  const endAtRef = useRef(0);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => {
      const left = Math.max(0, endAtRef.current - Date.now());
      setRemainingMs(left);
      if (left === 0) {
        // Stop NOW. Waiting for the effect cleanup is too late: another tick
        // can fire before React re-renders, and onComplete would run twice.
        clearInterval(id);
        setStatus('done');
        onCompleteRef.current?.();
      }
    }, tickMs);
    return () => clearInterval(id);
  }, [status, tickMs]);

  const start = useCallback((durationMs) => {
    if (!(durationMs > 0)) return;
    endAtRef.current = Date.now() + durationMs;
    setRemainingMs(durationMs);
    setStatus('running');
  }, []);

  const pause = useCallback(() => {
    setRemainingMs(Math.max(0, endAtRef.current - Date.now()));
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    // Read remainingMs from this render (frozen while paused) — no side effect in an updater.
    endAtRef.current = Date.now() + remainingMs;
    setStatus('running');
  }, [remainingMs]);

  const reset = useCallback(() => {
    setStatus('idle');
    setRemainingMs(0);
  }, []);

  return { status, remainingMs, start, pause, resume, reset };
}

export function CountdownTimer({ initial = { h: '0', m: '0', s: '10' }, onComplete }) {
  const [h, setH] = useState(initial.h);
  const [m, setM] = useState(initial.m);
  const [s, setS] = useState(initial.s);
  const { status, remainingMs, start, pause, resume, reset } = useCountdown({ onComplete });

  const inputMs = toMs(h, m, s);
  const active = status === 'running' || status === 'paused';
  const shown = status === 'idle' ? inputMs : remainingMs;

  const field = (label, value, set, max) => (
    <label style={{ marginRight: 8 }}>
      {label}{' '}
      <input
        type="number"
        min={0}
        max={max}
        value={value}
        disabled={active}
        onChange={(e) => set(e.target.value)}
        style={{ width: 56 }}
      />
    </label>
  );

  return (
    <div>
      <div>
        {field('Hours', h, setH, 99)}
        {field('Minutes', m, setM, 59)}
        {field('Seconds', s, setS, 59)}
      </div>
      <div role="timer" aria-label="time remaining" style={{ fontSize: 28, margin: '8px 0' }}>
        {formatHMS(shown)}
      </div>
      {status === 'running' && <button onClick={pause}>Pause</button>}
      {status === 'paused' && <button onClick={resume}>Resume</button>}
      {(status === 'idle' || status === 'done') && (
        <button onClick={() => start(inputMs)} disabled={inputMs === 0}>
          Start
        </button>
      )}
      <button onClick={reset}>Reset</button>
      <p role="status">{status === 'done' ? "Time's up!" : ''}</p>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Self-correcting setTimeout aligned to the next whole second (below).
 *    Instead of a fixed 250ms interval, schedule ONE timeout for exactly when
 *    the displayed second changes: delay = remaining % 1000 (or 1000).
 *    + 1 render per second instead of 4, still drift-safe (uses endAt).
 *    - Slightly trickier code; a recursive timeout must be cleaned up too.
 *
 * B) requestAnimationFrame loop reading performance.now().
 *    + Smooth for a milliseconds display or progress ring animation.
 *    - Renders ~60 times/sec, and rAF is PAUSED in background tabs
 *      (fine, because the next frame recomputes from the timestamp).
 *
 * C) useReducer state machine: actions START/PAUSE/RESUME/TICK/RESET.
 *    + Impossible transitions become explicit; easy to unit test.
 *    - More boilerplate for a small component.
 *
 * D) Web Worker timer: keeps ticking accurately in background tabs.
 *    + Avoids main-thread jank. - Overkill unless you need audio at zero.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: build Approach 1 fast if you are nervous,
 * then say "this drifts" and refactor to Approach 2 (timestamps). Mention A
 * as the render optimisation and B for animated displays.
 */
export function useAlignedCountdown(endAt) {
  // endAt: absolute timestamp in ms, or null when stopped.
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endAt == null) return;
    let id;
    const schedule = () => {
      const left = endAt - Date.now();
      setNow(Date.now());
      if (left <= 0) return;
      id = setTimeout(schedule, left % 1000 || 1000); // wake exactly at the next second change
    };
    schedule();
    return () => clearTimeout(id);
  }, [endAt]);

  return endAt == null ? 0 : Math.max(0, endAt - now);
}

function AlignedCountdownDemo() {
  const [endAt, setEndAt] = useState(null);
  const left = useAlignedCountdown(endAt);
  return (
    <div>
      <div role="timer" aria-label="aligned time remaining" style={{ fontSize: 28 }}>
        {formatHMS(left)}
      </div>
      <button onClick={() => setEndAt(Date.now() + 10_000)}>Start 10s</button>
      <button onClick={() => setEndAt(null)}>Stop</button>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why not just decrement a counter?" → setInterval is a minimum delay, not
 *    a guarantee; ticks are late or throttled (background tabs). Timestamps
 *    make each tick self-correcting.
 * 2. "Date.now() vs performance.now()?" → performance.now() is monotonic (not
 *    affected by the user changing the system clock). Prefer it for durations;
 *    Date.now() is easier to fake in tests.
 * 3. "Support multiple timers on one page." → The hook is per-instance, so
 *    render a list of <CountdownTimer key={id}/>. Or one shared ticker (a
 *    single interval) that all timers subscribe to.
 * 4. "Persist across reload." → Save { endAt, status, remainingMs } to
 *    localStorage; on load, recompute remaining from endAt. Timestamps make
 *    this trivial; a tick counter cannot survive a reload.
 * 5. "Play a sound / show a notification at zero." → onComplete callback,
 *    stored in a ref so it doesn't restart the interval. Note autoplay rules.
 * 6. "Show the time in the tab title." → useEffect(() => { document.title =
 *    formatHMS(ms) }, [ms]) with a cleanup restoring the old title.
 * 7. "What does StrictMode do here?" → Effects mount, clean up, mount again.
 *    Without clearInterval in the cleanup you'd get two intervals.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Stale closure:
 *      useEffect(() => { setInterval(() => setSeconds(seconds - 1), 1000) }, [])
 *    `seconds` is frozen at its first value → stuck at initial-1.
 * 2. No cleanup → intervals stack up on every start (and twice in StrictMode).
 * 3. Storing the interval id in a plain `let` inside the component: it's
 *    recreated each render, so Pause can't clear it. Use a ref or the effect.
 * 4. Putting endAt in state → extra renders and stale values inside the
 *    interval. It's not UI; use a ref.
 * 5. Calling onComplete inside a setState updater: updaters must be pure
 *    (StrictMode calls them twice → callback fires twice).
 * 6. Relying only on the effect cleanup to stop the interval at zero. The
 *    cleanup runs after the next render; a tick that fires before it calls
 *    onComplete a second time. Clear the interval inside the tick at 0.
 * 7. Rounding down: 4.9s left shows 00:00:04 and "00:00:00" appears for a
 *    whole second before done. Round up with Math.ceil.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Switch tabs for
// ~10 seconds while both run: the naive one falls behind.
// Tests: `npm test -- 11-countdown-timer` (see 11-countdown-timer.test.jsx).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
      <section>
        <h3>Approach 1: decrement a counter (drifts)</h3>
        <NaiveCountdown />
      </section>
      <section>
        <h3>Approach 2: timestamps + useCountdown</h3>
        <CountdownTimer />
      </section>
      <section>
        <h3>Approach 3A: aligned setTimeout (1 render/sec)</h3>
        <AlignedCountdownDemo />
      </section>
    </div>
  );
}
