/**
 * ==========================================================================
 * State and Rendering | Q06: Batching and the update queue — "predict the count"
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    The interviewer shows short handlers and asks: "count starts at 0. What
 *    is on screen after one click, and how many renders happen?"
 *
 *      P1  setCount(count + 1); setCount(count + 1); setCount(count + 1);
 *      P2  setCount(c => c + 1); setCount(c => c + 1); setCount(c => c + 1);
 *      P3  setCount(count + 5); setCount(c => c + 1);
 *      P4  setCount(c => c + 1); setCount(42);
 *      P5  setCount(count + 1); console.log(count);
 *      P6  setTimeout(() => { setA(1); setB(1); })      // how many renders?
 *      P7  await fetch(); setA(1); setB(1);              // how many renders?
 *      P8  flushSync(() => setCount(1)); read the DOM    // what does the DOM say?
 *
 *    Answers:  P1 -> 1   P2 -> 3   P3 -> 6   P4 -> 42   P5 logs 0, shows 1
 *              P6, P7 -> ONE render each (React 18+ automatic batching)
 *              P8 -> two renders; the DOM already shows the new value
 *                    right after flushSync returns.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: two ideas answer every puzzle.
 *        1. SNAPSHOT: `count` is a constant for the whole render. Reading it
 *           after setCount gives the old value (see 01-usestate-deep-dive.jsx).
 *        2. QUEUE + BATCHING: each setter call appends an entry to a queue.
 *           React does not render after each call; it waits until your code
 *           finishes (end of the event / timeout / microtask), then renders
 *           ONCE and processes the queue in order:
 *             - a value      -> "replace with this value"
 *             - a function   -> "call me with the result so far"
 *    - Ask the interviewer: which React version? (Before 18, updates inside
 *      setTimeout/promises were NOT batched with ReactDOM.render. With
 *      createRoot, everything is batched.) Is StrictMode on (double logs)?
 *    - Expected output: the final number + the number of renders, explained
 *      by writing the queue out.
 *    - Solution path: write the queue as a list, then fold it from the
 *      current value left to right. That is literally what React does, and
 *      what `processQueue` below implements.
 *    - Edge cases: mixing values and updaters (P3, P4); updates on different
 *      state variables in one handler (still one render); flushSync opting
 *      out; updaters must be pure (StrictMode calls them twice).
 */
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export const meta = {
  title: 'Batching and the update queue — "predict the count"',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

function useRenderCount() {
  const renders = useRef(0);
  renders.current += 1; // debug-only (x2 per render under StrictMode in dev)
  return renders.current;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: value-based updates (P1, P3, P5)
// ==========================================================================
/*
 * Logic: write the setter calls as if `count` updates immediately.
 *
 * Why it's wrong: every `count` in the handler is the SAME snapshot. The
 * queue only receives the numbers you computed from that snapshot.
 *
 * Dry run, count = 0:
 *   P1 queue: [1, 1, 1]           fold: 0 -> 1 -> 1 -> 1      => 1
 *   P3 queue: [5, c => c + 1]     fold: 0 -> 5 -> 6           => 6
 *   P5 queue: [1], console.log(count) prints 0 (the snapshot) => screen 1
 *
 * Renders: ONE per click in every case (batching), which surprises people
 * who expect three renders for three setter calls.
 */
export function NaiveTripleIncrement() {
  const [count, setCount] = useState(0);
  const [logged, setLogged] = useState(null);
  const renders = useRenderCount();

  return (
    <div>
      <p>Naive count: {count}</p>
      <p>Naive renders: {renders}</p>
      <button
        onClick={() => {
          setCount(count + 1);
          setCount(count + 1);
          setCount(count + 1);
        }}
      >
        P1: setCount(count + 1) x3
      </button>{' '}
      <button
        onClick={() => {
          setCount(count + 5);
          setCount((c) => c + 1);
        }}
      >
        P3: count + 5, then c =&gt; c + 1
      </button>{' '}
      <button
        onClick={() => {
          setCount(count + 1);
          setLogged(count); // what console.log(count) would print
        }}
      >
        P5: set, then log count
      </button>
      {logged !== null && <p>Logged right after setCount: {logged}</p>}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: updater functions + the queue algorithm (P2, P4)
// ==========================================================================
/*
 * Why approach 1 can be improved: when the next value depends on the
 * previous one, pass a function. React calls it with the result of the
 * previous queue entry, not with the render snapshot.
 *
 * Logic of React's queue (what processQueue does):
 *   let state = base;
 *   for (const update of queue)
 *     state = typeof update === 'function' ? update(state) : update;
 *
 * Dry run, count = 0:
 *   P2 queue: [c+1, c+1, c+1]   fold: 0 -> 1 -> 2 -> 3     => 3
 *   P4 queue: [c+1, 42]         fold: 0 -> 1 -> 42         => 42 (a value REPLACES)
 *   Mixed: [c+1, 5, c*2]        fold: 0 -> 1 -> 5 -> 10    => 10
 *
 * WHY batching exists: rendering after every setter call would waste work
 * and show half-updated UI (e.g. `isLoading=false` rendered before `data`).
 * Batching makes one handler = one consistent render.
 *
 * Time: O(q) to process q queued updates. Space: O(q) for the queue.
 */
export function processQueue(baseState, queue) {
  let state = baseState;
  for (const update of queue) {
    state = typeof update === 'function' ? update(state) : update;
  }
  return state;
}

export function UpdaterIncrement() {
  const [count, setCount] = useState(0);
  const renders = useRenderCount();

  return (
    <div>
      <p>Updater count: {count}</p>
      <p>Updater renders: {renders}</p>
      <button
        onClick={() => {
          setCount((c) => c + 1);
          setCount((c) => c + 1);
          setCount((c) => c + 1);
        }}
      >
        P2: setCount(c =&gt; c + 1) x3
      </button>{' '}
      <button
        onClick={() => {
          setCount((c) => c + 1);
          setCount(42);
        }}
      >
        P4: c =&gt; c + 1, then 42
      </button>{' '}
      <button onClick={() => setCount(0)}>Reset</button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVES: batching outside events, and flushSync
// ==========================================================================
/*
 * A) Automatic batching (React 18+, createRoot): updates inside setTimeout,
 *    promises, native listeners and async functions are batched too.
 *      P6 setTimeout(() => { setA(..); setB(..) })  -> 1 render
 *      P7 await something; setA(..); setB(..)        -> 1 render
 *    Note: updates BEFORE and AFTER an `await` are two separate batches
 *    (the await ends the current task), so they produce two renders.
 *    Before React 18 (legacy ReactDOM.render) P6/P7 caused 2 renders each.
 *    Implemented below as `BatchingDemo`.
 *
 * B) flushSync(fn): opt out of batching. React renders AND commits the
 *    updates inside fn synchronously before flushSync returns.
 *    + Needed when you must read the updated DOM immediately (scroll to the
 *      newly added item, measure it, focus it) or for third-party
 *      integrations.
 *    - Slower (extra render), can hurt concurrent features; use rarely.
 *    Implemented below as `FlushSyncDemo`.
 *
 * C) useReducer: dispatch() calls go through the same queue; the reducer
 *    always receives the latest state, so it behaves like updater functions.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: answer puzzles by writing the queue and
 * folding it (Approach 2). Then add: "since React 18, batching is automatic
 * everywhere; flushSync is the escape hatch when I must read the DOM."
 */
export function BatchingDemo({ delay = 0 }) {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const renders = useRenderCount();

  return (
    <div>
      <p>
        a = {a}, b = {b}
      </p>
      <p>BatchingDemo renders: {renders}</p>
      <button
        onClick={() =>
          setTimeout(() => {
            setA((x) => x + 1);
            setB((x) => x + 1);
          }, delay)
        }
      >
        P6: two updates in setTimeout
      </button>{' '}
      <button
        onClick={async () => {
          await Promise.resolve(); // stands in for `await fetch(...)`
          setA((x) => x + 1);
          setB((x) => x + 1);
        }}
      >
        P7: two updates after await
      </button>
    </div>
  );
}

export function FlushSyncDemo() {
  const [count, setCount] = useState(0);
  const [note, setNote] = useState('');
  const spanRef = useRef(null);
  const renders = useRenderCount();

  return (
    <div>
      <p>
        Count in DOM: <span ref={spanRef}>{count}</span>
      </p>
      <p>FlushSyncDemo renders: {renders}</p>
      <button
        onClick={() => {
          setCount((c) => c + 1);
          setNote(`Without flushSync the DOM still said ${spanRef.current.textContent}`);
        }}
      >
        +1 (batched)
      </button>{' '}
      <button
        onClick={() => {
          flushSync(() => setCount((c) => c + 1)); // render + commit happen here
          setNote(`After flushSync the DOM said ${spanRef.current.textContent}`);
        }}
      >
        +1 with flushSync
      </button>
      {note && <p>{note}</p>}
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why does count + 1 three times give 1?" -> Three entries, all '1',
 *    computed from the same snapshot 0.
 * 2. "setCount(c => c + 1) then setCount(count + 1)?" (count = 0)
 *    -> queue [c+1, 1] -> 0 -> 1 -> 1. Final 1.
 * 3. "Two different state variables updated in one click — renders?" -> 1.
 * 4. "How do you see the new value right after setting it?" -> You don't, in
 *    this render. Compute it into a variable, or read it in the next render /
 *    an effect. flushSync updates the DOM, but `count` in the current closure
 *    is STILL the old snapshot.
 * 5. "Updates before and after an await?" -> Two batches, two renders.
 * 6. "Class components: this.setState({n: this.state.n + 1}) x3?" -> Same
 *    answer: 1. this.setState(prev => ({ n: prev.n + 1 })) x3 -> 3.
 * 7. "Does batching delay the update to the next frame?" -> No. The render
 *    happens at the end of the current task/microtask (discrete events like
 *    clicks are processed synchronously at the end of the event), not on a
 *    timer.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Expecting one render per setter call.
 * 2. Reading state right after setting it (P5) and building logic on it:
 *      setItems([...items, x]); if (items.length > 10) ...   // old length
 * 3. Forgetting that a plain value REPLACES everything queued before it (P4).
 * 4. Side effects inside updaters:
 *      setCount(c => { api.save(c + 1); return c + 1; })  // runs twice in StrictMode
 * 5. Using flushSync to "fix" stale reads everywhere. Fix the data flow instead.
 * 6. Quoting the React 17 rule ("no batching in setTimeout") as current.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Predict the
// number before each click. (Render counters go up by 2 per render under StrictMode.)
// Tests: `npm test -- 06-batching-and-update-queue-output-questions`.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: value updates (snapshot)</h3>
        <NaiveTripleIncrement />
      </section>
      <section>
        <h3>Approach 2: updater functions</h3>
        <UpdaterIncrement />
      </section>
      <section>
        <h3>Approach 3A: automatic batching</h3>
        <BatchingDemo />
      </section>
      <section>
        <h3>Approach 3B: flushSync</h3>
        <FlushSyncDemo />
      </section>
    </div>
  );
}
