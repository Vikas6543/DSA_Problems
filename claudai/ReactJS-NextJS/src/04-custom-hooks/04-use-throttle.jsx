/**
 * ==========================================================================
 * Custom Hooks | Q04: useThrottle — throttle a value and a callback
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write two hooks:
 *      const throttled = useThrottle(value, interval)
 *        -> returns `value`, but updates at most once every `interval` ms.
 *      const onScroll = useThrottledCallback(fn, interval)
 *        -> returns a STABLE function that calls `fn` at most once per interval.
 *    Both must use leading + trailing edges: the first change shows at once,
 *    and the LAST change in a burst is never lost.
 *    Demo: a simulated scroll position (a slider) and a real scroll box.
 *
 *    Example (interval = 200ms, scroll events every 50ms from t=0 to t=450):
 *      events:    0  50 100 150 200 250 300 350 400 450
 *      throttled: 0 ............. 200 ............. 400 ... 450 (trailing, t=600)
 *      handler calls: 4 instead of 10, and the final position (450) is shown.
 *
 *    Constraints: clean up pending timers on unmount; the throttled callback
 *    must always call the LATEST `fn` (no stale closures).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: throttle = "at most once per interval while
 *      events keep coming". Debounce (Q03) = "once, after events stop". For
 *      scroll/resize/mousemove you want throttle: regular updates DURING the
 *      gesture. (Plain JS version: claudai/11-frontend-utility-functions.)
 *    - Ask the interviewer: leading edge, trailing edge, or both? Value or
 *      callback? Is requestAnimationFrame acceptable instead of a fixed ms?
 *    - Expected output: two hooks + a demo that counts raw events vs
 *      throttled updates.
 *    - Solution path: remember WHEN we last ran (a ref, not state, because
 *      changing it must not re-render). If enough time passed, run now;
 *      otherwise schedule one trailing run for the remaining time.
 *    - Edge cases: interval changes, unmount with a trailing timer pending,
 *      a burst shorter than one interval, the callback changing between calls.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useThrottle — throttle a value and a callback',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// A plain (non-React) throttle, used to show the naive mistake.
export function throttle(fn, interval) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= interval) {
      last = now;
      fn(...args);
    }
  };
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE (create the throttled function inside render)
// ==========================================================================
/*
 * Logic: `const onScroll = throttle((pos) => setPosition(pos), 200)` written
 * directly in the component body.
 *
 * What's wrong: the component function runs on EVERY render, so every render
 * creates a NEW throttle with a fresh `last = 0`. The handler sets state ->
 * re-render -> new throttle -> the next event passes through again.
 * Result: nothing is throttled. (Same bug as creating a debounce in render.)
 *
 * Dry run (interval 200, events at t=0,50,100):
 *   t=0   throttle#1 last=0  -> runs, setPosition -> re-render -> throttle#2
 *   t=50  throttle#2 last=0  -> runs, setPosition -> re-render -> throttle#3
 *   t=100 throttle#3 last=0  -> runs ...                         => 3 of 3 calls
 *
 * Time: O(1) per event. Space: O(1), but the throttle state is thrown away each render.
 */
export function NaiveScrollBox({ onUpdate = () => {} }) {
  const [position, setPosition] = useState(0);

  const handleScroll = throttle((pos) => {
    setPosition(pos);
    onUpdate(pos);
  }, 200); // a brand-new throttle every render

  return (
    <ScrollBox label="naive scroll box" position={position} onScroll={(e) => handleScroll(e.currentTarget.scrollTop)} />
  );
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED: useThrottle (value) + useThrottledCallback
// ==========================================================================
/*
 * Why approach 1 can be improved: the "last ran" time and the pending timer
 * must survive re-renders. Values that must survive renders WITHOUT causing
 * renders belong in useRef.
 *
 * useThrottle(value, interval) — logic:
 *   - lastRan (ref) = when we last copied value into `throttled`.
 *   - Effect on [value, interval]:
 *       elapsed >= interval -> copy now (leading edge), lastRan = now.
 *       else                -> setTimeout for (interval - elapsed) to copy
 *                              (trailing edge). The cleanup clears it, so if
 *                              another value arrives first, only the newest
 *                              value is scheduled.
 *
 * useThrottledCallback(fn, interval) — logic:
 *   - fnRef always holds the latest fn (updated in an effect).
 *   - The returned function is created once per `interval` (useCallback),
 *     so it's stable and can go in deps / props of memo children.
 *   - On call: remaining = interval - (now - lastRan).
 *       remaining <= 0 -> call now.
 *       else           -> remember the latest args; if no timer yet, set one
 *                         for `remaining` ms that calls fn with those args.
 *
 * Dry run (useThrottledCallback, interval 200, calls at t=0,50,100,250):
 *   t=0    remaining -> call fn(0), lastRan=0
 *   t=50   remaining 150 -> lastArgs=[50], timer for t=200
 *   t=100  remaining 100 -> lastArgs=[100], timer already set
 *   t=200  timer -> fn(100), lastRan=200     (trailing edge: latest args)
 *   t=250  remaining 150 -> timer for t=400 -> fn(250)
 *
 * WHY it works: the refs keep the throttle's memory across renders, and the
 * trailing timer guarantees the final value is delivered.
 *
 * Time: O(1) per call. Space: O(1), one pending timer.
 */
export function useThrottle(value, interval = 200) {
  const [throttled, setThrottled] = useState(value);
  const lastRan = useRef(0);

  useEffect(() => {
    const elapsed = Date.now() - lastRan.current;
    if (elapsed >= interval) {
      lastRan.current = Date.now();
      setThrottled(value);
      return undefined;
    }
    const id = setTimeout(() => {
      lastRan.current = Date.now();
      setThrottled(value);
    }, interval - elapsed);
    return () => clearTimeout(id);
  }, [value, interval]);

  return throttled;
}

export function useThrottledCallback(fn, interval = 200) {
  const fnRef = useRef(fn);
  const lastRan = useRef(0);
  const timer = useRef(null);
  const lastArgs = useRef([]);

  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => () => clearTimeout(timer.current), []);

  return useCallback(
    (...args) => {
      const remaining = interval - (Date.now() - lastRan.current);
      lastArgs.current = args;
      if (remaining <= 0) {
        clearTimeout(timer.current);
        timer.current = null;
        lastRan.current = Date.now();
        fnRef.current(...args);
      } else if (!timer.current) {
        timer.current = setTimeout(() => {
          timer.current = null;
          lastRan.current = Date.now();
          fnRef.current(...lastArgs.current);
        }, remaining);
      }
    },
    [interval]
  );
}

function ScrollBox({ label, position, onScroll }) {
  return (
    <div>
      <div
        aria-label={label}
        onScroll={onScroll}
        style={{ height: 120, overflowY: 'auto', border: '1px solid #ccc' }}
      >
        <div style={{ height: 1200, padding: 8 }}>Scroll me...</div>
      </div>
      <p>Position shown: {position}px</p>
    </div>
  );
}

export function ThrottledScrollBox({ onUpdate = () => {}, interval = 200 }) {
  const [position, setPosition] = useState(0);
  const handleScroll = useThrottledCallback((pos) => {
    setPosition(pos);
    onUpdate(pos);
  }, interval);

  return (
    <ScrollBox label="throttled scroll box" position={position} onScroll={(e) => handleScroll(e.currentTarget.scrollTop)} />
  );
}

// Simulated scroll position: a slider stands in for window.scrollY.
export function ThrottledValueReadout({ interval = 200 }) {
  const [scrollY, setScrollY] = useState(0);
  const throttledY = useThrottle(scrollY, interval);

  return (
    <div>
      <label>
        Simulated scroll position
        <input
          type="range"
          min="0"
          max="1000"
          value={scrollY}
          onChange={(e) => setScrollY(Number(e.target.value))}
        />
      </label>
      <p>Raw: {scrollY}</p>
      <p>Throttled: {throttledY}</p>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) requestAnimationFrame throttle: at most one update per frame (~16ms).
 *      const frame = useRef(0);
 *      const onScroll = () => {
 *        if (frame.current) return;
 *        frame.current = requestAnimationFrame(() => {
 *          frame.current = 0;
 *          setY(window.scrollY);
 *        });
 *      };
 *    + Perfect for visual updates (sticky headers, progress bars).
 *    - No control over the rate; cancelAnimationFrame needed on unmount.
 *
 * B) lodash.throttle kept in a ref/useMemo:
 *      const throttled = useMemo(() => throttle(fn, 200), []);
 *      useEffect(() => () => throttled.cancel(), [throttled]);
 *    + Battle-tested options (leading/trailing).
 *    - Stale `fn` unless you route it through a ref; a dependency.
 *
 * C) Don't throttle at all: IntersectionObserver (Q10) for "is it visible",
 *    CSS `position: sticky` / scroll-driven animations for visual effects.
 *    + The browser does the work off the main thread.
 *    - Only covers those specific use cases.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: useThrottledCallback (Approach 2), since
 * that's what a scroll/resize handler needs. Mention rAF for purely visual
 * updates and IntersectionObserver when the question is really about visibility.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Throttle vs debounce: give one use case each." -> Throttle: scroll
 *    position, drag, resize live preview. Debounce: search box, autosave.
 * 2. "Add a cancel() method." -> Attach it to the returned function:
 *    clear the timer and reset lastRan.
 * 3. "Make leading/trailing configurable." -> Options object; skip the
 *    immediate call when leading=false (set lastRan = now on first call),
 *    skip scheduling the timer when trailing=false.
 * 4. "Why are lastRan and timer refs, not state?" -> Changing them must not
 *    re-render, and their latest value must be visible synchronously.
 * 5. "Why does the returned function have to be stable?" -> It's passed to
 *    addEventListener / memo children; a new identity each render would
 *    re-subscribe listeners and reset the throttle (Approach 1's bug).
 * 6. "Scroll listeners and performance?" -> Use `{ passive: true }` with
 *    addEventListener so the browser doesn't wait for your handler to scroll.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Creating the throttle in render (Approach 1): no throttling at all.
 * 2. Leading edge only: the final scroll position is dropped, so the UI
 *    ends in the wrong state.
 * 3. Calling a stale `fn` captured when the throttle was created:
 *      const t = useMemo(() => throttle(() => console.log(count), 200), []);
 *    always logs the first `count`. Route fn through a ref.
 * 4. Not clearing the trailing timer on unmount -> setState after unmount.
 * 5. Storing the throttle timestamp in state: each call re-renders, which is
 *    the very work throttling was meant to avoid.
 * 6. Reading `e.currentTarget` inside the delayed callback: by then it's null.
 *    Read the values you need (scrollTop) synchronously and pass them in.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 04-use-throttle` (see 04-use-throttle.test.jsx).
export default function Demo() {
  const [naiveCalls, setNaiveCalls] = useState(0);
  const [goodCalls, setGoodCalls] = useState(0);

  return (
    <div>
      <h3>useThrottle (value)</h3>
      <ThrottledValueReadout />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: throttle created in render</h3>
          <NaiveScrollBox onUpdate={() => setNaiveCalls((n) => n + 1)} />
          <p>Handler runs: {naiveCalls}</p>
        </section>
        <section>
          <h3>Approach 2: useThrottledCallback</h3>
          <ThrottledScrollBox onUpdate={() => setGoodCalls((n) => n + 1)} />
          <p>Handler runs: {goodCalls}</p>
        </section>
      </div>
    </div>
  );
}
