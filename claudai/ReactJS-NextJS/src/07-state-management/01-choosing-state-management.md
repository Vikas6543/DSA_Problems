# State Management | Q01: Choosing a state management approach

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question

- "How do you decide where state should live in a React app?"
- "Context vs Redux vs Zustand — when would you use each?"
- "Do we still need Redux now that we have hooks and React Query?"
- "How did you manage state in your last project, and would you choose the same again?"

## How to think about it (mentor notes)

The interviewer wants to hear that you **classify state first** and pick the smallest tool that fits, not that you have a favourite library. Structure:

1. **Kinds of state:** local UI state, shared client state, server state (cached remote data), URL state, form state.
2. **Rule:** keep state as close to where it's used as possible; lift only as far as needed.
3. **Tools per kind**, with the trade-off for each (re-renders, boilerplate, devtools, team size).
4. A sentence from experience ("we moved our API data from Redux to TanStack Query and deleted ~40% of our slices").

The biggest insight to show: **most "global state" is actually server state**, and it belongs in a server-cache library, not in Redux or context.

## 2. The 30-second answer

"I classify the state first. UI state that one component uses stays local with `useState`/`useReducer`. If siblings need it, I lift it to the closest common parent. Low-frequency app-wide values like theme, locale or the current user go in context. Data from the server — lists, details, anything that can go stale — goes in TanStack Query (or RTK Query / SWR), which gives caching, deduplication and refetching. Anything that should survive a refresh or be shareable — filters, search, pagination, selected tab — goes in the URL. Only if I still have complex, frequently-updated client state shared across many distant components do I add a store: Zustand for something small and simple, Redux Toolkit for big teams that want strict patterns, middleware and devtools."

## 3. The deep explanation

### 3.1 Kinds of state

| Kind | Examples | Owner |
|---|---|---|
| Local UI | input text, open/closed, hover, current step | `useState` / `useReducer` in the component |
| Shared UI (nearby) | selected row used by list + details panel | Lift to closest common parent |
| Global client | theme, locale, auth user, cart, feature flags, multi-step wizard | Context (low-frequency), Zustand / Redux Toolkit (complex/hot) |
| Server state | products, user profile, comments | TanStack Query / RTK Query / SWR; RSC + fetch in Next.js |
| URL state | `?q=shoes&page=2&sort=price`, `/products/42` | Router (search params, path params) |
| Form state | values, errors, touched, dirty | Uncontrolled + form actions, or React Hook Form / Formik |
| Derived state | totals, filtered lists, `isValid` | **Not state** — compute during render (`useMemo` if expensive) |

### 3.2 The decision flow

```text
Is it derived from other state/props?           -> compute it, don't store it
Does it come from the server?                   -> server-state library (TanStack Query)
Should it survive refresh / be shareable/back?  -> URL (search params)
Used by one component?                          -> useState / useReducer
Used by a few nearby components?                -> lift state up (+ composition)
Needed app-wide, changes rarely?                -> Context (+ useReducer)
Needed app-wide, complex or changes often,
  many consumers need small slices?             -> Zustand or Redux Toolkit
```

### 3.3 Each option in one paragraph

**Local + lifted state.** The default. Cheap, explicit, easy to delete. Pain shows up as *prop drilling* through 4+ levels — first try composition (pass `children`/elements) before reaching for context.

**Context (+ useReducer).** Built in, no dependency. Context is a *transport*, not a store: every consumer re-renders when the value changes, and there are no selectors. Great for theme, locale, auth, and dependency injection (a client/service instance). Split state and dispatch contexts to limit re-renders. See `src/05-advanced-patterns/08-context-plus-reducer-global-state.jsx` and `src/06-performance/03-splitting-context-for-performance.jsx`.

**Redux Toolkit (RTK).** The official, modern way to write Redux: `configureStore`, `createSlice` (Immer lets you "mutate"), `createAsyncThunk`, RTK Query for server data. One store, predictable flow (`dispatch(action) → reducer → new state → subscribed components with selectors re-render`), excellent DevTools (time travel), middleware, strong conventions for large teams. Cost: more concepts and ceremony. See `src/07-state-management/02-redux-toolkit-with-async-thunk.jsx`.

**Zustand.** A tiny store: `create((set, get) => ({ ... }))` returns a hook; components select slices, `useStore(s => s.count)`, and re-render only when that slice changes. No provider, minimal boilerplate, middleware (persist, devtools, immer) available. Less structure — teams must agree on conventions. See `src/07-state-management/03-build-a-mini-zustand-store.jsx` (how it works inside).

**Other atom/proxy libraries (mention briefly).** Jotai/Recoil (atoms, bottom-up state), MobX/Valtio (observable/proxy, mutate directly), XState (state machines for complex flows).

**Server-state libraries.** TanStack Query, RTK Query, SWR. They treat remote data as a **cache** with keys: request deduplication, background refetch, stale-while-revalidate, retries, pagination, optimistic updates, invalidation after mutations. Removing server data from Redux/context usually shrinks global client state dramatically. See `src/07-state-management/04-server-state-with-tanstack-query.jsx`. In the Next.js App Router, much server data is fetched in **Server Components** and never becomes client state at all.

**URL as state.** Filters, search text, sort, pagination, selected tab, open modal ID. Benefits: shareable links, back/forward works, survives refresh, SSR can read it. In React Router: `useSearchParams()`; in Next.js: `useSearchParams()` in Client Components and the `searchParams` page prop on the server (a Promise since Next 15).

```jsx
// react-router
const [params, setParams] = useSearchParams();
const page = Number(params.get('page') ?? 1);
<button onClick={() => setParams({ ...Object.fromEntries(params), page: String(page + 1) })}>Next</button>
```

### 3.4 Re-render model comparison

| Tool | What triggers a re-render | Granularity |
|---|---|---|
| `useState` | setter with a new value | the owner + its rendered subtree |
| Context | provider `value` changes (Object.is) | **all** consumers of that context |
| Redux (`useSelector`) | the selected value changes (`===` by default) | per selector |
| Zustand (`useStore(selector)`) | the selected value changes (Object.is; `useShallow` for objects) | per selector |
| TanStack Query | the observed query's result changes (tracked properties) | per query, per used field |

Redux and Zustand both subscribe via `useSyncExternalStore`, which is why selectors give fine-grained updates and no "tearing" in concurrent rendering.

## 4. Alternatives and trade-offs

| | useState / lift | Context + useReducer | Redux Toolkit | Zustand | TanStack Query | URL |
|---|---|---|---|---|---|---|
| Best for | local UI | low-frequency globals | large, complex client state, big teams | small–medium global client state | server data | shareable view state |
| Boilerplate | none | low | medium | very low | low | low |
| Selectors / fine-grained updates | n/a | no | yes | yes | yes | n/a |
| DevTools | React DevTools | React DevTools | Redux DevTools (time travel) | Redux DevTools via middleware | Query DevTools | browser URL |
| Works outside React | no | no | yes (`store.getState()`) | yes (`useStore.getState()`) | yes (`queryClient`) | yes |
| Caching / refetching | no | no | via RTK Query | no | yes | no |
| Bundle cost | 0 | 0 | ~ medium | tiny | ~ medium | 0 (router) |

**Which to choose when (rule of thumb):**
- New small/medium app: local state + TanStack Query + URL + a little context. Add Zustand if a real global client store appears.
- Large app, many developers, complex client workflows (editors, dashboards with lots of client state), need for middleware/time travel: Redux Toolkit (+ RTK Query).
- Existing Redux codebase: keep it, migrate to RTK, move server data to RTK Query.

## 5. Interview follow-up questions

1. **"Why not put everything in Redux?"** — Most of it is server data (needs caching/refetching, not reducers) or local UI state (gets slower and harder to delete when global). Global state is a cost; minimise it.
2. **"Context vs Redux — isn't Redux just context?"** — react-redux puts the *store* (stable object) in context; components subscribe with selectors through `useSyncExternalStore`. Plain context pushes the *value*, re-rendering all consumers.
3. **"What is server state and why is it different?"** — It's owned by the server, shared with other users, can be stale, is fetched asynchronously, and needs caching, dedup, invalidation. Client-state tools don't solve those.
4. **"How do you avoid prop drilling without context?"** — Composition: pass components as `children`/props so intermediate layers don't need to know about the data.
5. **"Zustand vs Redux Toolkit?"** — Zustand: tiny, no provider, flexible, fewer conventions. RTK: opinionated structure, powerful devtools/middleware, RTK Query, better for large teams. Both use selectors.
6. **"Where would you store filters on a product listing page?"** — In the URL search params (shareable, back button, SSR), derived into the query key of the server-state library.
7. **"How do you handle form state?"** — Locally (uncontrolled inputs + form actions in React 19, or React Hook Form for complex validation); only submit results become server state.

## 6. Common mistakes and misconceptions

1. **Storing derived data** (`filteredList`, `total`) in state and syncing it with effects → bugs and extra renders. Compute it.
2. **Copying server data into Redux/context** and hand-writing loading/error/refetch logic.
3. **Putting fast-changing values in context** (input text, mouse position) → whole-app re-renders.
4. **"Context replaces Redux."** — Context replaces prop drilling, not a store with selectors, middleware and devtools.
5. **Making state global "in case we need it later"** — start local, lift when needed.
6. **Ignoring the URL** — users lose filters on refresh and can't share links.
7. **Duplicated sources of truth** — the same data in a store, in local state and in the cache, drifting apart.

## 7. Practice

1. Take any page you built at work and list every piece of state in a table with its *kind* (section 3.1) and where it lives today. **Expected:** at least one item you'd move (server data to a query cache, or filters to the URL).
2. In this repo, compare `src/05-advanced-patterns/08-context-plus-reducer-global-state.jsx` with `src/07-state-management/03-build-a-mini-zustand-store.jsx` in the gallery. **Expected:** with context, consumers of the same context re-render together; with the store + selectors, only the component whose slice changed re-renders.
3. Build a small product list with `MemoryRouter` where search text and page live in `useSearchParams`. **Expected:** changing the search updates the URL, and the back button restores the previous search.
4. Practise the 30-second answer aloud, then answer "Zustand vs Redux Toolkit for a 15-developer team?" in under a minute.
