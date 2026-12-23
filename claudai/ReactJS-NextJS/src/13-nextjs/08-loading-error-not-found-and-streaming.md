# Next.js | Q08: loading.tsx, error.tsx, not-found.tsx and Streaming with Suspense

**Difficulty:** Intermediate
**Interview Importance:** Moderately Asked

## 1. The question
How interviewers phrase it:
- "What do `loading.tsx` and `error.tsx` do in the App Router? How are they implemented under the hood?"
- "Why must `error.tsx` be a Client Component?"
- "How do you show a 404 for a missing product?"
- "What is streaming SSR and how does Suspense enable it?"
- "If the root layout throws, which error boundary catches it?"

## How to think about it (mentor notes)
- **What they are really testing:** that the special files are **just React boundaries placed automatically** — `loading.tsx` = a `<Suspense>` boundary, `error.tsx` = an Error Boundary, `not-found.tsx` = a boundary for `notFound()`. If you know where Next places them in the tree, every edge case ("why didn't my error.tsx catch the layout error?") answers itself.
- **Structure your answer:** (1) the component hierarchy Next builds; (2) loading + streaming; (3) error + reset + global-error; (4) not-found; (5) manual `<Suspense>` for finer streaming; (6) status-code caveats.
- **Mention first:** "Next wraps each route segment like this: `Layout > ErrorBoundary(error.tsx) > Suspense(loading.tsx) > NotFoundBoundary(not-found.tsx) > Page`."
- **Avoid:** treating `loading.tsx` as a "spinner while fetching on the client". It is a server-streamed fallback shown instantly while the server Page is still awaiting data.

## 2. The 30-second answer
> These files are conventions for React boundaries. `loading.tsx` wraps the page in a Suspense boundary, so the layout and the loading UI are sent immediately and the page content streams in over the same HTTP response when its data resolves. `error.tsx` is a React Error Boundary around the segment — it must be a Client Component because error boundaries use client-side state, and it receives `error` and `reset` to retry. It catches errors in the page and child segments but not in the layout of the same segment; for the root layout you need `global-error.tsx`, which renders its own `<html>` and `<body>`. `not-found.tsx` renders when you call `notFound()` or no route matches. For finer control I put my own `<Suspense>` around slow components so the fast parts of the page show first — that is streaming.

## 3. The deep explanation

### 3.1 The tree Next builds for a segment
```
app/dashboard/
├── layout.tsx
├── template.tsx      (optional)
├── error.tsx
├── loading.tsx
├── not-found.tsx
└── page.tsx
```
becomes, roughly:
```tsx
<Layout>
  <Template>
    <ErrorBoundary fallback={<Error />}>
      <Suspense fallback={<Loading />}>
        <NotFoundBoundary fallback={<NotFound />}>
          <Page />
        </NotFoundBoundary>
      </Suspense>
    </ErrorBoundary>
  </Template>
</Layout>
```
Consequences to say out loud:
- `error.tsx` in `dashboard/` **does not catch errors thrown by `dashboard/layout.tsx`** — the layout is *outside* the boundary. Put an `error.tsx` in the parent segment, or use `global-error.tsx` for the root layout.
- `loading.tsx` does not cover its own layout either; the layout must finish rendering (or have its own Suspense) before the fallback shows. Awaiting slow data in a layout blocks the whole segment.
- Nested segments repeat the pattern, so the nearest boundary wins and the rest of the UI (parent layouts, navigation) stays interactive.

### 3.2 `loading.tsx` and streaming
```tsx
// app/dashboard/loading.tsx — Server Component is fine
export default function Loading() {
  return <div aria-busy="true">Loading dashboard…</div>;
}
```
```tsx
// app/dashboard/page.tsx
export default async function DashboardPage() {
  const stats = await getStats(); // 2s
  return <StatsGrid stats={stats} />;
}
```
What the browser receives in ONE HTTP response:
```
t=0ms    <html>…<nav/>…<div aria-busy>Loading dashboard…</div>    ← flushed immediately
t=2000ms <template hidden>…StatsGrid HTML…</template><script>swap()</script>
```
That is **streaming SSR**: the server flushes HTML in chunks; React inserts the late chunk into the right place with a small inline script. On client navigation the same fallback shows instantly (it is prefetched with the route), so navigation feels immediate.

Benefits: faster TTFB and FCP, the layout is interactive earlier (selective hydration hydrates the parts that have arrived), and one slow query no longer blocks the whole page.

### 3.3 Granular streaming with your own `<Suspense>`
`loading.tsx` is "one boundary for the whole page". Usually better: stream each slow section separately.
```tsx
// app/product/[id]/page.tsx
import { Suspense } from 'react';

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getProduct(id); // fast, critical → await before responding

  return (
    <main>
      <h1>{product.name}</h1>
      <Suspense fallback={<p>Loading reviews…</p>}>
        <Reviews productId={id} />       {/* slow: 1.5s */}
      </Suspense>
      <Suspense fallback={<p>Loading recommendations…</p>}>
        <Recommendations productId={id} /> {/* slower: 3s */}
      </Suspense>
    </main>
  );
}

async function Reviews({ productId }: { productId: string }) {
  const reviews = await getReviews(productId);
  return <ul>{reviews.map((r) => <li key={r.id}>{r.text}</li>)}</ul>;
}
```
Timeline: `t=0` header + both fallbacks → `t=1.5s` reviews → `t=3s` recommendations. The two components fetch **in parallel** because they are siblings that both start rendering immediately. If you had `await getReviews()` then `await getRecs()` in the page, you'd get a 4.5s waterfall.

Tip: pass a `key` to a Suspense boundary that depends on search params (`<Suspense key={query} …>`) so the fallback re-appears when the query changes.

### 3.4 `error.tsx`
```tsx
// app/dashboard/error.tsx
'use client'; // required — Error Boundaries are a client feature

import { useEffect } from 'react';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportToSentry(error); // log once
  }, [error]);

  return (
    <div role="alert">
      <h2>Something went wrong loading the dashboard.</h2>
      <button onClick={() => reset()}>Try again</button>
    </div>
  );
}
```
- **Why client?** Error boundaries need to catch errors during rendering *in the browser* too, and to re-render (`reset`) — which needs client state.
- **`error.message` in production**: errors thrown in Server Components are **sanitised** — the client gets a generic message plus `error.digest`, a hash you can match in server logs. So you never leak stack traces or SQL to users.
- **`reset()`** re-renders the segment's children on the client. If the error came from server data, a retry often also needs fresh server data: call `router.refresh()` inside `startTransition` together with `reset()`. (Newer Next versions are adding a helper for this; the exact name varies by version.)
- Error boundaries **don't catch** errors in event handlers or in async code after render — handle those with try/catch and state (same rule as plain React).
- **Expected errors** (validation, "email taken") should be return values from Server Actions shown with `useActionState` — not thrown. Use `error.tsx` for unexpected failures (Q05).

Root layout errors:
```tsx
// app/global-error.tsx
'use client';
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <h2>Something went wrong</h2>
        <button onClick={() => reset()}>Try again</button>
      </body>
    </html>
  );
}
```
It replaces the root layout when active, so it must render `<html>` and `<body>` itself. In dev the error overlay shows instead; test it with `next build && next start`.

### 3.5 `not-found.tsx` and `notFound()`
```tsx
// app/products/[id]/page.tsx
import { notFound } from 'next/navigation';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await db.product.findUnique({ where: { id } });
  if (!product) notFound(); // throws a special error; code after it doesn't run (return type: never)
  return <h1>{product.name}</h1>;
}
```
```tsx
// app/products/[id]/not-found.tsx
import Link from 'next/link';
export default function ProductNotFound() {
  return (
    <div>
      <h2>Product not found</h2>
      <Link href="/products">Back to all products</Link>
    </div>
  );
}
```
- `app/not-found.tsx` handles **unmatched URLs** for the whole app as well as uncaught `notFound()` calls.
- `notFound()` works in pages, layouts, Server Actions and route handlers, and sets a 404 status when called before streaming starts.
- `not-found.tsx` receives no props. If you need the id, render a client component that reads `useParams()`.
- Similar helpers: `redirect()` / `permanentRedirect()` (307/308). Next 15 also added **experimental** `forbidden()` / `unauthorized()` with `forbidden.tsx` / `unauthorized.tsx` behind a config flag — mention as experimental if asked.

### 3.6 Status codes and streaming — a senior detail
Once the server has flushed the first bytes (because something suspended), the HTTP status (`200`) and headers are already sent. If `notFound()` or `redirect()` happens *inside* a streamed Suspense boundary, Next can't change the status anymore — it injects a `<meta name="robots" content="noindex">` for not-found or a client-side redirect instead. That's why you should check existence / auth **before** the first Suspense boundary (in the page body, not deep in a streamed child) when the status code matters for SEO.

### 3.7 Pages Router equivalent
| App Router | Pages Router |
| --- | --- |
| `loading.tsx` | none built in; `router.events` (`routeChangeStart`) + a global spinner, or `fallback: true` + `router.isFallback` |
| Streaming SSR with Suspense | not supported for data; `getServerSideProps` must finish before any HTML is sent |
| `error.tsx` per segment | one `pages/_error.tsx` (+ your own class Error Boundary in `_app`) |
| `global-error.tsx` | `pages/_error.tsx` / `pages/500.tsx` |
| `not-found.tsx` + `notFound()` | `pages/404.tsx` + `return { notFound: true }` from data functions |

## 4. Alternatives and trade-offs

| Option | Scope | Use when | Watch out |
| --- | --- | --- | --- |
| `loading.tsx` | whole page of a segment | quick win, instant navigation feedback | blank page skeleton hides content that was ready |
| Manual `<Suspense>` | one component | independent slow sections | too many boundaries → popcorn UI that jumps around |
| Await everything, no Suspense | page | data is fast, or you need the correct status code/SEO | slowest query blocks TTFB |
| Client fetching (React Query) | component | user-specific, frequently changing data after load | more client JS, loading spinners after hydration |

| Error tool | Catches | Use for |
| --- | --- | --- |
| `error.tsx` | render errors in page + children | unexpected failures per section |
| `global-error.tsx` | root layout/template errors | last resort |
| `notFound()` | "missing resource" | 404 pages |
| Return values from Server Actions | expected errors | form validation messages |
| try/catch in handlers | event handlers, effects | client-side async errors |

## 5. Interview follow-up questions
1. **Does `loading.tsx` work on the first page load or only on navigation?** Both. On first load it's streamed as part of the HTML; on navigation it's shown instantly from the prefetched route.
2. **Why didn't my `error.tsx` catch the error thrown in `layout.tsx` of the same folder?** The layout wraps the boundary. Move the boundary to the parent segment or use `global-error.tsx`.
3. **Why is `error.message` generic in production?** Server errors are sanitised before reaching the client; use `error.digest` to correlate with server logs.
4. **What's the difference between `loading.tsx` and `<Suspense>`?** None conceptually — `loading.tsx` is an auto-placed Suspense boundary around the page. Manual Suspense is more granular.
5. **Does streaming hurt SEO?** No — crawlers receive the full streamed HTML. Status codes are the caveat (3.6). Next also detects bots and can block on metadata for them.
6. **How do two sibling async Server Components fetch?** In parallel — each starts when rendered. Waterfalls come from sequential `await`s in one component or from parent-child nesting where the child is only rendered after the parent awaits.
7. **What does `reset()` do?** Clears the boundary's error state and re-renders the children. It doesn't refetch server data by itself.

## 6. Common mistakes and misconceptions
- **Forgetting `'use client'`** in `error.tsx` — build error.
- **Expecting `error.tsx` to catch the same-folder layout's errors.**
- **`global-error.tsx` without `<html>`/`<body>`** — it replaces the root layout.
- **Awaiting slow data in a layout** — blocks every child page and its `loading.tsx`.
- **Sequential awaits** in one page instead of sibling Suspense boundaries → waterfall.
- **Throwing for validation errors** instead of returning them from the Server Action.
- **Calling `notFound()` inside a deeply streamed component** and expecting a 404 status.
- **Testing error pages in `next dev`** — the dev overlay hides them; use a production build.

## 7. Practice
1. Create a page that awaits a 3-second fake delay and add `loading.tsx`. **Expected:** the fallback appears immediately; in DevTools → Network the document request stays open for ~3s while the content arrives.
2. Split the page into two async components (1s and 3s) inside separate `<Suspense>` boundaries. **Expected:** the 1s section appears first; total time ≈ 3s, not 4s.
3. Throw `new Error('db down')` in a page with `error.tsx`, run a production build. **Expected:** the fallback shows a generic message plus a `digest`; the real message is in the server log.
4. Call `notFound()` for unknown ids and add a segment `not-found.tsx`. **Expected:** custom 404 UI and status 404 (check with `curl -I`).
5. Open `src/08-react-19-features/03-use-api-with-promises-and-context.jsx` in this repo's gallery: client-side `use()` + Suspense works the same way. **Expected:** you can explain that Next just places the boundaries for you and streams their content from the server.
