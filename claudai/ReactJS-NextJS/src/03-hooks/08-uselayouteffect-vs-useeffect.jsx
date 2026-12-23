/**
 * ==========================================================================
 * Hooks | Q08: useLayoutEffect vs useEffect — measure before paint
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a tooltip that appears ABOVE its button, or flips BELOW when there
 *    isn't enough room. Its position depends on its own measured height, which
 *    is only known after it is in the DOM. With useEffect the user briefly sees
 *    the tooltip in the wrong place (a flicker). Fix it with useLayoutEffect
 *    and explain the paint timing.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: React's commit order is
 *        render → commit DOM changes → useLayoutEffect (sync) → browser PAINT
 *        → useEffect (after paint, usually)
 *      If you measure + reposition in useEffect, the browser can paint the
 *      first (wrong) position, then a second frame with the right one.
 *    - Ask the interviewer: is this SSR? (useLayoutEffect does nothing on the
 *      server and warns in older React.) How often does it run? (layout
 *      effects block paint — keep them tiny.)
 *    - Expected output: a log showing the order of phases, and a visible
 *      flicker in Approach 1 that's gone in Approach 2.
 *    - Solution path: render the tooltip at a provisional position → measure
 *      with getBoundingClientRect in a layout effect → setState → React
 *      re-renders synchronously BEFORE paint → user sees only the final spot.
 *    - Edge cases: window resize/scroll (re-measure), happy-dom/SSR where
 *      measurements are 0, StrictMode double-invoking effects in dev.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useLayoutEffect vs useEffect — measure before paint',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

// Busy-wait to make the "wrong frame" visible long enough to see.
function blockFor(ms) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    /* spin */
  }
}

const boxStyle = {
  position: 'relative',
  height: 140,
  border: '1px dashed #aaa',
  padding: 8,
  overflow: 'hidden',
};
const tipStyle = {
  position: 'absolute',
  left: 8,
  background: '#333',
  color: '#fff',
  padding: '6px 10px',
  borderRadius: 4,
  maxWidth: 200,
};

// Pure positioning logic shared by both approaches.
// Prefer ABOVE the button; flip BELOW if the tooltip wouldn't fit.
function computeTop(button, tip) {
  const room = button.offsetTop; // space above the button inside the box
  const h = tip.offsetHeight;
  return h + 4 <= room ? room - h - 4 : button.offsetTop + button.offsetHeight + 4;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: measure in useEffect (flickers)
// ==========================================================================
/*
 * Logic: show tooltip at top=0 (we don't know its height yet), then in
 * useEffect measure it and set the real position.
 *
 * Why it flickers: useEffect usually runs AFTER the browser has painted. So
 * frame 1 shows the tooltip at top 0 covering the text; frame 2 shows it in
 * the right place. We add a 120ms busy-wait in the effect to exaggerate it.
 * (React may sometimes flush passive effects before paint — e.g. when the
 * update came from a discrete event like click in React 18+ — so the flicker
 * isn't guaranteed. "Usually after paint" is the right mental model; never
 * rely on it for visual correctness.)
 *
 * Dry run:
 *   click "show" → render 1 (top: 0) → commit → PAINT (wrong spot visible)
 *   → useEffect measures → setTop(42) → render 2 → commit → PAINT (right spot)
 *   2 renders, 2 paints, the first one wrong.
 */
export function EffectTooltip({ onLog = () => {} }) {
  const [show, setShow] = useState(false);
  const [top, setTop] = useState(0);
  const btnRef = useRef(null);
  const tipRef = useRef(null);

  useEffect(() => {
    if (!show || !tipRef.current) return;
    onLog('useEffect: measuring (after paint)');
    blockFor(120);
    setTop(computeTop(btnRef.current, tipRef.current));
  }, [show, onLog]);

  return (
    <div style={boxStyle}>
      <p style={{ margin: 0 }}>Text that the tooltip should not cover.</p>
      <button ref={btnRef} style={{ marginTop: 40 }} onClick={() => { setTop(0); setShow((s) => !s); }}>
        {show ? 'hide' : 'show'} tooltip
      </button>
      {show && (
        <div ref={tipRef} role="tooltip" style={{ ...tipStyle, top }}>
          Positioned in useEffect
        </div>
      )}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: measure in useLayoutEffect (no flicker)
// ==========================================================================
/*
 * Logic: identical code, but useLayoutEffect.
 *
 * Code explanation:
 *   useLayoutEffect runs synchronously after React mutates the DOM and
 *   BEFORE the browser paints. A setState inside it triggers a synchronous
 *   re-render; React commits that too, still before paint. The browser only
 *   ever paints the final position.
 *
 * Dry run:
 *   click "show" → render 1 (top 0) → commit → useLayoutEffect measures
 *   → setTop(42) → render 2 (sync) → commit → PAINT (right spot)
 *   2 renders, 1 paint.
 *
 * Cost: the paint waits for the layout effect. Our 120ms busy-wait now
 * delays the tooltip appearing (the click feels slow) instead of flickering —
 * which is why layout effects must stay small.
 *
 * Complexity: reading offsetHeight forces a synchronous layout (reflow) —
 * O(size of affected layout). Do one read batch, then one write.
 */
export function LayoutEffectTooltip({ onLog = () => {} }) {
  const [show, setShow] = useState(false);
  const [top, setTop] = useState(0);
  const btnRef = useRef(null);
  const tipRef = useRef(null);

  useLayoutEffect(() => {
    if (!show || !tipRef.current) return;
    onLog('useLayoutEffect: measuring (before paint)');
    blockFor(120);
    setTop(computeTop(btnRef.current, tipRef.current));
  }, [show, onLog]);

  return (
    <div style={boxStyle}>
      <p style={{ margin: 0 }}>Text that the tooltip should not cover.</p>
      <button ref={btnRef} style={{ marginTop: 40 }} onClick={() => { setTop(0); setShow((s) => !s); }}>
        {show ? 'hide' : 'show'} tooltip
      </button>
      {show && (
        <div ref={tipRef} role="tooltip" style={{ ...tipStyle, top }}>
          Positioned in useLayoutEffect
        </div>
      )}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) CSS-only positioning: `bottom: 100%` on the tooltip relative to a
 *    wrapper — no measuring at all. Best when flipping isn't needed. CSS
 *    anchor positioning (`position-anchor`, `position-try`) handles flipping in
 *    supporting browsers.
 *
 * B) A positioning library (Floating UI / Popper): handles flip, shift,
 *    scroll, resize, and uses layout effects internally.
 *
 * C) Ref callback: `ref={(node) => node && measure(node)}` runs during commit
 *    (same timing as layout effects) — handy when the node mounts later.
 *    React 19 ref callbacks can return a cleanup function.
 *
 * D) Render hidden first (`visibility: hidden`), measure, then show. Works with
 *    useEffect, but adds a frame of delay.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: explain the phase order, then Approach 2.
 * Say "default to useEffect; reach for useLayoutEffect only when you read
 * layout and must update before the user sees it". Mention Floating UI.
 *
 * Phase order cheat sheet (one update):
 *   | step | what                                   | blocks paint? |
 *   |------|----------------------------------------|---------------|
 *   | 1    | render (call components)               | yes           |
 *   | 2    | commit: DOM mutations, refs attached    | yes           |
 *   | 3    | useInsertionEffect (CSS-in-JS libs)     | yes           |
 *   | 4    | useLayoutEffect cleanup + setup         | yes           |
 *   | 5    | browser paints                          | —             |
 *   | 6    | useEffect cleanup + setup               | no            |
 */
function PhaseLogger({ onLog }) {
  const [n, setN] = useState(0);
  onLog(`render #${n}`);
  useLayoutEffect(() => {
    onLog(`  layout effect #${n}`);
  }, [n, onLog]);
  useEffect(() => {
    onLog(`  passive effect #${n}`);
  }, [n, onLog]);
  return <button onClick={() => setN((x) => x + 1)}>trigger update (#{n})</button>;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why not always use useLayoutEffect?" → It blocks paint; heavy work there
 *    makes the UI feel janky. useEffect lets the browser paint first.
 * 2. "What happens on the server?" → Neither effect runs on the server.
 *    Layout effects can't help initial SSR HTML; older React warned. Use a
 *    client-only render or CSS for the first paint.
 * 3. "Does setState in useLayoutEffect cause an extra paint?" → No — the
 *    re-render is processed synchronously before paint (but it IS an extra
 *    render).
 * 4. "Order of child vs parent effects?" → Children's effects run before
 *    parents' (bottom-up), for both layout and passive effects.
 * 5. "What is useInsertionEffect?" → Runs before layout effects, for
 *    CSS-in-JS libraries to inject <style> tags before anything reads layout.
 * 6. "Why does the log show effects twice on mount?" → StrictMode dev mounts,
 *    unmounts, and remounts to surface missing cleanups.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using useLayoutEffect for data fetching — blocks paint for no reason.
 * 2. Measuring in render: `ref.current.offsetHeight` during render reads the
 *    PREVIOUS DOM (or null on first render).
 * 3. Read/write/read/write loops (layout thrashing) inside one layout effect.
 * 4. Forgetting resize/scroll: the measurement goes stale. Subscribe and
 *    re-measure (or use ResizeObserver).
 * 5. Believing useEffect ALWAYS runs after paint — React may flush it early
 *    for discrete input events. Correctness must not depend on it.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [log, setLog] = useState([]);
  // A stable logger that writes to a ref, then flushes to state on demand
  // (writing state on every log call from render would loop).
  const buffer = useRef([]);
  const onLog = useRef((line) => {
    buffer.current.push(line);
  }).current;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: useEffect (watch for a flash at the top)</h3>
        <EffectTooltip onLog={onLog} />
      </section>
      <section>
        <h3>Approach 2: useLayoutEffect (final position only)</h3>
        <LayoutEffectTooltip onLog={onLog} />
      </section>
      <section style={{ gridColumn: '1 / -1' }}>
        <h3>Phase order</h3>
        <PhaseLogger onLog={onLog} />{' '}
        <button onClick={() => setLog([...buffer.current])}>show log</button>{' '}
        <button onClick={() => { buffer.current = []; setLog([]); }}>clear log</button>
        <pre style={{ maxHeight: 200, overflow: 'auto', background: '#f6f6f6' }}>{log.join('\n') || '(empty)'}</pre>
      </section>
    </div>
  );
}
