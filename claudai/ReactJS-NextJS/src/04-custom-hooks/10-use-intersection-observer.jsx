/**
 * ==========================================================================
 * Custom Hooks | Q10: useIntersectionObserver — lazy images & infinite lists
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write `useIntersectionObserver(options)` that returns `[ref, entry]`
 *    (or `isIntersecting`) for an element. Use it twice:
 *      a) LazyImage: only set the real `src` once the image scrolls into view.
 *      b) InfiniteList: when a sentinel <div> at the bottom becomes visible,
 *         load the next page (fake API), without duplicate requests.
 *    If IntersectionObserver doesn't exist (old browser, SSR, test env),
 *    degrade gracefully (treat as visible / show a "Load more" button).
 *
 *    Example (infinite list, page size 10):
 *      render 1: items 1–10, sentinel below
 *      scroll down -> sentinel visible -> fetch page 2 -> items 1–20
 *      ... page 5 -> hasMore=false -> observer disconnected
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the plain-JS version is in
 *      claudai/12-dom-and-browser/08-lazy-load-images-and-infinite-scroll-intersection-observer.js.
 *      The React part is: WHEN to create/disconnect the observer, and how to
 *      get the DOM node (ref) — especially if the node mounts later.
 *    - Ask the interviewer: trigger once or keep observing? rootMargin
 *      (prefetch before visible)? What root (window vs scroll container)?
 *    - Expected output: a reusable hook + two demos.
 *    - Solution path: callback ref -> store node in state -> effect creates
 *      an observer for that node, cleans up with disconnect(). Guard
 *      `typeof IntersectionObserver === 'undefined'`. For infinite loading,
 *      guard against concurrent fetches with a loading flag.
 *    - Edge cases: node changes / unmounts, options object recreated every
 *      render (re-observe loop), fast scroll triggering twice, last page,
 *      StrictMode double effects, abort on unmount.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useIntersectionObserver — lazy images & infinite lists',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

const hasIO = () => typeof window !== 'undefined' && typeof window.IntersectionObserver === 'function';

// Fake paginated API (never touches the network).
const TOTAL = 50;
const fakeFetch = (page, { signal } = {}) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      const start = (page - 1) * 10;
      const items = Array.from({ length: Math.max(0, Math.min(10, TOTAL - start)) }, (_, i) => `Item ${start + i + 1}`);
      resolve({ items, hasMore: start + 10 < TOTAL });
    }, 400);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

// Tiny inline SVG "images" so no network is used.
const svg = (n, color) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><rect width="100%" height="100%" fill="${color}"/><text x="10" y="45" font-size="20">Image ${n}</text></svg>`)}`;

// ==========================================================================
// 2. APPROACH 1 — NAIVE (scroll listener + getBoundingClientRect)
// ==========================================================================
/*
 * Logic: on every scroll event, call el.getBoundingClientRect() and check if
 * top < window.innerHeight; if so, load the next page.
 *
 * What's wrong:
 *   1. Scroll fires dozens of times per second; getBoundingClientRect forces
 *      layout (reflow) each time -> jank.
 *   2. No "loading" guard: several scroll events arrive before the first
 *      fetch resolves -> the same page is requested 3–5 times (demo counter).
 *   3. Doesn't work for a scroll CONTAINER unless you attach to that element.
 *
 * Dry run: scroll to bottom -> 6 scroll events before fetch resolves ->
 *   6 requests for page 2 -> duplicates appended.
 *
 * Time: O(1) per scroll event but forced layout each time; requests O(events).
 */
export function NaiveInfiniteList() {
  const [items, setItems] = useState(() => Array.from({ length: 10 }, (_, i) => `Item ${i + 1}`));
  const [requests, setRequests] = useState(0);
  const boxRef = useRef(null);
  const page = useRef(1);

  function onScroll() {
    const box = boxRef.current;
    if (!box) return;
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 20 && page.current < 5) {
      setRequests((r) => r + 1); // no loading guard -> duplicates
      fakeFetch(page.current + 1).then((res) => {
        page.current += 1;
        setItems((prev) => [...prev, ...res.items]);
      });
    }
  }

  return (
    <div>
      <p>requests sent: {requests}</p>
      <div ref={boxRef} onScroll={onScroll} style={{ height: 160, overflow: 'auto', border: '1px solid #ccc' }}>
        {items.map((it, i) => <div key={i} style={{ padding: 6 }}>{it}</div>)}
      </div>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — useIntersectionObserver with a callback ref
// ==========================================================================
/*
 * Logic:
 *   - Return a CALLBACK REF (`setNode`). React calls it with the DOM node on
 *     mount and with null on unmount. Storing the node in state means the
 *     effect re-runs when the node appears/changes — a plain useRef wouldn't
 *     notify us (ref.current changes don't re-render).
 *   - Effect: if no node, or no IntersectionObserver -> fallback. Otherwise
 *     create an observer, observe(node), return () => observer.disconnect().
 *   - Options: depend on the primitive parts (threshold, rootMargin, root),
 *     NOT the options object, to avoid re-creating the observer every render.
 *   - `freezeOnceVisible`: for lazy images, stop observing after first hit.
 *
 * Infinite list logic:
 *   - Sentinel div at the end of the list gets the ref.
 *   - Effect on [entry]: if visible && !loading && hasMore -> load. The
 *     sentinel has key={page}, so each page mounts a fresh node whose new
 *     observer reports "still visible?" immediately (short pages keep loading).
 *   - loadingRef prevents double fetch (state would be one render late).
 *   - AbortController cancels the in-flight request on unmount.
 *   - `root` is the scroll container element (passed via state from its own
 *     callback ref), so it works inside a box, not just the window.
 *
 * Dry run (infinite list):
 *   render 1: items 0, sentinel visible -> load page 1 -> render: 10 items,
 *   sentinel pushed out of view (isIntersecting false)
 *   scroll -> observer fires once -> isIntersecting true -> load page 2
 *   ...page 5 -> hasMore=false -> no more loads.
 *   Requests: exactly 5.
 *
 * StrictMode: observer created, disconnected, created again — 1 alive. The
 * first fetch may be started and aborted, then restarted.
 *
 * Time: O(1) per intersection change; the browser computes intersections
 * off the main scroll path. Renders: 1 per visibility change + 1 per page.
 */
export function useIntersectionObserver({ root = null, rootMargin = '0px', threshold = 0, freezeOnceVisible = false } = {}) {
  const [node, setNode] = useState(null);
  const [entry, setEntry] = useState(null);
  const frozen = freezeOnceVisible && entry?.isIntersecting;

  useEffect(() => {
    if (!node || frozen) return undefined;
    if (!hasIO()) {
      // Fallback: pretend it's visible so content still loads.
      setEntry({ isIntersecting: true, target: node, fallback: true });
      return undefined;
    }
    const observer = new window.IntersectionObserver(([e]) => setEntry(e), { root, rootMargin, threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, root, rootMargin, threshold, frozen]);

  return [setNode, entry];
}

export function LazyImage({ src, alt }) {
  const [ref, entry] = useIntersectionObserver({ rootMargin: '100px', freezeOnceVisible: true });
  const visible = !!entry?.isIntersecting;
  return (
    <div ref={ref} style={{ height: 80, margin: '8px 0', background: '#eee' }}>
      {visible ? <img src={src} alt={alt} width={200} height={80} /> : <span>loading when visible…</span>}
    </div>
  );
}

export function InfiniteList() {
  const [box, setBox] = useState(null);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState(0);
  const loadingRef = useRef(false);
  const abortRef = useRef(null);
  const [sentinelRef, entry] = useIntersectionObserver({ root: box, rootMargin: '40px' });

  const loadMore = useCallback(() => {
    if (loadingRef.current || !hasMore) return;
    loadingRef.current = true;
    setLoading(true);
    setRequests((r) => r + 1);
    const controller = new AbortController();
    abortRef.current = controller;
    fakeFetch(page + 1, { signal: controller.signal })
      .then((res) => {
        setItems((prev) => [...prev, ...res.items]);
        setPage((p) => p + 1);
        setHasMore(res.hasMore);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') throw err;
      })
      .finally(() => {
        loadingRef.current = false;
        setLoading(false);
      });
  }, [page, hasMore]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Latest loadMore in a ref, so the effect below runs ONLY when the observer
  // reports something new (entry is a fresh object per callback).
  const loadMoreRef = useRef(loadMore);
  useEffect(() => {
    loadMoreRef.current = loadMore;
  });
  useEffect(() => {
    if (entry?.isIntersecting && !entry.fallback) loadMoreRef.current();
  }, [entry]);

  return (
    <div>
      <p>requests sent: {requests} {loading && '(loading…)'}</p>
      <div ref={setBox} style={{ height: 160, overflow: 'auto', border: '1px solid #ccc' }}>
        {items.map((it) => <div key={it} style={{ padding: 6 }}>{it}</div>)}
        {hasMore ? (
          // key={page}: a NEW sentinel node per page -> new observer -> the
          // observer's initial callback reports whether it is STILL visible.
          <div key={page} ref={sentinelRef} style={{ padding: 6, color: '#888' }}>
            {entry?.fallback ? <button onClick={loadMore}>Load more</button> : 'loading more…'}
          </div>
        ) : (
          <div style={{ padding: 6 }}>No more items.</div>
        )}
      </div>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Native lazy loading: <img loading="lazy" />.
 *    + Zero JS, browser-tuned thresholds. Use this for plain images.
 *    - No control over placeholders/animations; not for "load next page".
 *
 * B) Throttled scroll listener (Approach 1 + throttle + loading guard).
 *    + Works everywhere.
 *    - Still forces layout; more code than IO.
 *
 * C) One shared observer for many elements (a Map node -> callback).
 *    + 1 observer instead of 1000 for long image grids.
 *    - More bookkeeping; must unobserve on unmount.
 *
 * D) Libraries: react-intersection-observer, TanStack Query's
 *    useInfiniteQuery (handles pages/hasNextPage/isFetchingNextPage) +
 *    virtualisation (react-window / TanStack Virtual) for huge lists.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Key phrases: "callback ref so
 * I know when the node mounts", "disconnect in cleanup", "primitive deps for
 * options", "loading ref to avoid duplicate fetches", "fallback when IO is
 * missing". For images, mention loading="lazy" first.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why a callback ref instead of useRef?" -> useRef doesn't trigger a
 *    re-render when .current is set, so an effect with [ref.current] can miss
 *    a node that mounts later (conditional render).
 * 2. "The same page loads twice — why?" -> The check uses state that updates
 *    a render later, or StrictMode runs the effect twice. Use a ref guard and
 *    abort in cleanup.
 * 3. "Sentinel is still visible after loading (short pages)." -> The
 *    intersection callback won't fire again (no change). Remount the sentinel
 *    per page (key={page}) so a new observer reports its state — done above.
 * 4. "rootMargin: '200px'?" -> Expands the root box: triggers 200px BEFORE the
 *    element is visible, so data arrives before the user reaches the bottom.
 * 5. "10,000 items — what breaks?" -> DOM size. Add virtualisation.
 * 6. "Accessibility?" -> Provide a 'Load more' button fallback; announce new
 *    content with aria-live; keep the footer reachable.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `useEffect(..., [options])` with an inline options object -> new
 *    observer every render.
 * 2. Forgetting observer.disconnect() -> leaks, callbacks on unmounted nodes.
 * 3. `new IntersectionObserver` without a guard -> crashes in SSR/tests.
 * 4. Using index keys while appending — fine for append-only, wrong if items
 *    can be inserted/removed.
 * 5. Not checking hasMore -> requests past the last page forever.
 * 6. Observing window when the list scrolls inside a container (wrong root).
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, open this question in the gallery and scroll the boxes.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: scroll + rect, no guard</h3>
        <NaiveInfiniteList />
        <p>Scroll fast to the bottom: several requests per page.</p>
      </section>
      <section>
        <h3>Approach 2: infinite list (IO)</h3>
        <InfiniteList />
        <p>Exactly one request per page.</p>
      </section>
      <section>
        <h3>Approach 2: lazy images</h3>
        <div style={{ height: 200, overflow: 'auto', border: '1px solid #ccc' }}>
          {['#fcc', '#cfc', '#ccf', '#ffc', '#cff', '#fcf'].map((c, i) => (
            <LazyImage key={c} src={svg(i + 1, c)} alt={`placeholder ${i + 1}`} />
          ))}
        </div>
      </section>
    </div>
  );
}
