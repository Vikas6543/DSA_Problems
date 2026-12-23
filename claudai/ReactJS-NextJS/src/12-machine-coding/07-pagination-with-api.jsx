/**
 * ==========================================================================
 * Machine Coding | Q07: Pagination with API (server-side, ellipsis, loading)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Show a list of users from an API that returns ONE page at a time:
 *      GET /users?page=3&limit=10 -> { items: [...], total: 95 }
 *      - Prev / Next buttons (disabled at the ends).
 *      - Page numbers with ellipsis: 1 … 4 5 [6] 7 8 … 10
 *      - Loading indicator while a page loads; keep the old rows visible
 *        (dimmed) instead of flashing an empty table. Error + retry.
 *      - Page size selector (10 / 20) that resets to page 1.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "server-side" means you do NOT have all
 *      the data. The only state you own is `page` (and `pageSize`); the rows
 *      come from the server for that page. totalPages = ceil(total / limit).
 *      The page-number-with-ellipsis function is a pure function — write it
 *      separately and dry-run it on paper.
 *    - Requirement clarification questions to ask:
 *        * Does the API return `total`, or only `hasNext` (cursor based)?
 *        * How many sibling pages around the current one? Always show first/last?
 *        * Should the page live in the URL (?page=3) so refresh/back works?
 *        * Prefetch the next page?
 *    - Component tree:
 *        UsersPage (page, pageSize, data, status)
 *        ├── PageSizeSelect
 *        ├── UserTable (rows, dimmed while loading)
 *        └── Pagination (page, totalPages, onPageChange)  <- reusable, stateless
 *    - State shape:
 *        page: number (1-based), pageSize: number
 *        data: { items, total } | null, status: 'loading'|'success'|'error'
 *        derived: totalPages, pageItems = getPageItems(page, totalPages)
 *    - Suggested 60–90 min plan:
 *        0–10  clarify API shape, 1-based pages
 *        10–25 fetch page in an effect, render table, prev/next
 *        25–45 getPageItems with ellipsis (+ dry run)
 *        45–60 loading/keep previous rows, error + retry, race safety
 *        60–75 page size, a11y (nav, aria-current), clamp page
 *        75–90 follow-ups: URL sync, prefetch, cache
 *    - Edge cases: total=0 (no pagination, "No users"), 1 page, page beyond
 *      totalPages after page size changes or data deletion (clamp), fast
 *      clicking (only the last page's response may render).
 */
import { useEffect, useState } from 'react';

export const meta = {
  title: 'Pagination with API (server-side, ellipsis, loading)',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const ALL_USERS = Array.from({ length: 95 }, (_, i) => ({ id: i + 1, name: `User ${i + 1}` }));

// Fake server: returns only the requested slice + total. Honours abort.
export const fakeFetchUsers = ({ page, limit }, { signal } = {}) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const start = (page - 1) * limit;
      resolve({ items: ALL_USERS.slice(start, start + limit), total: ALL_USERS.length });
    }, 250 + Math.random() * 300);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (under time pressure)
// ==========================================================================
/*
 * Logic: page state; effect fetches on page change; Prev/Next + a button
 * for EVERY page.
 *
 * Limits:
 *   - With 1,000 pages you render 1,000 buttons (no ellipsis).
 *   - Clicking 2 then 3 quickly: if page 2's response arrives last, page 3's
 *     button is active but page 2's rows are shown (race).
 *   - setData(null) while loading -> the table collapses and flashes.
 *   - No error handling.
 *
 * Dry run: page=1 -> effect fetch(1) -> data -> click Next -> page=2 ->
 *   render with data=null ("Loading…") -> fetch(2) -> data -> render rows 11–20
 */
export function NaivePagination({ limit = 10 }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  useEffect(() => {
    setData(null);
    fakeFetchUsers({ page, limit }).then(setData);
  }, [page, limit]);

  const totalPages = data ? Math.ceil(data.total / limit) : 0;
  return (
    <div>
      {data ? (
        <ul>
          {data.items.map((u) => (
            <li key={u.id}>{u.name}</li>
          ))}
        </ul>
      ) : (
        <p>Loading…</p>
      )}
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>
        Prev
      </button>
      {Array.from({ length: totalPages }, (_, i) => (
        <button key={i} onClick={() => setPage(i + 1)} style={{ fontWeight: page === i + 1 ? 700 : 400 }}>
          {i + 1}
        </button>
      ))}
      <button disabled={page === totalPages} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ELLIPSIS, RACE-SAFE, KEEP PREVIOUS DATA, REUSABLE <Pagination>
// ==========================================================================
/*
 * Why it is better: constant number of buttons, correct rows always, no
 * flashing, errors handled, and Pagination is a dumb reusable component.
 *
 * getPageItems(current, total, siblings = 1):
 *   Always show first, last, current, and `siblings` on each side.
 *   Fill gaps of 2+ pages with 'ellipsis'; a gap of exactly 1 page shows
 *   that page (showing "…" instead of one number is silly).
 *     total ≤ 7               -> [1..total]
 *     (6, 10)  -> [1, '…', 5, 6, 7, '…', 10]
 *     (2, 10)  -> [1, 2, 3, 4, 5, '…', 10]     (left side has no gap)
 *     (9, 10)  -> [1, '…', 6, 7, 8, 9, 10]
 *   Trick: keep the item count CONSTANT (2*siblings + 5) so the buttons
 *   don't jump around as you click.
 *
 * Data fetching:
 *   - Effect on [page, pageSize, reloadKey]: AbortController; cleanup aborts
 *     the previous page's request -> latest click wins.
 *   - Keep the previous `data` while loading; dim the table (opacity) and
 *     set aria-busy. Status drives the UI.
 *   - Clamp: if total shrinks so page > totalPages, jump to totalPages.
 *
 * Accessibility: <nav aria-label="Pagination">, current page button has
 * aria-current="page", ellipsis is aria-hidden text, Prev/Next have labels.
 *
 * Dry run (95 users, limit 10 -> 10 pages):
 *   page=1  -> [1,2,3,4,5,…,10]
 *   click 5 -> page=5 -> status=loading (old rows dimmed) -> fetch(5)
 *   click 6 quickly -> cleanup aborts fetch(5) -> fetch(6) -> rows 51–60
 *              items [1,…,5,6,7,…,10]
 *   change size to 20 -> page=1, totalPages=5 -> [1,2,3,4,5]
 *
 * Complexity: getPageItems O(siblings). 1 request per page change (aborted
 * ones are cancelled). Renders: 2 per page change (loading, success).
 */
export function getPageItems(current, total, siblings = 1) {
  const totalSlots = siblings * 2 + 5; // first, last, current, 2 ellipses
  if (total <= totalSlots) return Array.from({ length: total }, (_, i) => i + 1);

  const left = Math.max(current - siblings, 1);
  const right = Math.min(current + siblings, total);
  const showLeftDots = left > 3;
  const showRightDots = right < total - 2;
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  if (!showLeftDots && showRightDots) {
    return [...range(1, 3 + siblings * 2), 'ellipsis-right', total];
  }
  if (showLeftDots && !showRightDots) {
    return [1, 'ellipsis-left', ...range(total - (2 + siblings * 2), total)];
  }
  return [1, 'ellipsis-left', ...range(left, right), 'ellipsis-right', total];
}

export function Pagination({ page, totalPages, onPageChange, siblings = 1 }) {
  if (totalPages <= 1) return null;
  const btn = { minWidth: 32, margin: 2 };
  return (
    <nav aria-label="Pagination">
      <button style={btn} aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        ‹ Prev
      </button>
      {getPageItems(page, totalPages, siblings).map((item) =>
        typeof item === 'string' ? (
          <span key={item} aria-hidden="true" style={{ padding: '0 6px' }}>
            …
          </span>
        ) : (
          <button
            key={item}
            style={{ ...btn, fontWeight: item === page ? 700 : 400, background: item === page ? '#dbe8ff' : undefined }}
            aria-label={`Page ${item}`}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onPageChange(item)}
          >
            {item}
          </button>
        ),
      )}
      <button
        style={btn}
        aria-label="Next page"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Next ›
      </button>
    </nav>
  );
}

export function UsersPage({ fetcher = fakeFetchUsers }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    fetcher({ page, limit: pageSize }, { signal: controller.signal })
      .then((res) => {
        setData(res);
        setStatus('success');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [page, pageSize, reloadKey, fetcher]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  // Clamp during render (adjusting state from props/data, no extra effect).
  if (data && page > totalPages) setPage(totalPages);

  return (
    <div>
      <label>
        Page size{' '}
        <select
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setPage(1);
          }}
        >
          <option value={10}>10</option>
          <option value={20}>20</option>
        </select>
      </label>
      {status === 'error' && (
        <p role="alert">
          Failed to load. <button onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
        </p>
      )}
      {!data && status === 'loading' && <p>Loading…</p>}
      {data && data.total === 0 && <p>No users.</p>}
      {data && (
        <ul aria-busy={status === 'loading'} style={{ opacity: status === 'loading' ? 0.5 : 1, minHeight: 200 }}>
          {data.items.map((u) => (
            <li key={u.id}>{u.name}</li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      {data && (
        <p style={{ fontSize: 12 }}>
          Page {page} of {totalPages} · {data.total} users {status === 'loading' && '· loading…'}
        </p>
      )}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) React Query: useQuery({ queryKey: ['users', page, size], queryFn,
 *    placeholderData: keepPreviousData }) + queryClient.prefetchQuery for
 *    page + 1. Caching (going back to page 2 is instant), abort, retries and
 *    isPlaceholderData come for free. Production answer.
 *
 * B) Page in the URL (?page=3) with useSearchParams instead of useState.
 *    + Shareable links, back button works, refresh keeps the page.
 *    - Must validate/clamp the param (?page=abc, ?page=-1).
 *
 * C) Cursor-based pagination (API returns nextCursor, no total): you can
 *    only show Prev/Next (keep a stack of cursors for Prev). Better for
 *    feeds that change often (offset pages skip/duplicate items when rows
 *    are inserted). See 08-infinite-scroll.
 *
 * D) Client-side pagination: fetch everything once, slice locally. Fine for
 *    < a few thousand rows; not "server-side".
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Mention React Query +
 * keepPreviousData + prefetch, and URL sync as the next step.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Cache visited pages." -> useRef(new Map()) keyed by `${page}-${size}`;
 *    read before fetching. Or React Query.
 * 2. "Prefetch the next page." -> After success, call fetcher(page+1) and put
 *    it in the cache; Next becomes instant.
 * 3. "Offset vs cursor pagination?" -> Offset: random access, page numbers,
 *    but slow for big offsets and unstable when data changes. Cursor: stable
 *    and fast, but no "jump to page 7".
 * 4. "Sync with the URL." -> useSearchParams; derive page from it; clamp.
 * 5. "Scroll to the top of the list on page change." -> listRef.scrollIntoView()
 *    in an effect on page (or move focus to the list heading for a11y).
 * 6. "Jump to page input." -> Number input, validate 1..totalPages on submit.
 * 7. "Why keep the old data while loading?" -> No layout shift / flash; the
 *    user sees something; dimming + aria-busy signals loading.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Off-by-one between 0-based and 1-based pages: slice((page-1)*limit, page*limit).
 * 2. No abort/ignore -> fast clicks show the wrong page's rows.
 * 3. Forgetting to reset page to 1 when page size or filters change.
 * 4. Next not disabled on the last page -> requests for empty pages.
 * 5. Ellipsis items keyed by index or both rendered as '…' with the same key.
 * 6. Storing totalPages in state (derived from total and pageSize).
 * 7. Using `Math.floor` for totalPages: 95/10 -> 9 pages, last 5 users lost.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (every page button, flashes, racy)</h3>
        <NaivePagination />
      </section>
      <section>
        <h3>Approach 2: ellipsis + keep previous data + abort</h3>
        <UsersPage />
        <p style={{ fontSize: 12 }}>getPageItems(6, 10) = {JSON.stringify(getPageItems(6, 10))}</p>
      </section>
    </div>
  );
}
