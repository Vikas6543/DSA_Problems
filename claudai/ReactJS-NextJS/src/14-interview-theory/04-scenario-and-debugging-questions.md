# Interview Theory | Q04: Scenario and debugging questions

**Difficulty:** Advanced
**Interview Importance:** Frequently Asked

## 1. The question
- "Users say the page is slow after they start typing. How do you debug it?"
- "Our useEffect runs twice. Is it a bug?"
- "After navigating to another user's profile, the old user's data shows for a second (or forever)."
- "We see 'Can't perform a React state update on an unmounted component' / memory leak warnings."
- "Production logs show hydration mismatch errors."

## How to think about it (mentor notes)
Scenario questions test your **debugging process**, not a memorized fix. Use the same skeleton every time:
1. **Clarify & reproduce** — where, which browser/device, dev or prod, consistently or sometimes?
2. **Measure / observe** — DevTools Profiler, Performance panel, Network, console, React DevTools.
3. **Form hypotheses** — list 2–3 likely causes ranked by probability.
4. **Fix the root cause** — not a workaround (e.g., don't remove StrictMode).
5. **Prevent** — test, lint rule, monitoring.

Say this structure out loud — interviewers grade the process.

## 2. The 30-second answer
> I'd reproduce it first, then measure instead of guessing: React Profiler for render cost, Performance panel for long tasks, Network for requests. Most "slow typing" issues are an expensive subtree re-rendering on every keystroke — fixed by moving state down, memoizing, virtualizing, or using a transition. Double effects in dev are StrictMode exposing missing cleanups. Stale data after navigation comes from state not resetting or race conditions — fix with keys, AbortController, or a query cache keyed by id. Hydration mismatches mean server and client rendered different output — remove non-deterministic values from render.

## 3. The deep explanation

### Scenario 1 — "The page is slow after typing"
**Diagnosis steps**
1. Reproduce with CPU throttling (4–6x) in Chrome DevTools.
2. React DevTools Profiler → record typing → look at which components render per keystroke and their duration. Enable "Record why each component rendered".
3. Performance panel → long tasks (> 50 ms) on each `input` event? Is time in scripting (render) or in layout/paint?
4. Network → is each keystroke firing a request?

**Likely causes and fixes**
| Cause | Signal | Fix |
|---|---|---|
| Input state lives high up (page-level), whole page re-renders | Profiler shows the entire tree rendering | Move state down into the input's component; or pass heavy parts as `children` |
| Expensive filtering/sorting in render | Long "render" time in one component | `useMemo` on the derived list |
| Huge list (thousands of rows) | Many row components per commit | Virtualize (react-window / TanStack Virtual) |
| Memo broken by inline props | Rows render with "props changed: onClick" | `useCallback` / stable props, or React Compiler |
| Context value recreated each keystroke | All consumers render | Memoize value, split contexts, move input state out of context |
| Request per keystroke | Network waterfall | Debounce + abort + cache (TanStack Query) |
| Rendering is inherently heavy | Still slow after above | `useTransition` / `useDeferredValue` to keep input responsive |

```jsx
// Before: typing re-renders <ExpensiveGrid/> on every key
function Page() {
  const [q, setQ] = useState('');
  return <><input value={q} onChange={e => setQ(e.target.value)} /><ExpensiveGrid /></>;
}
// After: state moved down
function SearchBox() {
  const [q, setQ] = useState('');
  return <input aria-label="search" value={q} onChange={e => setQ(e.target.value)} />;
}
function Page() { return <><SearchBox /><ExpensiveGrid /></>; }
```

### Scenario 2 — "useEffect runs twice"
**Diagnosis steps**
1. Is it dev only? `<StrictMode>` in dev mounts → unmounts → remounts every component once, so mount effects run setup → cleanup → setup.
2. In production too? Then check: the dependency array (an object/function dep recreated each render), the component remounting (changing `key`, parent conditionally rendering it, a component defined inside another), or two instances rendered.

**Fix**
- Don't remove StrictMode. Make the effect idempotent with a correct cleanup:
```jsx
useEffect(() => {
  const ctrl = new AbortController();
  fetchUser(id, { signal: ctrl.signal }).then(setUser).catch(() => {});
  return () => ctrl.abort();      // first (dev) request is aborted
}, [id]);
```
- For connections: `const c = connect(); return () => c.disconnect();`
- For true one-time app init (analytics): a module-level flag outside components, or do it outside React.
- Unstable deps: memoize the object/function or depend on primitives (`[user.id]` not `[user]`).
- Better: data fetching through a library (TanStack Query / framework loaders) that dedupes.

### Scenario 3 — "Stale data after navigation"
Example: `/users/1` → `/users/2` shows user 1's data briefly, or permanently.

**Diagnosis steps**
1. Does the component unmount between routes? Same route component with a different param usually **stays mounted** — state persists.
2. Check the effect deps — is `id` in the array?
3. Check for races — does the slower, older request resolve last?
4. Check caching — is a cache key missing the id (`['user']` instead of `['user', id]`)? Is a Next.js/router cache serving old data?

**Fixes**
```jsx
// 1. Reset local state when the identity changes
<UserProfile key={userId} userId={userId} />

// 2. Include the param in deps + abort the stale request
useEffect(() => {
  const ctrl = new AbortController();
  setUser(null);
  fetchUser(userId, { signal: ctrl.signal }).then(setUser).catch(() => {});
  return () => ctrl.abort();
}, [userId]);

// 3. Server-state library keyed by id
const { data } = useQuery({ queryKey: ['user', userId], queryFn: () => fetchUser(userId) });
```
- After a mutation, stale lists → invalidate the query (`queryClient.invalidateQueries({ queryKey: ['users'] })`) or, in Next.js, `revalidatePath`/`revalidateTag` / `router.refresh()` (exact caching defaults differ between Next versions).

### Scenario 4 — "Memory leak warning"
The classic warning "Can't perform a React state update on an unmounted component" was **removed in React 18** because it was mostly false positives — but the underlying leaks are real.

**Diagnosis steps**
1. Look for subscriptions without cleanup: `setInterval`, `addEventListener`, WebSocket, observers (`ResizeObserver`, `IntersectionObserver`), third-party library instances (charts, maps).
2. Chrome Memory panel → take heap snapshots before/after mounting/unmounting the screen several times; look for "Detached" DOM nodes and growing listener counts.
3. Performance monitor → JS heap and DOM node count keep rising when navigating back and forth.

**Fixes**
```jsx
useEffect(() => {
  const onResize = () => setW(window.innerWidth);
  window.addEventListener('resize', onResize);
  const id = setInterval(tick, 1000);
  const ro = new ResizeObserver(measure);
  ro.observe(ref.current);
  return () => {
    window.removeEventListener('resize', onResize);
    clearInterval(id);
    ro.disconnect();
  };
}, []);
```
- Async work: abort with AbortController in cleanup.
- Module-level caches/stores that grow forever: add limits/eviction.
- Closures holding big data in long-lived listeners: remove listeners.

### Scenario 5 — "Hydration mismatch"
Error like "Hydration failed because the server rendered HTML didn't match the client" / "Text content does not match".

**Diagnosis steps**
1. Read the diff React prints (React 19 shows the mismatching element/text).
2. Look for non-deterministic render output: `Date.now()`, `new Date().toLocaleString()`, `Math.random()`, `typeof window !== 'undefined'` branches, `localStorage` reads in render, user-agent checks, timezone/locale differences.
3. Invalid HTML nesting: `<p><div/></p>`, `<a>` inside `<a>`, `<table>` without `<tbody>` — the browser fixes the HTML, so the DOM differs from what React expects.
4. Browser extensions injecting attributes (e.g., password managers, Grammarly) — often only on `<body>`/`<html>`.

**Fixes**
```jsx
// Client-only value: render a stable placeholder first, update after mount
function LocalTime({ iso }) {
  const [text, setText] = useState(null);
  useEffect(() => setText(new Date(iso).toLocaleTimeString()), [iso]);
  return <time dateTime={iso}>{text ?? '—'}</time>;
}
```
- Generate ids with `useId`, not random numbers.
- Make random/date values deterministic (pass from server as props).
- Fix invalid nesting.
- For unavoidable single-element text differences: `suppressHydrationWarning` (one level only — not a general fix).
- Client-only widgets: in Next.js, `dynamic(() => import('./Map'), { ssr: false })` from a Client Component.

### Bonus scenarios you may get
| Scenario | First thing to check |
|---|---|
| "Infinite re-render loop / Maximum update depth exceeded" | setState in render or in an effect whose deps change every run (object dep) |
| "Button click does nothing on the first click" | stale closure / state read right after setState |
| "List items show wrong data after deleting one" | index used as key |
| "Modal z-index / clipping issues" | render it in a portal |
| "Bundle is huge" | bundle analyzer, route-level `lazy`, heavy libs (moment/lodash) |

## 4. Alternatives and trade-offs
| Fix | When it's right | When it's a band-aid |
|---|---|---|
| `useMemo`/`memo` | measured expensive render with stable inputs | to hide state placed too high |
| `useTransition` | heavy render that can't be avoided | when the real issue is a huge unvirtualized list |
| `key` reset | whole component should start fresh for a new entity | when only one field needs resetting |
| `suppressHydrationWarning` | a timestamp text node | to silence structural mismatches |
| Removing StrictMode | never | always |

## 5. Interview follow-up questions
1. **"How do you confirm a fix worked?"** — Profile before/after with the same throttling; compare commit durations / INP.
2. **"How would you catch these before production?"** — ESLint (`react-hooks`), StrictMode in dev, RTL tests for flows, Lighthouse/Web Vitals in CI, error monitoring (Sentry) with hydration errors tagged.
3. **"What is INP?"** — Interaction to Next Paint, a Core Web Vital measuring input responsiveness; slow typing shows up here.
4. **"Effect runs twice in production — what now?"** — The component is remounting or deps are unstable; log in the cleanup to see which.
5. **"How do you find which prop broke memo?"** — Profiler "why did this render", or a temporary `useWhyDidYouUpdate`-style hook logging changed props.

## 6. Common mistakes and misconceptions
1. Guessing and adding `useMemo` everywhere before measuring.
2. Removing StrictMode or using a `didRun` ref to "fix" double effects instead of writing cleanups.
3. Disabling `exhaustive-deps` to stop re-runs.
4. Thinking React 18's removal of the unmount warning means leaks no longer matter.
5. Using `suppressHydrationWarning` on a parent to hide a child's mismatch (it's one level only).
6. Forgetting that route param changes don't remount the component.

## 7. Practice
1. Open `src/03-hooks/02-useeffect-pitfalls-and-race-conditions.jsx` and reproduce the race with fast typing — expected: out-of-order results in the buggy version.
2. In `src/03-hooks/09-useid-usetransition-usedeferredvalue.jsx`, profile the naive filter with 6x CPU throttle — expected: long tasks per keystroke; compare with the transition version.
3. In a scratch Next.js app, render `{new Date().toLocaleTimeString()}` in a page — expected: hydration warning; fix with the `LocalTime` pattern above.
4. Add a `setInterval` without cleanup to a component, toggle it on/off 10 times — expected: the callback fires 10x per second; add cleanup and verify once.
