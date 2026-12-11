/**
 * ==========================================================================
 * Machine Coding | Q04: Pagination (page numbers with ellipsis)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a pagination component: Prev, page numbers, Next. With many
 *    pages, show first, last, the current page and `siblings` pages on each
 *    side, and "..." for the gaps. Also slice the data for the current page.
 *
 *    getPageItems(current, totalPages, siblings = 1):
 *      (5, 10)  -> [1, '...', 4, 5, 6, '...', 10]
 *      (1, 10)  -> [1, 2, 3, 4, 5, '...', 10]
 *      (10, 10) -> [1, '...', 6, 7, 8, 9, 10]
 *      (3, 5)   -> [1, 2, 3, 4, 5]          (few pages: show all)
 *    paginate(items, page, pageSize) -> { pageItems, totalPages, page }
 *
 *    Constraints: 1-based pages; Prev disabled on page 1, Next on last;
 *    totalPages = ceil(totalItems / pageSize) (at least 1).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * Client-side (we have all items) or server-side (API takes page)?
 *        * How many siblings? Show first/last always?
 *        * Should the number of buttons stay CONSTANT (so buttons don't jump
 *          under the mouse)? -> this is what good libraries do.
 *        * Page size selector? Sync page with URL (?page=3)?
 *    - COMPONENT / STATE DESIGN:
 *        state = { page, pageSize, totalItems }
 *        DERIVED: totalPages, pageItems (slice), pageButtons (ellipsis array)
 *        actions: goTo(n) (clamped), next(), prev(), setPageSize(n) -> page 1
 *    - Thinking about a solution: simplest = loop 1..total and keep pages
 *      near current + first + last; add '...' when there's a gap. Then the
 *      better version computes the window directly in O(siblings) and keeps
 *      a CONSTANT length.
 *    - Edge cases: totalPages 0/1, current out of range (clamp), gap of
 *      exactly ONE page (show the page, not '...' — "..." hiding one number
 *      is silly), siblings 0, pageSize change while on last page.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>[aria-current="page"]{font-weight:bold;background:#def}</style>
 *    <ul id="pg-list"></ul>
 *    <nav id="pg-nav" aria-label="Pagination"></nav>
 *    <script src="04-pagination.js"></script>
 */

const DOTS = '...';
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (scan every page)
// ==========================================================================
/*
 * Logic: for p = 1..total, keep p if it is first, last, or within
 * `siblings` of current. While pushing, if p jumps by more than 1 from the
 * previous kept page, insert '...' (or the single missing page if the gap
 * is exactly one).
 *
 * Dry run (current 5, total 10, siblings 1):
 *   kept pages: 1, 4, 5, 6, 10
 *   | p  | prev | gap | push            |
 *   | 1  | -    |     | 1               |
 *   | 4  | 1    | 3   | '...', 4        |
 *   | 5  | 4    | 1   | 5               |
 *   | 6  | 5    | 1   | 6               |
 *   | 10 | 6    | 4   | '...', 10       |
 *   -> [1, '...', 4, 5, 6, '...', 10]
 *
 * Limitation: number of buttons CHANGES as you move (page 1 -> 4 items,
 * page 5 -> 7 items) so buttons jump under the cursor; O(total) loop.
 *
 * Time: O(total pages) — 1 million pages = 1 million iterations.
 * Space: O(siblings) output.
 */
function getPageItemsBrute(current, total, siblings = 1) {
  if (total <= 0) return [];
  current = Math.min(Math.max(current, 1), total);
  const out = [];
  let prev = 0;
  for (let p = 1; p <= total; p++) {
    if (p === 1 || p === total || Math.abs(p - current) <= siblings) {
      if (prev && p - prev === 2) out.push(prev + 1);
      else if (prev && p - prev > 2) out.push(DOTS);
      out.push(p);
      prev = p;
    }
  }
  return out;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (direct window, constant length)
// ==========================================================================
/*
 * Idea: the output always has `slots = 2*siblings + 5` entries
 *   (first + last + current + 2*siblings + 2 dots) when total > slots.
 *
 *   left  = max(current - siblings, 1)
 *   right = min(current + siblings, total)
 *   showLeftDots  = left  > 3        (more than one page hidden on the left)
 *   showRightDots = right < total - 2
 *
 *   case A: no left dots, right dots   -> [1 .. 3+2s, '...', total]
 *   case B: left dots, no right dots   -> [1, '...', total-(3+2s)+1 .. total]
 *   case C: both                       -> [1, '...', left..right, '...', total]
 *   (Using >3 / <total-2 means '...' always hides at least 2 pages.)
 *
 * Dry run (total 10, siblings 1 -> slots 7):
 *   | current | left | right | case | result                         |
 *   | 1       | 1    | 2     | A    | 1 2 3 4 5 ... 10               |
 *   | 4       | 3    | 5     | A    | 1 2 3 4 5 ... 10               |
 *   | 5       | 4    | 6     | C    | 1 ... 4 5 6 ... 10             |
 *   | 7       | 6    | 8     | B    | 1 ... 6 7 8 9 10               |
 *   | 10      | 9    | 10    | B    | 1 ... 6 7 8 9 10               |
 *   Always 7 items -> buttons never jump.
 *
 * Time: O(siblings) — independent of total pages. Space: O(siblings).
 * WHY: we only need to know where the window touches the edges, which is
 * simple arithmetic; no need to scan every page.
 */
function getPageItems(current, total, siblings = 1) {
  if (total <= 0) return [];
  current = Math.min(Math.max(current, 1), total);
  const slots = 2 * siblings + 5;
  if (total <= slots) return range(1, total);
  const left = Math.max(current - siblings, 1);
  const right = Math.min(current + siblings, total);
  const showLeftDots = left > 3;
  const showRightDots = right < total - 2;
  const edgeCount = 3 + 2 * siblings;
  if (!showLeftDots && showRightDots) return [...range(1, edgeCount), DOTS, total];
  if (showLeftDots && !showRightDots) return [1, DOTS, ...range(total - edgeCount + 1, total)];
  return [1, DOTS, ...range(left, right), DOTS, total];
}

// Pagination state (pure)
function createPagination({ totalItems, pageSize = 10, page = 1 }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  return { totalItems, pageSize, totalPages, page: Math.min(Math.max(page, 1), totalPages) };
}
const goToPage = (s, p) => createPagination({ ...s, page: p });
const nextPage = (s) => goToPage(s, s.page + 1);
const prevPage = (s) => goToPage(s, s.page - 1);
const setPageSize = (s, size) => createPagination({ ...s, pageSize: size, page: 1 });
function paginate(items, page, pageSize) {
  const s = createPagination({ totalItems: items.length, pageSize, page });
  const start = (s.page - 1) * pageSize;
  return { page: s.page, totalPages: s.totalPages, pageItems: items.slice(start, start + pageSize) };
}

function renderPagination(s, siblings = 1) {
  const btn = (label, page, { disabled = false, current = false, aria = '' } = {}) =>
    `<button type="button" data-page="${page}"${disabled ? ' disabled' : ''}${current ? ' aria-current="page"' : ''}${aria ? ` aria-label="${aria}"` : ''}>${label}</button>`;
  const items = getPageItems(s.page, s.totalPages, siblings).map((it) =>
    it === DOTS ? '<span aria-hidden="true">…</span>' : btn(it, it, { current: it === s.page, aria: `Page ${it}` }));
  return btn('Prev', s.page - 1, { disabled: s.page === 1, aria: 'Previous page' }) + items.join('') +
    btn('Next', s.page + 1, { disabled: s.page === s.totalPages, aria: 'Next page' });
}

function mountPagination(listEl, navEl, data, pageSize = 5) {
  let state = createPagination({ totalItems: data.length, pageSize });
  const paint = () => {
    const { pageItems } = paginate(data, state.page, state.pageSize);
    listEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    pageItems.forEach((text) => { const li = document.createElement('li'); li.textContent = text; frag.appendChild(li); });
    listEl.appendChild(frag);
    navEl.innerHTML = renderPagination(state);
  };
  navEl.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-page]');
    if (!b || b.disabled) return;
    state = goToPage(state, Number(b.dataset.page));
    paint();
  });
  paint();
}

if (typeof document !== 'undefined' && document.getElementById('pg-nav')) {
  const data = Array.from({ length: 123 }, (_, i) => `Row ${i + 1}`);
  mountPagination(document.getElementById('pg-list'), document.getElementById('pg-nav'), data, 5);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Set-based: collect wanted pages in a Set (1, total, current±s), sort,
 *    then insert dots between gaps. Pros: very readable. Cons: variable
 *    length (like brute), O(s log s) sort.
 *
 * B) Cursor-based ("Load more" / Next only) for server APIs: the API
 *    returns nextCursor; no page numbers. Pros: stable with inserts, fast
 *    DB queries (no OFFSET). Cons: can't jump to page 7.
 *
 * C) Infinite scroll (see DOM Q08) instead of pages.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 1 first if nervous (it's
 * easy to get right), then upgrade to Approach 2 and explain "constant
 * length so buttons don't jump". Mention cursor pagination for APIs.
 */
function getPageItemsSet(current, total, siblings = 1) {
  if (total <= 0) return [];
  const pages = new Set([1, total]);
  for (let p = current - siblings; p <= current + siblings; p++) if (p >= 1 && p <= total) pages.add(p);
  const sorted = [...pages].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0) {
      const gap = p - sorted[i - 1];
      if (gap === 2) out.push(p - 1);
      else if (gap > 2) out.push(DOTS);
    }
    out.push(p);
  });
  return out;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS:
 * 1. Server-side pagination -> state holds page; fetch(`/api?page=${p}`);
 *    totalItems comes from the response; cancel stale requests (AbortController).
 * 2. Sync with URL -> read ?page= on load, history.pushState on change,
 *    handle popstate.
 * 3. Page size dropdown -> setPageSize resets to page 1 (or keep the first
 *    visible item: page = floor(firstIndex / newSize) + 1).
 * 4. "Jump to page" input -> goToPage clamps.
 * 5. Keyboard shortcuts (← →) -> prevPage/nextPage.
 * 6. Show "Showing 11–20 of 123" -> start = (page-1)*size+1, end = min(page*size, total).
 *
 * ACCESSIBILITY: wrap in <nav aria-label="Pagination">, aria-current="page"
 * on the current button, disabled Prev/Next, hide "…" from screen readers,
 * labels like "Page 5". Move focus to the list top after changing page.
 * PERFORMANCE: O(siblings) button computation; render only the current
 * slice; for server data prefetch the next page.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Off-by-one in slice: items.slice(page * size, ...) with 1-based pages
 *    skips the first page. Use (page - 1) * size.
 * 2. Math.floor instead of Math.ceil for totalPages (loses the last page).
 * 3. Not clamping page after data shrinks (page 9 of 3).
 * 4. '...' hiding exactly one page -> show the number instead.
 * 5. Variable number of buttons -> buttons move under the mouse.
 * 6. Using the '...' as a clickable button that goes nowhere.
 * 7. totalPages = 0 for empty data -> "page 1 of 0"; keep at least 1.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

check('Brute (5,10)', getPageItemsBrute(5, 10), [1, '...', 4, 5, 6, '...', 10]);
check('Brute (1,10) variable length', getPageItemsBrute(1, 10), [1, 2, '...', 10]);
check('Brute (3,10) gap of one shows page', getPageItemsBrute(3, 10), [1, 2, 3, 4, '...', 10]);
check('Brute (1,1)', getPageItemsBrute(1, 1), [1]);

check('Optimized (5,10)', getPageItems(5, 10), [1, '...', 4, 5, 6, '...', 10]);
check('Optimized (1,10)', getPageItems(1, 10), [1, 2, 3, 4, 5, '...', 10]);
check('Optimized (4,10)', getPageItems(4, 10), [1, 2, 3, 4, 5, '...', 10]);
check('Optimized (7,10)', getPageItems(7, 10), [1, '...', 6, 7, 8, 9, 10]);
check('Optimized (10,10)', getPageItems(10, 10), [1, '...', 6, 7, 8, 9, 10]);
check('Optimized few pages', getPageItems(3, 5), [1, 2, 3, 4, 5]);
check('Optimized siblings 2', getPageItems(50, 100, 2), [1, '...', 48, 49, 50, 51, 52, '...', 100]);
check('Optimized out of range clamps', getPageItems(99, 10), [1, '...', 6, 7, 8, 9, 10]);
check('Optimized total 0', getPageItems(1, 0), []);
{
  let constant = true;
  for (let c = 1; c <= 50; c++) if (getPageItems(c, 50).length !== 7) constant = false;
  check('Optimized: constant length 7 for every page of 50', constant, true);
  let neverSingleDot = true;
  for (let c = 1; c <= 50; c++) {
    const items = getPageItems(c, 50);
    items.forEach((it, i) => { if (it === DOTS && items[i + 1] - items[i - 1] < 3) neverSingleDot = false; });
  }
  check('Optimized: "..." always hides 2+ pages', neverSingleDot, true);
}
check('Set-based (5,10)', getPageItemsSet(5, 10), [1, '...', 4, 5, 6, '...', 10]);
check('Set-based matches brute for all pages of 20', range(1, 20).every((c) =>
  JSON.stringify(getPageItemsSet(c, 20)) === JSON.stringify(getPageItemsBrute(c, 20))), true);

const data = range(1, 23);
check('paginate page 1', paginate(data, 1, 10), { page: 1, totalPages: 3, pageItems: range(1, 10) });
check('paginate last partial page', paginate(data, 3, 10).pageItems, [21, 22, 23]);
check('paginate out of range clamps', paginate(data, 9, 10).page, 3);
check('paginate empty -> 1 page', paginate([], 1, 10), { page: 1, totalPages: 1, pageItems: [] });

let s = createPagination({ totalItems: 23, pageSize: 10 });
s = nextPage(nextPage(nextPage(s)));
check('next clamps at last page', s.page, 3);
s = prevPage(goToPage(s, 1));
check('prev clamps at 1', s.page, 1);
s = setPageSize(goToPage(s, 3), 5);
check('page size change -> page 1, 5 pages', [s.page, s.totalPages], [1, 5]);
const html = renderPagination(createPagination({ totalItems: 100, pageSize: 10, page: 1 }));
check('render: Prev disabled on page 1, aria-current set', [html.includes('aria-label="Previous page"') && /data-page="0" disabled/.test(html), html.includes('aria-current="page"')], [true, true]);
