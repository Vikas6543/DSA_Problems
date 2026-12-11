/**
 * ==========================================================================
 * DOM & Browser | Q08: Lazy-Load Images & Infinite Scroll (IntersectionObserver)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    (a) Lazy-load images: <img data-src="real.jpg"> should only get its real
 *        `src` when it comes near the viewport.
 *    (b) Infinite scroll: when the user reaches the bottom of a list, fetch
 *        the next page and append it — never fetch the same page twice,
 *        never fetch while a request is in flight, stop when no more data.
 *
 *    Examples:
 *      viewport height 800, preload margin 200:
 *        image top=900  -> load   (900 < 800 + 200)
 *        image top=1500 -> wait
 *      Infinite scroll: page 1 loaded, sentinel visible twice quickly
 *        -> only ONE request for page 2. After last page -> no requests.
 *
 *    Constraints: in Node there is no DOM, so the core logic (visibility
 *    math, throttle, pagination state machine) is pure and tested here; the
 *    DOM wiring is guarded. A tiny mock IntersectionObserver shows the flow.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: both features answer "is element X
 *      visible (or nearly)?". Two ways to know:
 *        1) Listen to scroll, measure with getBoundingClientRect() — runs on
 *           the main thread on EVERY scroll frame, forces layout. Needs
 *           throttling.
 *        2) IntersectionObserver — the browser tells you asynchronously when
 *           visibility crosses a threshold. No scroll handler, no forced
 *           layout. This is the modern answer.
 *      Ask: "Support old browsers?", "Preload distance?", "Page size / API
 *      shape (cursor vs page number)?", "What if the first page doesn't fill
 *      the screen?"
 *    - Identifying the expected output: images get src set once; a list
 *      that grows page by page; a state object {items, page, loading, hasMore}.
 *    - Thinking about a solution: write pure helpers first:
 *        isNearViewport(rect, viewportH, margin)
 *        createPaginator(fetchPage) -> loadMore() with guards
 *      then wire them to DOM with IO (or a throttled scroll handler).
 *    - Edge cases: double-trigger while loading, fetch error (allow retry),
 *      empty page = end, first page shorter than viewport (sentinel is still
 *      visible -> IO fires again after load; scroll approach must re-check),
 *      unobserve images after load (memory), images above the viewport.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (scroll event + getBoundingClientRect)
// ==========================================================================
/*
 * Logic: on every scroll, loop over all not-yet-loaded images; if
 * rect.top < viewportHeight + margin and rect.bottom > -margin, set src.
 *
 * Pure part: isNearViewport(rect, viewportH, margin).
 *
 * Dry run (viewport 800, margin 200):
 *   | img | top  | bottom | near?            |
 *   | A   | 100  | 300    | yes              |
 *   | B   | 900  | 1100   | yes (900 < 1000) |
 *   | C   | 1500 | 1700   | no               |
 *   | D   | -600 | -400   | no (above, beyond margin) |
 *
 * Problems: scroll fires ~60+ times/second; each call reads layout for N
 * images -> janky. Must throttle (approach 3) and remove the listener once
 * everything is loaded.
 *
 * Time: O(N) per scroll event (N = remaining images). Space: O(1) extra.
 */
function isNearViewport(rect, viewportHeight, margin = 0) {
  return rect.top < viewportHeight + margin && rect.bottom > -margin;
}
function lazyLoadPass(images, viewportHeight, margin) {
  // images: [{ rect, dataSrc, src }] — mutates src for near ones, returns remaining
  const remaining = [];
  for (const img of images) {
    if (isNearViewport(img.rect, viewportHeight, margin)) img.src = img.dataSrc;
    else remaining.push(img);
  }
  return remaining;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (IntersectionObserver + guarded paginator)
// ==========================================================================
/*
 * Why better: the browser computes intersections off the hot path and calls
 * us only when something CHANGES. rootMargin: '200px' gives preloading.
 *
 * Lazy images: observe each <img data-src>; on isIntersecting -> set src,
 * unobserve (so it never fires again).
 *
 * Infinite scroll: put an empty "sentinel" <div> after the list and observe
 * it. When it intersects -> paginator.loadMore().
 *
 * Paginator (pure, testable) state: { items, page, loading, hasMore, error }
 *   loadMore():
 *     if loading or !hasMore -> return (guard against double triggers)
 *     loading = true
 *     result = await fetchPage(page + 1)
 *     success: items.push(...result.items); page++; hasMore = result.hasMore
 *     error:   error = e (page NOT advanced -> retry fetches the same page)
 *     finally: loading = false
 *
 * Dry run (3 pages, sentinel fires twice quickly):
 *   | call | loading? | action            | page | hasMore |
 *   | #1   | false    | fetch page 1      | 0->1 | true    |
 *   | #2   | true     | ignored           |      |         |
 *   | #3   | false    | fetch page 2      | 2    | true    |
 *   | #4   | false    | fetch page 3      | 3    | false   |
 *   | #5   | -        | ignored (no more) |      |         |
 *
 * Time: O(k) per page appended (k = page size). Space: O(total items).
 * WHY: guards turn a noisy signal (many intersection/scroll events) into
 * exactly-once page loads.
 */
function createPaginator(fetchPage) {
  const state = { items: [], page: 0, loading: false, hasMore: true, error: null };
  async function loadMore() {
    if (state.loading || !state.hasMore) return false;
    state.loading = true;
    state.error = null;
    try {
      const res = await fetchPage(state.page + 1);
      state.items.push(...res.items);
      state.page += 1;
      state.hasMore = Boolean(res.hasMore) && res.items.length > 0;
      return true;
    } catch (e) {
      state.error = e;
      return false;
    } finally {
      state.loading = false;
    }
  }
  return { state, loadMore };
}

// IO-based wiring, written against the standard API so the same function
// works with the browser's IntersectionObserver or our mock below.
function setupLazyImages(images, IO, rootMargin = '200px') {
  const io = new IO((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const img = entry.target;
      img.src = img.dataset.src;
      observer.unobserve(img);
    }
  }, { rootMargin });
  images.forEach((img) => io.observe(img));
  return io;
}
function setupInfiniteScroll(sentinel, paginator, onPage, IO) {
  const io = new IO(async (entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    const loaded = await paginator.loadMore();
    if (loaded) onPage(paginator.state);
    if (!paginator.state.hasMore) io.disconnect();
  }, { rootMargin: '300px' });
  io.observe(sentinel);
  return io;
}

// Minimal mock IntersectionObserver: test code calls `trigger(target, bool)`.
class MockIntersectionObserver {
  constructor(cb, options) { this.cb = cb; this.options = options; this.targets = new Set(); MockIntersectionObserver.last = this; }
  observe(t) { this.targets.add(t); }
  unobserve(t) { this.targets.delete(t); }
  disconnect() { this.targets.clear(); }
  trigger(target, isIntersecting) {
    if (!this.targets.has(target)) return undefined;
    return this.cb([{ target, isIntersecting }], this);
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Scroll + THROTTLE (if IO is not available): run the check at most once
 *    per `wait` ms, plus a trailing call so the final position is checked.
 *    Use { passive: true } on the scroll listener.
 *
 * B) Native lazy loading: <img src="x.jpg" loading="lazy"> — zero JS.
 *    Pros: simplest. Cons: no control over margin / callbacks.
 *
 * C) "Load more" button — the accessible fallback; also good for SEO and
 *    footers that are otherwise unreachable.
 *
 * D) Virtualized list (react-window style) for 10k+ rows: render only the
 *    visible window; infinite scroll alone grows the DOM forever.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: IntersectionObserver + guarded
 * paginator (Approach 2). Explain the scroll+throttle approach and why IO
 * is better (no layout thrashing, no work on every frame).
 */
function throttle(fn, wait, now = () => Date.now()) {
  let last = -Infinity;
  let timer = null;
  let lastArgs = null;
  return function throttled(...args) {
    const t = now();
    const remaining = wait - (t - last);
    lastArgs = args;
    if (remaining <= 0) {
      if (timer) { clearTimeout(timer); timer = null; }
      last = t;
      fn.apply(this, args);
    } else if (!timer) {
      timer = setTimeout(() => { last = now(); timer = null; fn.apply(this, lastArgs); }, remaining);
    }
  };
}

// Browser wiring. Paste into the browser console / an HTML page to see the DOM part.
/*
  <ul id="list"></ul>
  <div id="sentinel" style="height:1px"></div>
*/
if (typeof document !== 'undefined' && typeof IntersectionObserver !== 'undefined') {
  const list = document.getElementById('list') || document.body.appendChild(document.createElement('ul'));
  const sentinel = document.getElementById('sentinel') || document.body.appendChild(document.createElement('div'));
  const fakeApi = (page) => new Promise((r) => setTimeout(() => r({
    items: Array.from({ length: 20 }, (_, i) => `Item ${(page - 1) * 20 + i + 1}`), hasMore: page < 5,
  }), 300));
  const paginator = createPaginator(fakeApi);
  let rendered = 0;
  setupInfiniteScroll(sentinel, paginator, (state) => {
    const frag = document.createDocumentFragment();
    for (const text of state.items.slice(rendered)) {
      const li = document.createElement('li');
      li.textContent = text;
      li.style.height = '40px';
      frag.appendChild(li);
    }
    rendered = state.items.length;
    list.appendChild(frag);
  }, IntersectionObserver);
  setupLazyImages([...document.querySelectorAll('img[data-src]')], IntersectionObserver);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Throttle vs debounce for scroll? -> throttle: run regularly while
 *    scrolling; debounce: only after scrolling stops (too late for loading).
 * 2. What if page 1 doesn't fill the screen? -> with IO, the sentinel stays
 *    intersecting; IO only fires on CHANGE, so after a load re-check (e.g.
 *    unobserve + observe again, or loop while sentinel is visible).
 * 3. Race: user filters while page 3 is loading? -> keep a request id /
 *    AbortController; ignore responses for an old query.
 * 4. Restore scroll position on back navigation? -> store page + scrollY in
 *    history.state / sessionStorage.
 * 5. Accessibility? -> announce new items (aria-live), provide a "Load more"
 *    button, keep the footer reachable.
 * 6. Avoid layout shift with lazy images? -> set width/height or
 *    aspect-ratio, use a low-res placeholder.
 * 7. Cursor vs page pagination? -> cursor is stable when items are inserted
 *    while scrolling (no duplicates/skips).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. No `loading` guard -> the same page is fetched 3 times.
 * 2. Advancing the page before the fetch succeeds -> a failed page is
 *    skipped forever.
 * 3. Not unobserving loaded images -> callbacks keep firing, memory grows.
 * 4. Un-throttled scroll handler that calls getBoundingClientRect for every
 *    image -> layout thrashing.
 * 5. Using debounce for infinite scroll -> nothing loads until the user stops.
 * 6. Appending items one by one to the live DOM -> many reflows; use a
 *    DocumentFragment.
 * 7. Forgetting to disconnect the observer when hasMore is false / on unmount.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

(async () => {
  // Approach 1 — pure visibility math
  check('near: inside viewport', isNearViewport({ top: 100, bottom: 300 }, 800, 200), true);
  check('near: within preload margin', isNearViewport({ top: 900, bottom: 1100 }, 800, 200), true);
  check('not near: far below', isNearViewport({ top: 1500, bottom: 1700 }, 800, 200), false);
  check('not near: far above', isNearViewport({ top: -600, bottom: -400 }, 800, 200), false);
  const imgs = [
    { id: 'A', rect: { top: 100, bottom: 300 }, dataSrc: 'a.jpg', src: '' },
    { id: 'B', rect: { top: 1500, bottom: 1700 }, dataSrc: 'b.jpg', src: '' },
  ];
  const left = lazyLoadPass(imgs, 800, 200);
  check('lazyLoadPass loads A, keeps B pending', [imgs[0].src, imgs[1].src, left.map((i) => i.id)], ['a.jpg', '', ['B']]);

  // Approach 2 — paginator guards
  const calls = [];
  const api = (page) => { calls.push(page); return Promise.resolve({ items: [`p${page}a`, `p${page}b`], hasMore: page < 3 }); };
  const p = createPaginator(api);
  const r = await Promise.all([p.loadMore(), p.loadMore()]); // double trigger
  check('double trigger -> one request', [calls, r], [[1], [true, false]]);
  await p.loadMore();
  await p.loadMore();
  await p.loadMore(); // no more
  check('stops after last page', [calls, p.state.page, p.state.hasMore], [[1, 2, 3], 3, false]);
  check('items appended in order', p.state.items, ['p1a', 'p1b', 'p2a', 'p2b', 'p3a', 'p3b']);

  // error -> page not advanced, retry fetches same page
  let fail = true;
  const flaky = createPaginator((page) => (fail ? Promise.reject(new Error('net')) : Promise.resolve({ items: [page], hasMore: true })));
  await flaky.loadMore();
  check('error stored, page not advanced', [flaky.state.error && flaky.state.error.message, flaky.state.page, flaky.state.loading], ['net', 0, false]);
  fail = false;
  await flaky.loadMore();
  check('retry loads page 1', flaky.state.items, [1]);
  const empty = createPaginator(() => Promise.resolve({ items: [], hasMore: true }));
  await empty.loadMore();
  check('empty page means end', empty.state.hasMore, false);

  // Approach 2 — IO wiring with the mock observer
  const imgA = { dataset: { src: 'real-a.jpg' }, src: '' };
  const imgB = { dataset: { src: 'real-b.jpg' }, src: '' };
  const io = setupLazyImages([imgA, imgB], MockIntersectionObserver);
  io.trigger(imgA, false);
  check('not intersecting -> no load', imgA.src, '');
  io.trigger(imgA, true);
  check('intersecting -> src set + unobserved', [imgA.src, io.targets.has(imgA), io.targets.has(imgB)], ['real-a.jpg', false, true]);
  check('rootMargin passed through', io.options.rootMargin, '200px');

  const sentinel = {};
  const pages = [];
  const pg = createPaginator((page) => Promise.resolve({ items: [page], hasMore: page < 2 }));
  const sio = setupInfiniteScroll(sentinel, pg, (s) => pages.push(s.page), MockIntersectionObserver);
  await sio.trigger(sentinel, true);
  await sio.trigger(sentinel, true);
  await sio.trigger(sentinel, true); // disconnected already -> ignored
  check('sentinel loads pages then disconnects', [pages, sio.targets.size], [[1, 2], 0]);

  // Approach 3 — throttle with a fake clock
  let t = 0;
  const hits = [];
  const th = throttle((x) => hits.push(x), 100, () => t);
  th(1); t = 30; th(2); t = 60; th(3); // 1 runs now, 3 scheduled as trailing
  t = 150; th(4);                      // past the window -> runs now, cancels trailing
  check('throttle: leading + immediate after window', hits, [1, 4]);
  t = 160; th(5);                       // trailing scheduled in 90ms (real timer)
  setTimeout(() => check('throttle: trailing call with latest args', hits, [1, 4, 5]), 120);
})();
