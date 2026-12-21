/**
 * ==========================================================================
 * Machine Coding | Q10: Image Carousel (prev/next, dots, autoplay, infinite)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build an image carousel (slider):
 *      - Prev / Next buttons, wrapping around (last -> first, first -> last)
 *      - dots: one per slide, the current one highlighted, click to jump
 *      - autoplay every N ms, PAUSED while the mouse is over the carousel
 *        (and while it has keyboard focus / the tab is hidden)
 *      - a manual navigation restarts the autoplay countdown
 *
 *    Examples (5 slides):
 *      index 4, next      -> 0        (infinite wrap)
 *      index 0, prev      -> 4
 *      goTo(2)            -> 2;  goTo(9) -> ignored (or clamped — ask)
 *      autoplay 3000ms, hover at 1000ms for 5s -> no slide change while hovered
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * Wrap around, or disable Prev on first / Next on last?
 *        * Autoplay interval? Pause on hover only, or also on focus / hidden tab?
 *        * Transition (slide / fade)? Seamless infinite loop animation?
 *        * Swipe on touch? Keyboard arrows? Lazy-load images?
 *        * Images given as an array of { src, alt }? Empty array?
 *    - COMPONENT / STATE DESIGN:
 *        state = { index, count }          (pure, tested in Node)
 *        autoplay = { playing, pausedBy: Set<'hover'|'focus'|'hidden'> }
 *        The timer runs ONLY when playing && pausedBy is empty.
 *        Using a SET of reasons fixes the classic bug "mouse leaves while
 *        still focused -> autoplay resumes".
 *    - Thinking about a solution: Approach 1 = global index + one forever
 *      setInterval, hover just sets a flag. Works, but wraps wrong with `%`
 *      on negatives and the next slide can jump right after a click.
 *      Approach 2 = pure navigation functions + an autoplay controller with
 *      injected timers (deterministic tests).
 *    - Edge cases: 0 slides (render nothing, no timer), 1 slide (hide
 *      controls, no autoplay), negative modulo (-1 % 5 === -1 in JS!), double
 *      start creating two intervals, destroy() must clear the timer.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>#cr .track{display:flex;transition:transform .4s} #cr .viewport{overflow:hidden;width:400px}
 *      #cr img{width:400px;height:250px;object-fit:cover;flex:none} #cr [aria-current="true"]{background:#333;color:#fff}</style>
 *    <section id="cr" aria-roledescription="carousel" aria-label="Photos"></section>
 *    <script src="10-image-carousel.js"></script>
 */

const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SLIDES = Array.from({ length: 5 }, (_, i) => ({ src: `https://picsum.photos/seed/${i + 1}/400/250`, alt: `Photo ${i + 1}` }));

// Tiny fake timer system so autoplay can be tested instantly and deterministically.
function createFakeTimers() {
  let now = 0;
  let nextId = 1;
  const timers = new Map(); // id -> { at, every, fn }
  return {
    setInterval(fn, ms) { const id = nextId++; timers.set(id, { at: now + ms, every: ms, fn }); return id; },
    clearInterval(id) { timers.delete(id); },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let due = null;
        for (const [id, t] of timers) if (t.at <= end && (!due || t.at < due.t.at)) due = { id, t };
        if (!due) break;
        now = due.t.at;
        due.t.at += due.t.every;
        due.t.fn();
      }
      now = end;
    },
    get active() { return timers.size; },
  };
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (global index + forever interval + flag)
// ==========================================================================
/*
 * Logic: index variable; next = index + 1 (back to 0 at the end);
 * prev = (index - 1) % count  <- BUG: in JS, -1 % 5 === -1 (remainder keeps
 * the sign), so prev from slide 0 gives -1 = no slide. setInterval runs
 * forever; on each tick: if (!hovered) next().
 *
 * Dry run (count 5):
 *   | action | index | note                                   |
 *   | next x4| 4     |                                        |
 *   | next   | 0     | wrap ok                                |
 *   | prev   | -1    | BUG: -1 % 5 === -1                     |
 *
 * Other problems: the interval keeps firing while hovered (wasted work);
 * after a manual click the next auto-slide may come 10ms later (timer not
 * restarted); only ONE pause reason (hover) — focus/hidden tab ignored.
 *
 * Time: O(1) per action. Space: O(1).
 */
function createCarouselSimple(count) {
  const c = {
    index: 0,
    hovered: false,
    next() { c.index = c.index + 1 >= count ? 0 : c.index + 1; },
    prev() { c.index = (c.index - 1) % count; }, // buggy on purpose — see dry run
    tick() { if (!c.hovered) c.next(); },        // called by setInterval forever
  };
  return c;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (pure navigation + autoplay controller)
// ==========================================================================
/*
 * Pure navigation (true modulo works for any integer, even -7):
 *   mod(n, m) = ((n % m) + m) % m
 *   next(s) = { ...s, index: mod(s.index + 1, s.count) }
 *   prev(s) = { ...s, index: mod(s.index - 1, s.count) }
 *   goTo(s, i) = valid integer in range ? { ...s, index: i } : s
 *
 * Autoplay controller (timers injected -> testable):
 *   - pausedBy = Set of reasons. pause('hover') adds, resume('hover') removes.
 *   - sync(): should run = playing && count > 1 && pausedBy.size === 0.
 *     Start the interval if it should run and isn't; clear it if it
 *     shouldn't. Never two intervals.
 *   - restart(): after manual navigation, clear + start again so the user
 *     gets a full interval to look at the slide they chose.
 *
 * Dry run (interval 3000, fake clock):
 *   | t     | event            | timer     | index |
 *   | 0     | start            | on        | 0     |
 *   | 3000  | tick             | on        | 1     |
 *   | 4000  | mouseenter       | CLEARED   | 1     |
 *   | 9000  | (nothing)        | off       | 1     |
 *   | 9000  | mouseleave       | on (fresh)| 1     |
 *   | 12000 | tick             | on        | 2     |
 *
 * Time: O(1) per action / tick. Space: O(slides) for the DOM only.
 * WHY: the timer exists only when it's allowed to run, so "pause" can't be
 * forgotten, and a Set of reasons composes hover + focus + hidden correctly.
 */
const mod = (n, m) => ((n % m) + m) % m;
const createCarouselState = (count, index = 0) => ({ count, index: count ? mod(index, count) : 0 });
const nextSlide = (s) => (s.count ? { ...s, index: mod(s.index + 1, s.count) } : s);
const prevSlide = (s) => (s.count ? { ...s, index: mod(s.index - 1, s.count) } : s);
const goToSlide = (s, i) => (Number.isInteger(i) && i >= 0 && i < s.count && i !== s.index ? { ...s, index: i } : s);

function createAutoplay({ interval, onTick, count, timers = globalThis }) {
  let timer = null;
  let playing = false;
  const pausedBy = new Set();
  const shouldRun = () => playing && count > 1 && pausedBy.size === 0;
  const sync = () => {
    if (shouldRun() && timer === null) timer = timers.setInterval(onTick, interval);
    else if (!shouldRun() && timer !== null) { timers.clearInterval(timer); timer = null; }
  };
  return {
    play() { playing = true; sync(); },
    stop() { playing = false; sync(); },
    pause(reason) { pausedBy.add(reason); sync(); },
    resume(reason) { pausedBy.delete(reason); sync(); },
    restart() { if (timer !== null) { timers.clearInterval(timer); timer = null; } sync(); },
    isRunning: () => timer !== null,
    destroy() { playing = false; pausedBy.clear(); sync(); },
  };
}

function renderCarousel(slides, s, playing) {
  if (!slides.length) return '<p>No images</p>';
  const many = slides.length > 1;
  const imgs = slides.map((sl, i) =>
    `<img src="${escapeHTML(sl.src)}" alt="${escapeHTML(sl.alt)}" ${i === s.index ? '' : 'aria-hidden="true" '}` +
    `loading="${Math.abs(i - s.index) <= 1 ? 'eager' : 'lazy'}">`).join('');
  const dots = slides.map((sl, i) =>
    `<button type="button" data-goto="${i}" aria-label="Go to slide ${i + 1}"${i === s.index ? ' aria-current="true"' : ''}>${i + 1}</button>`).join('');
  return `<div class="viewport"><div class="track" style="transform:translateX(-${s.index * 100}%)">${imgs}</div></div>` +
    (many ? `<button type="button" data-nav="prev" aria-label="Previous slide">‹</button>` +
      `<button type="button" data-nav="next" aria-label="Next slide">›</button>` +
      `<button type="button" data-nav="toggle">${playing ? 'Pause' : 'Play'}</button><div class="dots">${dots}</div>` : '') +
    `<p aria-live="${playing ? 'off' : 'polite'}">Slide ${s.index + 1} of ${slides.length}</p>`;
}

function mountCarousel(root, slides, interval = 3000) {
  let state = createCarouselState(slides.length);
  let playing = true;
  const paint = () => { root.innerHTML = renderCarousel(slides, state, playing); };
  const autoplay = createAutoplay({ interval, count: slides.length, onTick: () => { state = nextSlide(state); paint(); } });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.nav === 'next') state = nextSlide(state);
    if (b.dataset.nav === 'prev') state = prevSlide(state);
    if (b.dataset.goto) state = goToSlide(state, Number(b.dataset.goto));
    if (b.dataset.nav === 'toggle') { playing = !playing; if (playing) autoplay.play(); else autoplay.stop(); }
    autoplay.restart(); // manual action -> full interval before the next auto-slide
    paint();
  });
  root.addEventListener('mouseenter', () => autoplay.pause('hover'));
  root.addEventListener('mouseleave', () => autoplay.resume('hover'));
  root.addEventListener('focusin', () => autoplay.pause('focus'));
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) autoplay.resume('focus'); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { state = nextSlide(state); paint(); }
    if (e.key === 'ArrowLeft') { state = prevSlide(state); paint(); }
  });
  document.addEventListener('visibilitychange', () =>
    (document.hidden ? autoplay.pause('hidden') : autoplay.resume('hidden')));
  paint();
  autoplay.play();
  return autoplay;
}

if (typeof document !== 'undefined' && document.getElementById('cr')) {
  mountCarousel(document.getElementById('cr'), SLIDES, 3000);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Seamless infinite SLIDE animation with clones: track = [clone(last),
 *    ...slides, clone(first)]. Real slide i sits at track position i + 1.
 *    Going next from the last real slide animates to the clone of the first;
 *    on `transitionend` jump (without animation) to the real first slide.
 *    Pros: no visible "rewind" across all slides. Cons: clone bookkeeping,
 *    rapid clicks during the transition need a lock.
 *
 * B) CSS scroll-snap: a horizontally scrolling container with
 *    scroll-snap-type: x mandatory; Prev/Next call scrollBy(±width). Swipe
 *    works for free on touch devices. Cons: infinite wrap is harder; current
 *    index comes from scrollLeft / IntersectionObserver.
 *
 * C) Fade carousel: stack slides absolutely, toggle opacity on the active
 *    one. Simplest animation, no track math, wrap is trivial.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (pure nav + autoplay with
 * pause reasons). Mention A if they ask "the wrap animation looks bad".
 */
function cloneTrackStep(trackPos, count, dir) {
  // returns where to animate to, and (if we landed on a clone) where to jump after transitionend
  const target = trackPos + dir;
  if (target === count + 1) return { animateTo: target, jumpTo: 1 }; // clone of first -> real first
  if (target === 0) return { animateTo: 0, jumpTo: count };         // clone of last  -> real last
  return { animateTo: target, jumpTo: null };
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS INTERVIEWERS ASK FOR:
 * 1. Swipe on mobile -> pointerdown/pointerup, if |dx| > 50px go next/prev;
 *    pause autoplay while dragging (another pause reason!).
 * 2. Show 3 slides at once / responsive -> translateX(-(index * 100 / perView)%),
 *    max index = count - perView.
 * 3. Lazy loading -> loading="lazy" + eagerly preload neighbours (done in render).
 * 4. Thumbnails instead of dots -> same goToSlide.
 * 5. Progress bar showing time until next slide -> CSS animation restarted
 *    on each slide, paused with animation-play-state on hover.
 * 6. Respect prefers-reduced-motion -> no autoplay, no slide animation.
 *
 * ACCESSIBILITY (WAI-ARIA carousel pattern): section with
 * aria-roledescription="carousel" + aria-label; real buttons with labels;
 * a visible Pause/Play button (WCAG 2.2.2: moving content must be pausable);
 * pause on hover AND on focus; aria-current on the active dot; hide
 * off-screen slides from screen readers (aria-hidden); live region "Slide
 * 2 of 5" set to off while autoplaying (avoid spam), polite when manual;
 * meaningful alt text; arrow keys.
 * PERFORMANCE: animate `transform` (GPU, no layout), lazy-load images, one
 * delegated click listener, clear the interval when paused/hidden/destroyed
 * (no wasted ticks, no leaks).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. (index - 1) % count for prev -> -1. Use ((n % m) + m) % m.
 * 2. Calling setInterval in play() without checking -> two intervals,
 *    slides skip by 2, one can never be cleared.
 * 3. Single boolean "paused" for hover AND focus -> mouseleave resumes
 *    autoplay while the keyboard user is still inside.
 * 4. Not restarting the timer after a manual click -> the slide changes
 *    again immediately.
 * 5. Animating `left`/`margin-left` instead of transform -> layout jank.
 * 6. Forgetting destroy() / clearInterval when the component is removed ->
 *    the interval keeps updating a detached DOM (memory leak).
 * 7. Autoplay with 1 slide (pointless ticks) or 0 slides (index NaN from % 0).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

async function runTests() {
  // Approach 1
  {
    const c = createCarouselSimple(5);
    for (let i = 0; i < 5; i++) c.next();
    check('Simple: next wraps to 0', c.index, 0);
    c.prev();
    check('Simple: prev from 0 gives -1 (the negative-modulo bug)', c.index, -1);
    check('JS remainder keeps the sign: -1 % 5', -1 % 5, -1);
  }

  // Approach 2 — navigation
  {
    let s = createCarouselState(5);
    s = prevSlide(s);
    check('prev from 0 -> 4', s.index, 4);
    s = nextSlide(s);
    check('next from 4 -> 0', s.index, 0);
    check('mod works for big negatives', mod(-7, 5), 3);
    check('goTo valid', goToSlide(s, 2).index, 2);
    check('goTo out of range / non-integer ignored', [goToSlide(s, 9) === s, goToSlide(s, 1.5) === s, goToSlide(s, -1) === s], [true, true, true]);
    const empty = createCarouselState(0);
    check('0 slides: next/prev are no-ops (no NaN)', [nextSlide(empty).index, prevSlide(empty).index], [0, 0]);
    check('single slide stays at 0', nextSlide(createCarouselState(1)).index, 0);
  }

  // Approach 2 — autoplay with FAKE timers (deterministic)
  {
    const timers = createFakeTimers();
    let s = createCarouselState(5);
    const ap = createAutoplay({ interval: 3000, count: 5, timers, onTick: () => { s = nextSlide(s); } });
    ap.play(); ap.play(); // double play must not create 2 intervals
    check('double play -> one interval', timers.active, 1);
    timers.advance(3000);
    check('tick at 3000 -> slide 1', s.index, 1);
    timers.advance(1000); ap.pause('hover');
    check('hover clears the timer', [ap.isRunning(), timers.active], [false, 0]);
    timers.advance(5000);
    check('no change while hovered', s.index, 1);
    ap.pause('focus'); ap.resume('hover');
    timers.advance(10000);
    check('mouse left but still focused -> still paused', [s.index, ap.isRunning()], [1, false]);
    ap.resume('focus');
    timers.advance(2999);
    check('resume gives a FULL interval', s.index, 1);
    timers.advance(1);
    check('then ticks', s.index, 2);
    timers.advance(2000); s = nextSlide(s); ap.restart(); // manual click at +2000
    timers.advance(2000);
    check('manual nav restarts countdown (no tick 1s later)', s.index, 3);
    timers.advance(1000);
    check('tick a full interval after the click', s.index, 4);
    timers.advance(3000);
    check('autoplay wraps last -> first', s.index, 0);
    ap.destroy();
    check('destroy clears timer', timers.active, 0);
    const one = createAutoplay({ interval: 100, count: 1, timers, onTick: () => {} });
    one.play();
    check('1 slide -> no autoplay timer', timers.active, 0);
  }

  // Real timers smoke test (short): runs, then stops cleanly so node exits
  {
    let ticks = 0;
    const ap = createAutoplay({ interval: 15, count: 3, onTick: () => ticks++ });
    ap.play();
    await sleep(70);
    ap.destroy();
    const after = ticks;
    await sleep(40);
    check('real timers: ticked and stopped after destroy', ticks >= 2 && ticks === after, true);
  }

  // Render
  {
    const html = renderCarousel(SLIDES, createCarouselState(5, 2), true);
    check('render: 5 dots, dot 3 current', [(html.match(/data-goto=/g) || []).length, html.includes('data-goto="2" aria-label="Go to slide 3" aria-current="true"')], [5, true]);
    check('render: track translated -200%', html.includes('translateX(-200%)'), true);
    check('render: 1 slide has no controls', renderCarousel(SLIDES.slice(0, 1), createCarouselState(1), true).includes('data-nav'), false);
    check('render: empty', renderCarousel([], createCarouselState(0), true), '<p>No images</p>');
  }

  // Approach 3 — clone track
  check('clones: next from last real (pos 5 of 5) -> animate 6, jump 1', cloneTrackStep(5, 5, 1), { animateTo: 6, jumpTo: 1 });
  check('clones: prev from first real (pos 1) -> animate 0, jump 5', cloneTrackStep(1, 5, -1), { animateTo: 0, jumpTo: 5 });
  check('clones: normal step', cloneTrackStep(2, 5, 1), { animateTo: 3, jumpTo: null });
}

runTests();
