/**
 * ==========================================================================
 * Machine Coding | Q08: Infinite Scroll (IntersectionObserver + Load more fallback)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Show a feed of posts that loads the next page automatically when the
 *    user scrolls near the bottom.
 *      - API: fetchPosts(cursor) -> { items, nextCursor } (nextCursor null at end).
 *      - Show "Loading…" while fetching, "You're all caught up" at the end,
 *        an error with Retry.
 *      - Never fire two requests for the same page at once.
 *      - If IntersectionObserver is not available, show a "Load more" button.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the hard parts are (1) DETECTING "near the
 *      bottom" efficiently, (2) not loading the same page twice when the
 *      trigger fires repeatedly, and (3) cleaning up observers/listeners.
 *      The modern answer is an IntersectionObserver watching an empty
 *      "sentinel" div after the last item — no scroll math.
 *    - Requirement clarification questions to ask:
 *        * Cursor or page-number API? Do we know when we reached the end?
 *        * Scroll the window or a fixed-height container?
 *        * How early to prefetch (rootMargin)? Thousands of items (virtualize)?
 *        * Restore scroll position on back navigation?
 *    - Component tree:
 *        Feed (items, cursor, status, hasMore)
 *        ├── PostCard × n
 *        ├── <div ref={sentinelRef} />   (observed)
 *        └── status row: Loading / Error+Retry / End / Load more button
 *    - State shape:
 *        items: Post[]; nextCursor: string|number|null
 *        status: 'idle'|'loading'|'error'; hasMore = nextCursor !== null
 *        loadingRef: useRef(false)  <- synchronous lock against double fetch
 *    - Suggested 60–90 min plan:
 *        0–10  clarify API, container vs window
 *        10–25 list + "Load more" button (works everywhere)
 *        25–45 sentinel + IntersectionObserver calling the same loadMore
 *        45–60 lock against duplicate requests, end state, error + retry
 *        60–75 IO fallback, cleanup, StrictMode check
 *        75–90 follow-ups: virtualization, scroll restore, React Query
 *    - Edge cases: first page too short to fill the screen (sentinel visible
 *      immediately -> must keep loading), API returns empty page, fast
 *      scrolling triggers many intersections, unmount mid-request, no IO.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'Infinite Scroll (IntersectionObserver + Load more fallback)',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const TOTAL = 47;
const PAGE = 10;

// Fake cursor API. `cursor` is the start index; nextCursor null at the end.
export const fakeFetchPosts = (cursor = 0, { signal } = {}) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const items = Array.from({ length: Math.min(PAGE, TOTAL - cursor) }, (_, i) => ({
        id: cursor + i + 1,
        title: `Post #${cursor + i + 1}`,
      }));
      const next = cursor + PAGE;
      resolve({ items, nextCursor: next < TOTAL ? next : null });
    }, 400);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

const boxStyle = { height: 260, overflowY: 'auto', border: '1px solid #ccc', padding: 8 };
const hasIO = () => typeof window !== 'undefined' && 'IntersectionObserver' in window;

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (scroll event + math)
// ==========================================================================
/*
 * Logic: onScroll on the container: if scrollTop + clientHeight >=
 * scrollHeight - 50, load the next page.
 *
 * Limits:
 *   - onScroll fires dozens of times per second; each near-bottom event
 *     starts ANOTHER request for the same page (no lock) -> duplicate posts.
 *     (`loading` state doesn't help: it is a stale closure until the next
 *     render, so several events in the same frame all see loading=false.)
 *   - Reading scrollHeight forces layout on every scroll event.
 *   - If the first page doesn't fill the box, there's no scrollbar and no
 *     scroll event -> stuck forever.
 *
 * Dry run: items 1–10 -> scroll to bottom -> 3 scroll events in one frame
 *   -> 3 requests for cursor 10 -> posts 11–20 appended THREE times
 *   (React warns about duplicate keys).
 */
export function NaiveInfiniteScroll() {
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = (from) => {
    setLoading(true);
    fakeFetchPosts(from).then((res) => {
      setItems((prev) => [...prev, ...res.items]);
      setCursor(res.nextCursor);
      setLoading(false);
    });
  };

  useEffect(() => {
    load(0);
  }, []);

  function onScroll(e) {
    const el = e.currentTarget;
    if (!loading && cursor !== null && el.scrollTop + el.clientHeight >= el.scrollHeight - 50) load(cursor);
  }

  return (
    <div style={boxStyle} onScroll={onScroll}>
      {items.map((p, i) => (
        <div key={`${p.id}-${i}`} style={{ padding: '12px 4px', borderBottom: '1px solid #eee' }}>
          {p.title}
        </div>
      ))}
      {loading && <p>Loading…</p>}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — SENTINEL + INTERSECTIONOBSERVER + LOCK + FALLBACK
// ==========================================================================
/*
 * Why it is better: the browser tells us when the sentinel is visible (no
 * scroll math, no layout thrash), a ref lock makes duplicate requests
 * impossible, and the same loadMore powers a "Load more" button.
 *
 * Logic:
 *   1. useInfiniteList(fetcher): items, nextCursor, status, loadMore, retry.
 *      loadMore() returns early if loadingRef.current is true or there's no
 *      more data. A REF, not state: it changes synchronously, so two calls
 *      in the same tick can't both pass the check.
 *   2. Sentinel effect: new IntersectionObserver(cb, { root: containerRef,
 *      rootMargin: '0px 0px 150px 0px' }) observing the sentinel div.
 *      When isIntersecting -> loadMore(). Cleanup disconnects.
 *   3. The effect depends on [hasMore, loadMore, status]. After a page loads,
 *      the observer is re-created; if the sentinel is STILL visible (short
 *      first page) the new observer fires immediately -> loads again until
 *      the box is filled. That fixes the "stuck" edge case for free.
 *   4. No IntersectionObserver (old browser, test env) -> render a
 *      "Load more" button calling the same loadMore.
 *   5. Unmount: abort the in-flight request via a ref'd AbortController.
 *
 * Code explanation:
 *   loadMore is a useCallback reading cursor from a ref so its identity is
 *   stable (the observer isn't torn down on every render).
 *
 * Dry run:
 *   mount -> loadMore(0) [lock on] -> items 1–10, cursor 10 [lock off]
 *   scroll near bottom -> IO fires -> loadMore(10) -> while loading IO fires
 *     again -> lock is on -> ignored -> items 1–20
 *   ... cursor 40 -> items 41–47, nextCursor null -> hasMore=false ->
 *     observer not created, "You're all caught up".
 *   StrictMode: mount effect runs twice; the second call is blocked by the
 *     lock (or the first is aborted by cleanup) -> page 1 loads once.
 *
 * Requests: exactly 1 per page. Renders: 2 per page (loading, success).
 */
export function useInfiniteList(fetcher = fakeFetchPosts) {
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(0);
  const [status, setStatus] = useState('idle');
  const loadingRef = useRef(false);
  const cursorRef = useRef(0);
  const controllerRef = useRef(null);

  const loadMore = useCallback(() => {
    if (loadingRef.current || cursorRef.current === null) return;
    loadingRef.current = true;
    setStatus('loading');
    const controller = new AbortController();
    controllerRef.current = controller;
    fetcher(cursorRef.current, { signal: controller.signal })
      .then((res) => {
        cursorRef.current = res.nextCursor;
        setNextCursor(res.nextCursor);
        setItems((prev) => [...prev, ...res.items]);
        setStatus('idle');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      })
      .finally(() => {
        // Only the CURRENT request may release the lock (an aborted older
        // one settling late must not unlock while a newer one is in flight).
        if (controllerRef.current === controller) loadingRef.current = false;
      });
  }, [fetcher]);

  // Initial page + abort on unmount.
  useEffect(() => {
    loadMore();
    return () => {
      controllerRef.current?.abort();
      loadingRef.current = false;
    };
  }, [loadMore]);

  return { items, status, hasMore: nextCursor !== null, loadMore };
}

export function InfiniteFeed({ fetcher, forceButton = false }) {
  const { items, status, hasMore, loadMore } = useInfiniteList(fetcher);
  const containerRef = useRef(null);
  const sentinelRef = useRef(null);
  const useObserver = !forceButton && hasIO();

  useEffect(() => {
    if (!useObserver || !hasMore || status !== 'idle') return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { root: containerRef.current, rootMargin: '0px 0px 150px 0px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [useObserver, hasMore, status, loadMore]);

  return (
    <div ref={containerRef} style={boxStyle} aria-busy={status === 'loading'}>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {items.map((p) => (
          <li key={p.id} style={{ padding: '12px 4px', borderBottom: '1px solid #eee' }}>
            {p.title}
          </li>
        ))}
      </ul>
      <div ref={sentinelRef} style={{ height: 1 }} />
      {status === 'loading' && <p role="status">Loading…</p>}
      {status === 'error' && (
        <p role="alert">
          Failed to load. <button onClick={loadMore}>Retry</button>
        </p>
      )}
      {!hasMore && <p>You're all caught up ({items.length} posts).</p>}
      {hasMore && status === 'idle' && !useObserver && <button onClick={loadMore}>Load more</button>}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Callback ref for the sentinel: <div ref={useCallback(node => { observer
 *    .disconnect(); if (node) observer.observe(node) }, [...])} />. Handy
 *    when the sentinel is conditionally rendered (e.g. the last item itself
 *    is observed). Same idea, different wiring.
 *
 * B) React Query useInfiniteQuery({ queryKey, queryFn: ({ pageParam }) =>
 *    fetch(pageParam), getNextPageParam: last => last.nextCursor }). Gives
 *    data.pages, fetchNextPage, hasNextPage, isFetchingNextPage — and the
 *    dedupe lock. Pair with an IO sentinel. Production answer.
 *
 * C) Throttled scroll listener (approach 1 + throttle + ref lock). Works
 *    everywhere, but more code and layout reads; IO is preferred.
 *
 * D) Virtualization (react-window / TanStack Virtual) for 10k+ items: only
 *    visible rows are in the DOM. Combine with infinite loading.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Start with the Load more
 * button (2 minutes, always works), then add the observer on top of the
 * same loadMore.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why a ref lock and not `if (loading) return`?" -> State updates are
 *    async; the callback closes over the old `loading`. A ref updates
 *    synchronously.
 * 2. "Infinite scroll vs pagination?" -> Feeds/discovery vs finding a
 *    specific item. Infinite scroll hurts footer access, sharing a position
 *    and accessibility — offer "Load more" or pagination when that matters.
 * 3. "Window scrolling instead of a container?" -> root: null (viewport).
 * 4. "Restore scroll position after navigating back?" -> Cache items +
 *    cursor (context/React Query) and save scrollTop in sessionStorage.
 * 5. "10,000 items get slow." -> Virtualize; memo the row component.
 * 6. "New posts arrive at the top while scrolling?" -> Cursor pagination
 *    avoids duplicates; dedupe by id when merging anyway.
 * 7. "Accessibility?" -> Announce loading with role="status", keep a Load
 *    more button available, don't trap keyboard users before the footer.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not disconnecting the observer -> leaks and duplicate loads.
 * 2. Guarding with state (`loading`) only -> duplicate requests for one page.
 * 3. Observing with the wrong root: a scroll container needs `root:
 *    containerRef.current`, otherwise IO checks the viewport.
 * 4. Recreating loadMore every render and putting it in the effect deps ->
 *    observer torn down/rebuilt each render.
 * 5. Calling `new IntersectionObserver` without a feature check -> crashes in
 *    old browsers / some test environments.
 * 6. Page-number APIs + inserts at the top -> duplicated items; dedupe by id.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: scroll math (scroll fast to the bottom: duplicates)</h3>
        <NaiveInfiniteScroll />
      </section>
      <section>
        <h3>Approach 2: IntersectionObserver sentinel {hasIO() ? '' : '(IO missing: button)'}</h3>
        <InfiniteFeed />
      </section>
      <section>
        <h3>Approach 2: forced "Load more" fallback</h3>
        <InfiniteFeed forceButton />
      </section>
    </div>
  );
}
