/**
 * ==========================================================================
 * Custom Hooks | Q07: useWindowSize & useMediaQuery — responsive hooks
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    a) `useWindowSize()` returns { width, height } and updates on resize.
 *    b) `useMediaQuery('(max-width: 600px)')` returns true/false and updates
 *       when the query starts/stops matching.
 *    Both must clean up their listeners and must not crash during SSR
 *    (no `window` on the server).
 *
 *    Example:
 *      render 1: { width: 1280, height: 800 }, isMobile=false
 *      user drags window to 500px -> re-render: { width: 500, ... }, isMobile=true
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: subscribe to a browser event in an effect,
 *      copy the reading into state, unsubscribe in cleanup. It's the canonical
 *      "sync with an external system" effect.
 *    - Ask the interviewer: SSR? How often should it update (throttle)? Do we
 *      need width only, or a breakpoint boolean? (A boolean re-renders far
 *      less — that's what matchMedia gives you.)
 *    - Expected output: two hooks + a demo printing size and breakpoint.
 *    - Solution path: useState(() => read()) with a typeof-window guard,
 *      addEventListener in useEffect, removeEventListener in cleanup. For media
 *      queries use window.matchMedia(q) and its 'change' event.
 *    - Edge cases: SSR default + hydration mismatch, the query string changing,
 *      old Safari (addListener instead of addEventListener), matchMedia
 *      missing (test env), resize firing 60+ times per second.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

export const meta = {
  title: 'useWindowSize & useMediaQuery — responsive hooks',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

const isBrowser = typeof window !== 'undefined';
const SSR_SIZE = { width: 0, height: 0 };

// ==========================================================================
// 2. APPROACH 1 — NAIVE (listener without cleanup, read window in render)
// ==========================================================================
/*
 * Logic: read window.innerWidth directly in useState and add a listener in an
 * effect — but forget the cleanup.
 *
 * What's wrong:
 *   1. No cleanup: every mount adds a listener that is never removed. In
 *      StrictMode the effect runs twice on mount -> 2 listeners immediately.
 *      Mount/unmount the panel a few times and you have N listeners, each
 *      calling setState (on unmounted components = leak).
 *   2. `window.innerWidth` in render crashes on the server.
 *   3. Re-renders on EVERY pixel of resize, even if you only care about
 *      "mobile or not".
 *
 * Dry run (demo counter):
 *   mount (StrictMode) -> listeners=2; toggle off/on -> listeners=4 ...
 *
 * Time: O(1) per event, but O(mounts) leaked listeners.
 */
export let naiveListenerCount = 0;
export function useWindowSizeNaive() {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    naiveListenerCount++;
    window.addEventListener('resize', () =>
      setSize({ width: window.innerWidth, height: window.innerHeight }),
    );
    // missing: return () => window.removeEventListener(...)
  }, []);
  return size;
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: guarded init + cleanup + matchMedia
// ==========================================================================
/*
 * useWindowSize logic:
 *   - Lazy init: read window size once if in a browser, else SSR_SIZE.
 *   - Named handler so the SAME function reference is removed in cleanup
 *     (removeEventListener needs the identical reference).
 *   - Call handler() once inside the effect, in case the size changed between
 *     render and effect (or after hydration with the SSR default).
 *
 * useMediaQuery logic:
 *   - mql = window.matchMedia(query); state = mql.matches.
 *   - Listen to mql 'change' — fires only when matches flips true<->false,
 *     so re-renders happen at breakpoints, not per pixel.
 *   - Re-subscribe when `query` changes (it's in the deps).
 *   - Fallback for old Safari: mql.addListener/removeListener.
 *   - If matchMedia is missing (SSR, some test envs), return the default.
 *
 * Dry run (useMediaQuery '(max-width: 600px)', window 800 -> 500 -> 700):
 *   render 1: matches=false
 *   resize to 599: 'change' fires -> setMatches(true) -> render 2
 *   resize 599..500: no events (still matching) -> no renders
 *   resize to 601: 'change' -> render 3: false
 *   vs useWindowSize: one render per resize event (~hundreds).
 *
 * StrictMode: subscribe -> cleanup -> subscribe. Exactly 1 listener remains.
 *
 * Time: O(1) per event. Space: 1 listener per hook instance.
 */
export function useWindowSize() {
  const [size, setSize] = useState(() =>
    isBrowser ? { width: window.innerWidth, height: window.innerHeight } : SSR_SIZE,
  );
  useEffect(() => {
    function handleResize() {
      setSize({ width: window.innerWidth, height: window.innerHeight });
    }
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  return size;
}

function getMql(query) {
  return isBrowser && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;
}

export function useMediaQuery(query, defaultValue = false) {
  const [matches, setMatches] = useState(() => getMql(query)?.matches ?? defaultValue);
  useEffect(() => {
    const mql = getMql(query);
    if (!mql) return undefined;
    const onChange = () => setMatches(mql.matches);
    onChange(); // query may have changed since the last render
    if (mql.addEventListener) mql.addEventListener('change', onChange);
    else mql.addListener?.(onChange); // Safari < 14
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange);
      else mql.removeListener?.(onChange);
    };
  }, [query]);
  return matches;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useSyncExternalStore (React 18+) — the "official" way to read a browser
 *    value that changes over time:
 *      useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
 *    + No tearing, no useState/useEffect boilerplate, explicit server value
 *      (avoids hydration mismatch logic).
 *    - getSnapshot must return a primitive or cached object — returning a new
 *      { width, height } every call causes an infinite loop. So read width
 *      and height separately, or use it for the boolean media query (below).
 *
 * B) Throttle/debounce the resize handler (see claudai throttle) or use
 *    requestAnimationFrame so you update at most once per frame.
 *
 * C) ResizeObserver on an ELEMENT instead of the window — usually what you
 *    really want for component-level responsiveness (container queries).
 *
 * D) CSS media/container queries — if it's only styling, don't use JS at all.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, highlighting cleanup with the
 * same handler reference and the SSR guard. Then say "for booleans I'd prefer
 * matchMedia over width math, and in React 18+ useSyncExternalStore".
 */
export function useMediaQuerySync(query) {
  return useSyncExternalStore(
    (notify) => {
      const mql = getMql(query);
      if (!mql?.addEventListener) return () => {};
      mql.addEventListener('change', notify);
      return () => mql.removeEventListener('change', notify);
    },
    () => getMql(query)?.matches ?? false, // boolean -> stable snapshot
    () => false, // server snapshot
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Server renders width 0, client is 1280 — mismatch?" -> Yes if you render
 *    the width directly. Render a neutral default on the first client render
 *    (state starts with SSR value, effect corrects it) or use getServerSnapshot.
 * 2. "Why a named handler?" -> removeEventListener needs the same reference;
 *    an inline arrow in add and another in remove are different functions.
 * 3. "How many renders while dragging the window?" -> useWindowSize: one per
 *    resize event (can be 60/s). useMediaQuery: one per breakpoint crossing.
 * 4. "Ten components use useWindowSize — 10 listeners. Improve?" -> Share one
 *    subscription via a module-level store + useSyncExternalStore, or context.
 * 5. "Why call handler() inside the effect?" -> The value could have changed
 *    between the lazy init and the effect (or after hydration).
 * 6. "How to test?" -> Mock window.matchMedia (jsdom/happy-dom may not
 *    implement it), fire 'resize' with act().
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Missing cleanup -> leaked listeners (Approach 1).
 * 2. `window.innerWidth` at module level or in render without a guard -> SSR crash.
 * 3. Removing a different function:
 *      add('resize', () => set(...)); return () => remove('resize', () => set(...)); // no-op
 * 4. Empty deps in useMediaQuery while `query` can change -> stuck on the old query.
 * 5. useSyncExternalStore with `() => ({ width, height })` snapshot -> infinite loop.
 * 6. Using JS for what a CSS media query could do.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, open this question in the gallery and resize the window.
function NaivePanel() {
  const { width, height } = useWindowSizeNaive();
  return <p>{width} × {height} — listeners added so far: {naiveListenerCount} (never removed)</p>;
}

function GoodPanel() {
  const { width, height } = useWindowSize();
  const isNarrow = useMediaQuery('(max-width: 600px)');
  const prefersDark = useMediaQuerySync('(prefers-color-scheme: dark)');
  return (
    <div>
      <p>{width} × {height}</p>
      <p>max-width 600px: {String(isNarrow)}</p>
      <p>prefers dark (useSyncExternalStore): {String(prefersDark)}</p>
    </div>
  );
}

export default function Demo() {
  const [showNaive, setShowNaive] = useState(true);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: no cleanup</h3>
        <button onClick={() => setShowNaive((s) => !s)}>{showNaive ? 'unmount' : 'mount'}</button>
        {showNaive && <NaivePanel />}
        <p>Toggle mount a few times: the count keeps growing.</p>
      </section>
      <section>
        <h3>Approach 2: cleanup + matchMedia</h3>
        <GoodPanel />
      </section>
    </div>
  );
}
