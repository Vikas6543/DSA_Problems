# Interview Theory | Q03: Rapid-fire React questions — Advanced

**Difficulty:** Advanced
**Interview Importance:** Frequently Asked

## 1. The question
- "Explain Fiber / concurrent rendering / lanes."
- "How do Server Components differ from SSR?"
- "Why is the render phase allowed to run twice?"
- "What changed in React 18 and 19?"

## How to think about it (mentor notes)
Advanced rapid-fire tests your mental model of React's internals and the modern (18/19, RSC) architecture. Answer with the mechanism, then the practical consequence for app code ("…which is why render must be pure"). If you don't know an exact internal name, explain the idea — don't invent APIs.

## 2. The 30-second answer
> React splits work into an interruptible render phase and a synchronous commit phase. Fiber is the data structure that makes this possible: each component is a unit of work that React can pause, resume, prioritize (lanes), or throw away. This enables concurrent features like transitions and Suspense, and it's why render must be pure. On top of that, React Server Components move some components to the server entirely: they render to a serialized tree, send no JS for themselves, and compose with Client Components that hydrate.

## 3. The deep explanation

**1. What is Fiber?**
React's reconciler architecture (since 16). A fiber is an object per component instance holding type, props, state (hook list), effects flags, and links (`child`, `sibling`, `return`). Work is a loop over fibers, so React can pause between units.

**2. Current tree vs work-in-progress tree?**
React keeps the committed `current` tree and builds a `workInProgress` tree during render (double buffering). On commit, WIP becomes current. Interrupted work is just discarded.

**3. What are lanes?**
A bitmask priority model. Each update gets a lane (sync/discrete input, continuous input, default, transition, idle…). React renders the highest-priority lanes first and can batch updates sharing a lane.

**4. What does "concurrent rendering" mean?**
React can prepare multiple versions of the UI, yield to the browser mid-render, and abandon outdated work. It's opt-in per update (transitions, deferred values, Suspense), not a global mode.

**5. Why can React call your component twice?**
Interrupted/abandoned renders, StrictMode double rendering, and Suspense retries. Therefore render must be pure and idempotent.

**6. What is tearing?**
Different components showing different versions of external data in one commit because the render yielded and the store changed. `useSyncExternalStore` prevents it by forcing a synchronous re-render when a snapshot changes.

**7. How does Suspense work under the hood?**
A component "suspends" by throwing a promise (or using `use(promise)`). React catches it at the nearest Suspense boundary, shows the fallback, and retries when the promise resolves.

**8. Transition + Suspense interaction?**
In a transition, React keeps showing the old UI instead of replacing visible content with a fallback; `isPending` signals the wait. That's how routers avoid flashing spinners on navigation.

**9. What is selective hydration?**
With streaming SSR, React hydrates Suspense boundaries independently and prioritizes the one the user interacts with first.

**10. Streaming SSR?**
`renderToPipeableStream` / `renderToReadableStream` send the HTML shell immediately and stream each Suspense boundary's HTML (with inline scripts to swap it in) as data resolves.

**11. RSC vs SSR?**
SSR renders Client Components to HTML for the first load; their JS still ships and hydrates. Server Components run only on the server (at build or request time), never hydrate, ship zero JS for themselves, and can access the DB/filesystem directly. They're complementary — Next.js App Router uses both.

**12. What is the RSC payload?**
A serialized description of the server-rendered tree (elements, props, references to Client Component modules) that the client React reconstructs. Used on navigations without full HTML.

**13. What can't Server Components do?**
No state, no effects, no browser APIs, no event handlers, no context consumption. Props passed to Client Components must be serializable (no functions, except Server Actions).

**14. What does `'use client'` actually mean?**
It marks a **module boundary**: this file and everything it imports become part of the client bundle. Server Components can render it and pass serializable props (and server-rendered `children`).

**15. What are Server Actions / Server Functions?**
Async functions marked `'use server'` that the client can call (forms, buttons). React serializes arguments, POSTs to the server, and the result can trigger revalidation. Treat them like public API endpoints: validate and authorize.

**16. React 19 Actions on the client?**
`startTransition(async () => ...)`, `useActionState`, `useFormStatus`, `useOptimistic`, and `<form action={fn}>` manage pending/error/optimistic state for async mutations.
```jsx
const [state, formAction, isPending] = useActionState(async (prev, formData) => {
  const res = await save(formData);
  return res.error ?? null;
}, null);
return <form action={formAction}>…<button disabled={isPending}>Save</button></form>;
```

**17. What is `use()`?**
Reads a promise (suspends until resolved) or a context. Unlike other hooks it can be called conditionally. Promises should come from a cache/framework, not be created during render.

**18. What is `useOptimistic`?**
Shows an optimistic state during an async action, automatically reverting to the real state when the action finishes or fails.

**19. The React Compiler?**
A build-time compiler that analyzes components and inserts memoization automatically. Requires code to follow the Rules of React (pure render, no mutation of props/state). Makes most manual memo/useCallback unnecessary.

**20. Reconciliation heuristics — why O(n), not O(n³)?**
Two assumptions: elements of different types produce different trees (replace the subtree), and keys identify children across renders. So React compares level by level instead of a general tree diff.

**21. What happens when a component's type changes at the same position?**
`<A/>` → `<B/>` at the same spot: A's subtree unmounts (state lost), B mounts fresh. Defining components inside other components causes this every render.

**22. Why is defining a component inside another component bad?**
Each parent render creates a new function → new type → React unmounts and remounts the child, losing state and focus.

**23. Effects order on mount and update?**
Children before parents. Layout effect cleanups/setups run synchronously in commit; passive effects run later, with all cleanups (from the previous render) before all setups.

**24. How does `setState` during render work?**
Allowed only for the component's own state (e.g. "storing info from previous renders"); React re-runs the component immediately before committing. Setting another component's state during render warns.

**25. Bail-out mechanics?**
If a state update produces an `Object.is`-equal value, React can skip rendering. If props, state, and context are unchanged and the element is the same reference, React reuses the subtree (that's why passing `children` avoids re-renders).

**26. Why do "children as props" avoid re-renders?**
`<Parent><Child/></Parent>`: `<Child/>` element is created by the grandparent. When Parent's own state changes, `props.children` is the same object, so React skips Child.

**27. Context propagation internals?**
When a Provider value changes, React walks down to find fibers that read that context and schedules them, even through memo'd parents.

**28. How do you avoid hydration mismatches?**
Render the same thing on server and client: no `Date.now()`, `Math.random()`, `window` checks, or locale-dependent formatting in render. Move client-only values into effects, or use `suppressHydrationWarning` for unavoidable text (timestamps).

**29. `useSyncExternalStore` vs `useEffect` subscription?**
uSES reads the snapshot synchronously during render, handles SSR snapshots, and avoids tearing; the effect version can miss updates and tear.

**30. How do keys interact with state preservation?**
State is tied to position + type + key. Same key at a different position in a keyed list → preserved and moved. Different key at the same position → reset.

**31. What is the "Rules of React" purity contract?**
Components and hooks must be idempotent; props, state, and hook return values are immutable; values passed to JSX shouldn't be mutated afterwards; side effects run outside render.

**32. What is `startTransition` vs `setTimeout`?**
`setTimeout` just delays; it still produces a blocking render later. A transition renders interruptibly and can be abandoned when newer updates arrive.

**33. How does React handle errors in concurrent renders?**
It may retry rendering synchronously once before showing the nearest error boundary, to rule out a transient inconsistency.

**34. What are `onCaughtError` / `onUncaughtError`?**
React 19 `createRoot` options to report errors caught by boundaries vs uncaught ones (e.g. to logging services).

**35. Activity / Offscreen?**
`<Activity mode="visible" | "hidden">` (stable since React 19.2; earlier experimental builds called it Offscreen). It hides a subtree without unmounting it. The state and DOM are kept, effects are cleaned up while it's hidden, and hidden content can pre-render at low priority. Use it for tabs, back-navigation and prefetching the next screen. Describe it as "keep-alive for React": `import { Activity } from 'react'`.

**36. How would you profile a slow interaction?**
React DevTools Profiler (commit durations, why each component rendered), Chrome Performance panel (long tasks, layout/paint), and the INP metric for real users.

## 4. Alternatives and trade-offs
| Technique | Solves | Doesn't solve |
|---|---|---|
| useTransition / useDeferredValue | blocking renders while typing | network latency, request count |
| Debounce | request count | slow rendering |
| Virtualization | huge lists | expensive single components |
| RSC | JS bundle size, data waterfalls to the client | interactivity (still needs Client Components) |
| React Compiler | manual memo boilerplate | algorithmic slowness, huge DOM |

## 5. Interview follow-up questions
1. **"Why not make everything a Server Component?"** — Interactivity (state, effects, events, browser APIs) needs Client Components.
2. **"Can a Client Component import a Server Component?"** — Not directly; pass it as `children`/props from a Server parent.
3. **"Is concurrent rendering multi-threaded?"** — No, single thread; it's cooperative scheduling with yielding.
4. **"What happens to effects of an abandoned render?"** — They never run; effects only run for committed trees.
5. **"Do transitions apply to external stores?"** — No, store updates via uSES are always synchronous.

## 6. Common mistakes and misconceptions
1. "RSC = SSR" — different things that work together.
2. "Concurrent mode makes renders faster" — it makes them interruptible.
3. Side effects in render because "it only renders once".
4. Passing functions from Server to Client Components (not serializable, unless Server Actions).
5. Treating Server Actions as private — they're HTTP endpoints.
6. Creating promises during render and passing them to `use()` → infinite suspense.

## 7. Practice
1. Open `src/03-hooks/09-useid-usetransition-usedeferredvalue.jsx`, record a Performance profile while typing in the naive vs transition filter — expected: long tasks in the naive one, short chunks in the transition one.
2. In a scratch Next.js app, make a Server Component that reads a file with `fs` and passes data to a Client Component counter — expected: `fs` code absent from the client bundle.
3. Define a component inside another, type into its input, and trigger a parent re-render — expected: input loses focus/state.
4. Explain Fiber, lanes, and tearing to a rubber duck in under 2 minutes total.
