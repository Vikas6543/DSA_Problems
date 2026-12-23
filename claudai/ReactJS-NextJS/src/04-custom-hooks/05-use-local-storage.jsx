/**
 * ==========================================================================
 * Custom Hooks | Q05: useLocalStorage — state that survives a page reload
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write `useLocalStorage(key, initialValue)` with the same API as useState:
 *    `const [value, setValue] = useLocalStorage('theme', 'light')`.
 *    - On mount, read the stored value (if any); otherwise use initialValue.
 *    - Every setValue writes to localStorage (JSON) and re-renders.
 *    - setValue must accept a value OR an updater function, like useState.
 *    - Bonus: when another TAB changes the key, this tab updates too.
 *
 *    Example:
 *      render 1: localStorage['theme'] is missing -> value = 'light'
 *      click "dark" -> value = 'dark', localStorage['theme'] = '"dark"'
 *      reload page -> render 1: value = 'dark'  (read back from storage)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it's useState + a side effect (persist) +
 *      a smart initial value (read storage once). Plain-JS storage details are
 *      in claudai/12-dom-and-browser/09-cookies-localstorage-sessionstorage-comparison.js
 *      and 07-localstorage-with-expiry.js.
 *    - Ask the interviewer: SSR (no `window`)? Non-string values (JSON)? Sync
 *      across tabs? What if storage is full/blocked (Safari private mode)?
 *    - Expected output: a hook returning [value, setValue] + a demo that keeps
 *      its value after reload.
 *    - Solution path: lazy initialiser `useState(() => read(key))` so storage
 *      is read ONCE, not on every render; write in an effect or in the setter;
 *      wrap JSON.parse / setItem in try/catch; listen to the `storage` event.
 *    - Edge cases: corrupted JSON ("abc" not quoted), key changes, quota
 *      exceeded, `window` undefined during SSR, StrictMode double effects.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'useLocalStorage — state that survives a page reload',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// Safe storage helpers: never throw (SSR, blocked storage, bad JSON).
function getStorage() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null; // accessing localStorage can itself throw (blocked cookies)
  }
}

function readValue(key, fallback) {
  const storage = getStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback; // corrupted JSON -> fall back instead of crashing the app
  }
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE (read on every render, no JSON safety, no sync)
// ==========================================================================
/*
 * Logic: useState(JSON.parse(localStorage.getItem(key)) ?? initial) and an
 * effect that writes on change.
 *
 * What's wrong:
 *   1. `useState(expensive())` evaluates expensive() on EVERY render even
 *      though React only uses the result on the first one. Reading storage
 *      is synchronous disk-backed I/O — wasted work each render.
 *   2. JSON.parse throws on corrupted data -> the whole component crashes.
 *   3. `localStorage` is not defined during SSR -> ReferenceError on the server.
 *   4. Another tab changing the key is never noticed.
 *
 * Dry run (counter shown in the demo):
 *   render 1: getItem called (1) -> count=0
 *   click +   render 2: getItem called (2), result ignored -> count=1
 *   click +   render 3: getItem called (3) ...  => N renders = N reads
 *
 * Time: O(size of stored JSON) per render. Space: O(1) extra.
 */
let naiveReads = 0;
export function useLocalStorageNaive(key, initialValue) {
  const [value, setValue] = useState(
    // NOTE: still guarded so the demo doesn't crash; the real naive code is
    // JSON.parse(localStorage.getItem(key)) ?? initialValue
    (naiveReads++, readValue(key, initialValue)),
  );
  useEffect(() => {
    getStorage()?.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}

// ==========================================================================
// 3. APPROACH 2 — PRODUCTION: lazy init + safe JSON + cross-tab sync
// ==========================================================================
/*
 * Logic:
 *   - Lazy initial state: useState(() => readValue(key, initialValue)) — the
 *     function runs ONCE on mount.
 *   - setValue mirrors useState: accepts a value or `prev => next`. We compute
 *     the next value, write it to storage, then set state.
 *   - Subscribe to the `storage` event. The browser fires it in OTHER tabs of
 *     the same origin when a key changes (never in the tab that wrote it).
 *   - If `key` changes, re-read the stored value for the new key.
 *
 * Code explanation:
 *   initialRef         -> keeps initialValue stable even if the caller passes
 *                         a new object literal every render.
 *   setValue           -> useCallback so consumers can put it in deps safely.
 *                         Uses the functional form of setState so the updater
 *                         always receives the latest state (no stale closure).
 *                         Updaters should be pure; StrictMode calls them twice
 *                         in dev. Writing the same JSON twice is idempotent, so
 *                         that's harmless here (Approach 3A avoids it entirely).
 *   storage listener   -> e.key === key ? parse e.newValue : ignore.
 *                         e.newValue === null means the key was removed.
 *   try/catch on write -> QuotaExceededError or blocked storage won't crash.
 *
 * Dry run:
 *   render 1: lazy init reads storage once -> 'light'
 *   click dark: setValue('dark') -> storage '"dark"' -> render 2: 'dark'
 *   other tab sets 'blue' -> storage event here -> render 3: 'blue'
 *   reload: render 1 reads '"blue"' -> 'blue'
 *
 * StrictMode: the effect subscribes, unsubscribes, subscribes again — fine,
 * because the cleanup removes exactly the listener it added.
 *
 * Time: O(JSON size) per write; reads only on mount / key change / event.
 */
export function useLocalStorage(key, initialValue) {
  const initialRef = useRef(initialValue);
  const [value, setStateValue] = useState(() => readValue(key, initialRef.current));

  // Re-read when the key changes (skip the very first run — lazy init did it).
  const prevKey = useRef(key);
  useEffect(() => {
    if (prevKey.current === key) return;
    prevKey.current = key;
    setStateValue(readValue(key, initialRef.current));
  }, [key]);

  const setValue = useCallback(
    (next) => {
      setStateValue((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        try {
          getStorage()?.setItem(key, JSON.stringify(resolved));
        } catch {
          /* quota exceeded / blocked: keep in-memory state anyway */
        }
        return resolved;
      });
    },
    [key],
  );

  const remove = useCallback(() => {
    try {
      getStorage()?.removeItem(key);
    } catch {
      /* ignore */
    }
    setStateValue(initialRef.current);
  }, [key]);

  // Cross-tab sync.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    function onStorage(e) {
      if (e.key !== key) return;
      if (e.newValue === null) return setStateValue(initialRef.current);
      try {
        setStateValue(JSON.parse(e.newValue));
      } catch {
        /* another tab wrote junk; ignore it */
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  return [value, setValue, remove];
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Write in an effect instead of in the setter:
 *      useEffect(() => storage.setItem(key, JSON.stringify(value)), [key, value])
 *    + Simple; the setter is plain setState.
 *    - Writes once on mount too (overwrites storage with the default), and the
 *      write is one commit late. Fine for most apps.
 *
 * B) useSyncExternalStore (React 18+): treat localStorage as an external store.
 *    subscribe = listen to `storage` (+ a custom event for same-tab writes),
 *    getSnapshot = storage.getItem(key) (the RAW string, so it's stable),
 *    getServerSnapshot = () => null for SSR.
 *    + Every component using the same key stays in sync, even in the same tab.
 *    + No tearing in concurrent rendering; built-in SSR story.
 *    - Must return a stable snapshot (parse with useMemo on the raw string,
 *      or you get an infinite loop).
 *
 * C) A library (usehooks-ts, zustand `persist` middleware, redux-persist).
 *    + Handles versions/migrations/serialisers.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say "lazy init", "try/catch
 * around JSON.parse", "storage event for other tabs", "guard window for SSR"
 * out loud — those four phrases are what the interviewer is listening for.
 * Mention useSyncExternalStore as the modern way to share one key across many
 * components.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Two components in the SAME tab use the same key. Do they sync?"
 *    -> No: the storage event doesn't fire in the writing tab. Dispatch a custom
 *       window event in setValue, or use useSyncExternalStore / context.
 * 2. "Why the function form useState(() => ...)?" -> Lazy init: the function
 *    runs only on the first render; passing a value evaluates it every render.
 * 3. "Server renders 'light', client storage says 'dark' — what happens?"
 *    -> Hydration mismatch warning. Render the default on the first client
 *       render and read storage in an effect, or use getServerSnapshot.
 * 4. "How would you add expiry?" -> Store { value, expiresAt }, check on read.
 * 5. "Why not store functions or Dates?" -> JSON.stringify drops functions and
 *    turns Dates into strings; accept custom serialize/deserialize options.
 * 6. "sessionStorage version?" -> Same hook with the storage object injected.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `useState(JSON.parse(localStorage.getItem(k)))` — runs every render, and
 *    crashes on bad JSON or on the server.
 * 2. Storing without JSON.stringify: `setItem('n', 5)` stores "5" (string);
 *    reading back gives "5" not 5; objects become "[object Object]".
 * 3. Using `value` from the closure inside setValue(fn):
 *      const set = (fn) => { const next = fn(value); ... }  // stale under batching
 *    Use the functional setState form.
 * 4. Forgetting to remove the storage listener -> leaks and duplicate updates.
 * 5. Expecting the storage event in the same tab that wrote the value.
 * 6. Passing an inline object as initialValue and putting it in deps -> effect
 *    loops. Keep it in a ref.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, open this question in the gallery, change values, reload
// the page or open a second tab of the gallery.
function NaivePanel() {
  const [count, setCount] = useLocalStorageNaive('q05-naive-count', 0);
  return (
    <div>
      <p>count: {count}</p>
      <button onClick={() => setCount((c) => c + 1)}>+1</button>
      <p>storage reads so far: {naiveReads} (grows on every render)</p>
    </div>
  );
}

function GoodPanel() {
  const [theme, setTheme, removeTheme] = useLocalStorage('q05-theme', 'light');
  const [count, setCount] = useLocalStorage('q05-count', 0);
  return (
    <div style={{ padding: 8, background: theme === 'dark' ? '#333' : '#fff', color: theme === 'dark' ? '#fff' : '#000' }}>
      <p>theme: {theme}</p>
      <button onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>toggle theme</button>{' '}
      <button onClick={removeTheme}>reset theme</button>
      <p>count: {count}</p>
      <button onClick={() => setCount((c) => c + 1)}>+1</button>
      <p>Open a second tab and click there — this tab updates via the storage event.</p>
    </div>
  );
}

export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (reads storage every render)</h3>
        <NaivePanel />
      </section>
      <section>
        <h3>Approach 2: lazy init + safe JSON + tab sync</h3>
        <GoodPanel />
      </section>
    </div>
  );
}
