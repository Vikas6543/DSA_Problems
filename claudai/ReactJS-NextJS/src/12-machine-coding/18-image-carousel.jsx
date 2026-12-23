/**
 * ==========================================================================
 * Machine Coding | Q18: Image carousel (prev/next, dots, autoplay)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build an image carousel:
 *      - Prev / Next buttons that WRAP (last → first, first → last).
 *      - Dots: one per slide, the active one highlighted, click to jump.
 *      - Autoplay every 3 s; pause while the mouse is over the carousel (and
 *        while it has keyboard focus); a Play/Pause button.
 *      - ArrowLeft / ArrowRight keys navigate.
 *
 *    Example: 4 slides, index 3, click Next → index 0. Hover → autoplay
 *    stops; leave → it resumes, and the next advance is a full 3 s later.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: state is ONE number (index). Everything
 *      else is derived. The interesting parts are (1) wrap with modulo,
 *      (2) setInterval in useEffect with correct cleanup and no stale
 *      closure, (3) resetting the timer when the user navigates manually.
 *    - Clarifying questions to ask:
 *        * Images given as URLs? Lazy-load them? Captions?
 *        * Slide animation (translateX) or simple swap?
 *        * Should manual navigation reset the autoplay countdown?
 *        * Swipe on touch? Infinite loop animation (clone slides)?
 *        * Respect prefers-reduced-motion (no autoplay)?
 *    - Component tree:
 *        <Carousel slides interval>
 *          <Track> <Slide/> × n </Track>
 *          <PrevButton/> <NextButton/>
 *          <Dots count active onSelect/>
 *          <PlayPause/>
 *    - State shape: index: number; paused (user toggle): boolean;
 *      hovered/focused: boolean (temporary pause)
 *    - Suggested 60–90 min plan:
 *        0–10   clarify, slides data, index state
 *        10–25  render current slide, prev/next with modulo wrap
 *        25–35  dots
 *        35–55  autoplay effect, pause on hover/focus, play/pause button
 *        55–70  keyboard, ARIA (aria-roledescription, live region)
 *        70–90  slide animation, swipe, reduced motion, lazy images
 *    - Edge cases: 0 slides (render nothing), 1 slide (hide controls, no
 *      autoplay), negative modulo in JS (-1 % 4 === -1!), the slides prop
 *      shrinking so index is out of range (clamp/derive), StrictMode double
 *      effect (must clean up the interval).
 */
import { useEffect, useState } from 'react';

export const meta = {
  title: 'Image carousel (prev/next, dots, autoplay)',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// Inline SVG "images" so the demo never touches the network.
const svg = (bg, text) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="100%" height="100%" fill="${bg}"/><text x="50%" y="55%" font-size="32" text-anchor="middle" fill="#fff" font-family="sans-serif">${text}</text></svg>`,
  )}`;

export const SLIDES = [
  { id: 1, src: svg('#2457c5', 'Mountains'), alt: 'Blue slide: mountains' },
  { id: 2, src: svg('#1b7f3b', 'Forest'), alt: 'Green slide: forest' },
  { id: 3, src: svg('#b3261e', 'Desert'), alt: 'Red slide: desert' },
  { id: 4, src: svg('#7a3fb5', 'Night sky'), alt: 'Purple slide: night sky' },
];

/** Wrap-safe modulo: JS `%` keeps the sign, so -1 % 4 === -1. */
export const wrap = (i, n) => ((i % n) + n) % n;

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: index state + setInterval with functional update
// ==========================================================================
/*
 * Logic: `index` in state. prev/next use wrap(). An effect starts a
 * setInterval that calls setIndex(i => wrap(i + 1)) — the functional form,
 * so the interval callback never reads a stale `index`. `hovered` state
 * pauses it: the effect depends on `hovered` and returns early.
 *
 * Code explanation:
 *   useEffect([hovered, n]) → if hovered return; else setInterval; cleanup clears.
 *   onMouseEnter/Leave      → toggle hovered → effect re-runs.
 *
 * What's limited:
 *   - Clicking Next 2.9 s into the interval → it auto-advances 0.1 s later
 *     (feels like a double jump). The timer doesn't restart on manual nav.
 *   - No keyboard, no ARIA, no play/pause button, no focus pause.
 *
 * Dry run (4 slides):
 *   render 1: index=0 → effect: setInterval(3000)
 *   t=3s: index=1 → render (effect does NOT re-run: deps unchanged)
 *   hover: hovered=true → cleanup clears interval → effect returns early
 *   leave: hovered=false → new interval → t+3s index=2
 *   click Prev at index 0 → wrap(-1, 4) = 3 ✓
 *
 * Renders: 1 per advance / click / hover change.
 */
export function SimpleCarousel({ slides = SLIDES, interval = 3000 }) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const n = slides.length;

  useEffect(() => {
    if (hovered || n < 2) return;
    const id = setInterval(() => setIndex((i) => wrap(i + 1, n)), interval);
    return () => clearInterval(id); // StrictMode: first interval is cleared here
  }, [hovered, n, interval]);

  if (n === 0) return null;
  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} style={{ width: 300 }}>
      <img src={slides[index].src} alt={slides[index].alt} width={300} height={150} style={{ display: 'block' }} />
      <button onClick={() => setIndex((i) => wrap(i - 1, n))}>Prev</button>
      <button onClick={() => setIndex((i) => wrap(i + 1, n))}>Next</button>
      <span>
        {' '}
        {index + 1}/{n} {hovered && '(paused)'}
      </span>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ROBUST: timer resets on navigation, a11y, dots, sliding track
// ==========================================================================
/*
 * What changes and why:
 *   - setTimeout instead of setInterval, with `index` in the deps: every
 *     index change (auto OR manual) restarts the countdown, so the user
 *     always gets a full `interval` on the slide they picked.
 *   - Pause = derived: `playing = !userPaused && !hovered && !focused &&
 *     !reducedMotion && n > 1`. One boolean drives the effect.
 *   - Focus pause: onFocus/onBlur on the wrapper (React's focus events bubble,
 *     like focusin/focusout). Leaving: check relatedTarget is outside.
 *   - Sliding track: all slides in a flex row, translateX(-index * 100%).
 *     Hidden slides get aria-hidden + inert-ish (no tab stops inside).
 *   - Dots are buttons with aria-label "Go to slide 3" and aria-current.
 *   - ARIA carousel pattern: region with aria-roledescription="carousel",
 *     each slide group "slide", "2 of 4". Live region is "off" while
 *     autoplaying (don't spam screen readers) and "polite" when paused.
 *   - prefers-reduced-motion → no autoplay, no transition (matchMedia
 *     guarded for environments without it).
 *   - Clamp index if slides shrink: `current = Math.min(index, n - 1)`.
 *
 * Dry run:
 *   index=0, playing → setTimeout(3000)
 *   t=2.9s click Next → index=1 → cleanup clears old timeout → new 3000ms
 *   t=5.9s → index=2 (a full 3 s after the click ✓)
 *   Tab into the dots → focused=true → playing=false → timeout cleared
 *
 * Renders: 1 per slide change; the effect re-runs (cheap) each time.
 */
function usePrefersReducedMotion() {
  const [reduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  return reduced;
}

const btn = { border: 0, background: 'rgba(0,0,0,.5)', color: '#fff', width: 32, height: 32, borderRadius: 16, cursor: 'pointer' };

export function Carousel({ slides = SLIDES, interval = 3000, label = 'Featured images', width = 400 }) {
  const n = slides.length;
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  const current = Math.min(index, Math.max(0, n - 1));
  const playing = !userPaused && !hovered && !focused && !reducedMotion && n > 1;

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => setIndex((i) => wrap(i + 1, n)), interval);
    return () => clearTimeout(id);
  }, [playing, current, n, interval]); // `current` → manual nav restarts the countdown

  if (n === 0) return <p>No images</p>;
  const go = (i) => setIndex(wrap(i, n));

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(current - 1);
        if (e.key === 'ArrowRight') go(current + 1);
      }}
      style={{ width, position: 'relative' }}
    >
      <div style={{ overflow: 'hidden', borderRadius: 8 }}>
        <div
          aria-live={playing ? 'off' : 'polite'}
          style={{
            display: 'flex',
            transform: `translateX(-${current * 100}%)`,
            transition: reducedMotion ? 'none' : 'transform 400ms ease',
          }}
        >
          {slides.map((s, i) => (
            <div key={s.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`} aria-hidden={i !== current} style={{ flex: '0 0 100%' }}>
              <img src={s.src} alt={s.alt} width={width} height={width / 2} loading={Math.abs(i - current) <= 1 ? 'eager' : 'lazy'} style={{ display: 'block', width: '100%', height: 'auto' }} />
            </div>
          ))}
        </div>
      </div>
      {n > 1 && (
        <>
          <button aria-label="Previous slide" onClick={() => go(current - 1)} style={{ ...btn, position: 'absolute', left: 8, top: '40%' }}>‹</button>
          <button aria-label="Next slide" onClick={() => go(current + 1)} style={{ ...btn, position: 'absolute', right: 8, top: '40%' }}>›</button>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 8 }}>
            <button onClick={() => setUserPaused((p) => !p)} aria-label={userPaused ? 'Start autoplay' : 'Stop autoplay'}>
              {userPaused ? '▶' : '❚❚'}
            </button>
            {slides.map((s, i) => (
              <button
                key={s.id}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === current ? 'true' : undefined}
                onClick={() => go(i)}
                style={{ width: 12, height: 12, borderRadius: 6, padding: 0, border: '1px solid #555', background: i === current ? '#333' : '#fff', cursor: 'pointer' }}
              />
            ))}
            <small style={{ marginLeft: 6 }}>{playing ? 'playing' : 'paused'}</small>
          </div>
        </>
      )}
    </section>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) CSS scroll-snap: a horizontally scrollable flex row with
 *    `scroll-snap-type: x mandatory`. Swipe on touch is FREE and native.
 *    Prev/next = element.scrollIntoView / scrollBy. Track the active slide
 *    with IntersectionObserver. - Wrap-around is awkward.
 *
 * B) useReducer: { index, paused } with NEXT / PREV / GOTO / TOGGLE — tidy
 *    when you add swipe, autoplay direction, etc.
 *
 * C) Infinite loop animation: clone the first slide at the end; after the
 *    transition to the clone, jump (no transition) to the real first slide.
 *    Gives a smooth last→first slide instead of rewinding.
 *
 * D) Custom hook useInterval(callback, delay | null) (Dan Abramov's pattern):
 *    stores the latest callback in a ref; delay=null pauses. Clean API.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 1 first (10–15 min), then say
 * "manual navigation should restart the timer" and switch to Approach 2's
 * setTimeout-keyed-on-index. Mention A for mobile swipe.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why the functional update in setInterval?" → The interval closure is
 *    created once; `setIndex(index + 1)` would always use index=0 → stuck
 *    at slide 1.
 * 2. "Add swipe." → pointerdown x0, pointerup x1; |dx| > 50 → prev/next. Or
 *    scroll-snap (3A).
 * 3. "Show 3 slides at a time." → flex: 0 0 33.33%; translateX(-index *
 *    33.33%); max index = n - 3.
 * 4. "Lazy-load images." → loading="lazy" plus eager for current ±1, or
 *    preload next: `new Image().src = slides[next].src`.
 * 5. "Why pause on focus?" → WCAG 2.2.2: moving content must be pausable;
 *    keyboard users can't "hover".
 * 6. "Test the autoplay." → vi.useFakeTimers(); advance 3000 in act();
 *    expect slide 2; fireEvent.mouseEnter; advance; still slide 2.
 * 7. "What if slides is empty or 1?" → Render a placeholder; hide controls
 *    and skip the effect (n > 1 check).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Negative wrap: `(index - 1) % n` → -1 at index 0. Use ((i % n) + n) % n.
 * 2. No cleanup: useEffect(() => { setInterval(next, 3000) }, []) → in
 *    StrictMode TWO intervals → slides skip by 2.
 * 3. Stale closure: setInterval(() => setIndex(index + 1), 3000) with [] deps.
 * 4. Rendering only the current <img> with key={index} → image reloads/
 *    flashes on every change; no slide animation possible.
 * 5. Dots as <span onClick> → not focusable; use <button aria-label>.
 * 6. Autoplay that can't be stopped, and ignores prefers-reduced-motion.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery; hover and Tab into it.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 24 }}>
      <section>
        <h3>Approach 1: index + setInterval</h3>
        <SimpleCarousel />
      </section>
      <section>
        <h3>Approach 2: reset-on-nav, dots, a11y, sliding</h3>
        <Carousel />
      </section>
    </div>
  );
}
