# Interview Theory | Q02: Rapid-fire React questions — Intermediate

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question
- "Quick questions on hooks, rendering and performance."
- "When does a component re-render?"
- "useMemo vs useCallback? useEffect vs useLayoutEffect? Context vs Redux?"

## How to think about it (mentor notes)
At 3–5 YOE, interviewers expect you to explain **why**: render vs commit, referential equality, closures, batching. Give the one-liner, then the mechanism ("because the inline function is a new reference each render..."), then a trade-off. Bonus points for "I'd measure with the Profiler first".

## 2. The 30-second answer
> A component re-renders when its state changes, its parent re-renders, or a context it reads changes. Rendering calls the component function; React then diffs and commits only DOM changes. Most performance issues come from unnecessary renders of expensive subtrees or from heavy work during render; the fixes are structural (move state down, pass children), memoization (memo + useCallback/useMemo, or the React Compiler), and splitting urgent from non-urgent updates.

## 3. The deep explanation

**1. When does a component re-render?**
Its state changes (setter called with a different value by `Object.is`), its parent re-renders, or a context it consumes changes value. Props changing is a *consequence* of the parent re-rendering.

**2. Render phase vs commit phase?**
Render: React calls components and builds the new tree — must be pure, can be interrupted or repeated. Commit: React applies DOM changes, sets refs, runs layout effects; then passive effects run.

**3. What is batching?**
React groups multiple state updates into one re-render. Since React 18, this is automatic everywhere (handlers, timeouts, promises). `flushSync` opts out.

**4. useMemo vs useCallback?**
`useMemo(() => value, deps)` caches a computed value; `useCallback(fn, deps)` caches a function. `useCallback(fn, d)` ≡ `useMemo(() => fn, d)`.

**5. When is useCallback useless?**
When the function goes to a non-memoized child or a DOM element — nothing compares its identity. It's useful with `React.memo` children or as an effect dependency.

**6. What does React.memo do?**
Skips re-rendering a component if every prop is shallow-equal to last time. Breaks with inline objects/functions/children JSX.

**7. Why does a memo'd child re-render anyway?**
A prop is a new reference each render (inline `() => {}`, `{}` or `[]`), it reads context that changed, or its own state changed.

**8. useEffect vs useLayoutEffect?**
`useLayoutEffect` runs synchronously after DOM mutation and before paint — for measuring layout and avoiding flicker. `useEffect` runs after paint (usually) — for everything else.

**9. What is a stale closure?**
A callback that captured state from an old render. Example: `setInterval(() => setCount(count + 1), 1000)` with `[]` deps always adds to 0. Fix: functional update, correct deps, or a ref.
```jsx
useEffect(() => {
  const id = setInterval(() => setCount((c) => c + 1), 1000);
  return () => clearInterval(id);
}, []);
```

**10. How do you fix race conditions in data fetching effects?**
Ignore or abort stale requests in the cleanup.
```jsx
useEffect(() => {
  const ctrl = new AbortController();
  fetch(`/api?q=${q}`, { signal: ctrl.signal }).then(r => r.json()).then(setData).catch(() => {});
  return () => ctrl.abort();
}, [q]);
```

**11. useReducer vs useState?**
useReducer when several values change together or next state depends on previous + an action; logic becomes a pure, testable function. `dispatch` is stable.

**12. What is Context good for, and what's its drawback?**
Passing rarely-changing values (theme, auth, locale) deep without drilling. Drawback: every consumer re-renders when the value changes; no selectors.

**13. Context vs Redux/Zustand?**
Context is transport for a value. Stores add subscriptions with selectors (re-render only on the slice you use), middleware, devtools. Use a store for large/frequently changing shared state.

**14. Server state vs client state?**
Server state (fetched data) needs caching, deduping, refetching, invalidation → TanStack Query / SWR / RTK Query. Client state (UI toggles, form drafts) → useState/useReducer/Zustand.

**15. What are custom hooks?**
Functions starting with `use` that call other hooks to share stateful logic. Each call gets its own state.

**16. How does `key` reset a component?**
Changing a component's `key` makes React treat it as a new instance: unmount old, mount new with fresh state. `<Profile key={userId} />`.

**17. Controlled component pitfalls?**
Re-rendering the whole form on each keystroke; switching between `undefined` and a value (controlled ↔ uncontrolled warning). Use `value ?? ''`.

**18. What are error boundaries?**
Class components with `getDerivedStateFromError` / `componentDidCatch` that catch render errors in their subtree and show fallback UI. They don't catch errors in event handlers, async code, or SSR.

**19. What is Suspense?**
A boundary that shows a fallback while children are "suspended" (waiting for lazy code or data from a Suspense-enabled source). `<Suspense fallback={<Spinner/>}><Lazy/></Suspense>`.

**20. Code splitting in React?**
`const Page = lazy(() => import('./Page'))` + Suspense. Split by route first, then heavy widgets (charts, editors).

**21. What are portals?**
`createPortal(children, domNode)` renders into a different DOM node (modals, tooltips) while keeping React tree behaviour (context, event bubbling through React parents).

**22. How do events bubble through a portal?**
Through the React tree, not the DOM tree — a click in a portal modal bubbles to the React parent's `onClick`.

**23. What's the difference between `useRef` and `useState` for a timer id?**
Ref: changing it doesn't re-render, value persists — correct for ids. State would trigger useless renders.

**24. How do you avoid unnecessary effects?**
Compute derived data during render; handle user events in handlers, not in effects watching state; reset state with `key`. "You might not need an effect."

**25. Why is `useEffect(() => { setFullName(first + ' ' + last) }, [first, last])` bad?**
Extra render with stale data first, extra state to sync. Just `const fullName = first + ' ' + last`.

**26. What does `forwardRef` do, and what changed in React 19?**
Lets a function component receive a `ref` and pass it to a child. In React 19, `ref` is a regular prop for function components; forwardRef is no longer needed.

**27. Higher-order components vs render props vs hooks?**
All share logic. HOCs wrap components (`withAuth(Page)`), render props pass a function child. Hooks replaced most of both: simpler, no wrapper hell, no prop collisions.

**28. What is hydration?**
Attaching React to server-rendered HTML: React renders on the client, matches the existing DOM, and wires up events instead of recreating nodes.

**29. CSR vs SSR in one line each?**
CSR: browser downloads JS, then renders (blank first). SSR: server sends HTML (fast first paint, SEO), then hydrates for interactivity.

**30. How do you prevent XSS in React?**
JSX escapes strings by default. Risks: `dangerouslySetInnerHTML` without sanitizing, `href={userInput}` with `javascript:` URLs, and injecting into `<script>`.

**31. How do you test React components?**
React Testing Library: render, query by role/label like a user, fire events with user-event, assert on visible output. Mock network (MSW). Avoid testing implementation details.

**32. What is `useId`?**
Generates unique ids stable across server and client — for `htmlFor`/`aria-*`. Not for list keys.

**33. useTransition in one line?**
Marks a state update as non-urgent so urgent updates (typing) stay responsive; gives `isPending`.

**34. Why might `setState` with the same value still render once?**
React may render the component once more before bailing out (it needs to confirm); children won't re-render. It's an optimization detail, not a bug.

**35. How do you debug excessive re-renders?**
React DevTools Profiler ("why did this render?"), the "Highlight updates" option, render counters, and checking for unstable props/context values.

## 4. Alternatives and trade-offs
| Problem | Option A | Option B | Choose |
|---|---|---|---|
| Shared state | Context + useReducer | Zustand/Redux | A for small/rare changes, B for large/hot state |
| Fetching | useEffect + fetch | TanStack Query | B for real apps (cache, retries, dedupe) |
| Slow list | memo/useMemo | virtualization | virtualization for 1000+ rows |
| Forms | controlled inputs | React Hook Form (uncontrolled) | RHF for big forms |
| Re-render fix | memoization | restructure (move state down) | restructure first |

## 5. Interview follow-up questions
1. **"Does React.memo compare deeply?"** — No, shallow; optional custom comparator.
2. **"Is `dispatch` / `setState` stable?"** — Yes, identity never changes.
3. **"What does the React Compiler change?"** — Auto-memoizes components/values at build time, reducing manual memo/useCallback.
4. **"Can effects be async?"** — Don't make the effect function async (it must return a cleanup or nothing); define an async function inside and call it.
5. **"Where do you put a WebSocket connection?"** — In an effect with cleanup that closes it, or an external store with useSyncExternalStore.

## 6. Common mistakes and misconceptions
1. Wrapping everything in useMemo/useCallback without measuring.
2. Missing effect dependencies to "make it run once".
3. Storing derived data in state.
4. One giant context for the whole app.
5. Thinking batching doesn't apply to async code (it does since React 18).
6. Expecting error boundaries to catch event-handler errors.

## 7. Practice
1. Open `src/03-hooks/05-usecallback-and-react-memo.jsx` in the gallery; break and fix the memo yourself — expected: render counts change accordingly.
2. Write an interval counter with `[]` deps using `count + 1` — expected: stuck at 1; fix with a functional update.
3. Replace a fetch-in-effect with an AbortController version and type fast in a search box — expected: no out-of-order results.
4. Time yourself answering 10 random questions from this list; aim for under 30 seconds each.
