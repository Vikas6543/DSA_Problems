# Next.js | Q01: Why Next.js? Rendering strategies — CSR vs SSR vs SSG vs ISR vs streaming

**Difficulty:** Beginner
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "Why would you use Next.js instead of a plain React (Vite / CRA) app?"
- "Explain CSR, SSR, SSG and ISR. When would you pick each one?"
- "What is streaming SSR and why does it improve perceived performance?"
- "Our product page is slow and has bad SEO. Which rendering strategy would you choose and why?"

## How to think about it (mentor notes)
- **What they are really testing:** do you understand *where* and *when* HTML is produced (browser vs server, request time vs build time) and the trade-offs that follow: freshness, speed (TTFB / FCP / LCP), SEO, server cost. Not whether you can recite acronyms.
- **Structure your answer** around two questions: *Where does the HTML get built?* (browser or server) and *When?* (build time, request time, or "build time, then refreshed in the background"). Every strategy is just a combination of those.
- **Mention first:** plain React = CSR only; Next.js gives you a server, so you can choose per route. Then the table. Then "in the App Router these are not separate APIs any more — a route becomes static or dynamic based on what it reads, and you control caching per fetch / per function".
- **Version awareness wins points:** Next 13–14 cached `fetch` by default; Next 15 stopped that; Next 16 adds Cache Components (`"use cache"`) and makes Partial Prerendering (static shell + streamed dynamic holes) the model when that flag is on.

## 2. The 30-second answer
> Plain React renders in the browser: the server sends an almost empty HTML file plus a JS bundle, and the user sees nothing useful until the JS loads and fetches data — that's **CSR**. Next.js is a React framework that adds a server, file-based routing and a build step, so each route can choose where and when its HTML is built. **SSG** builds HTML once at build time — fastest, cheapest, but stale until the next build. **ISR** is SSG plus background regeneration after a time or on demand. **SSR** builds HTML on every request — always fresh, but each request pays the server cost. **Streaming** sends the HTML in chunks: the shell goes out immediately and slow parts arrive later inside `<Suspense>` boundaries. In the App Router you don't call different APIs for these: a route is static by default and becomes dynamic when it reads request data like cookies or searchParams; caching is controlled per fetch or with `"use cache"` in Next 16. I pick static/ISR for content that's the same for everyone, SSR/streaming for personalised or real-time pages, and CSR only for highly interactive, private, non-SEO parts like dashboards behind login.

## 3. The deep explanation

### 3.1 What plain React (CSR) gives you
```html
<!-- What the browser receives from a Vite/CRA app -->
<html>
  <body>
    <div id="root"></div>           <!-- empty! -->
    <script src="/assets/index-abc123.js"></script>
  </body>
</html>
```
Timeline of a CSR page:
```
request → empty HTML → download JS → parse/execute JS → render spinner
        → fetch('/api/product') → render real content           (LCP happens here — late)
```
Problems: slow first content on slow devices, crawlers/social previews may see an empty page, a "waterfall" (JS must load before data fetching even starts), and every user's device does all the work.

### 3.2 What Next.js adds
| Feature | Plain React (Vite) | Next.js |
| --- | --- | --- |
| Routing | add react-router | file-system routing (`app/`) |
| Rendering | CSR only | SSG, ISR, SSR, streaming, CSR — per route |
| Server code | separate backend | Server Components, Server Actions, Route Handlers |
| Data fetching | `useEffect` / React Query in browser | `await` directly in Server Components |
| Optimisations | manual | `next/image`, `next/font`, `next/script`, code-splitting per route |
| SEO | manual (react-helmet) | `metadata` API, sitemap, OG images |

### 3.3 The strategies, one by one (App Router code)

**SSG — static at build time.** A route with no request-specific data is prerendered at `next build`.
```tsx
// app/about/page.tsx — no cookies(), headers(), searchParams → static HTML at build time
export default function AboutPage() {
  return <h1>About us</h1>;
}
```
```tsx
// app/blog/page.tsx — data fetched at build time and baked into HTML
export default async function BlogPage() {
  const posts = await fetch('https://cms.example.com/posts', { cache: 'force-cache' })
    .then((r) => r.json());
  return <ul>{posts.map((p: { id: string; title: string }) => <li key={p.id}>{p.title}</li>)}</ul>;
}
```

**ISR — static, regenerated in the background.** Serve the cached HTML; after `revalidate` seconds, the *next* request still gets the stale page while Next regenerates in the background (stale-while-revalidate).
```tsx
// app/products/page.tsx
export const revalidate = 60; // seconds — route-level ISR

export default async function ProductsPage() {
  const products = await fetch('https://api.example.com/products', {
    next: { revalidate: 60 },          // or per-fetch ISR
  }).then((r) => r.json());
  return <ProductGrid products={products} />;
}
```
On-demand ISR (e.g. from a CMS webhook or after a mutation) uses `revalidatePath('/products')` or `revalidateTag('products')` (Next 16 wants a second argument, e.g. `revalidateTag('products', 'max')`) — see Q04 and Q05.

**SSR — dynamic, rendered per request.** Reading request data makes the route dynamic.
```tsx
// app/dashboard/page.tsx
import { cookies } from 'next/headers';

export default async function Dashboard() {
  const cookieStore = await cookies();            // async since Next 15
  const session = cookieStore.get('session')?.value;
  const data = await fetch('https://api.example.com/me', {
    headers: { Authorization: `Bearer ${session}` },
    cache: 'no-store',                             // never cache personal data
  }).then((r) => r.json());
  return <h1>Welcome back, {data.name}</h1>;
}
```

**Streaming SSR — send the shell first, slow parts later.**
```tsx
// app/product/[id]/page.tsx
import { Suspense } from 'react';

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getProduct(id);           // fast — part of the shell
  return (
    <>
      <h1>{product.name}</h1>
      <Suspense fallback={<p>Loading reviews…</p>}>
        <Reviews id={id} />                        {/* slow — streamed in later */}
      </Suspense>
    </>
  );
}

async function Reviews({ id }: { id: string }) {
  const reviews = await getReviews(id);            // takes 2s
  return <ul>{reviews.map((r) => <li key={r.id}>{r.text}</li>)}</ul>;
}
```
How it works: the server flushes HTML for everything outside the Suspense boundary plus the fallback. When `Reviews` resolves, it sends another chunk containing the real HTML and a tiny inline script that swaps it into place. One HTTP response, many chunks. `loading.tsx` is just an automatic Suspense boundary around a page (Q08).

**CSR inside Next.js — still allowed.** Mark a component `"use client"` and fetch in the browser (useEffect, React Query, SWR). Good for data that is private, changes every second, or depends on browser-only APIs.
```tsx
'use client';
import { useQuery } from '@tanstack/react-query';

export function LivePrice({ symbol }: { symbol: string }) {
  const { data } = useQuery({
    queryKey: ['price', symbol],
    queryFn: () => fetch(`/api/price/${symbol}`).then((r) => r.json()),
    refetchInterval: 1000,
  });
  return <span>{data?.price ?? '…'}</span>;
}
```
Note: even a `"use client"` component is still *server-rendered to HTML* on the first load; "client component" means "also runs in the browser", not "CSR only".

### 3.4 Static vs dynamic in the App Router — how Next decides
You don't pick "SSR" by calling a function. Next looks at what the route uses:

| The route uses… | Result |
| --- | --- |
| Nothing request-specific | Static (prerendered at build) |
| `export const revalidate = N` / `fetch(..., { next: { revalidate: N } })` | Static + ISR |
| `cookies()`, `headers()`, `searchParams`, `connection()`, `draftMode()` | Dynamic (per request) |
| `fetch(..., { cache: 'no-store' })` | Dynamic |
| `export const dynamic = 'force-dynamic'` | Dynamic (forced) |
| `export const dynamic = 'force-static'` | Static (request APIs return empty values) |

Version-sensitive details:
- **Next 13–14:** `fetch` was cached forever by default (`force-cache`). People were surprised by stale data.
- **Next 15:** `fetch` is **not** cached by default. A route with no dynamic APIs is still prerendered at build (the fetch runs once at build time), but the result isn't stored in the Data Cache for reuse.
- **Next 16 with `cacheComponents: true`:** the model flips to "dynamic by default, cache explicitly". You mark cached functions/components with `"use cache"`; anything uncached and dynamic must sit inside `<Suspense>`. Next prerenders a **static shell** and streams the dynamic holes — this is **Partial Prerendering (PPR)**, which in Next 16 is what Cache Components gives you (the older `experimental.ppr` flag was folded into it).

### 3.5 Partial Prerendering — the "best of both" picture
```
┌──────────────────────────── static shell (CDN, instant) ─────────────────────┐
│ <Header/>  <ProductInfo/> ("use cache")                                       │
│ ┌──────── <Suspense fallback={<CartSkeleton/>}> ────────┐                     │
│ │  <Cart/>  ← reads cookies(), streamed per request     │                     │
│ └────────────────────────────────────────────────────────┘                    │
└───────────────────────────────────────────────────────────────────────────────┘
```
The user gets the shell from the edge/CDN immediately (like SSG), and personalised parts stream in (like SSR) in the same response.

## 4. Alternatives and trade-offs

| | CSR | SSG | ISR | SSR | Streaming SSR / PPR |
| --- | --- | --- | --- | --- | --- |
| HTML built | browser | build time | build + background refresh | each request | shell early, holes per request |
| TTFB | fast (empty HTML) | fastest (CDN) | fastest (CDN) | slowest (waits for data) | fast |
| First meaningful paint | slow | fastest | fastest | medium | fast (shell), rest progressive |
| Data freshness | live | stale until rebuild | stale ≤ N s / on demand | always fresh | fresh where needed |
| SEO | weak | great | great | great | great |
| Server cost | none | none per request | low | high | medium |
| Personalisation | yes | no | no | yes | yes (in holes) |
| Pages Router API | `useEffect` | `getStaticProps` | `getStaticProps` + `revalidate` | `getServerSideProps` | not available (App Router only) |

**Which to choose when:**
- Marketing pages, docs, blog → **SSG**.
- Product catalogue, news list that changes every few minutes → **ISR** (time-based or tag-based on CMS webhook).
- Logged-in dashboard, cart, search results by query string → **SSR / dynamic**, with **streaming** so slow widgets don't block the page.
- Page that is mostly the same for everyone but has a small personal part → **PPR / static shell + Suspense**.
- Real-time widgets, heavy interaction, browser-only APIs → **CSR island** inside a server-rendered page.
- Don't need SEO, it's an internal tool, and you have a separate backend → a plain Vite SPA is genuinely fine.

## 5. Interview follow-up questions
1. **Is SSR always faster than CSR?** No. SSR improves first paint and SEO but increases TTFB (server waits for data) and server cost. A slow backend makes SSR TTFB bad — that's why streaming exists.
2. **What happens if two users hit an ISR page after it's stale?** Both get the stale page; one background regeneration runs; later requests get the new page. Regeneration failures keep serving the last good version.
3. **Does a client component render on the server?** Yes, on the initial load it's prerendered to HTML and then hydrated. `"use client"` marks a boundary where code is also shipped to the browser.
4. **How do you make a route dynamic in App Router?** Use a request API (`cookies()`, `headers()`, `searchParams`, `connection()`), `cache: 'no-store'`, or `export const dynamic = 'force-dynamic'`. You can verify with `next build` output (○ static / ƒ dynamic markers).
5. **What changed in Next 15 around caching?** `fetch` and GET Route Handlers are no longer cached by default, and the client Router Cache no longer reuses page segments by default (staleTime 0). Request APIs became async.
6. **What is TTFB vs FCP vs LCP, and which strategy helps which?** TTFB = time to first byte (SSG/streaming help), FCP = first content (SSR/SSG help vs CSR), LCP = largest content (SSG + `next/image` priority help).
7. **Can you do SSG with dynamic URLs like `/blog/[slug]`?** Yes, with `generateStaticParams` (App Router) / `getStaticPaths` (Pages Router) — Q07.

## 6. Common mistakes and misconceptions
- **"SSR means no JavaScript."** SSR pages still hydrate and ship JS for client components. Server Components are what reduce JS.
- **"Next.js = SSR."** By default App Router routes are *static* when they can be. Many Next sites are mostly SSG.
- **Putting `cache: 'no-store'` / `force-dynamic` on everything** "to be safe" — you lose CDN caching and pay server cost on every request.
- **Assuming Next 14 caching behaviour in Next 15+** (or vice versa). Always say which version you mean.
- **Reading `cookies()` in the root layout** — makes *every* route dynamic. Read request data as deep in the tree as possible.
- **Using ISR for per-user data** — cached HTML would be shared between users (data leak).

## 7. Practice
1. In a scratch app (`npx create-next-app@latest`), create `/static`, `/isr` (`revalidate = 10`, render `new Date().toISOString()`), and `/dynamic` (`await connection()` from `next/server`, render the time). Run `next build && next start`. **Expected:** build output marks `/static` and `/isr` as static (○), `/dynamic` as dynamic (ƒ); refreshing `/isr` shows the same time until ~10 s pass, then one refresh later it updates.
2. Add a `<Suspense>` around a component that `await`s a 3 s promise. Open DevTools → Network → the document request. **Expected:** the page shell appears immediately; the response keeps streaming and the slow part pops in after 3 s.
3. Compare with this repo: open any demo in the Vite gallery, view page source. **Expected:** an empty `<div id="root">` — that's CSR. Write down one page in your current job that would benefit from SSG and one that needs SSR.
