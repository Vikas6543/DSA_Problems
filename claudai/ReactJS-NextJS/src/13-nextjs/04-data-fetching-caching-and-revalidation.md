# Next.js | Q04: Data fetching, caching and revalidation — fetch, revalidate, tags, "use cache" and ISR

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "How do you fetch data in the App Router? Where does `useEffect` fit in?"
- "Explain Next.js caching. Is `fetch` cached by default?"
- "How do you revalidate data — by time and on demand?"
- "What's the difference between `revalidatePath` and `revalidateTag`?"
- "What is `"use cache"` in Next 16?"
- "How do you avoid request waterfalls in Server Components?"

## How to think about it (mentor notes)
- **What they are really testing:** that you know *where* data is cached (several layers), what the *default* is **for the version you use**, and how you make stale data fresh again. Caching changed in Next 15 and again in Next 16 — saying "it depends on the version, here's each" is a strong signal.
- **Structure your answer:** (1) fetch in async Server Components; (2) the cache layers; (3) defaults by version; (4) time-based vs on-demand revalidation; (5) Next 16 Cache Components; (6) avoiding waterfalls.
- **Mention first:** "Fetch on the server, in the component that needs the data, with `await`. Decide caching per fetch or per function, and invalidate by tag after mutations."

## 2. The 30-second answer
> In the App Router I fetch in async Server Components with `await` — no `useEffect`, no API route in between. There are several caches: per-request memoization (the same GET `fetch` or a `React.cache` function runs once per render), the Data Cache for fetch results across requests, the Full Route Cache for prerendered HTML and RSC payloads, and the client Router Cache. Defaults depend on the version. In Next 14 `fetch` was cached forever by default. In Next 15 it isn't cached by default, though a route with no dynamic APIs is still prerendered at build. In Next 16 with `cacheComponents` on, everything is dynamic unless I mark it with `"use cache"` plus `cacheLife` and `cacheTag`. To refresh data I use time-based revalidation (`next: { revalidate: 60 }` or `cacheLife`), which is ISR, or on-demand revalidation after a mutation with `revalidateTag`/`updateTag` or `revalidatePath`. And I start independent fetches in parallel with `Promise.all` or separate Suspense boundaries so they don't waterfall.

## 3. The deep explanation

### 3.1 Fetching in a Server Component
```tsx
// app/posts/page.tsx
type Post = { id: number; title: string };

export default async function PostsPage() {
  const res = await fetch('https://api.example.com/posts', {
    next: { revalidate: 3600, tags: ['posts'] }, // cache 1 h, taggable
  });
  if (!res.ok) throw new Error('Failed to load posts'); // caught by error.tsx (Q08)
  const posts: Post[] = await res.json();

  return <ul>{posts.map((p) => <li key={p.id}>{p.title}</li>)}</ul>;
}
```
You can also query a DB or call an SDK directly — no HTTP hop needed:
```ts
// lib/data.ts
import 'server-only';
import { cache } from 'react';
import { db } from './db';

export const getPost = cache(async (id: string) => {
  return db.post.findUnique({ where: { id } }); // memoized per request
});
```
`React.cache` only dedupes within one request. It is **not** a persistent cache — for that, use `"use cache"` (Next 16) or `unstable_cache` (older versions).

### 3.2 The four cache layers
| Layer | What | Where | Lifetime | Invalidate with |
| --- | --- | --- | --- | --- |
| Request memoization | same GET `fetch` / `React.cache` call | server, one render | one request | n/a |
| Data Cache | `fetch` results (and `"use cache"` entries) | server, persistent | until revalidated or redeployed (configurable) | `revalidate` time, `revalidateTag`, `revalidatePath` |
| Full Route Cache | HTML + RSC payload of static routes | server / CDN | until revalidated or redeployed | same as above |
| Router Cache | RSC payloads of visited/prefetched routes | browser memory | session; short for dynamic pages | `router.refresh()`, Server Action revalidation, `refresh()` |

### 3.3 Defaults by version — say which one you mean
| Behaviour | Next 13–14 | Next 15 | Next 16 (`cacheComponents: true`) |
| --- | --- | --- | --- |
| `fetch()` default | `force-cache` (cached indefinitely) | not cached | not cached; cache with `"use cache"` |
| GET Route Handlers | cached if no dynamic APIs | not cached | not cached |
| Route with no dynamic APIs | static | static (fetches run at build) | static shell prerendered; uncached dynamic data must be inside `<Suspense>` |
| Router Cache for page segments | 30 s dynamic / 5 min static | `staleTime` 0 for dynamic pages | same as 15 |
| `cookies()`, `headers()`, `params` | sync | async (sync works with a warning) | async only |
| Opt-in persistent caching for non-fetch | `unstable_cache` | `unstable_cache` | `"use cache"` |

Without `cacheComponents`, Next 16 keeps the Next 15 model, so existing apps keep working.

### 3.4 fetch options (Next 13–15 model, still valid in 16 without Cache Components)
```ts
fetch(url, { cache: 'force-cache' });                 // store in Data Cache
fetch(url, { cache: 'no-store' });                    // always fresh, makes route dynamic
fetch(url, { next: { revalidate: 60 } });             // ISR: fresh for 60 s, then stale-while-revalidate
fetch(url, { next: { revalidate: false } });          // cache indefinitely
fetch(url, { next: { tags: ['product:42', 'products'] } }); // for on-demand invalidation
```
Route segment config applies to the whole route:
```ts
export const revalidate = 60;             // ISR for the page
export const dynamic = 'force-dynamic';   // or 'force-static', 'auto', 'error'
```
These segment options (`dynamic`, `revalidate`, `fetchCache`) aren't supported once `cacheComponents` is enabled — `"use cache"` + `cacheLife` replaces them.

### 3.5 Revalidation
**Time-based (ISR):** after N seconds the next request still gets the cached version and triggers a background regeneration; following requests get the fresh one.

**On-demand:** after a mutation or a CMS webhook.
```ts
// app/actions.ts
'use server';
import { revalidatePath, revalidateTag, updateTag } from 'next/cache';

export async function publishPost(id: string) {
  await db.post.update({ where: { id }, data: { published: true } });

  // Next 15:
  // revalidateTag('posts');

  // Next 16:
  updateTag('posts');               // Server Actions only: expire now, the user sees their own change
  // revalidateTag('posts', 'max'); // stale-while-revalidate: next visitor gets stale, refresh in background
  revalidatePath('/blog');          // everything cached for this path
  // revalidatePath('/blog/[slug]', 'page') — all pages matching a dynamic route
  // revalidatePath('/', 'layout')         — the whole app
}
```
```ts
// app/api/revalidate/route.ts — CMS webhook
import { revalidateTag } from 'next/cache';
import type { NextRequest } from 'next/server';

export async function POST(req: NextRequest) {
  if (req.headers.get('x-secret') !== process.env.REVALIDATE_SECRET) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const { tag } = await req.json();
  revalidateTag(tag, 'max'); // Next 16 signature; in Next 15 just revalidateTag(tag)
  return Response.json({ revalidated: true });
}
```
| | `revalidatePath` | `revalidateTag` | `updateTag` (Next 16) |
| --- | --- | --- | --- |
| Targets | a URL path (or route pattern) | every cache entry with that tag, across pages | same as revalidateTag |
| Precision | coarse: whole page | fine: just the data | fine |
| Semantics | invalidate; next visit re-renders | Next 16 with profile: stale-while-revalidate | expire immediately (read-your-own-writes) |
| Callable from | Server Actions, Route Handlers | Server Actions, Route Handlers | Server Actions only |

### 3.6 Next 16: Cache Components and `"use cache"`
```ts
// next.config.ts
import type { NextConfig } from 'next';
const nextConfig: NextConfig = { cacheComponents: true };
export default nextConfig;
```
```tsx
// app/products/page.tsx
import { Suspense } from 'react';
import { cacheLife, cacheTag } from 'next/cache';
import { cookies } from 'next/headers';

async function getProducts() {
  'use cache';               // cache this function's result
  cacheLife('hours');        // preset profile: 'seconds' | 'minutes' | 'hours' | 'days' | 'weeks' | 'max'
  cacheTag('products');      // invalidate with updateTag/revalidateTag('products', ...)
  return db.product.findMany();
}

export default async function ProductsPage() {
  const products = await getProducts(); // cached → part of the static shell
  return (
    <>
      <ProductGrid products={products} />
      <Suspense fallback={<CartSkeleton />}>
        <Cart /> {/* dynamic: reads cookies, streamed per request */}
      </Suspense>
    </>
  );
}

async function Cart() {
  const session = (await cookies()).get('session')?.value;
  const cart = await getCart(session); // not cached
  return <CartView cart={cart} />;
}
```
Rules worth stating:
- `"use cache"` can be at the top of a file, a component or a function. Arguments and closed-over values become part of the **cache key**, so they must be serializable.
- You **can't call `cookies()`/`headers()` inside** a cached scope — read them outside and pass the value in as an argument (which then becomes part of the key).
- In Next 15 these APIs were `experimental.dynamicIO` / `unstable_cacheLife` / `unstable_cacheTag`; Next 16 stabilised them under `cacheComponents`.
- Variants: `"use cache: remote"` (shared cache handler, e.g. Redis, for multi-instance hosting) and `"use cache: private"` (per-user, can read cookies, not shared).
- Uncached dynamic data that isn't inside `<Suspense>` fails the build ("Uncached data was accessed outside of `<Suspense>`"), which forces you to decide.

### 3.7 Avoiding waterfalls
```tsx
// ❌ Sequential: 300 ms + 500 ms = 800 ms
const user = await getUser(id);
const orders = await getOrders(id);

// ✅ Parallel: max(300, 500) = 500 ms
const [user, orders] = await Promise.all([getUser(id), getOrders(id)]);

// ✅ Even better for UX: stream the slow part
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser(id);
  return (
    <>
      <Profile user={user} />
      <Suspense fallback={<OrdersSkeleton />}>
        <Orders userId={id} /> {/* fetches its own data */}
      </Suspense>
    </>
  );
}
```
A dependent fetch (needs `user.teamId`) has to be sequential — but put it in a child component behind Suspense so it doesn't block the rest.

### 3.8 Client-side fetching still has a place
Use SWR / TanStack Query in Client Components for polling, infinite scroll, data that changes after user input without navigation, or optimistic UI. A common hybrid: fetch initial data on the server, pass it as `initialData`, and let the client keep it fresh.

### 3.9 Pages Router equivalent
```tsx
// pages/posts.tsx — SSG + ISR
export async function getStaticProps() {
  const posts = await fetch('https://api.example.com/posts').then((r) => r.json());
  return { props: { posts }, revalidate: 60 };
}

// pages/dashboard.tsx — SSR
export async function getServerSideProps({ req }) {
  const me = await getMe(req.cookies.session);
  return { props: { me } };
}

// pages/api/revalidate.ts — on-demand ISR
export default async function handler(req, res) {
  await res.revalidate('/posts');
  return res.json({ revalidated: true });
}
```
| Pages Router | App Router |
| --- | --- |
| `getStaticProps` | async Server Component (cached fetch / `"use cache"`) |
| `revalidate: 60` in getStaticProps | `next: { revalidate: 60 }`, `export const revalidate`, or `cacheLife` |
| `getServerSideProps` | Server Component using `cookies()`/`headers()`/`no-store` |
| `res.revalidate('/posts')` | `revalidatePath('/posts')` |
| no tag-based invalidation | `revalidateTag` / `updateTag` |
| data fetched only at the page level | any component can fetch, deduped |

## 4. Alternatives and trade-offs

| Data | Strategy | Why |
| --- | --- | --- |
| Marketing content, docs | static, revalidate on CMS webhook by tag | fastest, cheap, fresh when edited |
| Product catalogue | `revalidate` 60–300 s + tag on update | tolerable staleness, CDN speed |
| Per-user (cart, profile) | uncached / `"use cache: private"`, inside Suspense | must never be shared between users |
| Stock price, chat | client polling / websockets | changes every second |
| Expensive computation shared by all users | `"use cache"` with long `cacheLife` | compute once |
| Same query in layout and page | `React.cache` | dedupe within a request only |

Trade-off to say out loud: more caching means faster, cheaper pages but more invalidation logic and stale-data bugs; less caching means simple correctness at higher server cost and TTFB.

## 5. Interview follow-up questions
1. **Is `fetch` cached by default?** Next 14: yes. Next 15: no (but static routes still run fetches once at build). Next 16 with Cache Components: no; use `"use cache"`.
2. **Why did Next 15 change the default?** Developers kept shipping stale data by accident; the team chose "correct by default, opt in to caching".
3. **Does `revalidatePath` rebuild the page immediately?** No — it marks cache entries stale; the next request regenerates. With Server Actions the current user also gets fresh UI in the same response.
4. **What's the difference between request memoization and the Data Cache?** Memoization lasts one render and only dedupes; the Data Cache persists across requests and users.
5. **How do you cache a DB query (not fetch)?** `"use cache"` in Next 16; `unstable_cache(fn, keys, { revalidate, tags })` before that; `React.cache` for per-request dedupe only.
6. **What happens if regeneration fails during ISR?** The last good version keeps being served; the error is logged; it retries on a later request.
7. **How do you see whether a route is static?** `next build` output (○ static, ƒ dynamic); in dev, response headers like `x-nextjs-cache` on self-hosting are another hint.
8. **How does self-hosting with many instances affect caching?** The default cache is per-instance file system/memory; configure a shared `cacheHandler` (or `cacheHandlers` for `"use cache"`) such as Redis so invalidation is global.

## 6. Common mistakes and misconceptions
- **Fetching your own Route Handler from a Server Component** (`fetch('http://localhost:3000/api/posts')`) — an extra network hop, and it fails at build time. Call the data function directly.
- **Assuming Next 14 caching in Next 15+** (or the other way round) — stale or uncached data surprises.
- **Caching per-user data in a shared cache** — users see each other's data.
- **Calling `cookies()` inside a `"use cache"` function** — error; pass the value as an argument.
- **Sequential `await`s for independent data** — waterfalls.
- **Using `React.cache` and expecting persistence across requests.**
- **Forgetting to revalidate after a mutation** — the UI shows old data until the timer expires.

## 7. Practice
1. Build `/time-isr` that renders `new Date().toISOString()` with `export const revalidate = 10`. Run `next build && next start`. **Expected:** the time changes at most every ~10 s, one request after it goes stale.
2. Tag a fetch with `tags: ['posts']`, add a Server Action that calls `revalidateTag('posts', 'max')` (or `updateTag('posts')` in Next 16, `revalidateTag('posts')` in 15). **Expected:** the list updates without waiting for the timer.
3. Write a page with three independent 1 s fetches awaited one by one, then with `Promise.all`. **Expected:** ~3 s vs ~1 s TTFB.
4. On Next 16, enable `cacheComponents`, read `cookies()` in a page without Suspense. **Expected:** a build error about uncached data outside `<Suspense>`. Fix it by moving the read into a child inside Suspense.
5. Compare with `src/07-state-management` (TanStack Query) in this repo: map `staleTime` → `revalidate`, `invalidateQueries` → `revalidateTag`, query keys → cache tags.
