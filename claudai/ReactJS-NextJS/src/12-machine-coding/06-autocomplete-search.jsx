/**
 * ==========================================================================
 * Machine Coding | Q06: Autocomplete Search (debounce, cache, race-safe, keyboard)
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a search box that suggests results from an API as the user types.
 *      - Debounce: call the API only after the user pauses (~300 ms).
 *      - Cache: typing "rea", deleting, typing "rea" again must not refetch.
 *      - Latest request wins: a slow old response must never overwrite a
 *        newer one ("re" resolving after "react").
 *      - Keyboard: ArrowDown/ArrowUp move the highlight, Enter selects,
 *        Escape closes. Mouse click selects too.
 *      - Highlight the matching part of each suggestion in bold.
 *      - Show loading, "no results" and error states.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is 4 small problems glued together —
 *      debounce (timing), cache (Map), race condition (abort / ignore
 *      stale), and the combobox a11y pattern. Name them out loud at the start;
 *      interviewers love hearing the word "race condition" before they ask.
 *      (Plain-JS debounce is in ../claudai; here we care about React timing.)
 *    - Requirement clarification questions to ask:
 *        * Minimum characters before searching? Debounce delay?
 *        * Max suggestions shown? Should the cache expire?
 *        * What happens on Enter with nothing highlighted (search page)?
 *        * Case-insensitive match? Highlight all occurrences or the first?
 *    - Component tree:
 *        Autocomplete (query, results, status, activeIndex, open)
 *        ├── <input role="combobox" aria-expanded aria-controls aria-activedescendant>
 *        └── <ul role="listbox">
 *            └── <li role="option" aria-selected> × n  (with <Highlight/>)
 *    - State shape:
 *        query: string             (what the input shows, updates every key)
 *        debouncedQuery: string    (what we actually fetch)
 *        results: string[]; status: 'idle'|'loading'|'success'|'error'
 *        activeIndex: number (-1 = none); open: boolean
 *        cache: useRef(new Map())  (not state: changing it shouldn't render)
 *    - Suggested 60–90 min plan:
 *        0–10  clarify, name the 4 sub-problems
 *        10–25 input + fetch on change + list (working, racy)
 *        25–40 debounce + AbortController / ignore flag
 *        40–50 cache
 *        50–70 keyboard + ARIA combobox + highlight
 *        70–90 loading/empty/error, follow-ups
 *    - Edge cases: empty/whitespace query (clear results, no request),
 *      regex special chars in the query ("c++" in highlight), result list
 *      shrinking while activeIndex points past the end, API error, selecting
 *      a result must not trigger a new search for that text.
 */
import { useEffect, useId, useRef, useState } from 'react';

export const meta = {
  title: 'Autocomplete Search (debounce, cache, race-safe, keyboard)',
  difficulty: 'Advanced',
  importance: 'Frequently Asked',
};

const ITEMS = [
  'React', 'React Router', 'React Query', 'Redux', 'Redux Toolkit', 'Recoil', 'Remix', 'Relay',
  'Next.js', 'Nuxt', 'Node.js', 'NestJS', 'Angular', 'Astro', 'Svelte', 'SolidJS', 'Vue',
  'Vite', 'Vitest', 'Webpack', 'TypeScript', 'Tailwind CSS', 'Zustand', 'Jotai', 'C++',
];

// Fake API: random latency so responses can arrive OUT OF ORDER. Honours abort.
export const fakeFetch = (q, { signal } = {}) =>
  new Promise((resolve, reject) => {
    const delay = 150 + Math.floor(Math.random() * 450);
    const timer = setTimeout(() => {
      if (q.toLowerCase() === 'error') return reject(new Error('Server error'));
      const lower = q.toLowerCase();
      resolve(ITEMS.filter((item) => item.toLowerCase().includes(lower)).slice(0, 8));
    }, delay);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (under time pressure)
// ==========================================================================
/*
 * Logic: onChange -> set query -> fetch -> set results. No debounce, no
 * cache, no stale check.
 *
 * What goes wrong (type "react" quickly in the demo):
 *   - 5 requests for 5 keystrokes (see the counter).
 *   - RACE: request "r" may resolve AFTER "react" (random delay) and replace
 *     the correct list with results for "r".
 *   - setState after unmount if a request is still in flight.
 *   - No keyboard, no ARIA.
 *
 * Dry run: type r,e -> fetch("r") 500ms, fetch("re") 200ms
 *   t=200 results=re-list ✔   t=500 results=r-list ✘ (stale wins)
 */
export function NaiveAutocomplete() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [requests, setRequests] = useState(0);

  function handleChange(e) {
    const q = e.target.value;
    setQuery(q);
    if (!q.trim()) return setResults([]);
    setRequests((n) => n + 1);
    fakeFetch(q).then(setResults).catch(() => {});
  }

  return (
    <div>
      <input aria-label="Naive search" value={query} onChange={handleChange} placeholder="Type fast: react" />
      <p style={{ fontSize: 12 }}>Requests sent: {requests}</p>
      <ul>
        {results.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — DEBOUNCE + CACHE + LATEST-WINS + COMBOBOX A11Y
// ==========================================================================
/*
 * Why it is better: one request per pause, zero requests for repeated
 * queries, stale responses are cancelled, and it is fully keyboard usable.
 *
 * Logic:
 *   1. useDebouncedValue(query, 300): an effect sets a timer; cleanup clears
 *      it. Each keystroke re-runs the effect -> previous timer cancelled.
 *   2. Effect on debouncedQuery:
 *        - empty -> clear results, no request.
 *        - in cache -> use it synchronously, no request.
 *        - else: new AbortController; fetch; on success store in cache and
 *          set results. Cleanup aborts -> when debouncedQuery changes, the
 *          old request is cancelled, so it can't overwrite the new one.
 *          (Even if an API ignores abort, the cleanup sets `ignore = true`.)
 *   3. Keyboard on the input: ArrowDown/Up move activeIndex (wrapping),
 *      Enter selects results[activeIndex], Escape closes.
 *      aria-activedescendant points at the active option's id, so focus
 *      STAYS in the input (you keep typing) while screen readers announce
 *      the highlighted option.
 *   4. Selecting sets query to the item and closes. `skipNextSearch` ref
 *      prevents the selection itself from triggering a search.
 *   5. <Highlight text query>: split on the escaped query (case-insensitive)
 *      and wrap matches in <mark>/<strong>.
 *   6. onMouseDown + preventDefault on options so the input doesn't blur
 *      (and close the list) before the click registers.
 *
 * Dry run (type "re" fast, then pause):
 *   keys r,e -> query "r" then "re"; timer restarted each time
 *   t=300ms after "e" -> debounced="re" -> cache miss -> fetch("re") (#1)
 *   type "a" then backspace (pause) -> debounced "re" again -> cache HIT, 0 requests
 *   type "act" -> debounced "react" -> fetch; while pending type "x"
 *     -> cleanup aborts "react" -> only "reactx" result can land.
 *   ArrowDown x2 -> activeIndex 1 -> Enter -> query = results[1], list closed.
 *
 * Complexity: filter O(n) on the server; client O(k) per render for k
 * results. Requests: ≤ 1 per pause per NEW query.
 */
export function useDebouncedValue(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function Highlight({ text, query }) {
  const q = query.trim();
  if (!q) return text;
  const parts = text.split(new RegExp(`(${escapeRegExp(q)})`, 'ig'));
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>,
  );
}

export function Autocomplete({ fetcher = fakeFetch, delay = 300, minChars = 1, onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState(0);
  const cache = useRef(new Map());
  const skipNextSearch = useRef(false);
  const debouncedQuery = useDebouncedValue(query, delay);
  const listId = useId();

  useEffect(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    if (q.length < minChars) {
      setResults([]);
      setStatus('idle');
      return;
    }
    if (cache.current.has(q)) {
      setResults(cache.current.get(q));
      setStatus('success');
      setActiveIndex(-1);
      return;
    }
    const controller = new AbortController();
    let ignore = false;
    setStatus('loading');
    setRequests((n) => n + 1);
    fetcher(q, { signal: controller.signal })
      .then((data) => {
        if (ignore) return;
        cache.current.set(q, data);
        setResults(data);
        setStatus('success');
        setActiveIndex(-1);
      })
      .catch((err) => {
        if (ignore || err.name === 'AbortError') return;
        setStatus('error');
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [debouncedQuery, fetcher, minChars]);

  function select(item) {
    skipNextSearch.current = true;
    setQuery(item);
    setOpen(false);
    setActiveIndex(-1);
    onSelect?.(item);
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (results.length === 0) return;
      e.preventDefault();
      setOpen(true);
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((i) => (i + dir + results.length) % results.length);
    } else if (e.key === 'Enter' && open && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      select(results[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  const showList = open && query.trim().length >= minChars;
  const optionId = (i) => `${listId}-opt-${i}`;

  return (
    <div style={{ position: 'relative', maxWidth: 280 }}>
      <input
        role="combobox"
        aria-label="Search libraries"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        value={query}
        placeholder="Try: re, then 'error'"
        onChange={(e) => {
          skipNextSearch.current = false;
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        style={{ width: '100%' }}
      />
      <p style={{ fontSize: 12, margin: '4px 0' }}>
        Requests sent: {requests} · cached queries: {cache.current.size}
      </p>
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Suggestions"
          style={{ listStyle: 'none', margin: 0, padding: 0, border: '1px solid #ccc', background: '#fff' }}
        >
          {status === 'loading' && <li style={{ padding: 6 }}>Loading…</li>}
          {status === 'error' && <li style={{ padding: 6, color: 'crimson' }}>Something went wrong.</li>}
          {status === 'success' && results.length === 0 && <li style={{ padding: 6 }}>No results</li>}
          {status !== 'error' &&
            results.map((item, i) => (
              <li
                key={item}
                id={optionId(i)}
                role="option"
                aria-selected={i === activeIndex}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(item)}
                onMouseEnter={() => setActiveIndex(i)}
                style={{ padding: 6, cursor: 'pointer', background: i === activeIndex ? '#e6f0ff' : undefined }}
              >
                <Highlight text={item} query={query} />
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Request-id counter instead of AbortController:
 *      const id = ++latestId.current; fetch(q).then(d => id === latestId.current && setResults(d))
 *    + Works with APIs that can't be aborted.
 *    - The old request still runs and costs bandwidth.
 *
 * B) Debounce the CALLBACK (useMemo(() => debounce(fetchFn, 300))) instead
 *    of the value. Works, but you must keep the debounced function stable
 *    across renders and cancel it on unmount. Debouncing the value with an
 *    effect is more "React" and cleanup is automatic.
 *
 * C) React Query / SWR: useQuery({ queryKey: ['search', debouncedQ],
 *    queryFn: ({ signal }) => api(q, { signal }), enabled: q.length > 0,
 *    placeholderData: keepPreviousData }). Cache, dedupe, abort and stale
 *    handling come for free. Best answer in production.
 *
 * D) useDeferredValue(query) for LOCAL filtering of a big list (no
 *    network). Keeps typing responsive; not a replacement for debounce
 *    with a server because it doesn't reduce requests.
 *
 * E) Native <datalist>: zero JS suggestions from a static list; no
 *    async, no styling, no highlight.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 written by hand. Mention
 * React Query as the production choice and the request-id trick as a
 * fallback for non-abortable APIs.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Debounce vs throttle here?" -> Debounce: we want the final query after
 *    the user pauses. Throttle would send requests mid-word at fixed rates.
 * 2. "Bound the cache." -> LRU: Map keeps insertion order; on get, delete +
 *    set to move to the end; on set, if size > N delete the first key.
 *    Add a TTL by storing { data, at }.
 * 3. "Prefix cache optimisation?" -> If "rea" returned < limit results,
 *    "reac" is a subset: filter the cached "rea" list locally.
 * 4. "Why aria-activedescendant instead of moving focus to the option?" ->
 *    The user keeps typing in the input; focus never leaves it.
 * 5. "StrictMode double effects?" -> The fetch effect runs, cleans up
 *    (aborts), runs again: one aborted + one real request in dev only.
 * 6. "Show recent searches when the input is empty." -> localStorage list
 *    (guarded), shown when query is empty and input focused.
 * 7. "Make it generic." -> Props: fetcher, renderItem, getKey, onSelect,
 *    minChars, delay. Or a headless useCombobox hook returning prop getters.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. No stale-response handling -> wrong results appear "randomly".
 * 2. Creating the debounced function inside render:
 *      const d = debounce(search, 300)   // new timer every render -> no debounce
 * 3. Putting the cache in useState -> every cache write re-renders.
 * 4. Building a RegExp from user input without escaping: "c++" throws.
 * 5. onClick on options + onBlur closing the list -> blur fires first, the
 *    list unmounts, the click is lost. Use onMouseDown preventDefault.
 * 6. Keeping activeIndex when results change -> Enter selects an item
 *    that's no longer there. Reset to -1 on new results.
 * 7. Selecting an option triggers another search for the selected text.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [selected, setSelected] = useState(null);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (type fast: requests pile up, stale results win)</h3>
        <NaiveAutocomplete />
      </section>
      <section>
        <h3>Approach 2: debounce + cache + abort + keyboard</h3>
        <Autocomplete onSelect={setSelected} />
        <p>Selected: {selected ?? '—'}</p>
      </section>
    </div>
  );
}
