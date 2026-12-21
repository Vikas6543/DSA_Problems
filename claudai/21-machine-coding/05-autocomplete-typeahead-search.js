/**
 * ==========================================================================
 * Machine Coding | Q05: Autocomplete / Typeahead Search
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a search input that shows suggestions from an (async) API while
 *    the user types:
 *      - debounce: don't call the API on every keystroke
 *      - cache: the same query twice = one API call
 *      - race conditions: only the LATEST query's results may be shown
 *        ("latest request wins"), even if an older request answers later
 *      - keyboard: ArrowDown / ArrowUp move the highlight (wrap around),
 *        Enter selects, Escape closes
 *      - highlight the matched part of each suggestion: "Pine<mark>app</mark>le"
 *
 *    Examples (fruit API, case-insensitive "contains"):
 *      type "a", "ap", "app" quickly   -> ONE API call, for "app"
 *                                      -> ['Apple', 'Pineapple']
 *      type "ch" (slow answer), then "gr" (fast answer)
 *                                      -> list shows grape results, never cherry
 *      ArrowDown x2, Enter             -> input value = 2nd suggestion, list closed
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION (ask first):
 *        * Debounce delay? Minimum characters before searching?
 *        * Max suggestions shown? Prefix match or "contains"?
 *        * Cache forever or with a size limit / TTL?
 *        * What to show while loading / on error / for no results?
 *        * Does Enter with no highlight submit the raw text?
 *        * Mouse support too? (yes — use mousedown so the input keeps focus)
 *    - COMPONENT / STATE DESIGN:
 *        state = { query, results, activeIndex (-1 = none), open, loading, error }
 *        side effects (NOT in state): debounce timer, cache, latest request id,
 *        AbortController.
 *        events: INPUT(query) -> debounce -> search -> RESULTS | ERROR
 *                KEY(ArrowDown/ArrowUp/Escape), SELECT(index)
 *    - Thinking about a solution: simplest = on every input call the API and
 *      render whatever comes back (Approach 1). It works on fast networks but
 *      floods the API and shows STALE results when responses arrive out of
 *      order. Then add debounce + cache + latest-wins + keyboard (Approach 2).
 *    - Edge cases: empty / whitespace query (clear list, cancel pending
 *      request), no results, API error, user types while a request is in
 *      flight, ArrowDown with 0 results, HTML in suggestion text (escape!),
 *      regex special chars in the query when highlighting ("c++", "(").
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>#ac-list [aria-selected="true"]{background:#def} mark{background:#ff0}</style>
 *    <label for="ac-input">Fruit</label>
 *    <input id="ac-input" role="combobox" aria-autocomplete="list"
 *           aria-expanded="false" aria-controls="ac-list" autocomplete="off" />
 *    <ul id="ac-list" role="listbox"></ul>
 *    <div id="ac-status" aria-live="polite"></div>
 *    <script src="05-autocomplete-typeahead-search.js"></script>
 */

const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const FRUITS = ['Apple', 'Apricot', 'Avocado', 'Banana', 'Blackberry', 'Blueberry', 'Cherry', 'Grape',
  'Grapefruit', 'Mango', 'Melon', 'Orange', 'Papaya', 'Peach', 'Pear', 'Pineapple', 'Plum', 'Strawberry'];

// Fake API: resolves after `delay` ms (number or function of query); honours AbortSignal.
function fakeSearchApi(query, { delay = 30, signal } = {}) {
  return new Promise((resolve, reject) => {
    const ms = typeof delay === 'function' ? delay(query) : delay;
    const timer = setTimeout(() => {
      const q = query.trim().toLowerCase();
      resolve(q ? FRUITS.filter((f) => f.toLowerCase().includes(q)).slice(0, 8) : []);
    }, ms);
    if (signal) {
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      }, { once: true });
    }
  });
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (call the API on every keystroke)
// ==========================================================================
/*
 * Logic: on each input event -> await api(query) -> render the results.
 *
 * Code explanation: createNaiveAutocomplete(api, onResults) returns
 * { onInput }. Nothing tracks WHICH request is the newest.
 *
 * Dry run (the race condition):
 *   | time  | event                         | shown        |
 *   | 0ms   | type "a"  -> request A (80ms) |              |
 *   | 5ms   | type "ap" -> request B (10ms) |              |
 *   | 15ms  | B answers                     | "ap" results |
 *   | 80ms  | A answers (late!)             | "a" results  |  <- WRONG, input says "ap"
 *
 * Problems: 1 request per keystroke (typing "pineapple" = 9 calls), stale
 * results overwrite fresh ones, no caching, no keyboard support.
 *
 * Time: O(k) API calls for k keystrokes. Space: O(1) extra.
 */
function createNaiveAutocomplete(api, onResults) {
  return {
    async onInput(query) {
      const results = await api(query);
      onResults(query, results); // whichever response arrives LAST wins — bug
    },
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (debounce + LRU cache + latest-wins + reducer)
// ==========================================================================
/*
 * Pieces:
 *  1. debounce(fn, wait): restart a timer on each call; run only after the
 *     user pauses for `wait` ms. "a","ap","app" typed fast -> 1 call.
 *  2. LRU cache (Map keeps insertion order): get() moves the key to the end,
 *     set() evicts the first (oldest) key when full. Same query -> no call.
 *  3. Latest request wins: every request gets ++latestId. When it resolves,
 *     ignore it unless id === latestId. ALSO abort the previous request with
 *     AbortController (saves bandwidth). The id check is the real guarantee;
 *     abort is the optimisation (some APIs can't be cancelled).
 *  4. Pure reducer for UI state (testable in Node). RESULTS for a query that
 *     isn't the current one is ignored (second safety net).
 *  5. Keyboard: activeIndex wraps with modulo; Enter selects; Escape closes.
 *
 * Dry run (wait 20ms):
 *   | t   | event           | effect                                   |
 *   | 0   | INPUT "a"       | timer set                                 |
 *   | 5   | INPUT "ap"      | timer reset                               |
 *   | 10  | INPUT "app"     | timer reset                               |
 *   | 30  | debounce fires  | cache miss -> id=1 -> api("app")          |
 *   | 60  | api resolves    | id 1 === latest 1 -> RESULTS [Apple, Pineapple] |
 *   | later INPUT "app"     | cache hit -> RESULTS instantly, 0 calls   |
 *
 * Time: O(1) work per keystroke (just reset a timer); 1 API call per pause;
 * reducer actions O(1); rendering O(r) for r results. Space: O(cacheSize).
 * WHY it works: debounce cuts call COUNT, cache cuts REPEATS, the id check
 * makes ORDER irrelevant — only the newest answer can ever reach the UI.
 */
function debounce(fn, wait) {
  let timer = null;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; fn(...args); }, wait);
  };
  debounced.cancel = () => { clearTimeout(timer); timer = null; };
  return debounced;
}

function createLRUCache(max = 50) {
  const map = new Map();
  return {
    has: (k) => map.has(k),
    get(k) {
      if (!map.has(k)) return undefined;
      const v = map.get(k);
      map.delete(k); map.set(k, v); // move to "most recent" end
      return v;
    },
    set(k, v) {
      if (map.has(k)) map.delete(k);
      map.set(k, v);
      if (map.size > max) map.delete(map.keys().next().value); // evict oldest
    },
    keys: () => [...map.keys()],
  };
}

const initialAcState = { query: '', results: [], activeIndex: -1, open: false, loading: false, error: null };

function acReducer(state, action) {
  switch (action.type) {
    case 'INPUT': {
      const empty = !action.query.trim();
      return { ...state, query: action.query, activeIndex: -1, open: !empty,
        ...(empty ? { results: [], loading: false, error: null } : {}) };
    }
    case 'LOADING':
      return { ...state, loading: true, error: null };
    case 'RESULTS':
      if (action.query !== state.query) return state; // stale answer -> ignore
      return { ...state, results: action.results, loading: false, error: null, open: true, activeIndex: -1 };
    case 'ERROR':
      return { ...state, loading: false, error: action.error, results: [] };
    case 'KEY': {
      const n = state.results.length;
      if (action.key === 'Escape') return state.open ? { ...state, open: false, activeIndex: -1 } : state;
      if (!n) return state;
      if (action.key === 'ArrowDown') return { ...state, open: true, activeIndex: (state.activeIndex + 1) % n };
      if (action.key === 'ArrowUp') return { ...state, open: true, activeIndex: state.activeIndex <= 0 ? n - 1 : state.activeIndex - 1 };
      return state;
    }
    case 'SELECT': {
      const item = state.results[action.index];
      if (item === undefined) return state;
      return { ...state, query: item, results: [], open: false, activeIndex: -1 };
    }
    default:
      return state;
  }
}

function createAutocomplete({ search, wait = 50, minChars = 1, cacheSize = 50, onChange = () => {} }) {
  let state = initialAcState;
  const cache = createLRUCache(cacheSize);
  let latestId = 0;
  let controller = null;
  const dispatch = (action) => {
    const next = acReducer(state, action);
    if (next !== state) { state = next; onChange(state); }
  };
  async function runSearch(query) {
    const key = query.trim().toLowerCase();
    if (cache.has(key)) { dispatch({ type: 'RESULTS', query, results: cache.get(key) }); return; }
    const id = ++latestId;
    if (controller) controller.abort();
    controller = new AbortController();
    dispatch({ type: 'LOADING' });
    try {
      const results = await search(query, { signal: controller.signal });
      cache.set(key, results); // cache even stale answers — they're still correct for THEIR query
      if (id === latestId) dispatch({ type: 'RESULTS', query, results });
    } catch (err) {
      if (err.name !== 'AbortError' && id === latestId) dispatch({ type: 'ERROR', error: err.message });
    }
  }
  const debouncedSearch = debounce(runSearch, wait);
  const cancelPending = () => { debouncedSearch.cancel(); if (controller) controller.abort(); latestId++; };
  return {
    getState: () => state,
    input(query) {
      dispatch({ type: 'INPUT', query });
      if (query.trim().length >= minChars) debouncedSearch(query);
      else cancelPending();
    },
    key(key) {
      if (key === 'Enter') {
        if (state.open && state.activeIndex >= 0) dispatch({ type: 'SELECT', index: state.activeIndex });
        return;
      }
      dispatch({ type: 'KEY', key });
    },
    select: (index) => dispatch({ type: 'SELECT', index }),
    destroy: cancelPending,
  };
}

// Split text into [{ text, match }] parts for every case-insensitive occurrence.
// indexOf instead of RegExp -> no need to escape "c++" or "(".
function getHighlightParts(text, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [{ text, match: false }];
  const lower = text.toLowerCase();
  const parts = [];
  let from = 0;
  let i = lower.indexOf(q);
  while (i !== -1) {
    if (i > from) parts.push({ text: text.slice(from, i), match: false });
    parts.push({ text: text.slice(i, i + q.length), match: true });
    from = i + q.length;
    i = lower.indexOf(q, from);
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts;
}
const highlightMatch = (text, query) =>
  getHighlightParts(text, query).map((p) => (p.match ? `<mark>${escapeHTML(p.text)}</mark>` : escapeHTML(p.text))).join('');

function renderSuggestions(state, listId = 'ac-list') {
  if (!state.open) return '';
  if (state.loading && !state.results.length) return '<li role="presentation">Loading…</li>';
  if (state.error) return `<li role="presentation">Error: ${escapeHTML(state.error)}</li>`;
  if (!state.results.length) return '<li role="presentation">No results</li>';
  return state.results.map((r, i) =>
    `<li id="${listId}-opt-${i}" role="option" data-index="${i}" aria-selected="${i === state.activeIndex}">` +
    `${highlightMatch(r, state.query)}</li>`).join('');
}

function mountAutocomplete(input, list, status) {
  const paint = (s) => {
    list.innerHTML = renderSuggestions(s, list.id);
    input.setAttribute('aria-expanded', String(s.open));
    if (s.activeIndex >= 0) input.setAttribute('aria-activedescendant', `${list.id}-opt-${s.activeIndex}`);
    else input.removeAttribute('aria-activedescendant');
    if (input.value !== s.query) input.value = s.query; // after SELECT
    status.textContent = s.open && !s.loading ? `${s.results.length} suggestions` : '';
    const active = list.querySelector('[aria-selected="true"]');
    if (active) active.scrollIntoView({ block: 'nearest' });
  };
  const ac = createAutocomplete({ search: (q, o) => fakeSearchApi(q, { ...o, delay: 150 }), wait: 250, onChange: paint });
  input.addEventListener('input', () => ac.input(input.value));
  input.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) {
      if (e.key !== 'Enter' || ac.getState().activeIndex >= 0) e.preventDefault();
      ac.key(e.key);
    }
  });
  // mousedown (not click) fires BEFORE the input's blur, so the list is still there.
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('[data-index]');
    if (!li) return;
    e.preventDefault();
    ac.select(Number(li.dataset.index));
  });
  input.addEventListener('blur', () => ac.key('Escape'));
  return ac;
}

if (typeof document !== 'undefined' && document.getElementById('ac-input')) {
  mountAutocomplete(document.getElementById('ac-input'), document.getElementById('ac-list'),
    document.getElementById('ac-status'));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) takeLatest(asyncFn) wrapper: generic "latest call wins" helper you can
 *    wrap around ANY async function. Pros: reusable, tiny. Cons: doesn't
 *    cancel the network request (combine with AbortController for that).
 *
 * B) Local data (a few thousand words): no API at all — keep a SORTED array
 *    and binary-search the first word with the prefix, then walk forward.
 *    O(log n + k). A Trie is the textbook answer (O(prefix length) lookup),
 *    but a sorted array is far less code and just as fast in practice.
 *
 * C) Throttle instead of debounce: show results WHILE typing (every 200ms)
 *    instead of after the pause. Better "live" feel, more API calls.
 *
 * D) RxJS: fromEvent(input,'input').pipe(debounceTime, distinctUntilChanged,
 *    switchMap(api)) — switchMap IS "latest wins + cancel". Mention it, but
 *    write the vanilla version in a vanilla interview.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say the three words out
 * loud — "debounce, cache, latest-wins" — then build keyboard + ARIA.
 */
function takeLatest(asyncFn) {
  let latest = 0;
  return async (...args) => {
    const id = ++latest;
    const value = await asyncFn(...args);
    return { stale: id !== latest, value };
  };
}

function createPrefixIndex(words) {
  const sorted = [...words].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const lower = sorted.map((w) => w.toLowerCase());
  return function search(prefix, limit = 8) {
    const p = prefix.toLowerCase();
    let lo = 0, hi = lower.length; // lower bound: first word >= prefix
    while (lo < hi) { const mid = (lo + hi) >> 1; if (lower[mid] < p) lo = mid + 1; else hi = mid; }
    const out = [];
    for (let i = lo; i < lower.length && out.length < limit && lower[i].startsWith(p); i++) out.push(sorted[i]);
    return out;
  };
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS INTERVIEWERS ASK FOR:
 * 1. Cache TTL -> store { value, at } and treat entries older than X as misses.
 * 2. Recent searches when the input is empty -> localStorage list, shown on focus.
 * 3. Group results (Fruits / Vegetables) -> role="group" with a label; the
 *    activeIndex still walks a flat list of options.
 * 4. Infinite list of results -> virtualize; page via "load more".
 * 5. Retry with backoff on error -> 1s, 2s, 4s; keep the latest-wins check.
 * 6. Prefetch "ap" results when the user typed "a"? -> usually no; but you
 *    can filter cached "a" results locally while "ap" loads (instant feel).
 * 7. Debounce vs throttle — explain the difference (see Approach 3 C).
 *
 * ACCESSIBILITY (ARIA combobox pattern): input role="combobox",
 * aria-expanded, aria-controls=list id, aria-autocomplete="list",
 * aria-activedescendant = id of the highlighted option (focus STAYS in the
 * input); list role="listbox", options role="option" + aria-selected; an
 * aria-live region announcing "5 suggestions"; Escape closes; label the input.
 * PERFORMANCE: debounce, cache, abort stale requests, cap results (8),
 * single delegated listener on the list, render with one innerHTML write.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. No latest-wins check -> stale results flash after fresh ones.
 * 2. Relying ONLY on AbortController -> a response already being parsed can
 *    still land; keep the id check too.
 * 3. Highlighting with new RegExp(query) -> "c++" throws "Nothing to repeat".
 *    Escape the query or use indexOf.
 * 4. innerHTML = suggestion text -> XSS; escape text, add <mark> yourself.
 * 5. Using click on options -> input blur closes the list first; use
 *    mousedown + preventDefault.
 * 6. Moving real focus into the list on ArrowDown -> user can't keep typing;
 *    use aria-activedescendant.
 * 7. Creating a NEW debounced function on every keystroke -> nothing is
 *    debounced: `input.oninput = () => debounce(search, 300)(value)`.
 * 8. ArrowUp from -1 giving -2 / ArrowDown past the end -> wrap with modulo.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

async function runTests() {
  // Approach 1 — demonstrates the race-condition bug
  {
    let shown = null;
    const slowFirst = (q) => fakeSearchApi(q, { delay: q === 'a' ? 80 : 10 });
    const naive = createNaiveAutocomplete(slowFirst, (q) => { shown = q; });
    naive.onInput('a');
    naive.onInput('ap');
    await sleep(110);
    check('Naive: STALE results for "a" shown although user typed "ap" (the bug)', shown, 'a');
  }

  // debounce
  {
    const calls = [];
    const d = debounce((x) => calls.push(x), 20);
    d(1); d(2); d(3);
    await sleep(40);
    check('debounce: 3 fast calls -> 1 call with last arg', calls, [3]);
    d(4); d.cancel();
    await sleep(30);
    check('debounce.cancel prevents the call', calls, [3]);
  }

  // LRU cache
  {
    const c = createLRUCache(2);
    c.set('a', 1); c.set('b', 2); c.get('a'); c.set('c', 3);
    check('LRU evicts least recently used ("b")', c.keys(), ['a', 'c']);
  }

  // Approach 2 — debounce + call count + results
  {
    let calls = 0;
    const search = (q, o) => { calls++; return fakeSearchApi(q, { ...o, delay: 10 }); };
    const ac = createAutocomplete({ search, wait: 20 });
    ac.input('a'); ac.input('ap'); ac.input('app');
    await sleep(60);
    check('debounced: 1 API call for "a","ap","app"', calls, 1);
    check('results for "app"', ac.getState().results, ['Apple', 'Pineapple']);
    ac.input('pe'); await sleep(50);
    ac.input('p'); await sleep(50);
    ac.input('pe'); await sleep(40);
    check('cache: "pe" again costs no extra call', calls, 3);
    check('cache hit still shows results', ac.getState().results, ['Grape', 'Grapefruit', 'Peach', 'Pear']);
    ac.input('   ');
    check('whitespace query clears list', [ac.getState().results, ac.getState().open], [[], false]);
    ac.destroy();
  }

  // Latest request wins (search IGNORES the abort signal -> only the id check protects us)
  {
    const search = (q) => fakeSearchApi(q, { delay: q === 'ch' ? 80 : 10 });
    const ac = createAutocomplete({ search, wait: 5 });
    ac.input('ch');
    await sleep(20); // "ch" request is now in flight (slow)
    ac.input('gr');
    await sleep(100); // both answered; "ch" answered LAST
    const s = ac.getState();
    check('latest-wins: shows "gr" results, not stale "ch"', [s.query, s.results], ['gr', ['Grape', 'Grapefruit']]);
    ac.destroy();
  }

  // Abort: the older request is cancelled
  {
    let aborted = 0;
    const search = (q, o) => fakeSearchApi(q, { ...o, delay: 60 }).catch((e) => { if (e.name === 'AbortError') aborted++; throw e; });
    const ac = createAutocomplete({ search, wait: 5 });
    ac.input('m'); await sleep(15);
    ac.input('me'); await sleep(90);
    check('previous request aborted', [aborted, ac.getState().results], [1, ['Melon']]);
    ac.destroy();
  }

  // Error handling
  {
    const ac = createAutocomplete({ search: () => Promise.reject(new Error('500')), wait: 5 });
    ac.input('x'); await sleep(20);
    check('API error -> error state', [ac.getState().error, ac.getState().loading], ['500', false]);
  }

  // Keyboard navigation (pure reducer)
  {
    let s = acReducer(initialAcState, { type: 'INPUT', query: 'ap' });
    s = acReducer(s, { type: 'RESULTS', query: 'ap', results: ['Apple', 'Apricot', 'Grape'] });
    const seq = [];
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp']) {
      s = acReducer(s, { type: 'KEY', key });
      seq.push(s.activeIndex);
    }
    check('keyboard: down wraps to 0, up wraps to end', seq, [0, 1, 2, 0, 2]);
    check('RESULTS for an old query ignored', acReducer(s, { type: 'RESULTS', query: 'a', results: [] }) === s, true);
    const sel = acReducer(s, { type: 'SELECT', index: s.activeIndex });
    check('select sets query and closes', [sel.query, sel.open], ['Grape', false]);
    check('Escape closes', acReducer(s, { type: 'KEY', key: 'Escape' }).open, false);
    check('ArrowDown with no results is a no-op', acReducer(initialAcState, { type: 'KEY', key: 'ArrowDown' }) === initialAcState, true);
  }
  {
    const ac = createAutocomplete({ search: (q, o) => fakeSearchApi(q, { ...o, delay: 5 }), wait: 5 });
    ac.input('berry'); await sleep(30);
    ac.key('ArrowDown'); ac.key('ArrowDown'); ac.key('Enter');
    check('controller: ArrowDown x2 + Enter selects 2nd', ac.getState().query, 'Blueberry');
  }

  // Highlight
  check('highlight all occurrences, case-insensitive', highlightMatch('Papaya', 'pa'), '<mark>Pa</mark><mark>pa</mark>ya');
  check('highlight middle', highlightMatch('Pineapple', 'APP'), 'Pine<mark>app</mark>le');
  check('highlight escapes HTML + special chars safe', highlightMatch('<b>c++</b>', 'c++'), '&lt;b&gt;<mark>c++</mark>&lt;/b&gt;');
  {
    const html = renderSuggestions({ ...initialAcState, open: true, query: 'ap', results: ['Apple', 'Grape'], activeIndex: 1 });
    check('render: option roles + aria-selected', [html.includes('role="option"'), /aria-selected="true">Gr<mark>ap<\/mark>e/.test(html)], [true, true]);
  }

  // Approach 3
  {
    const latest = takeLatest((q, ms) => sleep(ms).then(() => q));
    const [a, b] = await Promise.all([latest('old', 30), latest('new', 5)]);
    check('takeLatest marks the older call stale', [a.stale, b.stale, b.value], [true, false, 'new']);
    const search = createPrefixIndex(FRUITS);
    check('prefix index (binary search)', search('bl'), ['Blackberry', 'Blueberry']);
    check('prefix index no match', search('zz'), []);
  }
}

runTests();
