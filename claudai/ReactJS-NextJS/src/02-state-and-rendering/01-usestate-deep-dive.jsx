/**
 * ==========================================================================
 * State and Rendering | Q01: useState deep dive — snapshots, updaters, lazy init
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a counter with these buttons and make every one of them correct:
 *      - "+1"          adds 1
 *      - "+3"          calls the setter three times, should add 3
 *      - "+1 in 1s"    adds 1 after a 1 second delay, even if the user keeps
 *                      clicking "+1" in the meantime
 *    The initial count comes from an "expensive" function (imagine parsing a
 *    big JSON blob from localStorage). It must run only ONCE, not on every render.
 *    Also show, on screen, what `count` is right after calling `setCount`.
 *
 *    Example:
 *      count = 0, click "+3"                 -> expected 3 (naive code shows 1)
 *      count = 0, click "+1 in 1s", then "+1" twice quickly, wait 1s
 *                                            -> expected 3 (naive code shows 1)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is about the mental model of state.
 *      `count` is NOT a live variable. Each render is a function call, and
 *      `count` is a constant captured in THAT render (a snapshot). Calling
 *      `setCount` does not change it; it QUEUES a new render with a new value.
 *      Closures over state are the same thing you know from plain JS
 *      (see claudai/06-closures-scope-this-currying/).
 *    - Ask the interviewer: should rapid clicks all count? Should the delayed
 *      add use the value at click time or at fire time? (Usually: "add 1 to
 *      whatever the latest value is" -> updater function.)
 *    - Expected output: counter that is correct for +3 and for delayed adds;
 *      a visible "init() called N times" counter.
 *    - Solution path: whenever the next state depends on the previous state,
 *      pass a FUNCTION to the setter: setCount(c => c + 1). React queues those
 *      functions and runs them in order on the latest value. For expensive
 *      initial values pass the function itself: useState(init), not useState(init()).
 *    - Edge cases: StrictMode calls the initializer and updaters twice in dev
 *      (they must be pure); setting the SAME value bails out of the render;
 *      timers firing after unmount (clear them in a cleanup).
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useState deep dive — snapshots, updaters, lazy init',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// A tiny helper used by both approaches: pretend this is expensive.
function expensiveComputation() {
  let x = 0;
  for (let i = 0; i < 10_000; i++) x += i % 2; // stands in for JSON.parse of a big blob
  return x * 0; // always 0, we only care about HOW OFTEN it runs
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE (treating state like a normal variable)
// ==========================================================================
/*
 * Logic: the code most people write first.
 *   - "+3": setCount(count + 1) three times.
 *   - "+1 in 1s": setTimeout(() => setCount(count + 1), 1000).
 *   - initial value: useState(init()) — the call happens on EVERY render.
 *   - "log": setCount(count + 1) then read `count`, expecting the new value.
 *
 * Code explanation, block by block:
 *   initCalls ref      -> counts how many times init() ran (rendered on screen).
 *                         (Reading a ref during render is normally discouraged;
 *                         here it is only a teaching counter.)
 *   useState(init())   -> JavaScript evaluates init() BEFORE calling useState,
 *                         on every render. React ignores the result after the
 *                         first render, but the work was already done.
 *   addThree           -> all three calls read the same snapshot `count` (0),
 *                         so they all ask for "set to 1".
 *   addLater           -> the arrow function closes over `count` from the
 *                         render where you clicked. 1s later it still sees it.
 *
 * Dry run ("+3"):
 *   render 1: count=0 -> click "+3"
 *     setCount(0+1), setCount(0+1), setCount(0+1)   queue: [1, 1, 1]
 *   render 2: count=1   (not 3!)
 *
 * Dry run ("+1 in 1s" then "+1" twice):
 *   render 1: count=0 -> click "+1 in 1s" -> timer captures count=0
 *   click "+1" -> render 2: count=1 -> click "+1" -> render 3: count=2
 *   t=1000ms timer fires: setCount(0 + 1) -> render 4: count=1   (lost 2 clicks)
 *
 * Renders: +3 causes 1 render (the three updates are batched) but the value is wrong.
 * init() cost: O(work) on every render instead of once.
 */
export function NaiveCounter({ delay = 1000 }) {
  const initCalls = useRef(0);
  function init() {
    initCalls.current += 1;
    return expensiveComputation();
  }
  const [count, setCount] = useState(init()); // BUG: init() runs every render
  const [message, setMessage] = useState('');

  function addOne() {
    setCount(count + 1);
    setMessage(`right after setCount, count is still ${count}`);
  }
  function addThree() {
    setCount(count + 1);
    setCount(count + 1);
    setCount(count + 1); // all three say "set to snapshot + 1"
  }
  function addLater() {
    setTimeout(() => setCount(count + 1), delay); // BUG: stale `count`
  }

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={addOne}>+1</button> <button onClick={addThree}>+3</button>{' '}
      <button onClick={addLater}>+1 in 1s</button>
      <p>init() called {initCalls.current} times</p>
      <p>{message}</p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: updater functions + lazy initial state
// ==========================================================================
/*
 * Why approach 1 can be improved: every bug came from reading the snapshot
 * when we really meant "the latest value". An updater function receives the
 * latest value from React's queue, so it never goes stale.
 *
 * Logic:
 *   - useState(init)                 -> pass the function, React calls it once.
 *   - setCount(c => c + 1)           -> queue an updater, not a value.
 *   - setTimeout(() => setCount(c => c + 1))
 *                                    -> the closure no longer needs `count` at all.
 *   - To log the new value, compute it yourself: const next = count + 1.
 *   - Clear pending timers on unmount (cleanup) so we never set state on an
 *     unmounted component.
 *
 * Code explanation:
 *   timers ref + useEffect cleanup -> remembers timer ids and clears them on unmount.
 *   addThree                       -> queue: [c=>c+1, c=>c+1, c=>c+1]; React runs
 *                                     them in order during the next render: 0->1->2->3.
 *
 * Dry run ("+3"):
 *   render 1: count=0 -> click -> queue [c+1, c+1, c+1]
 *   render 2: React processes: 0 -> 1 -> 2 -> 3      count=3 (still ONE render)
 *
 * Dry run ("+1 in 1s" then "+1" twice):
 *   render 1: count=0 -> click "+1 in 1s" (timer holds an updater, no snapshot)
 *   "+1" -> count=1, "+1" -> count=2
 *   t=1000ms: setCount(c => c + 1) runs on 2 -> count=3   (nothing lost)
 *
 * WHY it is better: correct for any number of queued updates, timers,
 * promises, or event handlers; init work happens once.
 * Renders: one per event (batching), plus one when the timer fires.
 * StrictMode note: in dev, React calls init and each updater twice to catch
 * impure code. That's why they must not have side effects (the init counter
 * below shows 2 in the gallery, 1 in tests/production).
 */
export function CorrectCounter({ delay = 1000 }) {
  const initCalls = useRef(0);
  function init() {
    initCalls.current += 1;
    return expensiveComputation();
  }
  const [count, setCount] = useState(init); // lazy: called on the first render only
  const [message, setMessage] = useState('');
  const timers = useRef([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  function addOne() {
    const next = count + 1; // compute it if you need it right now
    setCount(next);
    setMessage(`next value will be ${next}`);
  }
  function addThree() {
    setCount((c) => c + 1);
    setCount((c) => c + 1);
    setCount((c) => c + 1);
  }
  function addLater() {
    timers.current.push(setTimeout(() => setCount((c) => c + 1), delay));
  }

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={addOne}>+1</button> <button onClick={addThree}>+3</button>{' '}
      <button onClick={addLater}>+1 in 1s</button>
      <p>init() called {initCalls.current} times</p>
      <p>{message}</p>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useReducer: dispatch({ type: 'add', by: 3 }). The reducer always receives
 *    the latest state, so it has the same "never stale" property as updaters.
 *    + Great when there are many kinds of updates or the next state depends on
 *      several fields.  - More boilerplate for a single number.
 *
 * B) A ref that mirrors the latest value (latestRef.current = count) and read
 *    it inside the timer.
 *    + Useful when a callback must READ the latest value without setting it
 *      (e.g. logging, analytics).  - Easy to forget to sync; refs don't render.
 *
 * C) One setter call with the total: setCount(c => c + 3).
 *    + Simplest for this exact case.  - Doesn't teach the queue; an
 *      interviewer will ask "and if the three calls are in different functions?"
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say the rule out loud:
 * "If the next state depends on the previous state, use an updater function.
 * If the initial value is expensive, pass a function to useState." Mention
 * useReducer when state grows.
 */
export function SingleUpdaterCounter() {
  const [count, setCount] = useState(0);
  const add = (by) => setCount((c) => c + by);
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => add(3)}>+3 (single updater)</button>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Is setState synchronous or asynchronous?" -> Neither, strictly. It
 *    enqueues an update; React re-renders later in the same tick (batched).
 *    The variable in the current render never changes.
 * 2. "What happens if you set the same value?" -> React compares with
 *    Object.is; if equal it bails out (it may render the component once more
 *    without committing or rendering children).
 * 3. "Why does StrictMode log twice?" -> In dev React double-invokes
 *    component bodies, initializers and updaters to surface impure code.
 * 4. "useState(init()) vs useState(init)?" -> The first calls init every
 *    render (result ignored after the first); the second is lazy, called once.
 * 5. "How do you read the latest state inside a setInterval?" -> Use an
 *    updater to write; for reading, keep a ref in sync or restart the effect
 *    with the value in its dependencies.
 * 6. "When would you pick useReducer over useState?" -> Several related
 *    fields, complex transitions, or when you want to pass `dispatch` deep
 *    (it is stable).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Expecting the new value right after setting:
 *      setCount(count + 1); console.log(count); // old value
 * 2. Multiple setCount(count + 1) in one handler -> only +1.
 * 3. Stale closures in timers/intervals/promises:
 *      setTimeout(() => setCount(count + 1), 1000)  // uses click-time count
 * 4. useState(expensive()) -> expensive work every render.
 * 5. Side effects inside an updater (fetch, console.log counters): StrictMode
 *    runs it twice; updaters must be pure.
 * 6. Storing a function in state: useState(myFn) CALLS it. Use
 *    useState(() => myFn) to store the function itself.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Click "+3" on both
// sides, then try "+1 in 1s" followed by fast "+1" clicks.
// Tests: `npm test -- 01-usestate-deep-dive` (see 01-usestate-deep-dive.test.jsx).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (snapshot bugs)</h3>
        <NaiveCounter />
      </section>
      <section>
        <h3>Approach 2: updaters + lazy init</h3>
        <CorrectCounter />
      </section>
      <section>
        <h3>Approach 3: single updater</h3>
        <SingleUpdaterCounter />
      </section>
    </div>
  );
}
