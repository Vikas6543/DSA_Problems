/**
 * ==========================================================================
 * Custom Hooks | Q09: useInterval — setInterval without stale closures
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a counter that increments every second, with a delay input and a
 *    pause button. Then extract `useInterval(callback, delay)`:
 *      - always calls the LATEST callback (sees current state/props),
 *      - restarts only when `delay` changes,
 *      - pauses when `delay` is null,
 *      - clears the interval on unmount.
 *
 *    Example (delay 1000):
 *      t=0 count=0 -> t=1s count=1 -> t=2s count=2 ...
 *      pause -> stays at 2; resume -> 3, 4 ...
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is THE classic closure-over-state bug.
 *      An effect with [] deps creates the interval once; its callback closes
 *      over the state from render 1 forever (count is always 0).
 *      Closure basics: claudai/06-closures-scope-this-currying;
 *      setInterval itself: claudai/09-async-javascript/11-implement-setinterval-using-settimeout.js.
 *    - Ask the interviewer: should changing the callback restart the timer?
 *      Should pausing keep the elapsed time? Immediate first tick?
 *    - Expected output: a hook that behaves "declaratively" — like Dan
 *      Abramov's well-known useInterval.
 *    - Solution path: keep the callback in a ref updated every render; the
 *      interval calls ref.current(). The effect depends only on [delay].
 *    - Edge cases: delay null/0, delay changes mid-tick, unmount, StrictMode
 *      (effect runs twice -> must clear), background tabs throttle timers.
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useInterval — setInterval without stale closures',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE (interval in effect with [] deps -> stale closure)
// ==========================================================================
/*
 * Logic: useEffect(() => { setInterval(() => setCount(count + 1), 1000) }, [])
 *
 * Why it's wrong: the effect runs once, after render 1, where count = 0. The
 * arrow function captures THAT `count`. Every tick computes 0 + 1 = 1.
 *
 * Dry run:
 *   render 1: count=0 -> effect creates interval (closure: count=0)
 *   t=1s: setCount(0+1) -> render 2: count=1   (closure still sees 0)
 *   t=2s: setCount(0+1) -> count stays 1 -> React bails out, no re-render
 *   => stuck at 1 forever.
 *
 * "Fix" by adding [count] to deps -> the interval is cleared and recreated
 * every tick (it's really a setTimeout now), drifting and resetting the
 * delay each time. The fix for THIS case is setCount(c => c + 1), but that
 * doesn't help when the callback needs to read props or other state.
 *
 * Time: O(1) per tick. Renders: 1 then stuck.
 */
export function NaiveCounter() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCount(count + 1), 1000); // stale count
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <p>count: {count} (stuck at 1)</p>;
}

// ==========================================================================
// 3. APPROACH 2 — useInterval with the latest-callback ref
// ==========================================================================
/*
 * Logic:
 *   1. savedCallback = useRef(callback). After every render, set
 *      savedCallback.current = callback  -> the ref always holds the freshest
 *      closure (with the current count/step props).
 *   2. A second effect, deps [delay]: if delay is null, do nothing (paused).
 *      Otherwise setInterval(() => savedCallback.current(), delay).
 *      The interval never changes when the callback changes — it just calls
 *      whatever is in the ref.
 *   3. Cleanup clears the interval on delay change and on unmount.
 *
 * Code explanation:
 *   useEffect(() => { savedCallback.current = callback; })  // no deps: every render
 *   useEffect(() => { ... }, [delay])                        // timer lifecycle
 *   Effects run in order, so the ref is updated before the timer effect.
 *   (useLayoutEffect or React's experimental useEffectEvent are variations.)
 *
 * Dry run (delay 1000, step prop 1 -> changed to 5 at t=2.5s):
 *   render 1: ref=cb(count=0) ; interval I1 created
 *   t=1s: ref.current() -> count 0+1 -> render 2: ref=cb(count=1)
 *   t=2s: count 2 -> render 3
 *   t=2.5s: step=5 -> render 4: ref=cb(count=2, step=5)  (I1 untouched)
 *   t=3s: count 7
 *   pause (delay=null) -> cleanup clears I1, no new interval
 *   resume (delay=1000) -> I2 created
 *
 * StrictMode: mount effect runs, cleans up, runs again -> exactly 1 interval.
 *
 * Time: O(1) per tick. Renders: 1 per tick. Intervals alive: at most 1.
 */
export function useInterval(callback, delay) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  });

  useEffect(() => {
    if (delay === null || delay === undefined) return undefined;
    const id = setInterval(() => savedCallback.current(), delay);
    return () => clearInterval(id);
  }, [delay]);
}

export function GoodCounter() {
  const [count, setCount] = useState(0);
  const [delay, setDelay] = useState(1000);
  const [step, setStep] = useState(1);
  const [running, setRunning] = useState(true);

  // Reads `count` and `step` directly — no stale closure thanks to the ref.
  useInterval(() => setCount(count + step), running ? delay : null);

  return (
    <div>
      <p>count: {count}</p>
      <label>
        delay (ms){' '}
        <input type="number" min={100} step={100} value={delay} onChange={(e) => setDelay(Number(e.target.value) || 100)} />
      </label>
      <br />
      <label>
        step <input type="number" value={step} onChange={(e) => setStep(Number(e.target.value))} />
      </label>
      <br />
      <button onClick={() => setRunning((r) => !r)}>{running ? 'pause' : 'resume'}</button>{' '}
      <button onClick={() => setCount(0)}>reset</button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Functional update only: setInterval(() => setCount(c => c + 1), 1000) with
 *    [] deps.
 *    + Simplest; correct for "increment by constant".
 *    - Can't read other props/state (step) without them being stale.
 *
 * B) useReducer: dispatch({ type: 'tick' }) inside the interval; the reducer
 *    reads current state AND props (if defined inside the component).
 *    + dispatch is stable, so no ref needed.
 *    - Reducer defined in the component re-creates each render (fine).
 *
 * C) Recursive setTimeout in an effect depending on [count]:
 *    + No drift accumulation from overlapping work.
 *    - Re-creates a timer every tick; easy to leak if cleanup is wrong.
 *
 * D) useEffectEvent (React's newer API; check your version — it was
 *    experimental for a long time): `const onTick = useEffectEvent(cb)` and
 *    call onTick() in the interval. It's the official name for the
 *    "latest callback ref" pattern.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: First explain the stale closure (dry run
 * of Approach 1). Then write Approach 2. Mention A as the quick fix and D as
 * where React is heading.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why not just add count to the deps?" -> Interval is torn down and
 *    rebuilt every tick; pausing/delay semantics break; timing drifts.
 * 2. "Why update the ref in an effect, not during render?" -> Writing refs
 *    during render is a render-phase side effect (unsafe with concurrent
 *    rendering). The effect runs before the next tick anyway.
 * 3. "Why null for pause instead of a boolean?" -> One parameter controls
 *    both; null means "no interval" — declarative.
 * 4. "Timer is inaccurate in a background tab." -> Browsers throttle timers
 *    (≥1s). For clocks, compute from Date.now() instead of counting ticks.
 * 5. "How to test?" -> vi.useFakeTimers(), advanceTimersByTime(3000) inside
 *    act(), expect count 3.
 * 6. "Implement useTimeout." -> Same pattern with setTimeout/clearTimeout.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `setCount(count + 1)` inside a [] effect -> stuck at 1.
 * 2. No clearInterval in cleanup -> StrictMode shows double speed; leaks after
 *    unmount.
 * 3. Putting `callback` in the timer effect's deps -> restarts every render
 *    (inline callbacks are new each render).
 * 4. `if (delay) ...` treats 0 as paused — decide explicitly (null = paused).
 * 5. Storing the interval id in state -> extra renders; use a local variable
 *    or a ref.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: interval with stale closure</h3>
        <NaiveCounter />
      </section>
      <section>
        <h3>Approach 2: useInterval (latest-callback ref)</h3>
        <GoodCounter />
      </section>
    </div>
  );
}
