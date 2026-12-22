/**
 * ==========================================================================
 * Hooks | Q03: useRef — DOM access and mutable values that don't re-render
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build three small pieces and explain what useRef does in each:
 *      a) A "Focus" button that puts the cursor in a text input. It must work
 *         when the component is rendered more than once on the page.
 *      b) A stopwatch with Start / Stop / Reset. Stop must really stop it,
 *         Start pressed twice must not make it tick twice as fast, and the
 *         timer must be cleared on unmount.
 *      c) Show the difference between a ref and state: changing a ref does
 *         NOT re-render, changing state does.
 *
 *    Example:
 *      click "Start", wait 3 ticks, click "Stop", wait 3 ticks -> shows 3
 *      click "ref +1" three times -> screen still shows "Ref count: 0"
 *      then click "state +1"      -> re-render reveals "Ref count: 3"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `useRef(initial)` returns the SAME plain
 *      object `{ current: initial }` on every render of this component
 *      instance. You can read and write `.current` freely, and React does not
 *      know or care when you change it. So a ref is "an instance variable":
 *      it survives renders (unlike a `let` in the function body) and writing it
 *      doesn't trigger a render (unlike state).
 *    - Two jobs: (1) hold a DOM node: `<input ref={inputRef} />` makes React
 *      set `inputRef.current` to the node after commit and back to null on
 *      unmount; (2) hold any mutable value that the UI doesn't display: timer
 *      ids, AbortControllers, the previous value, "is mounted", a latest-callback.
 *    - Rule of thumb: if changing it should update the screen -> state. If
 *      not -> ref.
 *    - Ask the interviewer: should the input focus on mount or on click? Can
 *      the stopwatch be started again after Stop (resume vs restart)?
 *    - Expected output: buttons that behave correctly in all the cases above,
 *      and a clear sentence: "refs are mutable and don't cause re-renders".
 *    - Edge cases: ref.current is null during the first render (the DOM node
 *      doesn't exist yet); double Start; Stop when not running; unmount while
 *      running; several instances of the same component.
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: "useRef — DOM access and mutable values that don't re-render",
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE: document.getElementById and a `let` variable
// ==========================================================================
/*
 * 1a) Focus with document.getElementById('search-box').
 *   Works for ONE instance. Render the component twice and both inputs have
 *   the same id (invalid HTML), so getElementById always returns the FIRST
 *   one: the second "Focus" button focuses the wrong input. It also reaches
 *   outside React and breaks inside portals / shadow DOM / iframes.
 *
 * 1b) Timer id in a plain `let` variable in the component body.
 *   The component function runs again on every render, so `let intervalId`
 *   is a NEW variable each time, starting at null.
 *   Dry run (interval 100ms):
 *     render 1: intervalId(1) = null
 *     click Start (handler of render 1): intervalId(1) = 7, interval ticks
 *     tick -> setTicks -> render 2: intervalId(2) = null   <- the id is lost
 *     click Stop (handler of render 2): clearInterval(null) -> nothing stops
 *   Also: double Start creates two intervals, and nothing clears the timer
 *   on unmount.
 *
 * Time: O(1) per click. Space: O(k) leaked intervals after k Starts.
 */
export function NaiveFocusField({ label }) {
  return (
    <div>
      <input id="search-box" aria-label={label} />
      <button onClick={() => document.getElementById('search-box').focus()}>
        Focus {label}
      </button>
    </div>
  );
}

export function NaiveStopwatch({ intervalMs = 100 }) {
  const [ticks, setTicks] = useState(0);
  let intervalId = null; // recreated as null on EVERY render

  function start() {
    if (intervalId !== null) return; // always null after a re-render, so no guard
    intervalId = setInterval(() => setTicks((t) => t + 1), intervalMs);
  }
  function stop() {
    clearInterval(intervalId); // clears null: the real interval keeps running
    intervalId = null;
  }

  return (
    <div>
      <p>Naive ticks: {ticks}</p>
      <button onClick={start}>naive start</button>
      <button onClick={stop}>naive stop</button>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: useRef for the DOM node and for the timer id
// ==========================================================================
/*
 * Why approach 1 can be improved: we need (a) a handle to THIS instance's
 * input, and (b) a box for the timer id that survives re-renders but whose
 * changes don't need a re-render. useRef gives both.
 *
 * Logic:
 *   - `const inputRef = useRef(null)` + `<input ref={inputRef} />`. After the
 *     commit, React sets inputRef.current = <the input node>. The click handler
 *     runs later, so the node is there: `inputRef.current.focus()`.
 *   - `const intervalRef = useRef(null)`. Start stores the id; Stop reads the
 *     same object, so it clears the right interval. A guard
 *     `if (intervalRef.current !== null) return` stops a double Start.
 *   - Cleanup on unmount: `useEffect(() => () => clearInterval(intervalRef.current), [])`.
 *
 * Dry run (stopwatch):
 *   render 1: intervalRef = { current: null }  (object A)
 *   Start: A.current = 7
 *   tick -> render 2: useRef returns the SAME object A (current 7)
 *   Stop: clearInterval(A.current = 7) -> stopped; A.current = null
 *
 * Ref vs state (RefVsState below):
 *   click "ref +1" x3 -> refCount.current = 3, no render, screen shows 0
 *   click "state +1" -> render -> screen shows state 1 and ref 3
 *   (We read the ref during render ONLY to show this. In real code, don't
 *   read or write ref.current during render: the result isn't tracked by
 *   React and is unreliable in concurrent rendering. Read it in handlers
 *   and effects.)
 *
 * WHY it works: React stores the ref object on the component's fiber (the
 * same way it stores state), so the same object comes back every render.
 * Unlike setState, assigning `.current` doesn't schedule a render.
 *
 * Time: O(1) per action. Space: O(1), one interval at most.
 */
export function FocusField({ label }) {
  const inputRef = useRef(null);
  return (
    <div>
      <input ref={inputRef} aria-label={label} />
      <button onClick={() => inputRef.current.focus()}>Focus {label}</button>
    </div>
  );
}

export function Stopwatch({ intervalMs = 100 }) {
  const [ticks, setTicks] = useState(0);
  const intervalRef = useRef(null);

  function start() {
    if (intervalRef.current !== null) return; // already running
    intervalRef.current = setInterval(() => setTicks((t) => t + 1), intervalMs);
  }
  function stop() {
    clearInterval(intervalRef.current);
    intervalRef.current = null;
  }
  function reset() {
    stop();
    setTicks(0);
  }

  // Clear the timer if the component unmounts while running.
  useEffect(() => () => clearInterval(intervalRef.current), []);

  return (
    <div>
      <p>Ticks: {ticks}</p>
      <button onClick={start}>start</button>
      <button onClick={stop}>stop</button>
      <button onClick={reset}>reset</button>
    </div>
  );
}

export function RefVsState() {
  const [stateCount, setStateCount] = useState(0);
  const refCount = useRef(0);

  return (
    <div>
      <p>State count: {stateCount}</p>
      {/* Reading a ref in render only to demonstrate; avoid this in real code. */}
      <p>Ref count: {refCount.current}</p>
      <button onClick={() => setStateCount((c) => c + 1)}>state +1</button>
      <button
        onClick={() => {
          refCount.current += 1; // mutates, no re-render
        }}
      >
        ref +1
      </button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Callback ref: `ref={(node) => { ... }}`. React calls it with the node
 *    when it attaches, and (React 19) calls the cleanup you return when it
 *    detaches. Older React calls it again with null instead.
 *    + Runs exactly when the node appears, even if it appears later
 *      (conditional rendering), which an effect with a ref object can miss.
 *      Good for focus-on-mount, measuring, attaching observers.
 *    - Must be stable (define outside render or useCallback) or React
 *      detaches/re-attaches it on every render.
 *
 * B) `autoFocus` prop for focus on mount.
 *    + No code. - Only on mount, not on demand; no control over timing.
 *
 * C) Keep the timer id in STATE instead of a ref.
 *    + Works (the id survives renders).
 *    - Every start/stop causes an extra render for a value the UI never
 *      shows. A ref is the right tool.
 *
 * D) Ref patterns you'll see in custom hooks (folder 04): "latest value"
 *    (`callbackRef.current = callback` in an effect so a stable function
 *    calls the newest callback), usePrevious, isMounted.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (object ref for the input and
 * for the timer id). Mention the callback ref when the node is conditional
 * or when you need to measure it.
 */
const focusNode = (node) => {
  node?.focus(); // called with the node when it is attached
};

export function AutoFocusField({ label = 'auto focused' }) {
  return <input ref={focusNode} aria-label={label} />;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why is inputRef.current null when I log it in the component body?"
 *    -> On the first render the DOM node doesn't exist yet. React sets the
 *       ref in the commit phase. Read it in effects or event handlers.
 * 2. "useRef vs createRef?" -> createRef makes a NEW object every call, so in
 *    a function component it resets each render. It's for class components.
 * 3. "Can I put a ref in a useEffect dependency array?" -> The ref OBJECT
 *    never changes, so it's pointless; `ref.current` changing doesn't trigger
 *    anything. Use a callback ref or state if you need to react to it.
 * 4. "How do you pass a ref to your own component?" -> React 19: `ref` is a
 *    normal prop for function components. Before 19: forwardRef. See Q10.
 * 5. "How do you get the previous value of a prop?" -> Store it in a ref in an
 *    effect (usePrevious), or keep it in state if you need to render it.
 * 6. "Why not just use a global variable instead of a ref?" -> A module
 *    variable is shared by EVERY instance; a ref is per component instance.
 * 7. "How would you count renders?" -> `renders.current++` inside an effect
 *    with no deps (not in render: StrictMode/concurrent rendering may render
 *    twice without committing).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Displaying a ref value and expecting the UI to update:
 *      ref.current++  // nothing re-renders; use state for anything shown
 * 2. Keeping a timer id / controller in a `let` in the component body
 *    (Approach 1b) — lost on the next render.
 * 3. Calling `ref.current.focus()` during render or before the element
 *    exists -> "Cannot read properties of null".
 * 4. Using document.querySelector/getElementById inside components
 *    (Approach 1a) — breaks with multiple instances and portals.
 * 5. Writing `ref.current = something` during render. Render must be pure;
 *    do it in a handler or effect.
 * 6. Forgetting to clear the interval stored in the ref on unmount.
 * 7. Passing `ref` to a custom component in React 18 without forwardRef ->
 *    `ref` was not a prop and ended up null (React 19 fixed this).
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery. Click the
// SECOND naive "Focus" button and see the first input get focus. Start the
// naive stopwatch and try to stop it.
// Tests: `npm test -- 03-useref` (see the .test.jsx file).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: getElementById and let</h3>
        <NaiveFocusField label="naive first" />
        <NaiveFocusField label="naive second" />
        <NaiveStopwatch intervalMs={1000} />
      </section>
      <section>
        <h3>Approach 2: useRef</h3>
        <FocusField label="first" />
        <FocusField label="second" />
        <Stopwatch intervalMs={1000} />
        <RefVsState />
      </section>
      <section>
        <h3>Approach 3A: callback ref</h3>
        <AutoFocusField />
      </section>
    </div>
  );
}
