# Next.js | Q12: Pages Router vs App Router — getServerSideProps, getStaticProps, _app and _document Mapped

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "What's the difference between the Pages Router and the App Router?"
- "How would you migrate a page using `getServerSideProps` / `getStaticProps` / `getStaticPaths` to the App Router?"
- "Where do `_app.tsx` and `_document.tsx` go in the App Router?"
- "Can both routers live in the same project? Would you migrate an existing app?"
- "Is the Pages Router deprecated?"

## How to think about it (mentor notes)
- **What they are really testing:** most companies with 3–5 years of Next.js have a Pages Router codebase. They want someone who can maintain it *and* migrate it. Show a clean **mapping table**, then explain the **mental model shift**: page-level data functions → component-level async data; everything hydrated → Server Components; one `_app` → nested layouts.
- **Structure your answer:** (1) one-sentence difference; (2) the mapping table; (3) code side by side for the big three data functions; (4) `_app`/`_document`/`_error`/API routes; (5) hooks (`next/router` vs `next/navigation`); (6) incremental migration and when not to migrate.
- **Mention first:** "Pages Router: files in `pages/`, data via `getServerSideProps`/`getStaticProps`, every component hydrated. App Router: folders in `app/`, React Server Components by default, data fetched directly in async components, nested layouts, streaming, and Server Actions."
- **Avoid:** "Pages Router is deprecated." It's still supported (including in Next 16); new features land in the App Router.

## 2. The 30-second answer
> The Pages Router maps files in `pages/` to routes and fetches data with page-level functions: `getServerSideProps` per request, `getStaticProps` at build with optional `revalidate`, and `getStaticPaths` to list dynamic routes. Every component ships to the client and hydrates. The App Router maps folders in `app/` with `page.tsx`, uses React Server Components by default, and fetches data directly inside async components. `getServerSideProps` becomes an async page that reads request data or opts out of caching; `getStaticProps` becomes a page with cached fetches, plus `export const revalidate` for ISR; `getStaticPaths` becomes `generateStaticParams` with `dynamicParams` instead of `fallback`. `_app` becomes the root `layout.tsx` (with nested layouts below), `_document` is merged into the root layout's `<html>` and `<body>`, `_error`/`404` become `error.tsx`/`not-found.tsx`, and `pages/api` becomes `route.ts` handlers. Both routers can coexist, so you migrate route by route.

## 3. The deep explanation

### 3.1 The master mapping table
| Pages Router | App Router | Notes |
| --- | --- | --- |
| `pages/about.tsx` | `app/about/page.tsx` | folder = segment, `page` makes it routable |
| `pages/blog/[slug].tsx` | `app/blog/[slug]/page.tsx` | same bracket syntax (Q07) |
| `getServerSideProps` | async Server Component + dynamic data (`cookies()`, `headers()`, `searchParams`, `fetch(..., { cache: 'no-store' })`, `connection()`) | |
| `getStaticProps` | async Server Component; static by default when no dynamic APIs are used; `fetch(..., { cache: 'force-cache' })` | Next 15: `fetch` isn't cached by default (Q04) |
| `revalidate: 60` | `export const revalidate = 60` or `fetch(url, { next: { revalidate: 60 } })` | Next 16 Cache Components: `"use cache"` + `cacheLife` |
| `getStaticPaths` | `generateStaticParams` | |
| `fallback: false / 'blocking' / true` | `dynamicParams = false / true` / Suspense + `loading.tsx` | |
| `return { notFound: true }` | `notFound()` | |
| `return { redirect: {...} }` | `redirect()` / `permanentRedirect()` | |
| `getInitialProps` | removed — fetch in Server Components | |
| `pages/_app.tsx` | `app/layout.tsx` (root) + nested `layout.tsx` + client `providers.tsx` | |
| `pages/_document.tsx` | root `layout.tsx` renders `<html>`/`<body>` | |
| `pages/_error.tsx`, `pages/500.tsx` | `error.tsx`, `global-error.tsx` | Q08 |
| `pages/404.tsx` | `app/not-found.tsx` | |
| `pages/api/x.ts` (`req, res`) | `app/api/x/route.ts` (`Request` → `Response`) | Q06 |
| `next/head` | `metadata` / `generateMetadata` | Q10 |
| `useRouter` from `next/router` | `useRouter`, `usePathname`, `useSearchParams`, `useParams` from `next/navigation` | |
| `router.events` | no events; watch `usePathname()`/`useSearchParams()` in an effect | |
| API route + client `fetch` for mutations | Server Actions (Q05) | |
| `middleware.ts` | `middleware.ts` → `proxy.ts` in Next 16 (Q09) | shared by both routers |

### 3.2 `getServerSideProps` → async Server Component
```tsx
// BEFORE — pages/dashboard.tsx
import type { GetServerSideProps } from 'next';

export const getServerSideProps: GetServerSideProps = async ({ req, query }) => {
  const token = req.cookies.session;
  if (!token) return { redirect: { destination: '/login', permanent: false } };
  const page = Number(query.page ?? 1);
  const orders = await fetch(`${API}/orders?page=${page}`, { headers: { Authorization: token } }).then((r) => r.json());
  return { props: { orders, page } };
};

export default function Dashboard({ orders, page }: { orders: Order[]; page: number }) {
  return <OrdersTable orders={orders} page={page} />; // whole tree hydrated
}
```
```tsx
// AFTER — app/dashboard/page.tsx
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const token = (await cookies()).get('session')?.value; // reading cookies → dynamic, per request
  if (!token) redirect('/login');
  const page = Number((await searchParams).page ?? 1);
  const orders: Order[] = await fetch(`${API}/orders?page=${page}`, {
    headers: { Authorization: token },
    cache: 'no-store',
  }).then((r) => r.json());
  return <OrdersTable orders={orders} page={page} />; // only interactive bits inside are client components
}
```
Key differences: no props serialization step for the page itself; data can be fetched in *any* nested Server Component, not just the page; slow parts can stream (Q08); `req`/`res` objects don't exist — use `cookies()`/`headers()`.

### 3.3 `getStaticProps` (+ ISR) → cached Server Component
```tsx
// BEFORE — pages/blog/index.tsx
export async function getStaticProps() {
  const posts = await getPosts();
  return { props: { posts }, revalidate: 600 };
}
export default function Blog({ posts }) { return <PostList posts={posts} />; }
```
```tsx
// AFTER — app/blog/page.tsx
export const revalidate = 600; // ISR for this route

export default async function Blog() {
  const posts = await getPosts(); // DB call or fetch — page is prerendered at build
  return <PostList posts={posts} />;
}
```
```tsx
// AFTER (Next 16 with cacheComponents enabled) — caching is opt-in per function/component
import { cacheLife, cacheTag } from 'next/cache';

async function getPosts() {
  'use cache';
  cacheLife('minutes');
  cacheTag('posts');
  return db.post.findMany();
}
```
On-demand revalidation: Pages Router `res.revalidate('/blog')` in an API route → App Router `revalidatePath('/blog')` / `revalidateTag('posts')` in a Server Action or route handler.

### 3.4 `getStaticPaths` → `generateStaticParams`
```tsx
// BEFORE
export async function getStaticPaths() {
  const posts = await getPosts();
  return { paths: posts.map((p) => ({ params: { slug: p.slug } })), fallback: 'blocking' };
}
// AFTER — app/blog/[slug]/page.tsx
export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.map((p) => ({ slug: p.slug })); // no { params: } wrapper
}
export const dynamicParams = true; // = fallback: 'blocking'
```

### 3.5 `_app` and `_document` → root layout
```tsx
// BEFORE — pages/_document.tsx
import { Html, Head, Main, NextScript } from 'next/document';
export default function Document() {
  return (
    <Html lang="en">
      <Head><link rel="icon" href="/favicon.ico" /></Head>
      <body className="antialiased"><Main /><NextScript /></body>
    </Html>
  );
}

// BEFORE — pages/_app.tsx
import type { AppProps } from 'next/app';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import '@/styles/globals.css';

export default function App({ Component, pageProps }: AppProps) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <Navbar />
      <Component {...pageProps} />
    </QueryClientProvider>
  );
}
```
```tsx
// AFTER — app/providers.tsx
'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

// AFTER — app/layout.tsx  (= _document + _app, still a Server Component)
import type { Metadata } from 'next';
import { Providers } from './providers';
import { Navbar } from '@/components/Navbar';
import './globals.css';

export const metadata: Metadata = { title: 'Acme' }; // favicon: just put app/favicon.ico

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <Providers>
          <Navbar />
          {children}
        </Providers>
      </body>
    </html>
  );
}
```
The "per-page layout" pattern from the Pages Router (`Page.getLayout = (page) => <DashboardLayout>{page}</DashboardLayout>`) becomes simply `app/dashboard/layout.tsx` — and it **persists state across navigation** automatically.

### 3.6 Router hooks
```tsx
// BEFORE
import { useRouter } from 'next/router';
const router = useRouter();
router.query.slug; router.pathname; router.asPath; router.push('/x');
router.events.on('routeChangeStart', start);

// AFTER (client components only)
'use client';
import { useRouter, usePathname, useSearchParams, useParams } from 'next/navigation';
const router = useRouter();      // push, replace, back, forward, refresh, prefetch
const pathname = usePathname();  // '/blog/hello'
const search = useSearchParams(); // read-only URLSearchParams
const { slug } = useParams();
```
`router.refresh()` is new: re-fetches Server Components for the current route without losing client state.

### 3.7 The mental model shift
| | Pages Router | App Router |
| --- | --- | --- |
| Rendering unit | the page | each component (server or client) |
| Data fetching | one function per page, props drilled down | each Server Component fetches what it needs (deduped) |
| JS shipped | all page components | only Client Components |
| Layouts | `_app` + `getLayout` pattern | nested `layout.tsx`, preserved on navigation |
| Loading UI | manual | `loading.tsx`, Suspense streaming |
| Mutations | API routes + client fetch | Server Actions + revalidation |
| Caching | page-level ISR | request memo, data cache, full route cache, router cache (Q16) / `"use cache"` |
| Maturity | stable since 2016, simpler | default since 13.4, more features, more concepts |

### 3.8 Migrating incrementally
- `app/` and `pages/` can coexist. **The same route must not exist in both** (build error).
- Navigation between a `pages/` route and an `app/` route is a hard navigation (full page load) — they are separate React trees.
- Typical order: upgrade Next → move `_app`/`_document` into the root layout → migrate leaf/static pages first → move shared providers → migrate API routes to route handlers when touched → convert mutations to Server Actions.
- Not every app should migrate: a stable Pages Router app with no pain points can stay. Reasons to move: bundle size on content-heavy pages, nested layouts, streaming, new features (Cache Components, PPR) landing only in `app/`.

## 4. Alternatives and trade-offs

| Situation | Recommendation |
| --- | --- |
| New project | App Router |
| Large stable Pages app, small team | stay; adopt App Router for new sections only |
| Content-heavy site with large bundles | migrate high-traffic pages first (biggest JS savings) |
| Heavy reliance on client-state libraries that assume one client tree | migrate gradually; keep providers in a client wrapper |
| Libraries not yet RSC-compatible | wrap them in `'use client'` files |
| Team new to RSC | expect a learning curve: caching, boundaries, serialization |

## 5. Interview follow-up questions
1. **Can `getServerSideProps` be used inside `app/`?** No — it's ignored there. Use async Server Components.
2. **What happened to `getInitialProps`?** Not supported in the App Router; it was already discouraged because it disabled automatic static optimisation.
3. **Where do global CSS imports go now?** Any layout (usually the root). In Pages Router only `_app` could import global CSS.
4. **How do you get the current path in a layout?** Layouts are Server Components without access to the pathname; use `usePathname()` in a client child, or set a header in proxy.
5. **Is SSR the same thing in both?** Both server-render HTML; the App Router additionally sends an RSC payload and only hydrates Client Components. Pages Router hydrates everything.
6. **Do both routers share `next.config`, middleware and `public/`?** Yes.
7. **Why do navigations between the routers reload the page?** They are different React roots/router implementations; Next does a full document navigation.

## 6. Common mistakes and misconceptions
- **Wrapping `{children}` in `'use client'` root layout** to port `_app` quickly — makes everything client. Move only providers into a client file.
- **Copying `getServerSideProps` logic into `useEffect`** — reintroduces client waterfalls; fetch in the Server Component.
- **Importing `useRouter` from `next/router` in `app/`** — throws "NextRouter was not mounted". Use `next/navigation`.
- **Expecting `router.query`** in `next/navigation` — use `useSearchParams` / `useParams`.
- **Assuming `fetch` is cached like `getStaticProps`** in Next 15+ — it isn't by default; opt in.
- **Defining the same route in `pages/` and `app/`.**
- **Saying the Pages Router is deprecated** — it's maintained, just not where new features go.

## 7. Practice
1. Convert a `getServerSideProps` page that reads a cookie and a query param. **Expected:** async page using `await cookies()` and `await searchParams`, `redirect()` instead of `{ redirect }`.
2. Convert `getStaticProps` + `revalidate: 60` + `getStaticPaths` with `fallback: false`. **Expected:** `revalidate = 60`, `generateStaticParams`, `dynamicParams = false`.
3. Port an `_app` with a Redux Provider (see `src/07-state-management/` in this repo) and a `_document` with `lang="de"`. **Expected:** client `providers.tsx` with a per-request store created in `useRef`/`useState`, root layout with `<html lang="de">`.
4. Put `pages/old.tsx` and `app/new/page.tsx` in one project and link between them. **Expected:** both work; the Network tab shows a full document load when crossing routers.
