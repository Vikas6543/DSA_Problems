# React & Next.js Interview Preparation

A structured path from React basics to advanced React, Next.js and machine-coding rounds, aimed at frontend developers with 3–5 years of experience. It continues the vanilla-JS repo in [`../claudai`](../claudai/README.md).

**120 questions** across **14 topics**: **88** runnable demos with tests and **32** theory notes.

Each **demo** question is a `.jsx`/`.tsx` file containing:

1. Problem statement, plus mentor notes on how to think about it
2. Approach 1: the naive or buggy version, with its problem visible in the demo
3. Approach 2: the correct or optimized version, and why it works
4. Approach 3: alternatives, and which to use in an interview
5. Follow-up questions
6. Common mistakes
7. A live demo and a sibling `.test.jsx` file

Each **theory** note (`.md`) has a 30-second answer, a deep explanation with code, trade-offs, follow-ups, common mistakes and practice tasks.

## How to use this repo

```bash
npm install          # first time only
npm run dev          # open the gallery: every question, demos running live
npm test             # run every test
npx vitest run src/03-hooks       # test one topic
npm run readme       # refresh this README (keeps your ticks)
```

**For each question:**

1. Read the problem statement and mentor notes. Close the file.
2. Build it yourself in a scratch component, or answer out loud for theory notes. Spend 15–25 minutes.
3. Open the demo in the gallery and compare Approach 1 with Approach 2. Make sure you can explain the bug.
4. Read the approaches, follow-ups and common mistakes.
5. Read the test file. Could you have written those tests?
6. Tick the box below. Rebuild it from scratch 3 days later.

Do the **Frequently Asked** questions in every topic first.

## Learning roadmap

### Phase 1 — React foundations (Weeks 1–2, 18 questions)

How React renders, what state really is, and why components re-render.

- [`01-react-fundamentals`](#01-react-fundamentals): JSX, components, props, events, lists and keys, forms (10)
- [`02-state-and-rendering`](#02-state-and-rendering): State snapshots, immutability, re-renders, batching, reconciliation (8)

### Phase 2 — Hooks (Weeks 3–4, 24 questions)

The most-asked area. Know every built-in hook and be able to write custom hooks live.

- [`03-hooks`](#03-hooks): Every built-in hook, its pitfalls, and how hooks work internally (12)
- [`04-custom-hooks`](#04-custom-hooks): The custom hooks interviewers ask you to write (12)

### Phase 3 — Patterns, performance and state (Weeks 5–6, 18 questions)

What separates a 4-year developer from a junior: reusable component APIs, profiling, choosing state tools.

- [`05-advanced-patterns`](#05-advanced-patterns): HOCs, render props, compound components, portals, error boundaries, Suspense (9)
- [`06-performance`](#06-performance): Diagnosing and fixing re-renders, context splitting, virtualization (5)
- [`07-state-management`](#07-state-management): Context + reducer, Redux Toolkit, a mini Zustand, TanStack Query (4)

### Phase 4 — Modern React and the ecosystem (Weeks 7–8, 19 questions)

React 19, routing, testing and TypeScript: the daily-work questions.

- [`08-react-19-features`](#08-react-19-features): Actions, useActionState, useOptimistic, use(), React Compiler (6)
- [`09-routing`](#09-routing): React Router essentials and a router built from scratch (4)
- [`10-testing`](#10-testing): React Testing Library, async tests, testing hooks, test strategy (4)
- [`11-typescript-with-react`](#11-typescript-with-react): Typing props, hooks, events, generic components, unions (5)

### Phase 5 — Machine coding (Weeks 9–10, 20 questions)

Build each one in 60–90 minutes before reading the solution.

- [`12-machine-coding`](#12-machine-coding): Timed React UI builds, as in a real interview round (20)

### Phase 6 — Next.js (Week 11, 16 questions)

Rendering strategies, Server vs Client Components, caching. Asked whenever Next.js is on your CV.

- [`13-nextjs`](#13-nextjs): App Router, Server Components, data fetching and caching, rendering strategies (16)

### Phase 7 — Interview theory and revision (Week 12, 5 questions)

Rapid-fire revision, debugging scenarios and system design basics.

- [`14-interview-theory`](#14-interview-theory): Rapid-fire Q&A, debugging scenarios, frontend system design (5)

## Difficulty distribution

| Topic | Beginner | Intermediate | Advanced | Frequently Asked | Total |
|---|---:|---:|---:|---:|---:|
| 01-react-fundamentals | 7 | 3 | 0 | 8 | 10 |
| 02-state-and-rendering | 3 | 4 | 1 | 6 | 8 |
| 03-hooks | 2 | 5 | 5 | 8 | 12 |
| 04-custom-hooks | 1 | 9 | 2 | 5 | 12 |
| 05-advanced-patterns | 0 | 5 | 4 | 4 | 9 |
| 06-performance | 0 | 3 | 2 | 3 | 5 |
| 07-state-management | 0 | 3 | 1 | 3 | 4 |
| 08-react-19-features | 0 | 4 | 2 | 1 | 6 |
| 09-routing | 1 | 2 | 1 | 2 | 4 |
| 10-testing | 0 | 4 | 0 | 2 | 4 |
| 11-typescript-with-react | 1 | 2 | 2 | 3 | 5 |
| 12-machine-coding | 6 | 8 | 6 | 11 | 20 |
| 13-nextjs | 2 | 10 | 4 | 9 | 16 |
| 14-interview-theory | 1 | 1 | 3 | 4 | 5 |
| **Total** | **24** | **63** | **33** | **69** | **120** |

By interview importance: **69** Frequently Asked, **43** Moderately Asked, **8** Less Common.

## Progress tracker

**Completed: 0 / 120.** Tick a box when you can do the question from scratch. The count updates when you run `npm run readme`. A 📖 marks a theory note; everything else has a live demo.

### 01-react-fundamentals

JSX, components, props, events, lists and keys, forms. 0 / 10 done.

- [ ] [Q01: What is React? Virtual DOM and reconciliation](src/01-react-fundamentals/01-what-is-react-virtual-dom-and-reconciliation.md) 📖 · Beginner · Frequently Asked
- [ ] [Q02: JSX under the hood](src/01-react-fundamentals/02-jsx-under-the-hood.jsx) · Beginner · Frequently Asked
- [ ] [Q03: Components and props](src/01-react-fundamentals/03-components-and-props.jsx) · Beginner · Frequently Asked
- [ ] [Q04: Conditional rendering](src/01-react-fundamentals/04-conditional-rendering.jsx) · Beginner · Frequently Asked
- [ ] [Q05: Lists and keys](src/01-react-fundamentals/05-lists-and-keys.jsx) · Beginner · Frequently Asked
- [ ] [Q06: Handling events](src/01-react-fundamentals/06-handling-events.jsx) · Beginner · Frequently Asked
- [ ] [Q07: Controlled vs uncontrolled inputs](src/01-react-fundamentals/07-controlled-vs-uncontrolled-inputs.jsx) · Beginner · Frequently Asked
- [ ] [Q08: Sign-up form with validation](src/01-react-fundamentals/08-forms-with-validation.jsx) · Intermediate · Frequently Asked
- [ ] [Q09: Class components and lifecycle methods (mapped to hooks)](src/01-react-fundamentals/09-class-components-and-lifecycle.jsx) · Intermediate · Moderately Asked
- [ ] [Q10: Composition and children (slots, composition vs inheritance)](src/01-react-fundamentals/10-composition-and-children.jsx) · Intermediate · Moderately Asked

### 02-state-and-rendering

State snapshots, immutability, re-renders, batching, reconciliation. 0 / 8 done.

- [ ] [Q01: useState deep dive — snapshots, updaters, lazy init](src/02-state-and-rendering/01-usestate-deep-dive.jsx) · Beginner · Frequently Asked
- [ ] [Q02: State immutability — updating objects and arrays](src/02-state-and-rendering/02-state-immutability-objects-and-arrays.jsx) · Beginner · Frequently Asked
- [ ] [Q03: Lifting state up — keep two sibling inputs in sync](src/02-state-and-rendering/03-lifting-state-up.jsx) · Beginner · Frequently Asked
- [ ] [Q04: When does a component re-render?](src/02-state-and-rendering/04-when-does-a-component-rerender.jsx) · Intermediate · Frequently Asked
- [ ] [Q05: Derived state — stop syncing state with useEffect](src/02-state-and-rendering/05-derived-state-and-avoiding-redundant-state.jsx) · Intermediate · Moderately Asked
- [ ] [Q06: Batching and the update queue — "predict the count"](src/02-state-and-rendering/06-batching-and-update-queue-output-questions.jsx) · Intermediate · Frequently Asked
- [ ] [Q07: Resetting state with key (state lives at a position in the tree)](src/02-state-and-rendering/07-resetting-state-with-key.jsx) · Intermediate · Moderately Asked
- [ ] [Q08: Reconciliation, diffing and Fiber](src/02-state-and-rendering/08-reconciliation-diffing-and-fiber.md) 📖 · Advanced · Frequently Asked

### 03-hooks

Every built-in hook, its pitfalls, and how hooks work internally. 0 / 12 done.

- [ ] [Q01: useEffect deep dive — dependency arrays, cleanup timing, StrictMode](src/03-hooks/01-useeffect-deep-dive.jsx) · Beginner · Frequently Asked
- [ ] [Q02: useEffect pitfalls — infinite loops, object deps, stale closures, fetch races](src/03-hooks/02-useeffect-pitfalls-and-race-conditions.jsx) · Intermediate · Frequently Asked
- [ ] [Q03: useRef — DOM access and mutable values that don't re-render](src/03-hooks/03-useref-dom-access-and-mutable-values.jsx) · Beginner · Frequently Asked
- [ ] [Q04: useMemo — cache expensive calculations and keep references stable](src/03-hooks/04-usememo.jsx) · Intermediate · Frequently Asked
- [ ] [Q05: useCallback + React.memo — stop a memoized child re-rendering](src/03-hooks/05-usecallback-and-react-memo.jsx) · Intermediate · Frequently Asked
- [ ] [Q06: useReducer — a shopping cart as a state machine](src/03-hooks/06-usereducer.jsx) · Intermediate · Frequently Asked
- [ ] [Q07: useContext — theme & auth without prop drilling](src/03-hooks/07-usecontext.jsx) · Intermediate · Frequently Asked
- [ ] [Q08: useLayoutEffect vs useEffect — measure before paint](src/03-hooks/08-uselayouteffect-vs-useeffect.jsx) · Advanced · Moderately Asked
- [ ] [Q09: useId, useTransition, useDeferredValue — concurrent UI hooks](src/03-hooks/09-useid-usetransition-usedeferredvalue.jsx) · Advanced · Moderately Asked
- [ ] [Q10: forwardRef, ref as a prop (React 19) & useImperativeHandle](src/03-hooks/10-forwardref-ref-as-prop-and-useimperativehandle.jsx) · Advanced · Less Common
- [ ] [Q11: useSyncExternalStore — subscribe to data React doesn't own](src/03-hooks/11-usesyncexternalstore.jsx) · Advanced · Less Common
- [ ] [Q12: Rules of Hooks and how hooks work internally](src/03-hooks/12-rules-of-hooks-and-how-hooks-work-internally.md) 📖 · Advanced · Frequently Asked

### 04-custom-hooks

The custom hooks interviewers ask you to write. 0 / 12 done.

- [ ] [Q01: useToggle & useCounter — what makes a custom hook](src/04-custom-hooks/01-use-toggle-and-use-counter.jsx) · Beginner · Frequently Asked
- [ ] [Q02: useFetch — data, loading, error, abort and refetch](src/04-custom-hooks/02-use-fetch.jsx) · Intermediate · Frequently Asked
- [ ] [Q03: useDebounce — debounce a fast-changing value](src/04-custom-hooks/03-use-debounce.jsx) · Intermediate · Frequently Asked
- [ ] [Q04: useThrottle — throttle a value and a callback](src/04-custom-hooks/04-use-throttle.jsx) · Intermediate · Moderately Asked
- [ ] [Q05: useLocalStorage — state that survives a page reload](src/04-custom-hooks/05-use-local-storage.jsx) · Intermediate · Frequently Asked
- [ ] [Q06: usePrevious — remember the value from the last render](src/04-custom-hooks/06-use-previous.jsx) · Intermediate · Moderately Asked
- [ ] [Q07: useWindowSize & useMediaQuery — responsive hooks](src/04-custom-hooks/07-use-window-size-and-media-query.jsx) · Intermediate · Moderately Asked
- [ ] [Q08: useClickOutside — close a dropdown on outside click / Escape](src/04-custom-hooks/08-use-click-outside.jsx) · Intermediate · Frequently Asked
- [ ] [Q09: useInterval — setInterval without stale closures](src/04-custom-hooks/09-use-interval.jsx) · Intermediate · Moderately Asked
- [ ] [Q10: useIntersectionObserver — lazy images & infinite lists](src/04-custom-hooks/10-use-intersection-observer.jsx) · Advanced · Moderately Asked
- [ ] [Q11: useOnlineStatus — useEffect vs useSyncExternalStore](src/04-custom-hooks/11-use-online-status.jsx) · Intermediate · Less Common
- [ ] [Q12: useForm — values, errors, touched, validate, submit](src/04-custom-hooks/12-use-form.jsx) · Advanced · Moderately Asked

### 05-advanced-patterns

HOCs, render props, compound components, portals, error boundaries, Suspense. 0 / 9 done.

- [ ] [Q01: Higher-Order Components (withLoading, withAuth)](src/05-advanced-patterns/01-higher-order-components.jsx) · Intermediate · Frequently Asked
- [ ] [Q02: Render Props (MouseTracker, DataFetcher)](src/05-advanced-patterns/02-render-props.jsx) · Intermediate · Moderately Asked
- [ ] [Q03: Compound Components (Tabs and Accordion with context)](src/05-advanced-patterns/03-compound-components.jsx) · Advanced · Moderately Asked
- [ ] [Q04: Controlled vs Uncontrolled Component API (Toggle and Accordion)](src/05-advanced-patterns/04-controlled-vs-uncontrolled-component-api.jsx) · Advanced · Less Common
- [ ] [Q05: Portals and Modals (createPortal, event bubbling)](src/05-advanced-patterns/05-portals-and-modals.jsx) · Intermediate · Moderately Asked
- [ ] [Q06: Error Boundaries (fallback, reset, and what they don't catch)](src/05-advanced-patterns/06-error-boundaries.jsx) · Intermediate · Frequently Asked
- [ ] [Q07: Lazy Loading, Suspense and Code Splitting](src/05-advanced-patterns/07-lazy-loading-suspense-and-code-splitting.jsx) · Intermediate · Frequently Asked
- [ ] [Q08: Context + useReducer as a global store](src/05-advanced-patterns/08-context-plus-reducer-global-state.jsx) · Advanced · Frequently Asked
- [ ] [Q09: Polymorphic components with the `as` prop](src/05-advanced-patterns/09-polymorphic-as-prop-component.jsx) · Advanced · Less Common

### 06-performance

Diagnosing and fixing re-renders, context splitting, virtualization. 0 / 5 done.

- [ ] [Q01: Identifying and fixing unnecessary re-renders](src/06-performance/01-identifying-unnecessary-rerenders.jsx) · Intermediate · Frequently Asked
- [ ] [Q02: State colocation — moving state down and lifting content up](src/06-performance/02-state-colocation-and-moving-state-down.jsx) · Intermediate · Moderately Asked
- [ ] [Q03: Splitting context for performance](src/06-performance/03-splitting-context-for-performance.jsx) · Advanced · Moderately Asked
- [ ] [Q04: Virtualize a 10,000-row list from scratch (windowing)](src/06-performance/04-virtualized-long-list-from-scratch.jsx) · Advanced · Frequently Asked
- [ ] [Q05: React performance checklist and Core Web Vitals](src/06-performance/05-performance-checklist-and-web-vitals.md) 📖 · Intermediate · Frequently Asked

### 07-state-management

Context + reducer, Redux Toolkit, a mini Zustand, TanStack Query. 0 / 4 done.

- [ ] [Q01: Choosing a state management approach](src/07-state-management/01-choosing-state-management.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q02: Redux Toolkit with createAsyncThunk](src/07-state-management/02-redux-toolkit-with-async-thunk.jsx) · Intermediate · Frequently Asked
- [ ] [Q03: Build a mini Zustand store (useSyncExternalStore)](src/07-state-management/03-build-a-mini-zustand-store.jsx) · Advanced · Moderately Asked
- [ ] [Q04: Server state with TanStack Query](src/07-state-management/04-server-state-with-tanstack-query.jsx) · Intermediate · Frequently Asked

### 08-react-19-features

Actions, useActionState, useOptimistic, use(), React Compiler. 0 / 6 done.

- [ ] [Q01: Actions and useActionState — async submit with pending and errors](src/08-react-19-features/01-actions-and-useactionstate.jsx) · Intermediate · Frequently Asked
- [ ] [Q02: useOptimistic — instant UI with automatic rollback](src/08-react-19-features/02-useoptimistic.jsx) · Intermediate · Moderately Asked
- [ ] [Q03: The use() API — reading promises and context](src/08-react-19-features/03-use-api-with-promises-and-context.jsx) · Advanced · Moderately Asked
- [ ] [Q04: Form actions and useFormStatus — <form action={fn}> with a smart SubmitButton](src/08-react-19-features/04-form-actions-and-useformstatus.jsx) · Intermediate · Moderately Asked
- [ ] [Q05: ref as a prop, <Context> as provider, document metadata and other React 19 changes](src/08-react-19-features/05-ref-as-prop-metadata-and-other-react-19-changes.md) 📖 · Intermediate · Moderately Asked
- [ ] [Q06: React Compiler — automatic memoization and what it means for useMemo/useCallback](src/08-react-19-features/06-react-compiler.md) 📖 · Advanced · Less Common

### 09-routing

React Router essentials and a router built from scratch. 0 / 4 done.

- [ ] [Q01: React Router basics — Routes, Link/NavLink, nested layouts with Outlet, 404](src/09-routing/01-react-router-basics-and-nested-routes.jsx) · Beginner · Frequently Asked
- [ ] [Q02: Protected routes — redirect to login and back after sign-in](src/09-routing/02-protected-routes-and-auth.jsx) · Intermediate · Frequently Asked
- [ ] [Q03: URL params, search params and navigation — the URL as state](src/09-routing/03-url-params-search-params-and-navigation.jsx) · Intermediate · Moderately Asked
- [ ] [Q04: Build a mini router from scratch — Router, Routes/Route, Link, useParams](src/09-routing/04-build-a-mini-router-from-scratch.jsx) · Advanced · Moderately Asked

### 10-testing

React Testing Library, async tests, testing hooks, test strategy. 0 / 4 done.

- [ ] [Q01: React Testing Library basics — queries, user-event and what not to test](src/10-testing/01-react-testing-library-basics.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q02: Testing async components and mocking APIs — findBy, waitFor, vi.fn and vi.spyOn](src/10-testing/02-testing-async-components-and-mocking-apis.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q03: Testing custom hooks and context — renderHook, wrapper providers and act](src/10-testing/03-testing-custom-hooks-and-context.md) 📖 · Intermediate · Moderately Asked
- [ ] [Q04: Testing strategy — the pyramid/trophy, unit vs integration vs e2e, mocking boundaries and coverage](src/10-testing/04-testing-strategy-and-what-to-test.md) 📖 · Intermediate · Moderately Asked

### 11-typescript-with-react

Typing props, hooks, events, generic components, unions. 0 / 5 done.

- [ ] [Q01: Typing props and children](src/11-typescript-with-react/01-typing-props-and-children.tsx) · Beginner · Frequently Asked
- [ ] [Q02: Typing hooks: useState, useRef, useReducer and useContext](src/11-typescript-with-react/02-typing-hooks-state-ref-reducer-context.tsx) · Intermediate · Frequently Asked
- [ ] [Q03: Typing events and forms](src/11-typescript-with-react/03-typing-events-and-forms.tsx) · Intermediate · Frequently Asked
- [ ] [Q04: Generic components: List<T> and Select<T>](src/11-typescript-with-react/04-generic-components.tsx) · Advanced · Moderately Asked
- [ ] [Q05: Discriminated unions for props and state — make impossible states impossible](src/11-typescript-with-react/05-discriminated-unions-for-props-and-state.tsx) · Advanced · Moderately Asked

### 12-machine-coding

Timed React UI builds, as in a real interview round. 0 / 20 done.

- [ ] [Q01: Counter and Todo App (add / edit / toggle / delete / filter)](src/12-machine-coding/01-counter-and-todo-app.jsx) · Beginner · Frequently Asked
- [ ] [Q02: Accordion (single vs multiple open, keyboard, aria-expanded)](src/12-machine-coding/02-accordion.jsx) · Beginner · Frequently Asked
- [ ] [Q03: Tabs (tablist / tab / tabpanel roles, arrow keys)](src/12-machine-coding/03-tabs.jsx) · Beginner · Frequently Asked
- [ ] [Q04: Star Rating (hover preview, click to set, half stars)](src/12-machine-coding/04-star-rating.jsx) · Beginner · Frequently Asked
- [ ] [Q05: Modal Dialog (portal, Escape, focus trap, scroll lock)](src/12-machine-coding/05-modal-dialog.jsx) · Intermediate · Frequently Asked
- [ ] [Q06: Autocomplete Search (debounce, cache, race-safe, keyboard)](src/12-machine-coding/06-autocomplete-search.jsx) · Advanced · Frequently Asked
- [ ] [Q07: Pagination with API (server-side, ellipsis, loading)](src/12-machine-coding/07-pagination-with-api.jsx) · Intermediate · Frequently Asked
- [ ] [Q08: Infinite Scroll (IntersectionObserver + Load more fallback)](src/12-machine-coding/08-infinite-scroll.jsx) · Intermediate · Frequently Asked
- [ ] [Q09: OTP Input (auto-advance, backspace, paste, digits only)](src/12-machine-coding/09-otp-input.jsx) · Intermediate · Frequently Asked
- [ ] [Q10: Progress Bar (animated, accessible, value clamping)](src/12-machine-coding/10-progress-bar.jsx) · Beginner · Moderately Asked
- [ ] [Q11: Countdown timer (start / pause / reset, drift-safe)](src/12-machine-coding/11-countdown-timer.jsx) · Intermediate · Moderately Asked
- [ ] [Q12: Nested comments (reply / edit / delete, any depth)](src/12-machine-coding/12-nested-comments.jsx) · Advanced · Moderately Asked
- [ ] [Q13: File explorer (recursive tree, add / delete, expand)](src/12-machine-coding/13-file-explorer.jsx) · Advanced · Moderately Asked
- [ ] [Q14: Multi-step form (wizard with per-step validation)](src/12-machine-coding/14-multi-step-form.jsx) · Intermediate · Moderately Asked
- [ ] [Q15: Data table (sort, filter, paginate)](src/12-machine-coding/15-data-table-sort-filter-paginate.jsx) · Advanced · Frequently Asked
- [ ] [Q16: Toast notifications (context + useToast, portal)](src/12-machine-coding/16-toast-notifications.jsx) · Advanced · Moderately Asked
- [ ] [Q17: Drag-and-drop reorderable list (+ keyboard)](src/12-machine-coding/17-drag-and-drop-list.jsx) · Advanced · Less Common
- [ ] [Q18: Image carousel (prev/next, dots, autoplay)](src/12-machine-coding/18-image-carousel.jsx) · Intermediate · Moderately Asked
- [ ] [Q19: Theme switcher (dark mode with context)](src/12-machine-coding/19-theme-switcher-dark-mode.jsx) · Beginner · Moderately Asked
- [ ] [Q20: Shopping cart (useReducer, totals)](src/12-machine-coding/20-shopping-cart.jsx) · Intermediate · Frequently Asked

### 13-nextjs

App Router, Server Components, data fetching and caching, rendering strategies. 0 / 16 done.

- [ ] [Q01: Why Next.js? Rendering strategies — CSR vs SSR vs SSG vs ISR vs streaming](src/13-nextjs/01-why-nextjs-and-rendering-strategies.md) 📖 · Beginner · Frequently Asked
- [ ] [Q02: App Router file conventions — pages, layouts, templates, route groups and navigation](src/13-nextjs/02-app-router-file-conventions-layouts-and-pages.md) 📖 · Beginner · Frequently Asked
- [ ] [Q03: Server Components vs Client Components — the "use client" boundary](src/13-nextjs/03-server-components-vs-client-components.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q04: Data fetching, caching and revalidation — fetch, revalidate, tags, "use cache" and ISR](src/13-nextjs/04-data-fetching-caching-and-revalidation.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q05: Server Actions and mutations — "use server", forms, revalidation and security](src/13-nextjs/05-server-actions-and-mutations.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q06: Route Handlers and API routes — app/api/.../route.ts vs pages/api](src/13-nextjs/06-route-handlers-and-api-routes.md) 📖 · Intermediate · Moderately Asked
- [ ] [Q07: Dynamic Routes, Catch-all Segments and generateStaticParams](src/13-nextjs/07-dynamic-routes-and-generatestaticparams.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q08: loading.tsx, error.tsx, not-found.tsx and Streaming with Suspense](src/13-nextjs/08-loading-error-not-found-and-streaming.md) 📖 · Intermediate · Moderately Asked
- [ ] [Q09: Middleware (proxy.ts), Authentication and Protecting Routes and Data](src/13-nextjs/09-middleware-proxy-and-authentication.md) 📖 · Advanced · Frequently Asked
- [ ] [Q10: Metadata and SEO — metadata, generateMetadata, OG Images, Sitemap and Robots](src/13-nextjs/10-metadata-and-seo.md) 📖 · Intermediate · Moderately Asked
- [ ] [Q11: Image, Font and Script Optimization — next/image, next/font, next/script](src/13-nextjs/11-image-font-and-script-optimization.md) 📖 · Intermediate · Moderately Asked
- [ ] [Q12: Pages Router vs App Router — getServerSideProps, getStaticProps, _app and _document Mapped](src/13-nextjs/12-pages-router-vs-app-router.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q13: Hydration and Hydration Errors — Causes, Fixes, suppressHydrationWarning, ssr:false](src/13-nextjs/13-hydration-and-hydration-errors.md) 📖 · Advanced · Frequently Asked
- [ ] [Q14: Parallel Routes and Intercepting Routes — @slot, default.tsx and the (.)photo Modal Pattern](src/13-nextjs/14-parallel-and-intercepting-routes.md) 📖 · Advanced · Less Common
- [ ] [Q15: Environment Variables, next.config and Deployment — NEXT_PUBLIC_, Standalone Output, Edge vs Node](src/13-nextjs/15-environment-variables-config-and-deployment.md) 📖 · Intermediate · Moderately Asked
- [ ] [Q16: Next.js Performance and Best Practices — Client JS, Streaming, Caching Layers, Bundle Analysis](src/13-nextjs/16-nextjs-performance-and-best-practices.md) 📖 · Advanced · Moderately Asked

### 14-interview-theory

Rapid-fire Q&A, debugging scenarios, frontend system design. 0 / 5 done.

- [ ] [Q01: Rapid-fire React questions — Beginner](src/14-interview-theory/01-rapid-fire-beginner.md) 📖 · Beginner · Frequently Asked
- [ ] [Q02: Rapid-fire React questions — Intermediate](src/14-interview-theory/02-rapid-fire-intermediate.md) 📖 · Intermediate · Frequently Asked
- [ ] [Q03: Rapid-fire React questions — Advanced](src/14-interview-theory/03-rapid-fire-advanced.md) 📖 · Advanced · Frequently Asked
- [ ] [Q04: Scenario and debugging questions](src/14-interview-theory/04-scenario-and-debugging-questions.md) 📖 · Advanced · Frequently Asked
- [ ] [Q05: Frontend system design basics (RADIO framework)](src/14-interview-theory/05-frontend-system-design-basics.md) 📖 · Advanced · Moderately Asked

## Daily practice schedule

This plan takes about 2 hours on weekdays and covers the repo in about 12 weeks. You can run it alongside the JS repo: alternate days, or do 1 hour of each.

| Time | Activity |
|---|---|
| 15 min | **Revise.** Rebuild one demo from 3 days ago without looking, or answer one theory note out loud. |
| 60 min | **Learn.** Do 2 new questions using the 6-step method above. |
| 30 min | **Explain.** Explain one question as if to an interviewer, including the bug in Approach 1 and the follow-ups. |
| 15 min | **Track.** Tick the boxes and note weak spots. |

**Weekends (2–3 hours):**

- Saturday: one machine-coding problem, timed (60–90 min), then compare with the file.
- Sunday: a mock round with 10 rapid-fire questions from `14-interview-theory` plus one debugging scenario, then review the week.

**Short on time (2–3 weeks)?** Do only the **Frequently Asked** questions, in topic order, 4–5 a day.

## Interview readiness checklist

### React core

- [ ] I can explain the virtual DOM, reconciliation and why keys matter
- [ ] I can predict the result of batched and functional state updates
- [ ] I can list exactly what causes a component to re-render
- [ ] I avoid redundant state and derive values during render

### Hooks

- [ ] I can explain useEffect timing, cleanup, and why it runs twice in StrictMode
- [ ] I can fix stale closures and fetch race conditions in effects
- [ ] I know when useMemo, useCallback and React.memo help and when they are pointless
- [ ] I can write useFetch, useDebounce, useLocalStorage and useClickOutside from scratch
- [ ] I can explain the rules of hooks and how React stores hook state

### Architecture and performance

- [ ] I can build compound components and explain HOC vs render props vs hooks
- [ ] I can use error boundaries, Suspense and lazy loading correctly
- [ ] I can profile a slow screen and fix it (colocation, memo, context splitting, virtualization)
- [ ] I can choose between context, Redux Toolkit, Zustand and TanStack Query and justify it

### Next.js

- [ ] I can compare CSR, SSR, SSG, ISR and streaming, and pick one for a given page
- [ ] I can explain the Server vs Client Component boundary and what can cross it
- [ ] I can explain Next.js caching and revalidation for the version I use
- [ ] I can debug a hydration mismatch

### Machine coding

- [ ] I can build an autocomplete, modal, data table and infinite scroll in 60–90 minutes
- [ ] My components are accessible (labels, roles, keyboard support, focus management)
- [ ] I clarify requirements and sketch the component tree and state before coding

### Testing and TypeScript

- [ ] I can test components with React Testing Library using role-based queries
- [ ] I can type props, hooks, events and generic components without `any`
