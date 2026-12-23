# Next.js | Q16: Next.js Performance and Best Practices — Client JS, Streaming, Caching Layers, Bundle Analysis

**Difficulty:** Advanced
**Interview Importance:** Moderately Asked

## 1. The question
How interviewers phrase it:
- "A Next.js page is slow. How would you investigate and fix it?"
- "How do you reduce the amount of JavaScript a Next.js app ships?"
- "Explain the caching layers in Next.js. What changed in Next 15 and 16?"
- "What are common performance anti-patterns you've seen in Next.js codebases?"
- "How do you analyse the bundle?"

## How to think about it (mentor notes)
- **What they are really testing:** a **systematic approach**, not a list of tricks. Measure first (which metric is bad — TTFB, LCP, CLS, INP?), then map the metric to its cause: slow server/data → TTFB; heavy images/fonts/blocked HTML → LCP; layout shifts → CLS; too much client JS/hydration → INP. Then the Next-specific tools for each.
- **Structure your answer:** (1) measure; (2) server side: data fetching (parallel, close to data, cached); (3) streaming; (4) client JS: Server Components, `"use client"` at leaves, dynamic imports, package imports; (5) caching layers; (6) assets (Q11); (7) anti-patterns.
- **Mention first:** "I'd start by measuring — Lighthouse and real-user Web Vitals — and identify whether it's a server problem (TTFB) or a client problem (LCP/INP). Then I fix the biggest bottleneck."

## 2. The 30-second answer
> I measure first: real-user Core Web Vitals (`useReportWebVitals` or Vercel Speed Insights) and Lighthouse locally, plus `next build` output for route types and bundle sizes. For slow TTFB I look at data fetching: remove waterfalls with `Promise.all` or sibling Suspense boundaries, cache data with `fetch` cache options, `revalidate`, or `"use cache"` in Next 16, and make routes static where possible. I stream slow parts with Suspense so the shell arrives immediately. For INP and bundle size I keep pages and layouts as Server Components and push `"use client"` to the leaves, pass small serializable props, lazy-load heavy client widgets with `next/dynamic`, and check the bundle with the bundle analyzer. For LCP and CLS I use `next/image` with `sizes` and a prioritised hero image, `next/font`, and `next/script` with `lazyOnload` for third parties. Common anti-patterns: `"use client"` on the root layout, fetching your own API routes from Server Components, `useEffect` data fetching, and awaiting slow data in layouts.

## 3. The deep explanation

### 3.1 Measure first
| Tool | What it tells you |
| --- | --- |
| `next build` output | each route marked static (○), SSG (●), dynamic (ƒ) or partially prerendered; first-load JS per route (webpack builds) |
| Lighthouse / PageSpeed Insights | lab LCP, CLS, TBT, diagnostics (unused JS, image sizes) |
| `useReportWebVitals` / Vercel Speed Insights | **real users'** LCP, INP, CLS, TTFB |
| Chrome DevTools Performance | long tasks, hydration cost, what blocks the main thread |
| React DevTools Profiler | re-render hotspots in client components (see `src/06-performance/`) |
| Bundle analyzer | which modules make the client bundle big |
| Server logs / OpenTelemetry (`instrumentation.ts`) | slow DB queries, external API latency |

```tsx
// app/_components/web-vitals.tsx
'use client';
import { useReportWebVitals } from 'next/web-vitals';
export function WebVitals() {
  useReportWebVitals((metric) => {
    navigator.sendBeacon?.('/api/vitals', JSON.stringify(metric)); // LCP, INP, CLS, TTFB, FCP
  });
  return null;
}
```

### 3.2 Server side: fetch fast, in parallel, close to the data
```tsx
// ❌ Waterfall: 300 + 500 + 400 = 1200ms before any HTML
export default async function Page() {
  const user = await getUser();
  const orders = await getOrders();
  const recs = await getRecommendations();
  return <Dashboard user={user} orders={orders} recs={recs} />;
}

// ✅ Parallel: max(300, 500, 400) = 500ms
export default async function Page() {
  const [user, orders, recs] = await Promise.all([getUser(), getOrders(), getRecommendations()]);
  return <Dashboard user={user} orders={orders} recs={recs} />;
}

// ✅✅ Parallel + streaming: critical data first, the rest streams (Q08)
export default async function Page() {
  const user = await getUser(); // needed for the shell
  return (
    <>
      <Header user={user} />
      <Suspense fallback={<OrdersSkeleton />}><Orders userId={user.id} /></Suspense>
      <Suspense fallback={<RecsSkeleton />}><Recommendations userId={user.id} /></Suspense>
    </>
  );
}
```
Dependent fetches where you know the ids early — the **preload pattern**:
```ts
// lib/data.ts
import 'server-only';
import { cache } from 'react';
export const getProduct = cache(async (id: string) => db.product.findUnique({ where: { id } }));
export const preloadProduct = (id: string) => { void getProduct(id); }; // start now, read later
```
Other server rules:
- **Call your DB/service directly** from Server Components. Don't `fetch('/api/...')` your own route handler — it's an extra HTTP hop (and during build there's no server to call).
- **Deploy functions in the same region as the database.**
- Deduplicate: `fetch` GETs are memoized per request; wrap ORM calls in `React.cache`.
- Push non-critical work after the response with `after()` from `next/server` (logging, analytics) — stable since Next 15.1.

### 3.3 Caching layers (and what changed)
| Layer | Where | What | Lifetime | Opt out / invalidate |
| --- | --- | --- | --- | --- |
| Request memoization | server, per request | same `fetch` GET / `cache()` call → one execution | one render pass | automatic |
| Data Cache | server, persistent | `fetch` results across requests and deploys | until revalidated | `cache: 'no-store'`, `next.revalidate`, `revalidateTag` |
| Full Route Cache | server, persistent | prerendered HTML + RSC payload of static routes | until revalidate / redeploy | dynamic APIs, `revalidatePath` |
| Router Cache | browser memory | RSC payloads of visited/prefetched routes | session; `staleTimes` | `router.refresh()`, server action revalidation |

Version timeline (be explicit in interviews):
- **Next 13–14:** `fetch` cached by default (`force-cache`), GET route handlers cached, Router Cache kept dynamic pages ~30s. Surprising staleness was the #1 complaint.
- **Next 15:** `fetch` **not cached by default**, GET route handlers not cached by default, Router Cache `staleTimes.dynamic` default 0 (pages re-fetched on navigation; back/forward still restores). Caching became opt-in: `cache: 'force-cache'`, `export const revalidate`, `unstable_cache`.
- **Next 16 — Cache Components** (`cacheComponents: true`): the `"use cache"` directive on a file, component or function marks it cacheable, with `cacheLife('hours')` and `cacheTag('posts')` from `next/cache`; everything else is dynamic by default and must be inside `<Suspense>`. Together with **Partial Prerendering (PPR)** the static shell is served instantly from the edge and dynamic holes stream in. `revalidateTag` gained a cache-life profile argument and `updateTag()` was added for read-your-own-writes in Server Actions — check the exact signatures for your version.

```tsx
// Next 16 with cacheComponents — static shell + cached data + dynamic hole
import { Suspense } from 'react';
import { cacheLife, cacheTag } from 'next/cache';
import { cookies } from 'next/headers';

async function ProductList() {
  'use cache';
  cacheLife('hours');
  cacheTag('products');
  const products = await db.product.findMany();          // cached across requests
  return <ul>{products.map((p) => <li key={p.id}>{p.name}</li>)}</ul>;
}

async function CartCount() {
  const cartId = (await cookies()).get('cart')?.value;    // per-user → dynamic
  const count = await getCartCount(cartId);
  return <span>Cart ({count})</span>;
}

export default function Page() {
  return (
    <>
      <Suspense fallback={<span>Cart</span>}><CartCount /></Suspense> {/* streams */}
      <ProductList />                                                  {/* part of the static shell */}
    </>
  );
}
```
Details on each layer and invalidation live in Q04 and Q05; here the point is: **static or cached by default for shared data, dynamic only for the per-user parts**.

### 3.4 Client side: ship less JavaScript
1. **Server Components by default, `"use client"` at the leaves** (Q03).
```tsx
// ❌ whole page is client because of one button
'use client';
export default function ProductPage() { /* markdown renderer, date lib, data fetching in effects… */ }

// ✅ page is server; only the button ships
export default async function ProductPage() {
  const product = await getProduct();
  return <article>{renderMarkdown(product.body)}<LikeButton id={product.id} /></article>;
}
```
2. **Pass small props.** Everything passed to a client component is serialized into the HTML (RSC payload). Passing a 2 MB list to a client table doubles the page weight — paginate or pre-shape data on the server.
3. **Lazy-load heavy client widgets** that aren't needed for the first paint:
```tsx
'use client';
import dynamic from 'next/dynamic';
const RichEditor = dynamic(() => import('./RichEditor'), { loading: () => <p>Loading editor…</p> });
const Chart = dynamic(() => import('./Chart'), { ssr: false }); // browser-only lib (Q13)

export function Panel({ editing }: { editing: boolean }) {
  return editing ? <RichEditor /> : <Chart />; // chunk downloaded only when rendered
}
```
Or load a library on interaction: `const { default: confetti } = await import('canvas-confetti')` inside a click handler.
4. **Barrel files and icon libraries:** `import { Check } from 'lucide-react'` can pull many modules in dev or in poorly tree-shaken setups. Next's `optimizePackageImports` handles many popular packages automatically (lodash-es, lucide-react, date-fns, MUI icons…); add your own barrels to `experimental.optimizePackageImports`.
5. **Avoid heavy client deps:** `moment` → `date-fns`/`Intl`; full `lodash` → native methods; client-side markdown/syntax highlighting → do it in a Server Component.
6. **React Compiler** (stable config in Next 16: `reactCompiler: true`) auto-memoizes client components, reducing wasted re-renders (see `src/08-react-19-features/06-react-compiler.md`).

### 3.5 Bundle analysis
```bash
npm i -D @next/bundle-analyzer
```
```ts
// next.config.ts
import type { NextConfig } from 'next';
import bundleAnalyzer from '@next/bundle-analyzer';

const withBundleAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === 'true' });
const nextConfig: NextConfig = {};
export default withBundleAnalyzer(nextConfig);
```
```bash
ANALYZE=true npx next build --webpack   # opens treemaps for client, server and edge bundles
```
`@next/bundle-analyzer` is webpack-based; since Next 16 builds use Turbopack by default, so either build with webpack for analysis or use the Turbopack-native analyzer available in newer versions (check the docs for the current command). What to look for: a big library in the **client** treemap that only formats/renders (move it to a Server Component), duplicated packages (two versions of the same lib), a whole icon set, polyfills you don't need.

### 3.6 Navigation performance
- `<Link>` **prefetches** routes in the viewport in production: static routes fully, dynamic routes up to the nearest `loading.tsx` boundary. Add `loading.tsx` to dynamic routes so navigation shows feedback instantly.
- `prefetch={false}` for huge lists of links you don't expect to be clicked (reduces requests); hover-to-prefetch can be built with `router.prefetch`.
- Use `<Link>` / `router.push`, not `<a>`, for internal links — `<a>` causes a full reload and re-download of the JS runtime.
- Layouts persist across navigations — put expensive shared UI in layouts, not repeated in pages.

### 3.7 Anti-patterns checklist
| Anti-pattern | Why it hurts | Fix |
| --- | --- | --- |
| `"use client"` on root layout / every page | whole app ships and hydrates | leaves only; providers in a client wrapper |
| `useEffect` + `fetch` for initial data | waterfall after hydration, spinners, no SSR content | fetch in Server Component, stream with Suspense |
| Server Component fetching your own `/api` route | extra network hop; breaks at build | call the data function directly |
| Sequential `await`s | waterfall | `Promise.all`, sibling Suspense |
| Slow `await` in a layout | blocks every child page | move into page or wrap in Suspense |
| Reading `cookies()`/`headers()` high in the tree | whole route becomes dynamic | read them in the small component that needs them, inside Suspense |
| Huge props to client components | bloated RSC payload/HTML | pre-shape/paginate on server |
| Prerendering nothing for public content | every request renders | static/ISR/`"use cache"` for shared data |
| `<img>` without dimensions, non-prioritised hero | CLS, slow LCP | `next/image` with `sizes` + priority/preload |
| Third-party scripts in `<head>` | blocks rendering, hurts INP | `next/script` `lazyOnload` |
| Context provider value recreated each render at the root | re-renders all consumers | memoize value, split contexts, or use a store (`src/07-state-management/`) |
| Middleware/proxy doing DB queries | adds latency to every request | cookie-only checks (Q09) |

### 3.8 Pages Router equivalent
Same goals, fewer tools: no Server Components, so bundle reduction relies on `next/dynamic`, smaller deps and code splitting per page; prefer `getStaticProps` + `revalidate` over `getServerSideProps` (which blocks every request and disables CDN caching unless you set `Cache-Control` headers yourself); avoid `getInitialProps` in `_app` (it disables automatic static optimisation for every page).

## 4. Alternatives and trade-offs

| Technique | Improves | Cost / risk |
| --- | --- | --- |
| Static / ISR / `"use cache"` | TTFB (CDN), server load | staleness; needs invalidation strategy |
| Dynamic rendering | always fresh, personalised | TTFB depends on data speed; no CDN caching of HTML |
| PPR / Cache Components | static shell speed + dynamic holes | Next 16 mental model, Suspense discipline |
| Streaming with Suspense | perceived speed, TTFB | layout jumps if skeletons don't match; status-code caveats |
| Server Components | bundle size, INP | round-trip for new server data |
| `next/dynamic` lazy loading | initial JS | delayed interactivity for that widget; loading states |
| Client data libs (React Query) | instant client updates, caching per user | more JS; duplicate cache with server |
| Edge runtime | cold start, latency near user | limited APIs; slow if DB is far away (Q15) |

## 5. Interview follow-up questions
1. **Page has bad TTFB but good LCP after that — where do you look?** Server: slow queries, waterfalls, dynamic rendering of something that could be cached, region far from DB.
2. **Good TTFB, bad INP?** Too much client JS/hydration, long tasks from third-party scripts, expensive re-renders — profile, move components to the server, lazy-load, defer scripts.
3. **What made a route dynamic unexpectedly?** Reading `cookies()`, `headers()`, `searchParams`, `connection()`, a `no-store` fetch, or `export const dynamic = 'force-dynamic'` somewhere in its tree. The build output shows `ƒ`.
4. **Difference between request memoization and the Data Cache?** Memoization lives for one render and dedupes calls; the Data Cache persists across requests and users until revalidated.
5. **Why did Next 15 stop caching `fetch` by default?** Implicit caching caused stale-data bugs and confusion; Next moved to explicit opt-in caching, which Next 16 formalised with `"use cache"`.
6. **How does `<Link>` prefetching differ for static and dynamic routes?** Static: full payload prefetched. Dynamic: only up to the first `loading.tsx` boundary (the shared layout + loading UI), the rest is fetched on click.
7. **How would you reduce hydration cost on a long product list?** Render it in a Server Component (no hydration), make only the "add to cart" button a client component, paginate or virtualise.
8. **What does `after()` do?** Runs code after the response has been sent (logging, analytics), so it doesn't delay the user.

## 6. Common mistakes and misconceptions
- **Optimising without measuring** — e.g. adding `useMemo` everywhere when the problem is a 2s DB query.
- **Assuming Next 13/14 caching rules on Next 15+** (or vice versa) — always state the version.
- **"Server Components are always faster"** — not if every interaction now waits on a slow server; keep highly interactive state on the client.
- **Making the whole route dynamic** by reading cookies in the root layout for a small greeting.
- **Too many Suspense boundaries** → popcorn UI and layout shift; group related content.
- **Lazy-loading above-the-fold content** with `next/dynamic` or lazy images → slower LCP.
- **Judging performance in `next dev`** — dev is unoptimised; measure `next build && next start` or production.

## 7. Practice
1. Create a page with three sequential 500ms fake fetches. Measure TTFB (~1.5s). Switch to `Promise.all` (~0.5s), then to Suspense streaming. **Expected:** first byte almost immediately, content in ~0.5s.
2. Put `'use client'` at the top of a page that renders markdown with `marked`; run the bundle analyzer. **Expected:** `marked` in the client treemap. Move rendering to a Server Component. **Expected:** it disappears from the client bundle.
3. Read `cookies()` in the root layout and run `next build`. **Expected:** routes turn dynamic (ƒ). Move the cookie read into a small component inside `<Suspense>` (and with Cache Components enabled, mark shared data `"use cache"`). **Expected:** the shell becomes static again.
4. Add `WebVitals` reporting to a scratch app and log metrics. **Expected:** LCP, CLS, INP, TTFB values in the console/endpoint on navigation and interaction.
5. Compare with this repo's `src/06-performance/` questions: those fix client re-render cost; list which of this question's techniques have no Vite equivalent (server caching, streaming, Server Components).
