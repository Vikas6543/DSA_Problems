# Next.js | Q11: Image, Font and Script Optimization — next/image, next/font, next/script

**Difficulty:** Intermediate
**Interview Importance:** Moderately Asked

## 1. The question
How interviewers phrase it:
- "Why use `next/image` instead of `<img>`? What does it do for you?"
- "What are `width`, `height`, `fill` and `sizes` for? How do you load the hero image fast?"
- "How does `next/font` avoid layout shift and extra network requests?"
- "How do you add Google Analytics or a chat widget without hurting performance?"
- "How do these relate to Core Web Vitals (LCP, CLS, INP)?"

## How to think about it (mentor notes)
- **What they are really testing:** whether you can link each component to a **Core Web Vital**: images → LCP + CLS, fonts → CLS + render blocking, third-party scripts → INP/TBT. Knowing props is secondary to knowing *what problem each prop solves*.
- **Structure your answer:** for each of the three: problem → what Next does automatically → the props you must get right → a real example.
- **Mention first:** "`next/image` gives responsive `srcset`, modern formats, lazy loading and reserved space to prevent CLS. `next/font` self-hosts fonts at build time with size-adjusted fallbacks. `next/script` controls *when* third-party JS loads."

## 2. The 30-second answer
> `next/image` serves resized, modern-format (WebP/AVIF) images through an optimizer, generates a `srcset`, lazy-loads by default and requires dimensions — `width`/`height`, a static import, or `fill` with a sized parent — so space is reserved and there's no layout shift. With `fill` or responsive layouts I set `sizes` so the browser picks the right file. For the LCP image I mark it high priority (`priority` in Next ≤15, `preload` in Next 16) so it isn't lazy-loaded. `next/font` downloads Google or local fonts at build time and self-hosts them, so there's no request to Google at runtime, and it generates a fallback font with adjusted metrics so the swap doesn't shift layout. `next/script` loads third-party scripts with a strategy — `afterInteractive` by default, `lazyOnload` for chat widgets and low-priority stuff, `beforeInteractive` only for scripts that must run before hydration — so they don't block the main thread.

## 3. The deep explanation

### 3.1 `next/image`
What a plain `<img src="/hero.jpg">` gets wrong: one huge file for every screen, JPEG instead of AVIF/WebP, loaded even if far below the fold, and no reserved space → content jumps when it loads (CLS).

What `<Image>` does:
```
<Image src="/hero.jpg" width={1200} height={600} sizes="100vw" alt="…" />
          │
          ▼ renders
<img alt="…" width="1200" height="600" loading="lazy" decoding="async"
     srcset="/_next/image?url=%2Fhero.jpg&w=640&q=75 640w,
             /_next/image?url=%2Fhero.jpg&w=1080&q=75 1080w,
             /_next/image?url=%2Fhero.jpg&w=1920&q=75 1920w"
     sizes="100vw" src="/_next/image?url=%2Fhero.jpg&w=1920&q=75" style="color:transparent">
```
The `/_next/image` endpoint resizes on demand, converts to the best format the browser accepts (`Accept` header), and caches the result.

Three ways to give dimensions:
```tsx
import Image from 'next/image';
import heroImg from '@/public/hero.jpg'; // static import → width, height and blurDataURL known at build

// 1. Static import — easiest, and blur placeholder for free
<Image src={heroImg} alt="Team at work" placeholder="blur" />

// 2. Remote image with known intrinsic size (used for aspect ratio, not displayed size)
<Image src="https://cdn.acme.com/p/42.jpg" alt="Red sneaker" width={800} height={800}
       sizes="(max-width: 768px) 100vw, 400px" style={{ width: '100%', height: 'auto' }} />

// 3. Unknown size → fill the parent, which must be position: relative|absolute|fixed and have a size
<div style={{ position: 'relative', aspectRatio: '16 / 9' }}>
  <Image src={post.coverUrl} alt={post.title} fill sizes="(max-width: 768px) 100vw, 50vw"
         style={{ objectFit: 'cover' }} />
</div>
```
`sizes` matters: without it, a `fill` image assumes `100vw` and a phone may download a 1920px file for a 300px card. `sizes` tells the browser the *displayed* width so it picks the right `srcset` entry.

The LCP (hero) image:
```tsx
// Next 13–15
<Image src={heroImg} alt="…" priority />          // no lazy-load + preload hint + high fetch priority
// Next 16: `priority` is deprecated in favour of `preload` (or loading="eager" + fetchPriority="high")
<Image src={heroImg} alt="…" preload />
```
Only one or two images per page should be prioritised — prioritising everything prioritises nothing.

Remote images must be allowed in config (prevents your optimizer being used as an open proxy):
```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.acme.com', pathname: '/p/**' },
      new URL('https://images.unsplash.com/**'), // URL form supported in newer versions
    ],
    formats: ['image/avif', 'image/webp'],
    // images.domains is deprecated — use remotePatterns
  },
};
export default nextConfig;
```
Other useful props: `quality` (default 75; newer versions require allowed values in `images.qualities`), `placeholder="blur"` with `blurDataURL` for remote images, `unoptimized` (skip the optimizer — e.g. SVGs, tiny icons, or `output: 'export'` without a loader), `loader` (use Cloudinary/Imgix instead of the built-in optimizer). Version notes: Next 16 changed several image defaults (e.g. a longer `minimumCacheTTL`, a smaller default `qualities` list, and local images with query strings need `localPatterns`). Check the upgrade guide when migrating.

### 3.2 `next/font`
Problems with `<link href="https://fonts.googleapis.com/...">`: an extra DNS + TLS connection to Google, render-blocking CSS, a privacy concern (user IP sent to Google), and a **layout shift** when the web font replaces the fallback font of a different width (FOUT/CLS).

```tsx
// app/fonts.ts
import { Inter, Roboto_Mono } from 'next/font/google';
import localFont from 'next/font/local';

export const inter = Inter({
  subsets: ['latin'],        // only ship needed glyphs
  display: 'swap',           // default; show fallback immediately
  variable: '--font-inter',  // expose as a CSS variable
});

export const mono = Roboto_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-mono' });

export const brand = localFont({
  src: [
    { path: './fonts/Brand-Regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/Brand-Bold.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-brand',
});
```
```tsx
// app/layout.tsx
import { inter, mono, brand } from './fonts';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} ${brand.variable}`}>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
```
```css
/* globals.css — or Tailwind: fontFamily: { sans: ['var(--font-inter)'] } */
code { font-family: var(--font-mono), monospace; }
```
What happens at build:
1. Font files are downloaded and put in `/_next/static/media` — **self-hosted**, same origin, cached forever (hashed names). Zero requests to Google at runtime.
2. A `@font-face` with `font-display: swap` is generated, and the files are preloaded on routes that use them.
3. A **fallback font with `size-adjust`/`ascent-override`** is generated so Arial is resized to match Inter's metrics → when the swap happens, text doesn't move (near-zero CLS).
4. Variable fonts are used when available, so one file covers all weights.

Rules: call font loaders at **module scope** (not inside a component), assign to a `const`, and import from a shared file instead of calling `Inter()` in many files (each call creates a separate instance).

### 3.3 `next/script`
```tsx
// app/layout.tsx
import Script from 'next/script';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {/* default strategy: loads after hydration starts — analytics, tag managers */}
        <Script src="https://www.googletagmanager.com/gtag/js?id=G-XXXX" strategy="afterInteractive" />
        <Script id="gtag-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date()); gtag('config', 'G-XXXX');`}
        </Script>
        {/* low priority: during browser idle time — chat widgets, social embeds */}
        <Script src="https://widget.intercom.io/widget/abc" strategy="lazyOnload" />
      </body>
    </html>
  );
}
```
| Strategy | When it loads | Use for | Where |
| --- | --- | --- | --- |
| `beforeInteractive` | injected into the initial HTML, before any Next code/hydration | bot detection, cookie consent that must run first | root layout only |
| `afterInteractive` (default) | after some hydration on the page | analytics, tag managers | anywhere |
| `lazyOnload` | browser idle time after everything else | chat, feedback widgets, social embeds | anywhere |
| `worker` (experimental) | in a web worker via Partytown | heavy third-party scripts | Pages Router only/experimental — check docs |

- Inline scripts need an `id` so Next can track and dedupe them.
- `onLoad`, `onReady`, `onError` callbacks are functions → they only work in a **Client Component** (Q03).
- A `<Script>` is loaded **once** even if the component mounts on several routes during client navigation.
- `@next/third-parties` provides ready components (`<GoogleTagManager gtmId=…/>`, `<GoogleAnalytics gaId=…/>`, `<YouTubeEmbed/>`, `<GoogleMapsEmbed/>`) with good defaults.

### 3.4 Mapping to Core Web Vitals
| Metric | Bad pattern | Next tool |
| --- | --- | --- |
| **LCP** (largest paint) | huge hero JPEG, lazy-loaded hero, font blocking text | `Image` with `priority`/`preload` + `sizes`, `next/font` preload |
| **CLS** (layout shift) | images without dimensions, font swap with different metrics, ads injected late | required dimensions / `fill` in a sized box, `next/font` fallback metrics |
| **INP** (responsiveness) | heavy third-party JS on main thread at startup | `next/script` `lazyOnload`, Partytown, fewer client components (Q16) |

### 3.5 Pages Router equivalent
The same three components work in `pages/` — `next/image`, `next/font`, `next/script`. Differences: fonts are applied in `pages/_app.tsx` (`<main className={inter.className}>`), `beforeInteractive` scripts go in `pages/_document.tsx`, and before Next 13 `next/image` was the older API (now `next/legacy/image`) with `layout="responsive|fill"` props instead of `fill` + CSS.

## 4. Alternatives and trade-offs

| Option | Pros | Cons | Choose when |
| --- | --- | --- | --- |
| `next/image` built-in optimizer | automatic formats/sizes, no extra service | CPU/cost on your server (or Vercel image quota); cold first request | most apps |
| `next/image` with a custom `loader` (Cloudinary, Imgix) | CDN does the work, advanced transforms | external dependency/cost | image-heavy sites, static export |
| Plain `<img>` | zero magic | no srcset/format/lazy defaults unless you write them | SVG icons, emails, tiny images |
| `next/font/google` | self-hosted, no CLS | build needs network access to download | Google Fonts |
| `next/font/local` | full control, no network at build | you manage files/licences | brand fonts |
| CSS `@import` from Google | quick | render-blocking, third-party request, CLS | avoid |
| `<Script lazyOnload>` | keeps startup fast | widget appears later | non-critical widgets |
| Raw `<script>` in JSX | — | runs unpredictably, may re-run, blocks | avoid in Next |

## 5. Interview follow-up questions
1. **Why does `next/image` require width and height?** To compute the aspect ratio and reserve space (no CLS). They're the intrinsic size, not necessarily the displayed size — CSS controls that.
2. **What does `sizes` change?** Which `srcset` candidate the browser downloads. Without it, responsive/`fill` images may be far larger than needed.
3. **Why is the optimizer restricted by `remotePatterns`?** Otherwise anyone could use your server to resize arbitrary images (cost + abuse).
4. **Does `next/font/google` call Google at runtime?** No — fonts are downloaded at build and served from your domain.
5. **How does `next/font` reduce CLS?** Generates a fallback `@font-face` using `size-adjust` and metric overrides that match the web font.
6. **Why can't I use `onLoad` on `<Script>` in a server layout?** Functions can't be passed from Server to Client Components; put the script in a `'use client'` wrapper.
7. **How do you use `next/image` with `output: 'export'`?** No server optimizer exists — set `images.unoptimized: true` or a custom loader pointing to an image CDN.

## 6. Common mistakes and misconceptions
- **`fill` without a positioned, sized parent** — the image collapses to 0 height or covers the whole page.
- **No `sizes` on `fill`/responsive images** — oversized downloads.
- **Prioritising every image**, or forgetting to prioritise the hero (lazy-loaded LCP image).
- **Using `images.domains`** (deprecated) instead of `remotePatterns`.
- **Calling `Inter()` inside a component** or in many files.
- **Adding Google Fonts `<link>` tags** next to `next/font` — double loading.
- **Analytics script with `beforeInteractive`** — blocks hydration for no reason.
- **Inline `<Script>` without `id`.**

## 7. Practice
1. Render a 4000px JPEG with `<img>` and with `<Image sizes="400px">` in a 400px box. **Expected:** DevTools → Network shows a multi-MB JPEG vs a ~30 KB WebP/AVIF.
2. Remove `width`/`height` from a remote image. **Expected:** an error explaining that dimensions or `fill` are required.
3. Switch a Google Fonts `<link>` to `next/font/google` and run Lighthouse. **Expected:** no request to `fonts.googleapis.com`, CLS closer to 0.
4. Add a fake chat widget script with `afterInteractive` and then `lazyOnload`. **Expected:** with `lazyOnload` it appears later in the Network waterfall, after the page's own JS.
5. In this repo, `src/06-performance/` covers re-render performance; list which Web Vital each technique there improves compared with the ones in this question.
