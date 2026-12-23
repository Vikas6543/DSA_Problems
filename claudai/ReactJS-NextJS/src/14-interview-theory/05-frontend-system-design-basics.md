# Interview Theory | Q05: Frontend system design basics (RADIO framework)

**Difficulty:** Advanced
**Interview Importance:** Moderately Asked

## 1. The question
- "Design the frontend of a news feed (like Twitter/LinkedIn)."
- "Design an autocomplete / typeahead search component."
- "Design an analytics dashboard with many widgets."
- "Walk me through how you'd architect a large React app."

## How to think about it (mentor notes)
Frontend system design is about **structured trade-off thinking** in 45–60 minutes. The interviewer wants to see you drive the conversation: clarify scope, sketch architecture, define data and APIs, then go deep on 2–3 areas (performance, state, accessibility). Use the **RADIO** framework so you never freeze:

| Step | Time | What you produce |
|---|---|---|
| **R**equirements | ~5–8 min | functional + non-functional requirements, scope cuts |
| **A**rchitecture | ~10 min | component tree / modules, client vs server responsibilities |
| **D**ata model | ~5–8 min | client state shape, entities, normalization, where each piece lives |
| **I**nterface (API) | ~5–8 min | server API (REST/GraphQL, pagination) + component props/APIs |
| **O**ptimizations | ~15+ min | performance, network, caching, a11y, i18n, security, error states |

Talk while you draw. State assumptions. Offer options and pick one with a reason.

## 2. The 30-second answer
> I use RADIO. First requirements: what features, which devices, scale, offline or real-time needs, and non-functional goals like performance and accessibility. Then architecture: a component tree with clear ownership of state, separating server state (cached via a query library) from UI state. Then the data model and the API contract — for feeds, cursor pagination; for search, a debounced query endpoint. Finally optimizations: virtualization, code splitting, caching and request deduping, optimistic updates, skeleton states, keyboard and screen-reader support, and error handling.

## 3. The deep explanation

### 3.1 Requirements checklist (ask these every time)
- **Functional:** core features (must-have vs nice-to-have), user types, read vs write ratio.
- **Platforms:** desktop/mobile web, SSR needed for SEO?
- **Scale:** items per page, total items, update frequency, concurrent users.
- **Real-time:** polling, SSE, WebSockets?
- **Offline:** needed? (service worker, local cache)
- **Non-functional:** performance budgets (LCP < 2.5s, INP < 200ms), accessibility (WCAG AA), i18n/RTL, security (XSS, auth), analytics.

### 3.2 Design 1 — News feed
**Requirements (assumed):** infinite scroll of posts (text, images), like/comment, create post, new-posts indicator; mobile + desktop; SEO for public posts.

**Architecture / component tree**
```text
<App>
  <Layout>
    <Header/>                    (nav, user menu)
    <FeedPage>                   (route; server-rendered first page)
      <Composer/>                (create post, optimistic insert)
      <NewPostsBanner/>          ("5 new posts" → click to prepend)
      <FeedList>                 (virtualized, infinite scroll sentinel)
        <PostCard>               (memo; one per post)
          <PostHeader/> <PostBody/> <MediaGrid/> <PostActions/> <CommentsPreview/>
      </FeedList>
    </FeedPage>
```

**Data model (client)**
```ts
type Post = { id: string; authorId: string; text: string; media: Media[]; createdAt: string;
              likeCount: number; likedByMe: boolean; commentCount: number };
type User = { id: string; name: string; avatarUrl: string };
// Normalized cache: posts by id, users by id; feed pages hold ordered post ids
type FeedPage = { postIds: string[]; nextCursor: string | null };
```
Normalization avoids duplicating the same user across hundreds of posts and makes "update one post everywhere" trivial.

**API**
```text
GET  /feed?cursor=abc&limit=20   → { posts: Post[], users: User[], nextCursor }
POST /posts                      → Post
POST /posts/:id/like             → { likeCount, likedByMe }
GET  /feed/new?since=<firstId>   → { count }   (or SSE/WebSocket push)
```
Cursor pagination (not offset): stable when new posts are inserted at the top — no duplicates/skips.

**State & fetching**
- Server state: `useInfiniteQuery({ queryKey: ['feed'], getNextPageParam: p => p.nextCursor })`.
- Likes: optimistic update + rollback on error.
- UI state (composer draft, open menus): local `useState`.

**Optimizations**
- Virtualize the list (only ~10–20 PostCards in the DOM); IntersectionObserver sentinel for the next page.
- Images: `loading="lazy"`, `srcset`/sizes, fixed aspect ratio boxes to avoid layout shift (CLS), CDN.
- Don't auto-insert new posts (content jump) — show a banner.
- Code-split heavy parts (video player, emoji picker, rich composer).
- SSR/streaming the first page for LCP + SEO; hydrate interactivity.
- Memo PostCard; stable callbacks; keep per-post state inside the card.

**Accessibility**
- Feed as `role="feed"` with `<article aria-posinset aria-setsize>` (or plain list semantics); keyboard navigation between posts; buttons with labels ("Like, 12 likes", `aria-pressed`); announce "new posts loaded" via a polite live region; respect `prefers-reduced-motion`; alt text on images.

### 3.3 Design 2 — Autocomplete / typeahead
**Requirements:** suggestions as the user types, keyboard navigation, mouse selection, highlight matched text, works for local or remote data, reusable component.

**Component API**
```tsx
<Autocomplete<T>
  label="Search cities"
  fetchSuggestions={(q, { signal }) => Promise<T[]>}
  getOptionLabel={(item) => string}
  onSelect={(item) => void}
  minChars={2}
  debounceMs={250}
  renderOption?={(item, { active, query }) => ReactNode}
/>
```

**Internal state**
```ts
{ query: string; results: T[]; status: 'idle'|'loading'|'success'|'error';
  activeIndex: number; open: boolean }
```
A `useReducer` keeps these transitions consistent.

**Data fetching**
- Debounce input (~200–300ms), `minChars`, AbortController to cancel stale requests (or ignore out-of-order responses), client cache `Map<query, results>` with TTL/LRU so backspacing is instant.
- Server: `GET /search?q=new&limit=10`, prefix-indexed; consider returning highlight ranges.

**Accessibility (WAI-ARIA combobox pattern)**
```jsx
<label htmlFor={id}>Search cities</label>
<input id={id} role="combobox" aria-expanded={open} aria-controls={listId}
       aria-autocomplete="list" aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined} />
<ul id={listId} role="listbox">
  {results.map((r, i) => <li id={`${listId}-${i}`} role="option" aria-selected={i === active} key={r.id}>…</li>)}
</ul>
<div aria-live="polite">{results.length} results</div>
```
Keys: ↓/↑ move active, Enter selects, Esc closes, Tab leaves; focus stays in the input. Use `onMouseDown` (preventDefault) on options so the input's blur doesn't close the list before the click.

**Edge cases:** empty results, error + retry, very fast typing, slow network, special characters (encode query), IME composition (don't search mid-composition), mobile virtual keyboards.

See the vanilla-JS debounce in `../claudai` and `src/04-custom-hooks/03-use-debounce.jsx` for the debounce piece.

### 3.4 Design 3 — Analytics dashboard
**Requirements:** grid of widgets (charts, KPIs, tables), global filters (date range, region), drill-down, near-real-time refresh, shareable URLs, export.

**Architecture**
```text
<DashboardPage>                    (route: /dashboards/:id?range=7d&region=eu)
  <FilterBar/>                     (writes filters to the URL)
  <WidgetGrid layout=...>
    <WidgetFrame title error-boundary suspense>   (one per widget)
      <KpiWidget/> | <LineChartWidget/> | <TableWidget/>
```
- **Filters in the URL** (search params) → shareable, back button works, single source of truth.
- **Each widget fetches independently**: `useQuery({ queryKey: ['widget', id, filters] })` → parallel requests, per-widget loading/error states (Suspense + error boundary per frame) so one failing widget doesn't break the page.
- **Refresh:** `refetchInterval` per widget, paused when tab hidden; or a WebSocket pushing deltas.
- **Big tables:** server-side pagination/sorting; virtualization.
- **Charts:** lazy-load the chart library; downsample large series on the server; memoize transformed data; canvas for thousands of points.
- **Layout:** CSS grid; drag-and-drop layout persisted per user.
- **Perf:** `useDeferredValue` for filter-driven heavy re-renders; skeletons sized like the final widget (no CLS).
- **Accessibility:** charts need text alternatives (summary + data table toggle), colour-blind-safe palettes, don't encode meaning in colour alone, keyboard-accessible filters and drill-down.

### 3.5 Cross-cutting topics to mention
| Area | Points |
|---|---|
| Rendering strategy | CSR vs SSR vs SSG/ISR vs RSC — pick per page (SEO, freshness, interactivity) |
| State | server state (query cache) vs URL state vs global UI state vs local state |
| Caching | HTTP cache headers, CDN, query cache (stale-while-revalidate), service worker |
| Network | pagination, dedupe, batching, prefetch on hover, compression, HTTP/2 |
| Performance | code splitting, virtualization, image optimization, Web Vitals budgets |
| Resilience | error boundaries, retries with backoff, offline indicators, optimistic updates with rollback |
| Security | XSS (escape, sanitize), CSRF for cookie auth, tokens not in localStorage if avoidable, CSP |
| Observability | error tracking, RUM (Web Vitals), analytics events |
| i18n | message catalogs, `Intl` formatting, RTL layouts |
| Testing | unit (hooks/reducers), integration (RTL + MSW), E2E (Playwright), visual regression |

## 4. Alternatives and trade-offs
| Decision | Option A | Option B | Choose A when | Choose B when |
|---|---|---|---|---|
| Pagination | offset (`page=3`) | cursor | static data, jump to page N | live feeds with inserts |
| Updates | polling | WebSocket / SSE | infrequent changes, simple infra | real-time, many updates |
| Long list | pagination buttons | infinite scroll + virtualization | tasks needing a footer/position | browsing feeds |
| Data layer | REST | GraphQL | simple resources, HTTP caching | many nested entities, varied clients |
| State | Context + reducers | Zustand/Redux | small shared state | large, hot, cross-cutting state |
| Rendering | CSR SPA | SSR/RSC (Next.js) | internal tools behind login | SEO, fast first load |

## 5. Interview follow-up questions
1. **"How do you handle the feed when the user scrolls back up after 1000 posts?"** — Virtualization keeps DOM small; evict old pages from memory beyond a window; restore scroll position on back navigation.
2. **"How do you keep likes consistent across the same post shown twice?"** — Normalized cache by post id; update the entity once.
3. **"How would you make the autocomplete reusable across teams?"** — Headless hook (`useCombobox`) + default UI; expose render props/slots; document a11y contract.
4. **"What if the dashboard has 30 widgets?"** — Lazy-mount widgets as they scroll into view, limit concurrent requests, batch endpoints, prioritize above-the-fold.
5. **"How do you measure success?"** — Web Vitals (LCP, INP, CLS) from real users, error rates, task completion metrics.
6. **"Optimistic update failed — what does the user see?"** — Roll back, show a toast with retry; keep the user's input (e.g. comment text).

## 6. Common mistakes and misconceptions
1. Jumping into code/component details before clarifying requirements.
2. Designing only the happy path — forgetting loading, empty, error, and offline states.
3. Ignoring accessibility until asked.
4. Putting all data in one global store, including server data, without caching rules.
5. Offset pagination for a live feed (duplicates/skips).
6. Over-engineering (micro-frontends, GraphQL) for a small scope without justification.
7. Monologuing — not checking in with the interviewer about what to go deep on.

## 7. Practice
1. Set a 45-minute timer and design the autocomplete using RADIO on paper — expected: requirements list, component API, state shape, API contract, a11y keyboard map.
2. Build the autocomplete as a component in a scratch file using `useReducer`, debounce, AbortController, and the combobox ARIA attributes — expected: works with keyboard only and a screen reader announces result counts.
3. Sketch the news feed component tree and data model, then explain why cursor pagination beats offset — expected: a 2-minute verbal explanation.
4. Pick a real dashboard you've built at work and redo it with RADIO — expected: at least 3 improvements you'd make (URL filters, per-widget error boundaries, virtualization).
