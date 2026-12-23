/**
 * ==========================================================================
 * Machine Coding | Q15: Data table (sort, filter, paginate)
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array of users { id, name, email, age, city }, render a table:
 *      - Click a column header to sort asc → desc → (none). Show an arrow.
 *      - A search box filters rows (name, email, city, case-insensitive).
 *      - Paginate: 5 / 10 / 20 rows per page, Prev / Next, "Page 2 of 7",
 *        "Showing 6–10 of 32".
 *    Changing the search or page size resets to page 1.
 *
 *    Example: 32 users, search "pune" → 6 match → "Page 1 of 2". Click "Age"
 *    → youngest Pune user first. Click again → oldest first.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the key insight is that sorted / filtered /
 *      paged rows are DERIVED data. Store only the inputs (rows, query, sort,
 *      page, pageSize) and compute the rest during render:
 *          rows → filter(query) → sort(sortKey, dir) → slice(page)
 *      Storing `filteredRows` in state is the #1 mistake (it goes stale).
 *    - Clarifying questions to ask:
 *        * Client-side or server-side (API returns one page)? How many rows?
 *        * Which columns sortable? Multi-column sort?
 *        * Debounce the search? Highlight matches?
 *        * Should state live in the URL (?q=&sort=&page=) for shareable links?
 *        * Row selection / column visibility?  (usually "if time permits")
 *    - Component tree:
 *        <DataTable columns rows>
 *          <SearchInput />  <PageSizeSelect />
 *          <table> <thead> <SortableHeader /> × columns </thead>
 *                  <tbody> <tr/> × pageRows </tbody> </table>
 *          <Pagination page totalPages onChange />
 *    - State shape: { query, sort: { key, dir } | null, page, pageSize }
 *    - Suggested 60–90 min plan:
 *        0–10   clarify; define `columns` config ({ key, label, sortable })
 *        10–25  render table from config
 *        25–40  search filter + empty state
 *        40–55  sorting (string vs number compare, 3-state toggle)
 *        55–70  pagination + clamp page + reset on query change
 *        70–90  useMemo, aria-sort, debounce, URL sync discussion
 *    - Edge cases: no results ("No users match"), page beyond last page after
 *      filtering (clamp), mixed types in a column, null values (sort last),
 *      sorting must be STABLE and must not mutate the props array.
 */
import { useDeferredValue, useMemo, useState } from 'react';

export const meta = {
  title: 'Data table (sort, filter, paginate)',
  difficulty: 'Advanced',
  importance: 'Frequently Asked',
};

const CITIES = ['Pune', 'Delhi', 'Mumbai', 'Bengaluru', 'Chennai'];
const FIRST = ['Asha', 'Ravi', 'Meera', 'Karan', 'Zoya', 'Vikram', 'Neha', 'Arjun'];
const LAST = ['Shah', 'Iyer', 'Khan', 'Patel'];
export const USERS = Array.from({ length: 32 }, (_, i) => {
  const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 3) % LAST.length]}`;
  return {
    id: i + 1,
    name,
    email: `${name.toLowerCase().replace(' ', '.')}${i}@mail.com`,
    age: 20 + ((i * 7) % 40),
    city: CITIES[(i * 5) % CITIES.length],
  };
});

const COLUMNS = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'email', label: 'Email', sortable: false },
  { key: 'age', label: 'Age', sortable: true, numeric: true },
  { key: 'city', label: 'City', sortable: true },
];

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: inline derive in render, 2-state sort
// ==========================================================================
/*
 * Logic: keep query, sortKey, asc, page in state. Each render: filter, sort,
 * slice. No memoization. Sorting toggles asc/desc only.
 *
 * Code explanation:
 *   filtered → rows.filter(name/email/city includes query)
 *   sorted   → [...filtered].sort(compare)  (copy! .sort mutates)
 *   pageRows → sorted.slice(start, start + PAGE)
 *
 * What's limited:
 *   - Recomputes filter + sort on EVERY render (even unrelated ones) — fine
 *     for 32 rows, noticeable for 50k.
 *   - Page isn't reset when the query changes → "Page 5 of 2" bug, empty
 *     table. (We fixed it inline by resetting in onChange.)
 *   - `a > b ? 1 : -1` compares "100" < "20" for strings; no aria-sort.
 *
 * Dry run: query='', sortKey=null, page=0
 *   type "p" → setQuery('p'), setPage(0) → ONE render (batched) → filter → slice
 *   click "Age" → sortKey=age, asc=true → render → sorted ascending
 *   click "Age" → asc=false → render → descending
 *
 * Time per render: O(n) filter + O(n log n) sort. Renders: 1 per keystroke/click.
 */
export function SimpleTable({ rows = USERS }) {
  const PAGE = 5;
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState(null);
  const [asc, setAsc] = useState(true);
  const [page, setPage] = useState(0);

  const q = query.toLowerCase();
  const filtered = rows.filter((r) => [r.name, r.email, r.city].some((v) => v.toLowerCase().includes(q)));
  const sorted = sortKey
    ? [...filtered].sort((a, b) => (a[sortKey] > b[sortKey] ? 1 : -1) * (asc ? 1 : -1))
    : filtered;
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE));
  const pageRows = sorted.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <div>
      <input aria-label="Search users (simple)" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} placeholder="Search…" />
      <table>
        <thead>
          <tr>
            {['name', 'age', 'city'].map((k) => (
              <th key={k} onClick={() => { setAsc(sortKey === k ? !asc : true); setSortKey(k); }} style={{ cursor: 'pointer' }}>
                {k} {sortKey === k ? (asc ? '▲' : '▼') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pageRows.map((r) => (
            <tr key={r.id}><td>{r.name}</td><td>{r.age}</td><td>{r.city}</td></tr>
          ))}
        </tbody>
      </table>
      <button disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</button>
      <span> {page + 1} / {totalPages} </span>
      <button disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ROBUST: pure pipeline + useMemo, 3-state sort, a11y, clamp
// ==========================================================================
/*
 * What changes and why:
 *   - Pure helpers filterRows / sortRows / paginate — testable without React.
 *   - useMemo per stage with the right deps:
 *       filtered = useMemo(…, [rows, deferredQuery])
 *       sorted   = useMemo(…, [filtered, sort])
 *     Changing the PAGE re-runs neither filter nor sort — only the slice.
 *   - useDeferredValue(query): the input updates immediately; filtering
 *     uses a deferred copy so typing stays responsive with big data.
 *   - compareValues: numbers numerically, strings with localeCompare
 *     (numeric: true, so "item2" < "item10"), null/undefined always last.
 *   - Sort cycles asc → desc → none; Array.prototype.sort is stable (ES2019),
 *     so ties keep their original order.
 *   - Page is CLAMPED during render (safePage) instead of syncing with an
 *     effect — no extra render, never shows an empty page.
 *   - a11y: header is a <button> inside <th aria-sort>, table has a
 *     <caption>, a live region announces "6 results".
 *   - Columns are config → reusable <DataTable columns rows />.
 *
 * Dry run: 32 rows, pageSize 5, page index 6 (last page)
 *   type "pune" → query='pune' → deferred render: filtered=6 rows
 *   totalPages=2, page=6 → safePage = min(6, 1) = 1 → shows rows 6–6, not empty
 *   click Age → sort {age, asc} → sorted memo re-runs, filtered memo does NOT
 *   click Next → page changes → both memos return cached arrays, only slice runs
 *
 * Time: filter O(n), sort O(k log k) only when inputs change; page change O(pageSize).
 */
export function compareValues(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return 1; // nulls last
  if (b == null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

export function filterRows(rows, query, keys) {
  const q = query.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) => keys.some((k) => String(r[k] ?? '').toLowerCase().includes(q)));
}

export function sortRows(rows, sort) {
  if (!sort) return rows;
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = a[sort.key];
    const bv = b[sort.key];
    if (av == null || bv == null) return compareValues(av, bv); // nulls last in BOTH directions
    return compareValues(av, bv) * dir;
  });
}

export function nextSort(sort, key) {
  if (!sort || sort.key !== key) return { key, dir: 'asc' };
  if (sort.dir === 'asc') return { key, dir: 'desc' };
  return null; // third click clears
}

// Module-level constant: a default `= ['name', ...]` in the props would be a
// NEW array every render and silently break the useMemo below.
const SEARCH_KEYS = ['name', 'email', 'city'];

export function DataTable({ rows = USERS, columns = COLUMNS, caption = 'Users', searchKeys = SEARCH_KEYS }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(5);
  const deferredQuery = useDeferredValue(query);

  const filtered = useMemo(() => filterRows(rows, deferredQuery, searchKeys), [rows, deferredQuery, searchKeys]);
  const sorted = useMemo(() => sortRows(filtered, sort), [filtered, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages - 1); // derived clamp, no effect
  const start = safePage * pageSize;
  const pageRows = sorted.slice(start, start + pageSize);

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <input
          type="search"
          aria-label="Search users"
          placeholder="Search name, email, city"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0); }}
        />
        <label>
          Rows{' '}
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}>
            {[5, 10, 20].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      <p role="status" aria-live="polite" style={{ fontSize: 12, margin: 0 }}>
        {sorted.length === 0 ? 'No users match' : `Showing ${start + 1}–${start + pageRows.length} of ${sorted.length}`}
      </p>
      <table style={{ borderCollapse: 'collapse', width: '100%', opacity: query !== deferredQuery ? 0.6 : 1 }}>
        <caption style={{ textAlign: 'left' }}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : c.sortable ? 'none' : undefined}
                  style={{ textAlign: c.numeric ? 'right' : 'left', borderBottom: '1px solid #ccc' }}
                >
                  {c.sortable ? (
                    <button onClick={() => { setSort((s) => nextSort(s, c.key)); setPage(0); }} style={{ all: 'unset', cursor: 'pointer', fontWeight: 700 }}>
                      {c.label} {active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {pageRows.map((r) => (
            <tr key={r.id}>
              {columns.map((c) => (
                <td key={c.key} style={{ textAlign: c.numeric ? 'right' : 'left', fontSize: 13 }}>{r[c.key]}</td>
              ))}
            </tr>
          ))}
          {pageRows.length === 0 && (
            <tr><td colSpan={columns.length} style={{ textAlign: 'center' }}>No results</td></tr>
          )}
        </tbody>
      </table>
      <nav aria-label="Pagination" style={{ marginTop: 8 }}>
        <button onClick={() => setPage(0)} disabled={safePage === 0} aria-label="First page">«</button>
        <button onClick={() => setPage(safePage - 1)} disabled={safePage === 0}>Prev</button>
        <span> Page {safePage + 1} of {totalPages} </span>
        <button onClick={() => setPage(safePage + 1)} disabled={safePage >= totalPages - 1}>Next</button>
        <button onClick={() => setPage(totalPages - 1)} disabled={safePage >= totalPages - 1} aria-label="Last page">»</button>
      </nav>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Server-side: send { q, sort, dir, page, pageSize } to the API, get one
 *    page + total. Required for big data. Needs debounce + AbortController
 *    (or React Query with the params in the queryKey + placeholderData to
 *    keep the old page while loading).
 *
 * B) State in the URL (useSearchParams): shareable, survives reload, Back
 *    button undoes a sort. Parse + validate params; the URL is the store.
 *
 * C) useReducer with actions SEARCH / SORT / SET_PAGE / SET_PAGE_SIZE: the
 *    "reset page to 0" rule lives in one place (the reducer) instead of in
 *    every handler.
 *
 * D) Headless library: TanStack Table (getSortedRowModel, getFilteredRowModel,
 *    getPaginationRowModel). Same pipeline idea. Mention, don't use.
 *
 * E) Virtualization (react-window) instead of pagination for "infinite" tables.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 2's pipeline (filter →
 * sort → slice, derived, memoized). Say "for 1M rows I'd move this to the
 * server (A) and keep the params in the URL (B)."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why not store filtered rows in state?" → Two sources of truth; when
 *    rows change (new data), the copy is stale. Derive during render.
 * 2. "Is useMemo needed?" → Not for 32 rows. It matters when sort is costly
 *    AND the component re-renders for other reasons (page change, parent).
 * 3. "Multi-column sort." → sort becomes an array [{key, dir}]; the
 *    comparator loops keys until one is non-zero. Shift+click adds a key.
 * 4. "Debounce the search." → useDebounce(query, 300) for server search;
 *    useDeferredValue for client-side (no fixed delay, interruptible).
 *    See ../claudai for the plain-JS debounce.
 * 5. "Row selection with select-all." → Set of ids in state; select-all
 *    applies to filtered rows (ask: page or all?). Keep ids, not indexes.
 * 6. "Why stable sort matters?" → Sort by city, then by name: with a stable
 *    sort, rows with equal city keep their previous (name) order.
 * 7. "Page number after deleting the last row on the last page?" → The clamp
 *    (safePage) handles it automatically.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating props: `rows.sort(...)` sorts the parent's array in place.
 * 2. Comparator returning a boolean: `.sort((a, b) => a.age > b.age)` —
 *    must return negative/zero/positive.
 * 3. Paginating BEFORE filtering/sorting → you sort only the visible page.
 * 4. Not resetting page on search → empty table, "Page 4 of 1".
 * 5. Syncing derived state with useEffect:
 *      useEffect(() => setFiltered(rows.filter(...)), [rows, q]); // extra render, flicker
 * 6. key={index} on rows → after sorting, React reuses DOM rows for different
 *    users (breaks inputs/selection inside rows). Use r.id.
 * 7. A clickable <th> without a button: not focusable, no keyboard sort.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 24 }}>
      <section>
        <h3>Approach 1: inline derive</h3>
        <SimpleTable />
      </section>
      <section>
        <h3>Approach 2: memoized pipeline + aria-sort</h3>
        <DataTable />
      </section>
    </div>
  );
}
