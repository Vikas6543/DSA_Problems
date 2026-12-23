# Next.js | Q13: Hydration and Hydration Errors — Causes, Fixes, suppressHydrationWarning, ssr:false

**Difficulty:** Advanced
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "What is hydration? What happens between the HTML arriving and the page becoming interactive?"
- "What causes 'Text content does not match server-rendered HTML' / 'Hydration failed because the server rendered HTML didn't match the client'?"
- "How do you render something that depends on `window`, `localStorage` or the current time without a hydration error?"
- "When would you use `suppressHydrationWarning` or `dynamic(..., { ssr: false })`?"
- "How would you implement a dark mode toggle without a flash or a mismatch?"

## How to think about it (mentor notes)
- **What they are really testing:** that you understand hydration is **React attaching to existing HTML, expecting the first client render to produce exactly the same output**. Every cause and fix follows from that one rule: anything that differs between server and the *first* client render is a bug; anything that changes *after* hydration (in an effect) is fine.
- **Structure your answer:** (1) definition + timeline; (2) why mismatches matter (React may throw away the server HTML and re-render, losing the SSR benefit, plus visible flicker); (3) list of causes; (4) fixes in order of preference; (5) escape hatches and their cost.
- **Mention first:** "Hydration = `hydrateRoot`: React renders the tree in the browser, but instead of creating DOM nodes it walks the server HTML, reuses those nodes, and attaches event handlers. The first client render must match the server render."

## 2. The 30-second answer
> The server sends HTML so the user sees content immediately, but it isn't interactive. Hydration is React running the same components in the browser, matching its output against that existing DOM, reusing the nodes and attaching event listeners. It assumes the first client render produces the same markup as the server. If it doesn't — because of `Date.now()`, `Math.random()`, `typeof window` checks, `localStorage`, locale-dependent formatting, invalid HTML nesting like a `<div>` inside a `<p>`, or a browser extension changing the DOM — React reports a hydration error and may re-render that part on the client, losing the SSR benefit. The fix is to make the first render deterministic: pass values from the server, use `useId` for ids, and move browser-only values into `useEffect` or `useSyncExternalStore` with a server snapshot so they apply after hydration. For a whole component that can't render on the server I use `dynamic(() => import(...), { ssr: false })`. `suppressHydrationWarning` is a last resort for a single element whose text or attributes are expected to differ, like a timestamp.

## 3. The deep explanation

### 3.1 The timeline
```
Server: render React tree → HTML string (+ RSC payload in App Router)
Browser:
  1. HTML parsed → content visible            (FCP/LCP — not interactive yet)
  2. JS bundles download and execute
  3. hydrateRoot(document, <App/>)            React renders components again in memory,
                                              walks existing DOM node-by-node:
                                              same type/text/attributes? → adopt node, attach handlers
                                              different? → hydration mismatch
  4. Effects run (useEffect / useLayoutEffect) → it's now a normal client React app
```
In the App Router only **Client Components** hydrate; Server Component output is static HTML with no JS. React 18+ uses **selective hydration**: Suspense boundaries hydrate independently, and a boundary the user clicks is hydrated first.

What happens on mismatch (React 18/19): React logs an error (React 19 shows a single message with a **diff** of server vs client), and for text/structure mismatches it **client-renders up to the nearest Suspense boundary**, discarding the server HTML there. Attribute mismatches are only warned about, **not patched** — the DOM keeps the server value, which causes subtle bugs (e.g. wrong `className` or `href`).

### 3.2 Common causes (with the broken code)
```tsx
'use client';

// 1. Time and randomness — server and client compute different values
export function Greeting() {
  return <p>Rendered at {new Date().toLocaleTimeString()}</p>;       // ❌ differs by ms/seconds
}
export function Avatar() {
  return <img alt="" src={`/a/${Math.floor(Math.random() * 5)}.png`} />; // ❌
}

// 2. Branching on browser environment during render
export function Sidebar() {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768; // ❌ server: false, client: maybe true
  return isMobile ? <MobileNav /> : <DesktopNav />;
}

// 3. Browser storage during render
export function ThemeLabel() {
  const theme = typeof window !== 'undefined' ? localStorage.getItem('theme') : 'light'; // ❌
  return <span>{theme}</span>;
}

// 4. Locale / timezone formatting
<span>{new Intl.NumberFormat().format(1234.5)}</span>    // ❌ server en-US "1,234.5", client de-DE "1.234,5"
<span>{post.createdAt.toLocaleDateString()}</span>       // ❌ server in UTC, user in IST → can differ by a day

// 5. Invalid HTML nesting — the browser's parser "fixes" the server HTML, so the DOM ≠ React's tree
<p>Intro <div>block</div></p>     // ❌ parser closes <p> before <div>
<a href="/a"><a href="/b">x</a></a> // ❌ nested anchors
<table><tr><td>x</td></tr></table>  // ❌ missing <tbody>
<button><button>x</button></button> // ❌

// 6. Generated ids that differ
const id = `input-${counter++}`;   // ❌ module counter differs between server and client
```
Other causes: browser extensions (Grammarly, password managers, translators) injecting attributes/elements; CDN/HTML minifiers or "email obfuscation" rewriting HTML; feature flags or A/B tests evaluated differently on server and client; CSS-in-JS libraries without SSR setup generating different class names.

### 3.3 Fixes, in order of preference

**A. Make it deterministic — compute on the server and pass it down**
```tsx
// Server Component
export default async function Page() {
  const renderedAt = new Date().toISOString();
  return <Clock initial={renderedAt} />; // client uses the same value on first render
}
// Fixed locale/timezone on both sides:
new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', dateStyle: 'medium' }).format(date);
```

**B. Use `useId` for ids**
```tsx
'use client';
import { useId } from 'react';
export function EmailField() {
  const id = useId(); // same on server and client, based on tree position
  return <><label htmlFor={id}>Email</label><input id={id} type="email" /></>;
}
```

**C. Two-pass rendering — browser-only value after hydration**
```tsx
'use client';
import { useEffect, useState } from 'react';

export function LocalTime({ iso }: { iso: string }) {
  const [text, setText] = useState<string | null>(null); // server + first client render: null
  useEffect(() => {
    setText(new Date(iso).toLocaleString()); // after hydration, user's locale/timezone
  }, [iso]);
  return <time dateTime={iso}>{text ?? '—'}</time>;
}
```
Trace: server HTML `—` → hydration renders `—` (match ✅) → effect → re-render with local time. Cost: one extra render and a brief placeholder; reserve space to avoid layout shift.

A reusable hook:
```tsx
'use client';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
export function useIsClient() {
  return useSyncExternalStore(subscribe, () => true, () => false);
  // getServerSnapshot (false) is used on the server AND during hydration → no mismatch,
  // then React re-renders with the client snapshot (true)
}

// reading a browser store safely
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', cb);
      return () => mql.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false, // server snapshot
  );
}
```
Better still for responsive layout: **use CSS media queries** to show/hide — no JS, no mismatch.

**D. Skip SSR for one component — `next/dynamic` with `ssr: false`**
```tsx
// app/map/MapLoader.tsx
'use client'; // REQUIRED in the App Router: ssr:false is not allowed in Server Components
import dynamic from 'next/dynamic';

const Map = dynamic(() => import('./LeafletMap'), {
  ssr: false,                                  // not rendered on the server at all
  loading: () => <div style={{ height: 400 }}>Loading map…</div>,
});

export function MapLoader() {
  return <Map />;
}
```
Use for libraries that touch `window`/`document` on import (Leaflet, some chart/editor libs). Cost: no HTML for that part (bad for SEO and LCP if it's main content), plus a separate JS chunk to download.

**E. `suppressHydrationWarning` — the narrow escape hatch**
```tsx
<time dateTime={iso} suppressHydrationWarning>
  {new Date(iso).toLocaleTimeString()}
</time>
```
- Works **one level deep**: only that element's own attributes and direct text content.
- It **silences the warning; it doesn't fix anything** — the server value stays in the DOM until the next re-render.
- Classic legitimate use: `<html suppressHydrationWarning>` when a blocking script sets `class="dark"` before React hydrates (what `next-themes` does).

### 3.4 Real-world pattern: dark mode without flash or mismatch
```tsx
// app/layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* runs before paint, before React — sets the class from localStorage */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
```
The server renders `<html>` without the class; the script adds `dark` before paint (no flash); React sees an attribute difference on `<html>` and the warning is suppressed there only. The toggle button that shows a moon or sun icon uses `useIsClient()` (or the `next-themes` `mounted` pattern) so its label isn't rendered until after hydration. Alternative: store the theme in a **cookie** and read it in the server layout — then server and client agree from the start.

### 3.5 Debugging checklist
1. Read the React 19 diff in the console/Next error overlay — it shows the exact element and both values.
2. Reproduce in an incognito window with extensions off.
3. Search the component for `Date`, `Math.random`, `window`, `localStorage`, `navigator`, `toLocale…`, `Intl`.
4. Validate HTML nesting (the overlay calls out `<div> cannot be a descendant of <p>`).
5. Check CSS-in-JS SSR setup (styled-components/emotion need a registry in the App Router).
6. Check proxy/CDN HTML rewriting.

### 3.6 Pages Router equivalent
Hydration works the same way (the Pages Router uses `hydrateRoot` on the whole page). Differences: **every** component hydrates, so mismatches can come from anywhere; `dynamic(..., { ssr: false })` can be used in any file; and the theme script goes in `pages/_document.tsx`. Data from `getServerSideProps` is serialized into `__NEXT_DATA__` so the client renders with the same props.

## 4. Alternatives and trade-offs

| Fix | Mismatch gone? | SSR content kept? | Extra cost | Use when |
| --- | --- | --- | --- | --- |
| Compute on server, pass as prop | ✅ | ✅ | none | value can be known on server |
| Fixed locale/timezone | ✅ | ✅ | none | formatting dates/numbers |
| `useId` | ✅ | ✅ | none | ids for a11y |
| CSS media queries | ✅ | ✅ | none | responsive layout |
| `useEffect` / `useSyncExternalStore` two-pass | ✅ | partially (placeholder) | 1 extra render, possible layout shift | browser-only values (storage, timezone) |
| Cookie instead of `localStorage` | ✅ | ✅ | cookie read makes route dynamic | theme, locale, preferences |
| `dynamic(..., { ssr: false })` | ✅ | ❌ for that subtree | separate chunk, no HTML | window-dependent libs |
| `suppressHydrationWarning` | warning hidden | ✅ | DOM may show stale value | one element, expected difference |

## 5. Interview follow-up questions
1. **Is a hydration mismatch just a warning?** It's reported as an error. For text/structure differences React re-renders on the client up to the nearest Suspense boundary (slower, flicker); attribute differences are left unpatched, which can be a real bug.
2. **Why does `typeof window !== 'undefined'` in render cause problems?** The server takes one branch and the first client render takes the other. Use it only inside effects/handlers.
3. **Why does `useEffect` fix it?** Effects don't run on the server and run after hydration, so the first client render still matches; the update happens as a normal re-render.
4. **Does `suppressHydrationWarning` work on children?** No — only one level deep (the element's own attributes and text).
5. **Can I use `ssr: false` in a Server Component?** No in the App Router — put the `dynamic()` call in a Client Component.
6. **What is selective hydration?** React 18+ hydrates Suspense boundaries independently and prioritises the one the user interacts with, so a slow part doesn't block interactivity elsewhere.
7. **Do Server Components hydrate?** No. They have no client JS; only Client Components hydrate, which is why fewer client components = faster hydration.
8. **Why did React 19 reduce extension-related errors?** React 19 tolerates unexpected elements inserted by third-party scripts/extensions in `<head>` and `<body>` instead of failing the whole hydration.

## 6. Common mistakes and misconceptions
- **"`'use client'` means no SSR"** — client components are still server-rendered, so `window` in render still breaks (Q03).
- **Adding `suppressHydrationWarning` everywhere** to silence errors.
- **Using `ssr: false` for main content** — throws away SEO and LCP.
- **`isMounted` state for everything** — every component renders twice and the page flashes placeholders; prefer deterministic rendering.
- **Formatting dates with the default locale/timezone** on both sides.
- **Invalid nesting** like `<p><div/></p>` from a component that returns a `div` used inside a paragraph.
- **Blaming React for extension-caused mismatches** — test in incognito first.

## 7. Practice
1. Render `{new Date().toLocaleTimeString()}` in a client component in a Next app. **Expected:** a hydration error with a diff. Fix with the `LocalTime` two-pass pattern. **Expected:** no error, the time appears just after load.
2. Put a `<div>` inside a `<p>` in a page. **Expected:** the overlay names the invalid nesting. Change `<p>` to `<div>`.
3. Wrap a component that reads `window.innerWidth` at import time with `dynamic(..., { ssr: false })` from a server page. **Expected:** error. Move the call into a `'use client'` loader. **Expected:** works; view source shows the loading placeholder, not the component.
4. Implement the dark-mode script + `suppressHydrationWarning` on `<html>`. **Expected:** no flash on reload in dark mode, no console error.
5. This repo's Vite gallery uses `createRoot` (no SSR), so these bugs can't happen there. **Expected:** you can explain why the same component can be fine in Vite and broken in Next.
