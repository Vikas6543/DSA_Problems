# Next.js | Q07: Dynamic Routes, Catch-all Segments and generateStaticParams

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "How do you create a route like `/blog/:slug` in Next.js? How do you read the slug?"
- "What is the difference between `[slug]`, `[...slug]` and `[[...slug]]`?"
- "What does `generateStaticParams` do, and what happens when a user visits a slug you didn't generate?"
- "Why is `params` a Promise in Next.js 15?"
- "What replaced `getStaticPaths` and `fallback` in the App Router?"

## How to think about it (mentor notes)
- **What they are really testing:** that you know the folder naming conventions, the *build-time vs request-time* split (which params are prerendered and which are rendered on demand), and the Next 15 async `params` change. Senior candidates connect `dynamicParams` to the old `fallback` options and to ISR.
- **Structure your answer:** (1) folder names → URL patterns; (2) reading params on the server (`await params`) and client (`useParams`); (3) `generateStaticParams` = prerender a known list at build; (4) `dynamicParams` decides what happens for unknown params; (5) Pages Router mapping.
- **Mention first:** "A folder name in square brackets is a dynamic segment. The page receives `params` — a Promise since Next 15 — and `generateStaticParams` lets me list which values to prerender at build time."
- **Avoid:** saying "`generateStaticParams` is required for dynamic routes". It's optional; without it the route is rendered on demand.

## 2. The 30-second answer
> A dynamic segment is a folder in brackets: `app/blog/[slug]/page.tsx` matches `/blog/hello`. `[...slug]` is catch-all (one or more segments, `params.slug` is a `string[]`), and `[[...slug]]` is optional catch-all which also matches the parent path with no segments. Since Next 15, `params` and `searchParams` are Promises, so in a Server Component I `await params`; in a Client Component I use `useParams()` or React's `use(params)`. `generateStaticParams` returns an array like `[{ slug: 'a' }, { slug: 'b' }]` and those pages are prerendered at build time — it's the App Router version of `getStaticPaths`. For a slug that wasn't returned, `export const dynamicParams = true` (the default) renders it on demand on first request, and `false` returns a 404 — that replaces `fallback: 'blocking'` vs `fallback: false`.

## 3. The deep explanation

### 3.1 Folder names → URL patterns
```
app/
├── blog/
│   ├── page.tsx                    /blog
│   └── [slug]/
│       └── page.tsx                /blog/hello          params = { slug: 'hello' }
├── shop/
│   └── [category]/
│       └── [product]/page.tsx      /shop/shoes/air-max  params = { category: 'shoes', product: 'air-max' }
├── docs/
│   └── [...slug]/page.tsx          /docs/a, /docs/a/b/c params = { slug: ['a','b','c'] }
│                                   /docs                → NOT matched (404)
└── wiki/
    └── [[...slug]]/page.tsx        /wiki                params = { slug: undefined }
                                    /wiki/a/b            params = { slug: ['a','b'] }
```

| Pattern | Matches | `params` type |
| --- | --- | --- |
| `[slug]` | exactly one segment | `{ slug: string }` |
| `[...slug]` | one or more segments | `{ slug: string[] }` |
| `[[...slug]]` | zero or more segments | `{ slug?: string[] }` |

Static segments win over dynamic ones: `app/blog/new/page.tsx` handles `/blog/new` even though `[slug]` exists next to it. Route groups `(marketing)` don't add URL segments and don't affect params.

### 3.2 Reading params — Next 15+ (async)
```tsx
// app/blog/[slug]/page.tsx — Server Component
import { notFound } from 'next/navigation';
import { getPost } from '@/lib/posts';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function PostPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { tab = 'content' } = await searchParams; // reading searchParams makes the page dynamic
  const post = await getPost(slug);
  if (!post) notFound(); // renders the nearest not-found.tsx (Q08)

  return (
    <article>
      <h1>{post.title}</h1>
      {tab === 'content' ? <div>{post.body}</div> : <p>Comments…</p>}
    </article>
  );
}
```
Newer versions (15.5+) also ship generated global helper types such as `PageProps<'/blog/[slug]'>` and `LayoutProps<...>`, so you don't hand-write the `Props` type. The shape is the same.

Layouts and route handlers get `params` too:
```tsx
// app/shop/[category]/layout.tsx
export default async function CategoryLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  return <section><h2>{category}</h2>{children}</section>;
}
```
```ts
// app/api/posts/[id]/route.ts
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return Response.json({ id });
}
```
A layout only receives params for its own segment and its parents — **not** for child segments below it.

**Why a Promise?** So Next can start rendering the parts of the tree that don't depend on params/searchParams before they are known (needed for partial prerendering / streaming). In Next 14 `params` was a plain object; Next 15 kept a temporary synchronous fallback with a warning, and later versions remove it. A codemod (`npx @next/codemod@latest next-async-request-api`) migrates old code.

Client Components:
```tsx
'use client';
import { useParams, useSearchParams } from 'next/navigation';

export function ShareButton() {
  const { slug } = useParams<{ slug: string }>();   // synchronous hook
  const search = useSearchParams();
  return <button onClick={() => navigator.clipboard.writeText(`/blog/${slug}?${search}`)}>Share</button>;
}
```
If a server page passes its `params` Promise down, a client component can unwrap it with `use(params)`.

### 3.3 `generateStaticParams` — prerender at build time
```tsx
// app/blog/[slug]/page.tsx
export async function generateStaticParams() {
  const posts = await fetch('https://cms.example.com/posts').then((r) => r.json());
  return posts.map((p: { slug: string }) => ({ slug: p.slug }));
}
```
- Runs **at build time** (and in dev when you visit). Each returned object becomes one prerendered HTML + RSC payload.
- Values must be **strings** (or `string[]` for catch-all): `{ slug: ['a', 'b'] }` → `/docs/a/b`.
- `fetch` calls inside it with the same URL as the page are memoized, so the build doesn't fetch twice.
- Prerender only the popular subset if the list is huge: `return posts.slice(0, 100).map(...)`; the rest are rendered on demand.

Multiple dynamic segments — two ways:
```tsx
// Option A: generate all segments from the child
// app/shop/[category]/[product]/page.tsx
export async function generateStaticParams() {
  const products = await getAllProducts();
  return products.map((p) => ({ category: p.category, product: p.slug }));
}

// Option B: top-down. Parent generates categories; child receives each parent's params
// app/shop/[category]/layout.tsx
export async function generateStaticParams() {
  return [{ category: 'shoes' }, { category: 'hats' }];
}
// app/shop/[category]/[product]/page.tsx
export async function generateStaticParams({ params }: { params: { category: string } }) {
  // NOTE: here params is a plain object (already resolved), called once per parent value
  const products = await getProductsIn(params.category);
  return products.map((p) => ({ product: p.slug }));
}
```

### 3.4 `dynamicParams` — what about params you didn't list?
```tsx
// app/blog/[slug]/page.tsx
export const dynamicParams = true;  // default
export const revalidate = 3600;     // optional: ISR — regenerate in the background at most hourly
```
| Visit `/blog/new-post` (not in the list) | Result |
| --- | --- |
| `dynamicParams = true` (default) | rendered on first request, then cached like the prebuilt ones (if the route is otherwise static) |
| `dynamicParams = false` | 404 — only the listed params exist |

Timeline with `true` + `revalidate = 3600`:
```
build:     /blog/a, /blog/b prerendered
request 1: /blog/c  → rendered on demand, cached
request 2: /blog/c  → served from cache
1h later:  /blog/a  → stale copy served, regenerated in background (stale-while-revalidate)
CMS hook:  revalidatePath('/blog/a') → next request gets fresh HTML (Q04, Q05)
```
Returning an empty array `[]` from `generateStaticParams` with `dynamicParams = true` is a common trick: nothing is built up front, each page is generated on its first visit and then cached.

> Version note: with Next 16's Cache Components (`cacheComponents: true`) the rules for what counts as static change — dynamic data must be inside `<Suspense>` or a `"use cache"` scope, and the docs add extra requirements for `generateStaticParams` (e.g. returning at least one entry so the build can validate the route). Check the docs for your exact version.

### 3.5 Pages Router equivalent (still asked)
```tsx
// pages/blog/[slug].tsx
import type { GetStaticPaths, GetStaticProps } from 'next';

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getPosts();
  return {
    paths: posts.map((p) => ({ params: { slug: p.slug } })),
    fallback: 'blocking', // false | true | 'blocking'
  };
};

export const getStaticProps: GetStaticProps = async ({ params }) => {
  const post = await getPost(params!.slug as string);
  if (!post) return { notFound: true };
  return { props: { post }, revalidate: 3600 };
};

export default function PostPage({ post }: { post: Post }) {
  const router = useRouter();             // next/router
  if (router.isFallback) return <p>Loading…</p>; // only with fallback: true
  return <h1>{post.title}</h1>;
}
```
| Pages Router | App Router |
| --- | --- |
| `getStaticPaths` → `paths` | `generateStaticParams` → array of param objects |
| `fallback: false` | `dynamicParams = false` |
| `fallback: 'blocking'` | `dynamicParams = true` (default) |
| `fallback: true` + `router.isFallback` | no direct equivalent; use `loading.tsx` / Suspense streaming (Q08) |
| `getStaticProps({ params })` | `await params` inside the async page |
| `return { notFound: true }` | `notFound()` |
| `revalidate` in returned object | `export const revalidate` or `fetch(..., { next: { revalidate } })` |
| `useRouter().query.slug` | `useParams()` (client) |

## 4. Alternatives and trade-offs

| Strategy | How | Good for | Cost |
| --- | --- | --- | --- |
| Prebuild everything | `generateStaticParams` returns all, `dynamicParams = false` | small, closed sets (docs, 50 products) | build time grows with count; new items need a rebuild |
| Prebuild popular, rest on demand | return top N, `dynamicParams = true` | blogs, e-commerce with long tail | first visitor of a rare page waits for render |
| Nothing prebuilt, cache on first visit | return `[]`, `dynamicParams = true` | huge catalogues | every page's first hit is slow |
| Fully dynamic | no `generateStaticParams`, reads cookies/searchParams | personalised pages | server render on every request |

Which catch-all? Use `[...slug]` for docs-style nested paths where the parent has its own page; `[[...slug]]` when one page should handle both `/wiki` and `/wiki/anything` (e.g. a CMS-driven site with a single entry file).

## 5. Interview follow-up questions
1. **Where does `generateStaticParams` run?** At build time on the server (also on demand in dev). It never runs in the browser and doesn't run per request.
2. **Can you use `generateStaticParams` with `searchParams`?** No — search params aren't part of the path, so they can't be prerendered. Reading `searchParams` opts the page into dynamic rendering.
3. **How do you return 404 for a slug that doesn't exist in the DB?** Call `notFound()` from `next/navigation` in the page (or set `dynamicParams = false` if the whole list is known).
4. **Why did Next 15 make `params` async?** So rendering can start before request-specific data is resolved, which enables streaming / partial prerendering. Await it as late as possible.
5. **Does a layout get its child's params?** No. A layout gets params for its own segment and ancestors only. Use `useSelectedLayoutSegment(s)` in a client component if a layout needs to know the active child.
6. **How do you regenerate one prebuilt page after a CMS edit?** `revalidatePath('/blog/slug')` or `revalidateTag('post-slug')` from a Server Action or a webhook route handler.
7. **What happens to params with special characters?** They arrive URL-encoded in some cases (e.g. spaces as `%20`); decode with `decodeURIComponent` if your slugs can contain them.

## 6. Common mistakes and misconceptions
- **Destructuring `params` synchronously in Next 15+:** `function Page({ params: { slug } })` — works only via a deprecated compatibility path and warns; `await params` instead.
- **Returning numbers:** `{ id: 1 }` instead of `{ id: '1' }` — params are always strings.
- **Expecting `[...slug]` to match the parent path** — it doesn't; use `[[...slug]]` or add a `page.tsx` at the parent.
- **Using `getStaticPaths`/`getStaticProps` inside `app/`** — they are ignored there; they only work in `pages/`.
- **Prerendering 100,000 pages** and wondering why builds take an hour — prerender the popular subset.
- **Forgetting to handle missing data** — `post.title` on `undefined` gives a 500 instead of a 404. Call `notFound()`.
- **Reading `searchParams` in a page you expected to be static** — it becomes dynamic; move query-dependent UI into a client component with `useSearchParams` inside a `<Suspense>`.

## 7. Practice
1. In a scratch Next app, create `app/blog/[slug]/page.tsx` with `generateStaticParams` returning two slugs. Run `next build`. **Expected:** the build output lists both `/blog/...` paths as prerendered (SSG ●).
2. Set `dynamicParams = false` and visit a third slug in `next start`. **Expected:** 404. Flip to `true`. **Expected:** the page renders, and a second visit is served from cache.
3. Create `app/docs/[[...slug]]/page.tsx` that prints `JSON.stringify(await params)`. Visit `/docs`, `/docs/a`, `/docs/a/b`. **Expected:** `{}`, `{"slug":["a"]}`, `{"slug":["a","b"]}`.
4. Convert this Pages Router file to the App Router: `getStaticPaths` with `fallback: false` + `getStaticProps` with `revalidate: 60`. **Expected:** `generateStaticParams`, `dynamicParams = false`, `revalidate = 60`, async page with `await params`.
5. Compare with a client-side router (React Router, used in this repo's `src/09-routing/` topic): `useParams` reads `:slug` in the browser only and nothing is prerendered. **Expected:** you can explain why the Next version ships HTML for `/blog/a` while the SPA ships an empty shell.
