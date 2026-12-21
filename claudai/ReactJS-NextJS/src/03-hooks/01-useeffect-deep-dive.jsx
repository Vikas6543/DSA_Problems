/**
 * ==========================================================================
 * Hooks | Q01: useEffect deep dive — dependency arrays, cleanup timing, StrictMode
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a small counter that keeps `document.title` in sync with the count
 *    ("Clicked 3 times") and that also has an unrelated "name" input.
 *    Then explain, with the code in front of you:
 *      - what the three dependency-array variants do: none, [], [count]
 *      - WHEN a cleanup runs (before the next effect, and on unmount)
 *      - why the effect runs twice on mount in development (StrictMode)
 *      - when code belongs in an EVENT HANDLER instead of an effect
 *
 *    Example:
 *      mount            -> effect: title = "Clicked 0 times"
 *      click +1         -> cleanup(count=0), effect(count=1)
 *      type in "name"   -> NO effect (count didn't change)
 *      unmount          -> cleanup(count=1)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: an effect is "synchronise something OUTSIDE
 *      React (document.title, a subscription, a timer, a socket) with the
 *      current props/state". It runs AFTER React has committed the DOM and the
 *      browser has (usually) painted. It is not a lifecycle method; think
 *      "after this render, make the outside world match it".
 *    - The dependency array answers "which values does this effect read?".
 *      React compares each one with Object.is against the previous render:
 *        no array   -> run after EVERY render
 *        []         -> run once after mount (cleanup on unmount)
 *        [a, b]     -> run after mount and whenever a or b changed
 *    - Cleanup: the function you return. React calls it with the OLD closure
 *      (old props/state) right before running the effect again, and on unmount.
 *    - StrictMode (dev only): React mounts, unmounts, and re-mounts every
 *      component once to prove your cleanup is correct. So you see
 *      setup -> cleanup -> setup. Production runs it once.
 *    - Ask the interviewer: React version? StrictMode on? Is the work caused by
 *      a user ACTION (event handler) or by the component BEING ON SCREEN (effect)?
 *    - Expected output: a working counter + a clear explanation of the log.
 *    - Edge cases: unmount while a timer is pending, effect reading a value not
 *      listed in deps (stale closure — Q02), double run in StrictMode.
 */
import { StrictMode, useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useEffect deep dive — dependency arrays, cleanup timing, StrictMode',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// Shows a number that changes without causing a React re-render.
// We write to the DOM directly on purpose: if we used setState inside an
// effect that runs after every render, we would create an infinite loop.
function useRunCounter() {
  const runs = useRef(0);
  const spanRef = useRef(null);
  const bump = () => {
    runs.current += 1;
    if (spanRef.current) spanRef.current.textContent = String(runs.current);
  };
  return [spanRef, bump];
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: no dependency array + side effect in an effect
// ==========================================================================
/*
 * Logic: "I want the title to follow count, so I'll put it in useEffect."
 * The developer forgets the dependency array.
 *
 * What's wrong:
 *   - With NO array the effect runs after EVERY render. Typing in the
 *     unrelated "name" input re-renders the component, so the title effect
 *     runs again for nothing (here it is cheap; with a fetch or a subscription
 *     it is a real bug: refetch on every keystroke, resubscribe each render).
 *   - The "track click" analytics call lives in an effect that watches
 *     `count`. That means it also fires on MOUNT (count 0 -> nobody clicked!)
 *     and would fire if count changed for any other reason (reset, props).
 *     Something caused by a click belongs in the click handler.
 *
 * Code explanation:
 *   useEffect(() => { document.title = ... })   // no deps -> every render
 *   useEffect(() => { track('click') }, [count]) // runs on mount too
 *
 * Dry run:
 *   render 1 (mount): count=0  -> title effect #1, track('click') (WRONG, no click)
 *   type "a"        : name="a" -> render 2 -> title effect #2 (wasted)
 *   type "b"        : name="ab"-> render 3 -> title effect #3 (wasted)
 *   click +1        : count=1  -> render 4 -> title effect #4, track('click')
 *   => 4 effect runs for 1 real change, and 2 "clicks" tracked for 1 click.
 *
 * Renders: 1 per state change (fine). Effects: 1 per render (not fine).
 */
export function NaiveTitleCounter({ onEffect = () => {}, onTrack = () => {} }) {
  const [count, setCount] = useState(0);
  const [name, setName] = useState('');
  const [runsRef, bumpRuns] = useRunCounter();

  useEffect(() => {
    document.title = `Clicked ${count} times`;
    onEffect(count);
    bumpRuns();
  }); // <- no dependency array: runs after every render

  useEffect(() => {
    onTrack('click'); // <- "event" logic inside an effect: also fires on mount
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <button onClick={() => setCount((c) => c + 1)}>naive +1 (count {count})</button>
      <input aria-label="naive name" value={name} onChange={(e) => setName(e.target.value)} />
      <p>
        Title effect runs: <span data-testid="naive-runs" ref={runsRef}>0</span>
      </p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: precise deps, cleanup, event logic in the handler
// ==========================================================================
/*
 * Why approach 1 can be improved: tell React exactly what the effect reads
 * (`count`), so it can SKIP the effect when nothing relevant changed, and move
 * "the user clicked" logic to where the click happens.
 *
 * Logic:
 *   - Title effect depends on [count] -> runs on mount and when count changes.
 *   - It returns a cleanup. We log both so you can SEE the order:
 *       "setup 0" ... click ... "cleanup 0", "setup 1"
 *     Notice the cleanup logs the OLD count: it is the closure from the
 *     previous render.
 *   - Analytics call moves into onClick. It runs exactly once per click and
 *     never on mount.
 *
 * Code explanation:
 *   useEffect(() => {
 *     document.title = ...;           // setup with THIS render's count
 *     return () => onLog(`cleanup ${count}`);  // runs before next setup / on unmount
 *   }, [count]);
 *
 * Dry run (no StrictMode):
 *   render 1: count=0 -> commit -> "setup 0"
 *   type "a": name="a" -> render 2 -> deps [0] === [0] -> effect SKIPPED
 *   click   : track('click'), count=1 -> render 3 -> commit -> "cleanup 0", "setup 1"
 *   unmount : "cleanup 1"
 *
 * Dry run (StrictMode, dev only):
 *   mount: "setup 0", "cleanup 0", "setup 0"   <- React's simulated remount
 *   After that, everything behaves like the dry run above.
 *   If your app breaks on the double run, your cleanup is missing/incomplete.
 *
 * Effects: 1 per change of count. Tracks: 1 per click.
 */
export function TitleCounter({ onLog = () => {}, onTrack = () => {} }) {
  const [count, setCount] = useState(0);
  const [name, setName] = useState('');
  const [runsRef, bumpRuns] = useRunCounter();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `Clicked ${count} times`;
    onLog(`setup ${count}`);
    bumpRuns();
    return () => {
      document.title = previousTitle; // restore what we changed
      onLog(`cleanup ${count}`); // `count` here is the OLD render's value
    };
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleClick() {
    onTrack('click'); // caused by a user action -> lives in the handler
    setCount((c) => c + 1);
  }

  return (
    <div>
      <button onClick={handleClick}>correct +1 (count {count})</button>
      <input aria-label="correct name" value={name} onChange={(e) => setName(e.target.value)} />
      <p>
        Title effect runs: <span data-testid="correct-runs" ref={runsRef}>0</span>
      </p>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Empty array [] — "subscribe once": a clock that ticks every second.
 *    The effect reads nothing from render scope except the setter, so [] is
 *    honest. The cleanup clears the interval on unmount (and in the StrictMode
 *    fake unmount, so you don't end up with two intervals).
 *    + One subscription for the component's lifetime.
 *    - Only correct if the effect truly reads no props/state (see Q02 for the
 *      stale-closure bug when you lie to React with []).
 *
 * B) No effect at all — derive it. If you are tempted to write
 *      useEffect(() => setFullName(first + ' ' + last), [first, last])
 *    just compute `const fullName = first + ' ' + last` during render.
 *    + One render instead of two, nothing to sync.
 *    The React docs call this "You Might Not Need an Effect".
 *
 * C) useLayoutEffect — same API, but runs BEFORE paint. Only for measuring
 *    layout / preventing flicker (see Q08).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say the rule out loud:
 * "Effects are for synchronising with something outside React. If it happens
 * because the user did something, it goes in the event handler. If it can be
 * computed from props/state, compute it during render."
 */
export function Clock({ intervalMs = 1000 }) {
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTicks((t) => t + 1), intervalMs);
    return () => clearInterval(id); // without this StrictMode leaves 2 intervals
  }, [intervalMs]);

  return <p>Clock ticks: {ticks}</p>;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Does useEffect run before or after the browser paints?"
 *    -> Usually after paint (it is "passive"). React may flush it earlier if
 *       another update forces it, but you must never rely on it running before
 *       paint. useLayoutEffect is the one guaranteed to run before paint.
 * 2. "How does React compare dependencies?"
 *    -> Object.is on each item, vs the previous render. A new object/array/
 *       function every render = "changed" every render (Q02, Q04, Q05).
 * 3. "Why does my effect run twice in development?"
 *    -> StrictMode mounts -> unmounts -> mounts to surface missing cleanups.
 *       Don't "fix" it with a ref flag; write a correct cleanup instead.
 * 4. "Which values does the cleanup see?"
 *    -> The values from the render that created that effect (its closure),
 *       not the latest ones.
 * 5. "Can the effect callback be async?"
 *    -> No: an async function returns a Promise, but React expects undefined
 *       or a cleanup function. Define an async function inside and call it.
 * 6. "Order of effects between parent and child?"
 *    -> Children's effects run before the parent's (commit goes bottom-up),
 *       and all cleanups of an update run before the new setups.
 * 7. "componentDidMount/DidUpdate/WillUnmount equivalent?"
 *    -> [] ~ didMount + cleanup ~ willUnmount; [deps] ~ didUpdate for those
 *       deps. But think in "synchronisation", not lifecycles.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting the dependency array (Approach 1): the effect runs every render.
 * 2. Setting state the effect depends on, with no deps -> infinite loop:
 *      useEffect(() => { setCount(count + 1) });   // render -> effect -> render ...
 * 3. Putting user-action logic in an effect ("POST when `submitted` becomes
 *    true"): fires on mount/remount and in StrictMode twice. Do it in onSubmit.
 * 4. Missing cleanup for subscriptions/timers/listeners -> leaks, and duplicate
 *    handlers after the StrictMode remount.
 * 5. `useEffect(async () => { ... })` -> returns a Promise, React warns.
 * 6. Using an effect to derive state (`setFiltered(items.filter(...))`) ->
 *    an extra render with stale data in between. Compute during render.
 * 7. Disabling StrictMode to "fix" double effects. The bug is in the cleanup.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 01-useeffect-deep-dive` (see 01-useeffect-deep-dive.test.jsx).
function LogList({ title, lines }) {
  return (
    <div>
      <strong>{title}</strong>
      <ol style={{ fontFamily: 'monospace', fontSize: 12 }}>
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ol>
    </div>
  );
}

export default function Demo() {
  // Logs are collected in a ref and copied to state by a button, so logging
  // from an effect never triggers a re-render (that could loop forever).
  const logRef = useRef([]);
  const [lines, setLines] = useState([]);
  const [showCounter, setShowCounter] = useState(true);
  const [tracks, setTracks] = useState({ naive: 0, correct: 0 });

  // onTrack is called from an effect in the naive version; increment through
  // a ref and expose it via the "refresh" button to avoid render loops.
  const trackRef = useRef({ naive: 0, correct: 0 });

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: no deps + click logic in an effect</h3>
        <NaiveTitleCounter onTrack={() => (trackRef.current.naive += 1)} />
        <p>Type in the name box: the effect count goes up although count did not change.</p>
      </section>
      <section>
        <h3>Approach 2: [count] + cleanup + handler</h3>
        {showCounter && (
          <TitleCounter
            onLog={(l) => logRef.current.push(l)}
            onTrack={() => (trackRef.current.correct += 1)}
          />
        )}
        <button onClick={() => setShowCounter((s) => !s)}>
          {showCounter ? 'Unmount' : 'Mount'} correct counter
        </button>{' '}
        <button
          onClick={() => {
            setLines([...logRef.current]);
            setTracks({ ...trackRef.current });
          }}
        >
          Refresh log
        </button>
        <p>
          Clicks tracked — naive: {tracks.naive}, correct: {tracks.correct}
        </p>
        <LogList title="Effect log (StrictMode shows setup/cleanup/setup on mount)" lines={lines} />
      </section>
      <section>
        <h3>Approach 3A: [] subscription with cleanup</h3>
        <StrictMode>
          <Clock />
        </StrictMode>
      </section>
    </div>
  );
}
