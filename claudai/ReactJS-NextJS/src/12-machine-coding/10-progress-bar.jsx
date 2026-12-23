/**
 * ==========================================================================
 * Machine Coding | Q10: Progress Bar (animated, accessible, value clamping)
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a <ProgressBar value={n} /> component.
 *      - Fills from 0% to 100% based on `value` (0–100 by default, or a `max`).
 *      - Values outside the range are clamped (-20 -> 0, 150 -> 100).
 *      - Width changes animate smoothly.
 *      - Shows the percentage as text, and is accessible (role="progressbar").
 *      - Demo: buttons -10 / +10 and a "simulate upload" that fills over time.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: rendering is one div inside another with
 *      a percentage width. They grade clamping/NaN safety, the ARIA
 *      attributes, smooth animation (CSS transition, ideally `transform`),
 *      and — in the "simulate" part — interval cleanup.
 *    - Requirement clarification questions to ask:
 *        * Range 0–100 or arbitrary min/max? Show the label inside or outside?
 *        * Indeterminate state (unknown progress, e.g. waiting for a server)?
 *        * Several bars filling one after another (common follow-up)?
 *        * Colour change at thresholds (red < 30%, green at 100%)?
 *    - Component tree:
 *        Demo (value state, simulate interval)
 *        └── ProgressBar (pure: value, max, label)
 *            └── track div [role=progressbar] > fill div
 *    - State shape: the bar has NO state; the parent owns `value`. Derived:
 *        percent = clamp(value / max * 100, 0, 100), rounded for the label.
 *    - Suggested 60–90 min plan:
 *        0–10  clarify range/label/indeterminate
 *        10–20 track + fill + width %
 *        20–30 clamp + NaN guard, label
 *        30–45 a11y: role, aria-valuenow/min/max, aria-label, valuetext
 *        45–60 animation: transition on transform: scaleX; reduced motion
 *        60–90 follow-ups: simulated upload, sequential bars, indeterminate
 *    - Edge cases: value undefined/NaN/string ("40"), max = 0 (divide by
 *      zero), negative max, decimals (33.333 -> 33%), rapid updates,
 *      unmounting while the simulation interval runs.
 */
import { useEffect, useId, useRef, useState } from 'react';

export const meta = {
  title: 'Progress Bar (animated, accessible, value clamping)',
  difficulty: 'Beginner',
  importance: 'Moderately Asked',
};

export function toPercent(value, max = 100) {
  const v = Number(value);
  const m = Number(max);
  if (!Number.isFinite(v) || !Number.isFinite(m) || m <= 0) return 0;
  return Math.min(100, Math.max(0, (v / m) * 100));
}

const trackStyle = { height: 18, background: '#e5e7eb', borderRadius: 9, overflow: 'hidden', position: 'relative' };

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (under time pressure)
// ==========================================================================
/*
 * Logic: outer div, inner div with `width: value + '%'` and a CSS
 * transition on width.
 *
 * Limits:
 *   - No clamping: value=150 overflows (hidden by overflow but label says
 *     150%); value=-20 -> negative width (ignored) but label "-20%".
 *   - NaN / undefined -> "NaN%" label.
 *   - No role/ARIA: screen readers see an empty div.
 *   - Animating `width` triggers layout on every frame (fine for one bar,
 *     janky for many).
 *
 * Dry run: value 30 -> width 30% -> click +10 -> width 40% (transitions)
 *          -> value 150 -> label "150%" ✘
 */
export function NaiveProgressBar({ value }) {
  return (
    <div>
      <div style={trackStyle}>
        <div style={{ width: `${value}%`, height: '100%', background: '#3b82f6', transition: 'width 0.3s' }} />
      </div>
      <span>{value}%</span>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CLAMPED, ACCESSIBLE, TRANSFORM ANIMATION, INDETERMINATE
// ==========================================================================
/*
 * Why it is better: never shows impossible values, is announced correctly,
 * animates on the compositor, and handles "unknown progress".
 *
 * Logic:
 *   - toPercent(value, max): Number() coercion, guard NaN/Infinity/max<=0,
 *     clamp to [0, 100]. Pure function -> easy to unit test.
 *   - Fill is always 100% wide and scaled with transform: scaleX(p / 100)
 *     with transform-origin left. transform/opacity transitions run on the
 *     GPU compositor without re-layout.
 *   - ARIA: role="progressbar", aria-valuemin=0, aria-valuemax=max,
 *     aria-valuenow=clamped value, aria-valuetext="40% (4 of 10 files)" when
 *     a custom text is given, aria-labelledby a visible label. For
 *     indeterminate (value == null) OMIT aria-valuenow — that is how ARIA
 *     signals "unknown".
 *   - prefers-reduced-motion: checked with matchMedia (guarded) -> no
 *     transition.
 *   - Colour by threshold to show you think about UX.
 *
 * Dry run:
 *   value=40,max=100 -> percent 40 -> scaleX(0.4), aria-valuenow 40, "40%"
 *   value=150        -> percent 100 -> aria-valuenow 100, "100%"
 *   value="abc"      -> percent 0
 *   value=null       -> indeterminate: sliding stripe, no aria-valuenow
 *
 * Renders: the bar re-renders only when its props change; the animation is
 * pure CSS (0 React renders per frame).
 */
function prefersReducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

export function ProgressBar({ value, max = 100, label = 'Progress', valueText, showLabel = true }) {
  const labelId = useId();
  const indeterminate = value === null || value === undefined;
  const percent = indeterminate ? 0 : toPercent(value, max);
  const rounded = Math.round(percent);
  const color = rounded >= 100 ? '#16a34a' : rounded < 30 ? '#f97316' : '#3b82f6';
  const transition = prefersReducedMotion() ? 'none' : 'transform 0.35s ease';
  const clampedValue = (percent / 100) * (Number(max) > 0 ? Number(max) : 100);

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
        <span id={labelId}>{label}</span>
        {showLabel && <span aria-hidden="true">{indeterminate ? '…' : `${rounded}%`}</span>}
      </div>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={Number(max) > 0 ? Number(max) : 100}
        aria-valuenow={indeterminate ? undefined : Math.round(clampedValue * 100) / 100}
        aria-valuetext={indeterminate ? 'Loading' : (valueText ?? `${rounded}%`)}
        style={trackStyle}
      >
        {indeterminate ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `repeating-linear-gradient(45deg, ${color} 0 10px, #93c5fd 10px 20px)`,
              opacity: 0.8,
            }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              background: color,
              transform: `scaleX(${percent / 100})`,
              transformOrigin: 'left',
              transition,
            }}
          />
        )}
      </div>
    </div>
  );
}

// Simulated upload: interval in an effect, cleaned up on stop/unmount.
export function useSimulatedProgress() {
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    if (!running) return;
    timer.current = setInterval(() => {
      // Updater stays pure (StrictMode may call it twice).
      setProgress((p) => Math.min(100, p + 5 + Math.random() * 10));
    }, 300);
    return () => clearInterval(timer.current);
  }, [running]);

  // Stop when full: adjust state during render instead of inside the updater.
  if (running && progress >= 100) setRunning(false);

  return {
    progress,
    running,
    start: () => {
      setProgress(0);
      setRunning(true);
    },
    stop: () => setRunning(false),
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Native <progress value={40} max={100}>.
 *    + Built-in semantics (implicit role progressbar), indeterminate when
 *      `value` is omitted, zero ARIA work.
 *    - Styling needs vendor pseudo-elements (::-webkit-progress-value,
 *      ::-moz-progress-bar); width changes don't animate consistently.
 *
 * B) CSS custom property: style={{ '--p': percent }} and in CSS
 *    `transform: scaleX(calc(var(--p) / 100))`. Same as approach 2 but the
 *    styling lives in CSS (nice with a design system).
 *
 * C) Sequential bars (popular follow-up): a queue of N bars, each fills over
 *    2 s, the next starts when the previous ends (onTransitionEnd or a
 *    timer). State: `activeIndex`; only bars < activeIndex are full.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Mention <progress> to show
 * platform knowledge, and that you'd use it if styling allows.
 */
export function NativeProgress({ value, max = 100 }) {
  return (
    <label style={{ display: 'block' }}>
      Native progress{' '}
      <progress value={value === null ? undefined : toPercent(value, max)} max={100} style={{ width: '100%' }} />
    </label>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why transform instead of width?" -> width changes trigger layout +
 *    paint every frame; transform is composited (GPU), smoother at 60fps.
 * 2. "Real upload progress?" -> XMLHttpRequest upload.onprogress (fetch has
 *    no upload progress yet): value = e.loaded, max = e.total.
 * 3. "Unknown total?" -> indeterminate mode: omit aria-valuenow, animate a
 *    stripe; switch to determinate when total is known.
 * 4. "Several bars filling one after another." -> activeIndex state; when
 *    the active bar reaches 100 (or onTransitionEnd), activeIndex + 1.
 * 5. "Why clamp in the component and not trust the parent?" -> A UI
 *    component must never render impossible states; garbage in shouldn't
 *    mean "NaN%" on screen.
 * 6. "Fake progress (like YouTube's top bar)?" -> Ease towards 90% while
 *    waiting (p += (90 - p) * 0.1), jump to 100% on finish, then fade out.
 * 7. "StrictMode and the interval?" -> The effect runs twice in dev; the
 *    cleanup clears the first interval, so only one ticks.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting clearInterval -> the bar keeps "uploading" after unmount and
 *    React warns, or two intervals run after StrictMode remount.
 * 2. `setProgress(progress + 10)` inside setInterval -> stale closure, stuck
 *    at 10. Use the updater: setProgress(p => p + 10).
 * 3. No clamping / NaN guard -> "NaN%" or bars wider than the track.
 * 4. aria-valuenow set to a percentage while aria-valuemax is 10 (they
 *    must use the same scale).
 * 5. Animating width with many bars on screen -> jank.
 * 6. Putting the label only in the bar's colour (red/green) -> not
 *    perceivable for colour-blind users; always show text.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [value, setValue] = useState(30);
  const { progress, running, start, stop } = useSimulatedProgress();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (push past 100 or below 0)</h3>
        <NaiveProgressBar value={value} />
      </section>
      <section>
        <h3>Approach 2: clamped + accessible + transform</h3>
        <ProgressBar value={value} label="Profile completeness" />
        <ProgressBar value={progress} label="Upload" valueText={`${Math.round(progress)}% uploaded`} />
        <ProgressBar value={null} label="Waiting for server (indeterminate)" />
        <button onClick={running ? stop : start}>{running ? 'Stop upload' : 'Simulate upload'}</button>
      </section>
      <section>
        <h3>Approach 3: native &lt;progress&gt;</h3>
        <NativeProgress value={value} />
      </section>
      <div style={{ gridColumn: '1 / -1' }}>
        <button onClick={() => setValue((v) => v - 10)}>-10</button>{' '}
        <button onClick={() => setValue((v) => v + 10)}>+10</button>{' '}
        <span>raw value: {value}</span>
      </div>
    </div>
  );
}
