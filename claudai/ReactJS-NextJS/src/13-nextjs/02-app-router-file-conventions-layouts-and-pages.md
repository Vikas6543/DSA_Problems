# Next.js | Q02: App Router file conventions — pages, layouts, templates, route groups and navigation

**Difficulty:** Beginner
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "How does routing work in the Next.js App Router? What do `page.tsx` and `layout.tsx` do?"
- "What is the difference between a layout and a template?"
- "What are route groups and why would you use `(marketing)` in a folder name?"
- "How do you navigate between pages? `<Link>` vs `router.push` vs `redirect`?"

## How to think about it (mentor notes)
- **What they are really testing:** that you know the App Router is a **folder = URL segment** system where special file names have special roles, and that layouts **persist** across navigation (state is kept, they don't re-render on route change).
- **Structure:** (1) folders define segments, `page` makes a segment publicly routable; (2) list the special files; (3) explain nesting — layouts wrap pages and nest automatically; (4) layout vs template; (5) route groups / private folders; (6) navigation APIs.
- **Mention first:** "Only `page.tsx` (or `route.ts`) makes a URL public. Other files in the folder — components, utils — are safe to colocate."

## 2. The 30-second answer
> In the App Router each folder under `app/` is a URL segment, and a `page.tsx` inside it makes that segment a route. `layout.tsx` wraps the pages below it and *persists* across navigation — it doesn't remount, so state in it survives. The root `app/layout.tsx` is required and must render `<html>` and `<body>`. Layouts nest: `/dashboard/settings` is rendered as RootLayout → DashboardLayout → SettingsPage. `template.tsx` is like a layout but gets a new instance on every navigation, useful for enter animations or resetting state. Other special files are `loading.tsx`, `error.tsx`, `not-found.tsx` and `route.ts`. Folders in parentheses like `(marketing)` are route groups — they organise code or give a section its own layout without changing the URL — and `_folders` are private. I navigate with `<Link>` (prefetches and does client-side transitions), `useRouter()` from `next/navigation` for programmatic navigation in client components, and `redirect()` on the server.

## 3. The deep explanation

### 3.1 Folders → URLs
```
app/
├── layout.tsx                 → wraps everything (required, has <html><body>)
├── page.tsx                   → /
├── about/
│   └── page.tsx               → /about
├── blog/
│   ├── page.tsx               → /blog
│   ├── _components/           → private folder: NOT a route
│   │   └── PostCard.tsx
│   └── [slug]/
│       └── page.tsx           → /blog/hello-world   (dynamic, Q07)
└── dashboard/
    ├── layout.tsx             → wraps /dashboard and below
    ├── page.tsx               → /dashboard
    └── settings/
        └── page.tsx           → /dashboard/settings
```
A folder **without** `page.tsx` (like `dashboard/` if it had no page) is not reachable — it only contributes a URL segment for its children.

### 3.2 Special files
| File | Role | Server or client |
| --- | --- | --- |
| `layout.tsx` | Shared UI that wraps children; persists across navigation | Server by default |
| `page.tsx` | The unique UI of a route; makes it public | Server by default |
| `template.tsx` | Like layout but re-mounted on each navigation | Server by default |
| `loading.tsx` | Suspense fallback for the segment (Q08) | Server by default |
| `error.tsx` | Error boundary for the segment (Q08) | **Must be client** |
| `not-found.tsx` | UI for `notFound()` / unmatched URLs | Server by default |
| `route.ts` | API endpoint (Q06) — can't coexist with `page.tsx` in the same folder | Server |
| `default.tsx` | Fallback for parallel route slots (Q14) | Server by default |
| `global-error.tsx` | Error boundary for the root layout itself | **Must be client** |

### 3.3 Root layout and nested layout — real code
```tsx
// app/layout.tsx — required
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Acme', description: 'Acme store' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>Acme</header>
        {children}
      </body>
    </html>
  );
}
```
```tsx
// app/dashboard/layout.tsx
import Link from 'next/link';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex' }}>
      <nav>
        <Link href="/dashboard">Overview</Link>
        <Link href="/dashboard/settings">Settings</Link>
      </nav>
      <main>{children}</main>
    </div>
  );
}
```
```tsx
// app/dashboard/settings/page.tsx
export default function SettingsPage() {
  return <h1>Settings</h1>;
}
```
Rendered tree for `/dashboard/settings`:
```
<RootLayout>
  <DashboardLayout>
    <SettingsPage />
  </DashboardLayout>
</RootLayout>
```
When you click from Overview to Settings, only the `page` slot changes. `RootLayout` and `DashboardLayout` are **not** re-rendered and keep their client state (e.g. a collapsed sidebar). That is "partial rendering".

Layouts receive `children` (and `params` for dynamic segments), but **not** `searchParams` — because they don't re-render on navigation, they would show stale query values. Read search params in the page, or with `useSearchParams()` in a client component.

### 3.4 Layout vs template
```tsx
// app/dashboard/template.tsx
'use client';
import { useEffect } from 'react';

export default function Template({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    console.log('page view'); // runs on EVERY navigation within /dashboard
  }, []);
  return <div className="fade-in">{children}</div>;
}
```
| | `layout.tsx` | `template.tsx` |
| --- | --- | --- |
| Instance across navigations | same (persists) | new (keyed by segment) |
| Client state inside it | kept | reset |
| Effects | run once | run on each navigation |
| Use for | nav bars, sidebars, providers | enter animations, per-page logging, resetting forms |

Render order: `layout → template → error boundary → loading boundary → not-found boundary → page`.

### 3.5 Route groups and private folders
```
app/
├── (marketing)/
│   ├── layout.tsx         → marketing header/footer
│   ├── page.tsx           → /
│   └── pricing/page.tsx   → /pricing
├── (shop)/
│   ├── layout.tsx         → shop layout with cart
│   └── products/page.tsx  → /products
└── layout.tsx             → root layout
```
- `(name)` folders are **omitted from the URL**. Uses: different layouts for sections at the same URL level; organising by team/feature; opting a subset of routes into a layout.
- **Multiple root layouts:** remove the top-level `app/layout.tsx` and give each group its own layout with `<html>`/`<body>`. Navigating *between* root layouts causes a full page load.
- Two groups must not resolve to the same URL (`(a)/about` and `(b)/about` → build error).
- `_folder` = private: excluded from routing, good for `_components`, `_lib`.

### 3.6 Navigation
**`<Link>` — the default choice**
```tsx
import Link from 'next/link';

<Link href="/blog/hello">Read post</Link>
<Link href={{ pathname: '/search', query: { q: 'shoes' } }}>Shoes</Link>
<Link href="/dashboard" prefetch={false}>Dashboard</Link>
<Link href="/terms" replace scroll={false}>Terms</Link>
```
- Renders a real `<a>` (SEO, middle-click, accessibility).
- **Prefetches** routes when the link enters the viewport (in production). Static routes are prefetched fully; for dynamic routes the shared layout down to the nearest `loading.tsx` is prefetched, so the loading state shows instantly.
- Client-side transition: no full reload; shared layouts stay mounted.

**`useRouter()` — programmatic, client components only**
```tsx
'use client';
import { useRouter, usePathname, useSearchParams } from 'next/navigation'; // NOT 'next/router'

export function SaveButton() {
  const router = useRouter();
  const pathname = usePathname();          // '/dashboard/settings'
  const searchParams = useSearchParams();  // URLSearchParams (read-only)

  async function onSave() {
    await save();
    router.push('/dashboard');   // also: replace, back, forward, prefetch
    router.refresh();            // re-fetch Server Components for current route, keep client state
  }
  return <button onClick={onSave}>Save ({pathname}{searchParams.size ? '?' + searchParams : ''})</button>;
}
```
`useSearchParams()` in a statically rendered route should be wrapped in `<Suspense>`; otherwise the client-rendered part bubbles up to the nearest boundary (and builds warn/error).

**`redirect()` — server side**
```tsx
// app/account/page.tsx
import { redirect } from 'next/navigation';

export default async function Account() {
  const user = await getUser();
  if (!user) redirect('/login'); // throws internally — don't wrap in try/catch
  return <p>Hi {user.name}</p>;
}
```
Also `permanentRedirect()` (308) and `redirects` in `next.config` for static rules.

**`<Form>` from `next/form` (Next 15+):** a `<form>` that, for GET forms with a string `action`, prefetches the target and navigates client-side with the inputs as search params — handy for search boxes.

### 3.7 Pages Router equivalent (still asked)
| App Router | Pages Router |
| --- | --- |
| `app/about/page.tsx` | `pages/about.tsx` |
| `app/blog/[slug]/page.tsx` | `pages/blog/[slug].tsx` |
| `app/layout.tsx` | `pages/_app.tsx` + `pages/_document.tsx` |
| nested `layout.tsx` | manual `getLayout` pattern per page |
| `useRouter` from `next/navigation` | `useRouter` from `next/router` (has `query`, `asPath`, `events`) |
| `loading.tsx` / `error.tsx` | no equivalent (manual; `pages/_error.tsx`, `404.tsx`) |
| route groups | no equivalent |

## 4. Alternatives and trade-offs

| Need | Use | Why not the other |
| --- | --- | --- |
| Normal internal link | `<Link>` | `router.push` loses `<a>` semantics and prefetching on hover/viewport |
| Navigate after an event (form saved) | `router.push` / `replace` | `<Link>` needs a click |
| Navigate on the server (auth, after Server Action) | `redirect()` | client hooks don't exist on the server |
| Re-fetch server data, keep client state | `router.refresh()` | `window.location.reload()` loses all client state |
| Section-wide UI that keeps state | `layout.tsx` | template would reset it |
| UI that must reset per navigation | `template.tsx` or `key` on a component | layout won't re-mount |
| Different chrome per section, same URL depth | route groups | prefixing URLs just for layout is ugly |

## 5. Interview follow-up questions
1. **Why don't layouts get `searchParams`?** Layouts aren't re-rendered on navigation between sibling pages, so search params would go stale. Use them in `page` or `useSearchParams` in a client component.
2. **Can a layout fetch data?** Yes, layouts are Server Components by default and can be async. Fetch requests are memoised per request, so page and layout can both call `getUser()` without double-fetching (with `fetch` or `React.cache`).
3. **How do you pass data from a layout to a page?** You don't pass props down — both fetch what they need (deduplicated), or use a client context provider in the layout for client-side state.
4. **What's the difference between `router.refresh()` and `router.push(samePath)`?** `refresh` re-runs Server Components for the current route and merges the result, preserving client state and scroll; `push` adds a history entry.
5. **Can `page.tsx` and `route.ts` be in the same folder?** No — both would claim the same URL; Next errors.
6. **How do active links work?** `usePathname()` in a client `NavLink` component and compare with `href`; or `useSelectedLayoutSegment()` inside a layout.
7. **What does `prefetch={false}` do?** In the App Router it turns prefetching off completely, on viewport entry and on hover (in the Pages Router, hover still prefetched). Useful for huge lists of links to dynamic pages. The default (`null`/`"auto"`) prefetches static routes fully and dynamic routes down to the nearest `loading.tsx`; `prefetch={true}` prefetches the full dynamic route too.

## 6. Common mistakes and misconceptions
- **Importing `useRouter` from `next/router` in the App Router** — that's the Pages Router hook; use `next/navigation`.
- **Forgetting `<html>`/`<body>` in the root layout** — required.
- **Expecting a layout to re-run on navigation** (e.g. to log page views or reset state). Use a template or a client component with `usePathname()`.
- **Wrapping `redirect()` in `try/catch`** — it works by throwing a special error; catching it swallows the redirect. Call it outside the try block.
- **Making the root layout a client component** to add a context provider. Instead create `providers.tsx` with `"use client"` and render `<Providers>{children}</Providers>` from a server layout (Q03).
- **Putting `components/` inside `app/` and worrying they become routes** — only `page`/`route` files become routes; use `_components` to make intent explicit.

## 7. Practice
1. Build `app/(marketing)/page.tsx`, `app/(marketing)/pricing/page.tsx` and `app/(app)/dashboard/page.tsx` with different layouts. **Expected:** URLs are `/`, `/pricing`, `/dashboard`; each section shows its own header.
2. In `app/dashboard/layout.tsx` add a client `Counter` button; navigate between two dashboard pages. **Expected:** the count persists. Move the counter into `template.tsx`. **Expected:** it resets on every navigation.
3. Write a `NavLink` client component that adds `aria-current="page"` when `usePathname() === href`. **Expected:** the current link is highlighted and screen readers announce it.
4. Compare with `src/` routing demos in this repo that use react-router's `MemoryRouter`: write down how `<Outlet />` maps to Next's `{children}` in a layout.
