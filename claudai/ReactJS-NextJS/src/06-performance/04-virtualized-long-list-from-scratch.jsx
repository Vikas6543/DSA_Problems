/**
 * ==========================================================================
 * Performance | Q04: Virtualize a 10,000-row list from scratch (windowing)
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Render a scrollable list of 10,000 rows (fixed row height 30px) inside a
 *    300px-tall container. The naive version mounts 10,000 DOM nodes: slow
 *    first render, heavy memory, janky scroll. Build a virtualized list that
 *    renders only the rows in view (+ a few extra), while the scrollbar still
 *    behaves as if all 10,000 rows were there.
 *
 *    Example: scrollTop = 3000, rowHeight = 30, height = 300, overscan = 3
 *      first visible = floor(3000 / 30) = 100, last visible = floor(3300 / 30) = 110
 *      rendered rows = 97 ... 113 with overscan (17 DOM rows instead of 10,000)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the browser only shows ~10 rows at a time.
 *      Rendering the rest is wasted work. Windowing = compute which indices
 *      are visible from scrollTop, render only those, and position them where
 *      they would be in the full list.
 *    - Ask the interviewer: fixed or variable row height? Horizontal too?
 *      Is keyboard navigation / find-in-page (Ctrl+F) required? (Virtualized
 *      rows that aren't in the DOM can't be found by Ctrl+F.) Can I use a library?
 *    - Expected output: a scroll container, a tall "spacer" giving the real
 *      scroll height (n * rowHeight), absolutely positioned visible rows.
 *    - Solution path:
 *        outer  div: height H, overflow:auto, onScroll -> setScrollTop
 *        inner  div: height n*rowHeight, position:relative   (fake full height)
 *        rows      : position:absolute, top = index*rowHeight
 *        start = max(0, floor(scrollTop/rowHeight) - overscan)
 *        end   = min(n-1, floor((scrollTop+H)/rowHeight) + overscan)
 *    - Edge cases: empty list, n smaller than the viewport, scrollTop beyond
 *      the end after the list shrinks, stable keys (use item id, not slot),
 *      fast scrolling (overscan hides blank flashes).
 */
import { memo, useCallback, useMemo, useState } from 'react';

export const meta = {
  title: 'Virtualize a 10,000-row list from scratch (windowing)',
  difficulty: 'Advanced',
  importance: 'Frequently Asked',
};

const ROW_HEIGHT = 30;
const VIEWPORT = 300;
const makeItems = (n) => Array.from({ length: n }, (_, i) => ({ id: i, label: `Row #${i + 1}` }));

const rowStyle = { height: ROW_HEIGHT, lineHeight: `${ROW_HEIGHT}px`, padding: '0 8px', borderBottom: '1px solid #eee', boxSizing: 'border-box' };

// ==========================================================================
// 2. APPROACH 1 — NAIVE: render all 10,000 rows
// ==========================================================================
/*
 * Logic: items.map(item => <div>...</div>) inside a scrolling div.
 *
 * What's wrong:
 *   - 10,000 components rendered and 10,000+ DOM nodes created on mount
 *     (often 100s of ms, worse with complex rows). Any parent re-render
 *     re-renders all of them (unless memo'd).
 *   - Memory grows with n; layout/style recalculation covers all nodes.
 *   - It's correct, and fine for ~100-500 simple rows. It doesn't scale.
 *
 * Dry run: mount -> 10,000 renders -> 10,000 DOM rows. Scroll -> no React work
 * (browser scrolls), but the initial cost and memory are the problem.
 *
 * Time: O(n) per render. DOM nodes: O(n).
 * The demo mounts it only on click so the page (and tests) stay fast.
 */
export function NaiveList({ items }) {
  return (
    <div style={{ height: VIEWPORT, overflowY: 'auto', border: '1px solid #ccc' }} data-testid="naive-list">
      {items.map((item) => (
        <div key={item.id} style={rowStyle}>
          {item.label}
        </div>
      ))}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED: windowing with fixed row height + overscan
// ==========================================================================
/*
 * Code explanation:
 *   useVirtualList({ count, rowHeight, height, overscan })
 *     - keeps scrollTop in state (updated by onScroll)
 *     - computes [start, end] in O(1) with division (fixed height!)
 *     - returns totalHeight, the list of visible indices, and onScroll
 *   VirtualList
 *     - outer div: fixed height, overflow auto, onScroll
 *     - inner div: height = count * rowHeight -> real scrollbar size
 *     - each visible row: position absolute, top = index * rowHeight,
 *       key = item.id (stable identity as rows enter/leave)
 *   overscan: render a few rows above/below the viewport so fast scrolling
 *     doesn't show blank space before React catches up.
 *   memo(Row): when scrolling by one row, rows that stay in the window keep
 *     the same props -> skip re-render; only entering rows render.
 *
 * Dry run (H=300, rowHeight=30, overscan=3, n=10,000):
 *   render 1: scrollTop=0    -> start=0,  end=min(9999, 10+3)=13   -> 14 rows
 *   scroll to 3000           -> start=97, end=110+3=113            -> 17 rows
 *   scroll to bottom (299700)-> start=9987, end=9999               -> 13 rows
 *   (+1 because end uses floor((top+H)/rowHeight): the partially visible row)
 *
 * Time: O(visible + overscan) per scroll event. DOM nodes: ~15-20 always.
 * Renders: one VirtualList render per scroll event (could be throttled with
 * requestAnimationFrame, but React 18+ batching keeps it cheap).
 */
export function useVirtualList({ count, rowHeight, height, overscan = 3 }) {
  const [scrollTop, setScrollTop] = useState(0);
  const onScroll = useCallback((e) => setScrollTop(e.currentTarget.scrollTop), []);

  const totalHeight = count * rowHeight;
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(count - 1, Math.floor((scrollTop + height) / rowHeight) + overscan);

  const indexes = [];
  for (let i = start; i <= end; i++) indexes.push(i);
  return { totalHeight, indexes, onScroll, start, end };
}

const Row = memo(function Row({ item, top }) {
  return (
    <div style={{ ...rowStyle, position: 'absolute', top, left: 0, right: 0 }} role="listitem">
      {item.label}
    </div>
  );
});

export function VirtualList({ items, rowHeight = ROW_HEIGHT, height = VIEWPORT, overscan = 3 }) {
  const { totalHeight, indexes, onScroll, start, end } = useVirtualList({
    count: items.length,
    rowHeight,
    height,
    overscan,
  });
  return (
    <div>
      <p style={{ margin: '4px 0' }}>
        Rendering rows {items.length ? `${start}–${end}` : 'none'} ({indexes.length} DOM rows of {items.length})
      </p>
      <div
        onScroll={onScroll}
        style={{ height, overflowY: 'auto', position: 'relative', border: '1px solid #ccc' }}
        role="list"
        aria-label="virtualized list"
        tabIndex={0}
      >
        <div style={{ height: totalHeight, position: 'relative' }}>
          {indexes.map((i) => (
            <Row key={items[i].id} item={items[i]} top={i * rowHeight} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Libraries (what you'd use in production):
 *    - react-window: tiny, fixed/variable size lists and grids. The classic
 *      API is <FixedSizeList height itemCount itemSize>{Row}</FixedSizeList>;
 *      v2 renamed it to <List rowComponent rowCount rowHeight> — check the
 *      version you're on.
 *    - @tanstack/react-virtual: headless hook (useVirtualizer), measures
 *      dynamic heights, works for lists/grids/horizontal.
 *    - react-virtuoso: variable heights, grouping, chat-style reverse lists.
 *
 * B) Variable row heights (follow-up): keep an array of measured heights
 *    and prefix-sum offsets; find `start` with BINARY SEARCH over offsets
 *    (O(log n)) instead of division; measure rows with ResizeObserver and
 *    update the cache; estimate unmeasured rows.
 *
 * C) No virtualization:
 *    - Pagination or "Load more" — simpler, SEO/Ctrl+F friendly.
 *    - CSS `content-visibility: auto` + `contain-intrinsic-size` — the browser
 *      skips layout/paint of off-screen rows, but React still renders all of them.
 *    - Infinite scroll with IntersectionObserver (still grows the DOM).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 2 (the math is the
 * point), then say "in production I'd use react-window or TanStack Virtual,
 * especially for variable heights".
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why position:absolute instead of a top spacer div?" -> Both work. The
 *    alternative: paddingTop = start*rowHeight, then the rows in normal flow.
 *    Absolute positioning avoids layout shifts when rows enter/leave.
 * 2. "How to scroll to row 5000?" -> containerRef.current.scrollTop = 5000 * rowHeight.
 * 3. "Scroll events fire a lot — is setState per event OK?" -> Usually; you
 *    can wrap in requestAnimationFrame or only setState when `start` changes.
 * 4. "Accessibility?" -> role="list"/"listitem", aria-setsize / aria-posinset
 *    on rows (screen readers don't see unmounted rows), keyboard focus
 *    management, Ctrl+F limitation.
 * 5. "Rows have inputs — what happens when they scroll out?" -> They unmount
 *    and lose local state. Keep that state in the parent keyed by item id.
 * 6. "Why overscan?" -> Scroll is painted by the browser before React renders
 *    the new window; extra rows prevent blank gaps during fast scrolling.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting the full-height inner div -> scrollbar is tiny/wrong.
 * 2. key={index - start} (slot index) -> React reuses the wrong rows; use item id.
 * 3. Off-by-one at the end: not clamping `end` to count-1 -> items[i] undefined.
 * 4. Reading scrollTop from a ref during render without state -> no re-render
 *    on scroll.
 * 5. Variable-height content in a fixed-height virtualizer -> overlapping rows.
 * 6. Putting the scroll listener on window while the list scrolls inside a div.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, open the gallery, mount the naive list, scroll both.
export default function Demo() {
  const items = useMemo(() => makeItems(10000), []);
  const [showNaive, setShowNaive] = useState(false);
  const [mountMs, setMountMs] = useState(null);

  function mountNaive() {
    const t0 = performance.now();
    setShowNaive(true);
    // measure after the browser paints the commit
    requestAnimationFrame(() => setMountMs(Math.round(performance.now() - t0)));
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: render all 10,000</h3>
        {showNaive ? (
          <>
            <p>10,000 DOM rows{mountMs != null ? `, mount ≈ ${mountMs}ms` : ''}</p>
            <NaiveList items={items} />
          </>
        ) : (
          <button onClick={mountNaive}>Mount naive list (10,000 DOM rows)</button>
        )}
      </section>
      <section>
        <h3>Approach 2: windowing (fixed height + overscan)</h3>
        <VirtualList items={items} />
      </section>
    </div>
  );
}
