# Performance | Q05: React performance checklist and Core Web Vitals

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question

- "How would you improve the performance of a React app?"
- "Our page is slow. Walk me through how you'd find and fix the problem."
- "What are Core Web Vitals? What are LCP, INP and CLS, and how do you improve each?"
- "When do you use useMemo / useCallback / React.memo — and when not?"

## How to think about it (mentor notes)

The interviewer is testing whether you have a **method**, not a list of tricks. A strong answer has this shape:

1. **Measure first** — what is slow, for whom, and how do I know? (Lighthouse, Web Vitals field data, React Profiler.)
2. **Classify the problem** — is it *loading* (too much JS/images, slow server), *interaction* (long tasks, too many re-renders), or *visual stability* (layout shift)?
3. **Fix the biggest cause with the cheapest tool**, then measure again.

Mention the user-facing metrics (Web Vitals) first, then React-specific fixes. Avoid "I'd wrap everything in useMemo" — that's the red flag answer.

## 2. The 30-second answer

"I start by measuring: Lighthouse and the Performance panel in the lab, and real-user Core Web Vitals in the field — LCP for loading, INP for responsiveness, CLS for visual stability. For loading I reduce and split JavaScript (route-level code splitting with `lazy`, analysing the bundle, removing heavy dependencies), optimise images and fonts, and render important content early (SSR/SSG in Next.js). For interaction I use the React Profiler to find components that re-render too often or render slowly; I first fix structure — colocate state, pass children, split contexts — then use `memo` with stable props, `useTransition`/`useDeferredValue` for heavy updates, and virtualization for long lists. For CLS I reserve space for images, ads and late content. Then I measure again."

## 3. The deep explanation

### 3.1 Core Web Vitals (current set)

| Metric | Measures | "Good" threshold (75th percentile of page loads) | Common causes | Fixes |
|---|---|---|---|---|
| **LCP** — Largest Contentful Paint | When the biggest image/text block in the viewport is rendered (loading) | ≤ 2.5 s | Slow server (TTFB), render-blocking JS/CSS, large hero image, client-only rendering | SSR/SSG, preload/`fetchpriority="high"` hero image, compress/resize images (AVIF/WebP), CDN, less blocking JS |
| **INP** — Interaction to Next Paint | Delay from a click/tap/key to the next frame painted, worst-ish interaction over the visit (responsiveness) | ≤ 200 ms | Long tasks on the main thread, big re-renders, heavy event handlers, hydration | Smaller re-renders, `useTransition`, break up long tasks, virtualize lists, move work to Web Workers, less JS |
| **CLS** — Cumulative Layout Shift | How much visible content jumps unexpectedly (visual stability) | ≤ 0.1 | Images without size, injected banners/ads, web fonts swapping, content inserted above | `width`/`height` or `aspect-ratio` on media, reserve space (skeletons), `font-display` + size-adjusted fallbacks, insert below the fold |

Note: **INP replaced FID** (First Input Delay) as a Core Web Vital in March 2024. FID only measured the *delay before the first* handler ran; INP covers the whole interaction latency of all interactions. Other useful (non-core) metrics: **TTFB** (server response), **FCP** (first paint of any content), **TBT** (Total Blocking Time — a lab proxy for INP).

**Lab vs field data:** Lighthouse/DevTools = lab (one simulated device, repeatable). Chrome UX Report / `web-vitals` library / your RUM tool = field (real users, what Google ranks on). Collect field data like this:

```js
import { onLCP, onINP, onCLS } from 'web-vitals';

function send(metric) {
  navigator.sendBeacon('/analytics', JSON.stringify({ name: metric.name, value: metric.value, id: metric.id }));
}
onLCP(send);
onINP(send);
onCLS(send);
```

(Next.js also offers `useReportWebVitals` from `next/web-vitals`.)

### 3.2 Loading performance (JavaScript is the most expensive byte)

**Code splitting** — ship only the code a route needs:

```jsx
import { lazy, Suspense } from 'react';
const Settings = lazy(() => import('./Settings')); // separate chunk

<Suspense fallback={<Spinner />}>
  <Settings />
</Suspense>
```

Split by route first, then by heavy, rarely used widgets (charts, editors, modals). Prefetch on hover/idle for likely next routes. Details: `src/05-advanced-patterns/07-lazy-loading-suspense-and-code-splitting.jsx`.

**Bundle analysis** — find what's big:
- Vite: `rollup-plugin-visualizer`; webpack: `webpack-bundle-analyzer`; Next.js: `@next/bundle-analyzer`.
- Look for: a whole library imported for one function (`import _ from 'lodash'` → `import debounce from 'lodash/debounce'` or native code), moment.js locales, duplicate versions of a package, polyfills you don't need, icons imported as a whole set.
- Check package cost before adding it (bundlephobia-style tools).

**Images:**
- Right size (`srcset`/`sizes`), modern formats (AVIF/WebP), compression.
- `loading="lazy"` for below-the-fold images; **never** lazy-load the LCP image — give it `fetchpriority="high"` or preload it.
- Always set `width`/`height` (or CSS `aspect-ratio`) → prevents CLS.
- Next.js `<Image>` does most of this automatically.

**Fonts:** self-host, subset, `preload` the main font, `font-display: swap` or `optional`, size-adjusted fallback fonts (Next.js `next/font` handles this).

**Rendering strategy:** client-only SPAs render nothing until JS downloads and runs → bad LCP. SSR/SSG/streaming (Next.js App Router, React Server Components) send HTML first and ship less client JS (Server Components add zero client JS).

**Network:** HTTP caching with hashed filenames, CDN, compression (Brotli), fewer request waterfalls (fetch in parallel; prefetch data with the route — TanStack Query `prefetchQuery`, router loaders).

### 3.3 Runtime / interaction performance (React-specific)

Order of tools, cheapest first:

| Step | Tool | When | Repo file |
|---|---|---|---|
| 1 | React DevTools Profiler, "Highlight updates" | Always first — find what renders and why | `src/06-performance/01-identifying-unnecessary-rerenders.jsx` |
| 2 | Colocate state / move state down / pass `children` | Parent state change re-renders an expensive sibling | `src/06-performance/02-state-colocation-and-moving-state-down.jsx` |
| 3 | Split contexts, memoize provider values | Context consumers re-render on unrelated changes | `src/06-performance/03-splitting-context-for-performance.jsx` |
| 4 | `React.memo` + stable props (`useMemo` for objects/arrays, `useCallback` for functions) | A genuinely expensive component re-renders with the same props | `src/03-hooks/04-usememo.jsx`, `src/03-hooks/05-usecallback-and-react-memo.jsx` |
| 5 | `useMemo` for expensive calculations | Sorting/filtering thousands of items per render | `src/03-hooks/04-usememo.jsx` |
| 6 | `useTransition` / `useDeferredValue` | Typing must stay responsive while a big list re-renders | `src/03-hooks/09-useid-usetransition-usedeferredvalue.jsx` |
| 7 | Virtualization | Lists/tables with hundreds+ rows | `src/06-performance/04-virtualized-long-list-from-scratch.jsx` |
| 8 | Debounce/throttle input-driven work | Search-as-you-type, scroll/resize handlers | `src/04-custom-hooks/03-use-debounce.jsx` |
| 9 | Web Workers / chunking long tasks | Pure CPU work (parsing, image processing) > 50 ms | — |

**Memoization guidance (what to say):**
- `memo` helps only when (a) the component is expensive or renders many children, (b) it often re-renders with **the same** props, and (c) its props are stable. Otherwise it's pure overhead.
- `useMemo`/`useCallback` exist for two reasons: skip an expensive calculation, or keep a **reference stable** for a memoized child or an effect dependency. Not "to make code faster" in general.
- **React Compiler** (stable since late 2025) auto-memoizes components and hooks at build time, so new code needs far less manual memoization. Knowing why memo works is still asked.

**Keys and lists:** stable, unique keys (not array index for reorderable lists) avoid remounts and wrong state reuse.

**Avoid layout thrashing:** don't read layout (`offsetHeight`) and write styles in a loop; use `useLayoutEffect` only when you must measure before paint.

**Effects:** avoid effect chains that cause extra renders ("set state in effect to derive state" → compute during render instead). Clean up subscriptions, intervals and listeners to avoid leaks.

### 3.4 A debugging story you can tell (structure)

> "The product table took ~400 ms to respond to typing in the filter (INP was poor in field data). The Profiler showed the whole table — 2,000 rows — re-rendering on each keystroke because the filter state lived in the page component. I moved the input state into the filter component, passed a deferred query to a memoized table with `useDeferredValue`, and virtualized the rows. Interaction dropped to ~40 ms, and the INP 75th percentile went into the 'good' range."

Situation → measurement → cause → fix → measured result. Interviewers love numbers.

## 4. Alternatives and trade-offs

| Technique | Helps | Cost / risk | Use when |
|---|---|---|---|
| Code splitting (`lazy`) | LCP, TTI, JS size | Loading states, waterfalls if overused | Routes, heavy rarely-used components |
| SSR / SSG / RSC (Next.js) | LCP, SEO, less client JS | Server cost, hydration complexity | Content pages, e-commerce, landing pages |
| `memo` / `useMemo` / `useCallback` | Re-render cost | Memory, complexity, silent breakage | Measured expensive components |
| State colocation / composition | Re-render cost | Refactor | First choice for re-render problems |
| Virtualization | Render + DOM size | Ctrl+F, a11y, variable heights complexity | 100s–1000s of rows |
| `useTransition` / `useDeferredValue` | INP | Briefly shows stale UI | Expensive updates triggered by input |
| Debounce / throttle | Network + work | Delay | Search, autosave, scroll/resize |
| Web Worker | INP (main-thread work) | Serialization, complexity | Heavy pure computation |
| Image optimization | LCP, CLS, bandwidth | Build/CDN setup | Always |

## 5. Interview follow-up questions

1. **"What's the difference between INP and FID?"** — FID measured only the input delay of the *first* interaction; INP measures full latency (input delay + processing + presentation) across interactions and reports roughly the worst. INP replaced FID in March 2024.
2. **"How do you find which component is slow?"** — React DevTools Profiler (flamegraph, ranked chart, "why did this render"), the Chrome Performance panel for long tasks, and `<Profiler onRender>` in code.
3. **"Does a re-render always mean a DOM update?"** — No. React renders, diffs, and commits only the differences. Re-renders cost CPU, not necessarily DOM work.
4. **"Lazy loading hurt our UX with spinners — what now?"** — Prefetch chunks on hover/visibility, split less aggressively, use skeletons sized like the content, and use transitions to keep the old UI visible while loading.
5. **"How do you prevent CLS from images?"** — Set `width`/`height` attributes or `aspect-ratio` so the browser reserves space before the image loads.
6. **"Why is a big JS bundle worse than a big image of the same size?"** — JS must be downloaded **and** parsed, compiled and executed on the main thread, blocking interaction; an image is decoded off the main thread.
7. **"How does React 18+ concurrent rendering help performance?"** — Transitions make some renders interruptible so urgent updates (typing) are not blocked by non-urgent ones (a big list).

## 6. Common mistakes and misconceptions

1. **Optimising without measuring**, or measuring a dev build — StrictMode double renders and dev-only checks make dev numbers misleading. Profile a production build.
2. **"Wrap everything in useMemo/useCallback."** — Adds overhead and complexity; useless without `memo` on the child or a stable dependency need.
3. **Lazy-loading the LCP (hero) image** — delays the most important paint.
4. **Thinking Lighthouse score = user experience** — it's lab data; Google uses field data (CrUX) for Core Web Vitals.
5. **Using array index as key** in dynamic lists — remounts and state bugs, extra work.
6. **Putting fast-changing state in global context** — every consumer re-renders on every keystroke.
7. **Importing whole libraries for one helper** and never checking the bundle.
8. **Saying "React is slow"** — usually the app renders too much, too often, or ships too much JS.

## 7. Practice

1. Open `src/06-performance/01-identifying-unnecessary-rerenders.jsx` in the gallery (`npm run dev`), record with the React DevTools Profiler while clicking *Tick* on both sides. **Expected:** the naive side shows the list and rows rendered with "Props changed"; the fixed side shows them grey (did not render).
2. Run `npm run build` and inspect `dist/assets`: note the size of the main chunk. Find which question files use `lazy()` and check they produce separate chunks. **Expected:** lazily imported modules appear as separate `.js` files.
3. In Chrome DevTools → Lighthouse, run a Performance audit of the gallery page in production preview (`npm run build && npx vite preview`). **Expected:** you can name the LCP element and at least one improvement Lighthouse suggests.
4. Write out your own "debugging story" (section 3.4 format) from a real project, with before/after numbers, and practise saying it in under 90 seconds.
