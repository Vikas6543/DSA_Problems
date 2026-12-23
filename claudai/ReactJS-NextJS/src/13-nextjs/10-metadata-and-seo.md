# Next.js | Q10: Metadata and SEO — metadata, generateMetadata, OG Images, Sitemap and Robots

**Difficulty:** Intermediate
**Interview Importance:** Moderately Asked

## 1. The question
How interviewers phrase it:
- "How do you set the page title and meta tags in the App Router?"
- "How do you generate dynamic metadata for a blog post?"
- "How do you create Open Graph images, a sitemap and robots.txt in Next.js?"
- "Why is Next.js better for SEO than a client-rendered React app?"
- "What replaced `next/head`?"

## How to think about it (mentor notes)
- **What they are really testing:** that you know the **Metadata API** (a static `metadata` export or an async `generateMetadata`) works only in Server Components, that metadata **merges** from layouts down to pages, and that Next has **file conventions** for icons, OG images, `sitemap` and `robots`.
- **Structure your answer:** (1) why SSR/SSG matters for SEO; (2) static `metadata` + title templates + `metadataBase`; (3) `generateMetadata` for dynamic routes (and request memoization so data isn't fetched twice); (4) file-based metadata: `opengraph-image`, `icon`, `sitemap.ts`, `robots.ts`; (5) structured data (JSON-LD); (6) Pages Router `next/head`.
- **Mention first:** "Export `metadata` or `generateMetadata` from a layout or page. Next renders the `<head>` tags for you; you don't touch `<head>` manually."

## 2. The 30-second answer
> In the App Router you export a `metadata` object from a `layout.tsx` or `page.tsx`, or an async `generateMetadata` function when it depends on params or fetched data. Both work only in Server Components. Metadata is merged from the root layout down to the page, so I set `metadataBase`, a title template like `'%s | Acme'` and default Open Graph data in the root layout and override per page. A `fetch` used in both `generateMetadata` and the page is memoized, so it runs once; for DB calls I wrap them in React `cache()`. For social previews I add an `opengraph-image.tsx` that returns an `ImageResponse` from `next/og`. `app/sitemap.ts` and `app/robots.ts` return typed objects and Next serves `/sitemap.xml` and `/robots.txt`. SEO is good because pages are server-rendered HTML with real content and tags, not an empty div filled by JS. In the Pages Router the equivalent is `<Head>` from `next/head`.

## 3. The deep explanation

### 3.1 Static metadata and the root defaults
```tsx
// app/layout.tsx
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  metadataBase: new URL('https://acme.com'), // makes relative OG/canonical URLs absolute
  title: {
    default: 'Acme — Shoes for developers',
    template: '%s | Acme',                    // child title "Air Max" → "Air Max | Acme"
  },
  description: 'Comfortable shoes for long coding sessions.',
  openGraph: {
    type: 'website',
    siteName: 'Acme',
    locale: 'en_US',
  },
  twitter: { card: 'summary_large_image', creator: '@acme' },
  robots: { index: true, follow: true },
  alternates: { canonical: '/' },
};

export const viewport: Viewport = {   // separate export (moved out of metadata in Next 14)
  themeColor: '#0a0a0a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
```
```tsx
// app/about/page.tsx
export const metadata = {
  title: 'About',                         // → "About | Acme"
  description: 'Who we are.',
  alternates: { canonical: '/about' },
};
```
Merging rules (say these):
- Evaluated from root layout → nested layouts → page; **later wins per key**.
- Merging is **shallow per top-level field**: if the page sets `openGraph: { title }`, the layout's `openGraph.images` are *replaced*, not deep-merged. Re-spread shared values (export them from a shared file) if needed.
- `title.absolute` ignores the parent template.
- You can't export both `metadata` and `generateMetadata` from the same file.

### 3.2 `generateMetadata` for dynamic pages
```tsx
// app/blog/[slug]/page.tsx
import type { Metadata, ResolvingMetadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { db } from '@/lib/db';

const getPost = cache(async (slug: string) => db.post.findUnique({ where: { slug } }));
// cache() → the page and generateMetadata share one DB query per request
// (a plain fetch() with the same URL/options is memoized automatically)

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: 'Post not found' };

  const parentImages = (await parent).openGraph?.images ?? [];
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${slug}` },
    openGraph: {
      type: 'article',
      title: post.title,
      publishedTime: post.publishedAt.toISOString(),
      authors: [post.authorName],
      images: [post.coverUrl, ...parentImages],
    },
  };
}

export default async function PostPage({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  return <article><h1>{post.title}</h1></article>;
}
```
- `generateMetadata` receives the same `params`/`searchParams` (Promises since Next 15) plus `parent` (the resolved parent metadata).
- Server Components only — a `'use client'` page can't export metadata. Keep the page a Server Component and move interactivity into a child.
- **Streaming metadata (Next 15.2+):** for normal browsers, `generateMetadata` no longer blocks the first byte — tags can be streamed in. For known bots/crawlers (detected by user agent, configurable via `htmlLimitedBots`) Next still waits so the tags are in the initial `<head>`. Older versions always blocked rendering until metadata resolved.

### 3.3 File-based metadata
```
app/
├── favicon.ico                 → <link rel="icon">
├── icon.png / icon.tsx         → generated favicon
├── apple-icon.png              → apple-touch-icon
├── opengraph-image.tsx         → default OG image for every route
├── twitter-image.png
├── sitemap.ts                  → /sitemap.xml
├── robots.ts                   → /robots.txt
├── manifest.ts                 → /manifest.webmanifest
└── blog/[slug]/
    └── opengraph-image.tsx     → per-post OG image (overrides the root one)
```
Dynamic OG image:
```tsx
// app/blog/[slug]/opengraph-image.tsx
import { ImageResponse } from 'next/og';
import { getPostMeta } from '@/lib/posts';

export const alt = 'Blog post cover';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostMeta(slug);
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: '#111', color: '#fff',
                    fontSize: 64, padding: 80, alignItems: 'flex-end' }}>
        {post?.title ?? 'Acme Blog'}
      </div>
    ),
    size,
  );
}
```
- `ImageResponse` renders JSX → PNG using Satori: **flexbox and a subset of CSS only** (no grid), inline styles, custom fonts loaded as ArrayBuffers.
- Next adds the `og:image`, width/height and alt tags automatically. It's statically generated at build unless it uses dynamic data.

Sitemap and robots:
```ts
// app/sitemap.ts
import type { MetadataRoute } from 'next';
import { getAllPosts } from '@/lib/posts';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getAllPosts();
  return [
    { url: 'https://acme.com', lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    ...posts.map((p) => ({
      url: `https://acme.com/blog/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];
}
```
```ts
// app/robots.ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/dashboard/', '/api/'] }],
    sitemap: 'https://acme.com/sitemap.xml',
  };
}
```
For more than ~50,000 URLs, split with `generateSitemaps()` (returns ids; Next serves `/sitemap/[id].xml`).

### 3.4 Structured data (JSON-LD)
No special API — render a script tag in the page:
```tsx
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = await getProduct((await params).id);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    offers: { '@type': 'Offer', price: product.price, priceCurrency: 'USD' },
  };
  return (
    <>
      <script
        type="application/ld+json"
        // escape "<" so a product name can't close the script tag (XSS)
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <h1>{product.name}</h1>
    </>
  );
}
```

### 3.5 Why Next helps SEO (the "why" behind the API)
| | CRA / Vite SPA | Next.js (SSR/SSG) |
| --- | --- | --- |
| Initial HTML | `<div id="root"></div>` | full content + meta tags |
| Social preview bots (Slack, X, LinkedIn) | usually don't run JS → no title/image | read tags from HTML |
| Google | can render JS, but in a delayed second wave | indexes HTML immediately |
| Core Web Vitals (ranking signal) | slower LCP (JS must load first) | faster LCP |

React 19 also lets any component render `<title>`/`<meta>` and hoists them into `<head>` (see `src/08-react-19-features/05-ref-as-prop-metadata-and-other-react-19-changes.md`). In Next you should still prefer the Metadata API: it merges, dedupes and supports streaming and file conventions.

### 3.6 Pages Router equivalent
```tsx
// pages/blog/[slug].tsx
import Head from 'next/head';

export default function Post({ post }: { post: Post }) {
  return (
    <>
      <Head>
        <title>{`${post.title} | Acme`}</title>
        <meta name="description" content={post.excerpt} />
        <meta property="og:image" content={post.coverUrl} />
        <link rel="canonical" href={`https://acme.com/blog/${post.slug}`} />
      </Head>
      <h1>{post.title}</h1>
    </>
  );
}
// data comes from getStaticProps; sitemap via a package like next-sitemap or a pages/sitemap.xml.ts with getServerSideProps
```
| App Router | Pages Router |
| --- | --- |
| `export const metadata` / `generateMetadata` | `<Head>` in each page / `_app` |
| title `template` | build the string manually |
| `opengraph-image.tsx` + `next/og` | API route returning `ImageResponse` (`@vercel/og`) |
| `app/sitemap.ts`, `app/robots.ts` | `next-sitemap` package or a custom route / `public/robots.txt` |
| `viewport` export | `<meta name="viewport">` in `_app`/`Head` |

## 4. Alternatives and trade-offs

| Need | Use | Note |
| --- | --- | --- |
| Same tags for the whole page, known at build | `export const metadata` | zero cost |
| Depends on params / DB | `generateMetadata` | share the fetch via memoization or `cache()` |
| Social card image per page | `opengraph-image.tsx` | Satori CSS subset; or a static `opengraph-image.png` |
| List pages for crawlers | `sitemap.ts` | `generateSitemaps` for very large sites |
| Block private areas from crawlers | `robots.ts` + `robots: { index: false }` in metadata | robots.txt is advice, not security (Q09) |
| Rich results (stars, price) | JSON-LD script | escape `<` |
| Client-only page needs a title | keep metadata in a parent server `page`/`layout`, or React 19 `<title>` | Metadata API is server-only |

## 5. Interview follow-up questions
1. **Can a Client Component export metadata?** No. Split the file: the server `page.tsx` exports metadata and renders the client component.
2. **Does `generateMetadata` cause a duplicate fetch?** Not for `fetch` (request memoization); for ORMs wrap the query in `React.cache`.
3. **How are layout and page metadata combined?** Shallow merge, root to leaf, the deeper segment wins per top-level key. Nested objects like `openGraph` are replaced entirely.
4. **What is `metadataBase` for?** Resolving relative URLs in `openGraph.images`, `alternates.canonical`, etc. into absolute URLs, which social crawlers require.
5. **How do you set `noindex` for staging?** `robots: { index: false, follow: false }` in the root metadata based on an env var, plus a disallow-all `robots.ts`.
6. **Why is `viewport` a separate export?** Viewport/themeColor affect the initial render and can't be streamed; separating them lets metadata be streamed/deferred.
7. **How do you set `hreflang` for i18n?** `alternates: { languages: { 'en-US': '/en', 'de-DE': '/de' } }`.

## 6. Common mistakes and misconceptions
- **Exporting `metadata` from a `'use client'` file** — ignored/error.
- **Expecting `openGraph` to deep-merge** with the layout's — set images again or share a base object.
- **Relative OG image URLs without `metadataBase`** — previews break.
- **Hand-writing `<head>` tags inside the root layout** instead of the Metadata API → duplicates.
- **Using `next/head` in the App Router** — it does nothing there.
- **CSS grid in `ImageResponse`** — Satori supports flexbox only.
- **Treating `robots.txt` disallow as protection** — anyone can still fetch the URL.

## 7. Practice
1. Add a title template in the root layout and a `title: 'About'` page. **Expected:** tab shows "About | Acme"; view source shows one `<title>`.
2. Write `generateMetadata` for `[slug]` that logs inside a `cache()`-wrapped `getPost`. **Expected:** one log per request even though the page also calls `getPost`.
3. Create `app/opengraph-image.tsx`, open `/opengraph-image` in the browser. **Expected:** a 1200×630 PNG; view source of `/` shows the `og:image` meta tag with an absolute URL.
4. Add `sitemap.ts` and `robots.ts`. **Expected:** `/sitemap.xml` and `/robots.txt` return valid XML/text.
5. Paste a deployed page URL into a social preview debugger (or run `curl` on it). **Expected:** title, description and image in the raw HTML — compare with this repo's Vite gallery, whose raw HTML has none.
