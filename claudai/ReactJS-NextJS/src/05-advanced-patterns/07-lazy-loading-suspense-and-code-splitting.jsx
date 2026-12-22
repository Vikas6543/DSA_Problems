/**
 * ==========================================================================
 * Advanced Patterns | Q07: Lazy Loading, Suspense and Code Splitting
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A dashboard has a heavy <Chart> (imagine 300 KB of charting library)
 *    that most users never open. Load its code ONLY when the user clicks
 *    "Show chart", show a loading state while the code downloads, and show an
 *    error message if the download fails. Then explain route-level splitting.
 *
 *    Example:
 *      first load:     main.js (app)                      <- Chart code NOT included
 *      click "Show":   GET chart-[hash].js ... "Loading chart…" ... <Chart/>
 *      click again:    instant (module is cached)
 *
 *    In this file the network is simulated: `fakeImport(component, ms)`
 *    returns a Promise that resolves to `{ default: component }` after `ms`,
 *    exactly the shape `import('./Chart.jsx')` resolves to.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "code splitting" = the bundler (Vite,
 *      webpack) turns every `import('...')` call into a separate file
 *      (chunk). React.lazy turns that promise into a component; <Suspense>
 *      shows a fallback while ANY lazy child below it is still loading.
 *    - Ask the interviewer: split by route or by component? What should show
 *      while loading (spinner, skeleton, keep the old screen)? Preload on
 *      hover? What if the chunk fails (deploy replaced the file)?
 *    - Expected output: a lazy component declared at module level, wrapped
 *      in Suspense + an error boundary, plus a preload trick.
 *    - Solution path: manual import() in an effect (works, but every
 *      component reinvents loading state) -> React.lazy + Suspense ->
 *      routes, preloading, transitions.
 *    - Edge cases: lazy() declared inside a component (re-created each
 *      render, state lost), named exports, chunk load failures, the fallback
 *      flashing for very fast loads, SSR.
 */
import { Component, Suspense, lazy, startTransition, useEffect, useState } from 'react';

export const meta = {
  title: 'Lazy Loading, Suspense and Code Splitting',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// --------------------------------------------------------------------------
// The "heavy" components and the simulated dynamic import
// --------------------------------------------------------------------------
export function Chart() {
  return (
    <figure aria-label="sales chart" style={{ margin: 0 }}>
      <svg width="160" height="60" role="img" aria-hidden="true">
        {[30, 50, 20, 45].map((h, i) => (
          <rect key={i} x={i * 40} y={60 - h} width="30" height={h} fill="steelblue" />
        ))}
      </svg>
      <figcaption>Sales chart</figcaption>
    </figure>
  );
}

export function Settings() {
  return <p>Settings page</p>;
}

// Stand-in for `import('./Chart.jsx')`: resolves to { default: component } after `ms`.
export function fakeImport(component, ms = 800, { fail = false } = {}) {
  return new Promise((resolve, reject) =>
    setTimeout(
      () => (fail ? reject(new Error('Failed to fetch dynamically imported module')) : resolve({ default: component })),
      ms,
    ),
  );
}

// ==========================================================================
// 2. APPROACH 1 — MANUAL dynamic import() in an effect
// ==========================================================================
/*
 * Logic: when the component mounts, call import(), store the loaded
 * component in state, render "Loading…" until then.
 *
 * What's limited:
 *   - Every lazy component needs its own loading/error state and effect.
 *   - Several lazy siblings each show their own spinner; you can't say
 *     "one spinner for this whole area" (Suspense can).
 *   - Storing a component in state needs `useState(() => Comp)` / `set(() =>
 *     Comp)`, because React calls functions passed to setState (a classic bug).
 *   - No integration with transitions or streaming SSR.
 *
 * Dry run:
 *   mount -> state null -> "Loading chart…" -> effect -> import() pending
 *   800ms -> resolve -> setLoaded(() => Chart) -> render <Chart/>
 *
 * Complexity: one network request on first mount; O(1) render cost.
 */
// Module-level so its identity is stable: an inline default `() => ...` would be a
// new function each render, re-run the effect and download in an endless loop.
const loadChartManually = () => fakeImport(Chart);

export function ManualLazyChart({ load = loadChartManually }) {
  const [Loaded, setLoaded] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    load()
      .then((mod) => active && setLoaded(() => mod.default)) // () => ... !
      .catch((err) => active && setError(err));
    return () => {
      active = false;
    };
  }, [load]);

  if (error) return <p role="alert">Could not load: {error.message}</p>;
  if (!Loaded) return <p>Loading chart…</p>;
  return <Loaded />;
}

// ==========================================================================
// 3. APPROACH 2 — React.lazy + Suspense + error boundary
// ==========================================================================
/*
 * Why it's better: lazy() handles the promise; Suspense owns the loading UI
 * for a whole area; an error boundary owns the failure UI. The component
 * using <LazyChart/> doesn't know it's lazy.
 *
 * Code explanation:
 *   const LazyChart = lazy(() => import('./Chart'))  -> MODULE LEVEL, once.
 *       The factory runs on first render; the result is cached forever, so
 *       later renders are synchronous.
 *   <Suspense fallback={<p>Loading chart…</p>}>       -> while the promise is
 *       pending, lazy "suspends" (throws the promise internally); React shows
 *       the nearest Suspense fallback and retries when it resolves.
 *   <ChunkErrorBoundary>                              -> a rejected import is
 *       thrown as an error; without a boundary the app unmounts.
 *   preload(): call the same factory early (onMouseEnter / onFocus) so the
 *       download starts before the click. Because we memoise the promise,
 *       lazy() reuses it.
 *
 * Dry run:
 *   render (show=false)       -> nothing lazy rendered, no download
 *   hover button              -> preloadChart() -> download starts
 *   click -> show=true        -> <LazyChart> -> promise still pending ->
 *                                Suspense fallback "Loading chart…"
 *   promise resolves          -> React retries -> <Chart/> rendered
 *   hide + show again         -> module cached -> no fallback, no request
 *
 * Complexity: one request per chunk for the life of the page.
 */
export function createLazy(factory) {
  let promise = null;
  const load = () => (promise ??= factory());
  const Lazy = lazy(load);
  Lazy.preload = load;
  return Lazy;
}

export const LazyChart = createLazy(() => fakeImport(Chart, 800));

export class ChunkErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div role="alert">
          <p>Could not load this part of the page.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function ChartPanel({ LazyComponent = LazyChart }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <button
        type="button"
        onMouseEnter={() => LazyComponent.preload?.()}
        onFocus={() => LazyComponent.preload?.()}
        onClick={() => setShow((s) => !s)}
      >
        {show ? 'Hide chart' : 'Show chart'}
      </button>
      {show && (
        <ChunkErrorBoundary>
          <Suspense fallback={<p>Loading chart…</p>}>
            <LazyComponent />
          </Suspense>
        </ChunkErrorBoundary>
      )}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS: route-level splitting and transitions
// ==========================================================================
/*
 * A) Route-level splitting (the default choice). Each page is its own chunk:
 *
 *      const Settings = lazy(() => import('./pages/Settings'));
 *      <Suspense fallback={<PageSpinner/>}>
 *        <Routes>
 *          <Route path="/settings" element={<Settings/>} />
 *        </Routes>
 *      </Suspense>
 *
 *    + Biggest win for least effort: users download only the page they open.
 *    - First visit to each page waits for a chunk (fix: preload on link hover;
 *      React Router's `lazy` route property / framework loaders do this).
 *    Next.js App Router splits by route automatically; next/dynamic is its
 *    component-level lazy().
 *
 * B) startTransition when switching to a lazy screen: React keeps showing
 *    the OLD screen until the new one is ready, instead of flashing the
 *    fallback. Demo below: the "Router" switches pages inside a transition.
 *
 * C) Named exports: lazy needs a default export, so map it:
 *      lazy(() => import('./charts').then((m) => ({ default: m.LineChart })))
 *
 * D) Retry on chunk failure: after a deploy, old chunk names 404. Catch in
 *    the factory, retry once, then reload the page.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: React.lazy + Suspense + error boundary
 * (Approach 2), say "split by route first, then by heavy components (charts,
 * editors, maps, modals)", and mention preloading and startTransition.
 */
const LazySettings = createLazy(() => fakeImport(Settings, 600));

export function MiniRouter({ SettingsPage = LazySettings }) {
  const [page, setPage] = useState('home');
  return (
    <div>
      <nav style={{ display: 'flex', gap: 8 }}>
        <button type="button" onClick={() => setPage('home')}>
          Home
        </button>
        <button
          type="button"
          onMouseEnter={() => SettingsPage.preload?.()}
          onClick={() => startTransition(() => setPage('settings'))}
        >
          Settings (lazy route)
        </button>
      </nav>
      <Suspense fallback={<p>Loading page…</p>}>
        {page === 'home' ? <p>Home page</p> : <SettingsPage />}
      </Suspense>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "How does Suspense know a child is loading?" -> The lazy component
 *    throws its pending promise during render; React catches it, shows the
 *    nearest Suspense fallback, and re-renders when the promise settles.
 * 2. "Why must lazy() be at module level?" -> Inside a component, each render
 *    creates a NEW lazy type, so React remounts it (state lost) and suspends
 *    again every render.
 * 3. "What's the difference between Suspense for code and for data?" -> Same
 *    mechanism. Data needs a Suspense-enabled source: use(promise) in React
 *    19, TanStack Query's useSuspenseQuery, Next.js server components.
 * 4. "How do you avoid a spinner flash?" -> startTransition for navigation
 *    (keeps old UI), preloading, or a skeleton that matches the layout.
 * 5. "How do you verify splitting worked?" -> `npm run build` and look for
 *    separate chunks; the Network tab shows the chunk loading on demand;
 *    rollup-plugin-visualizer / webpack-bundle-analyzer.
 * 6. "Nested Suspense boundaries?" -> The nearest one wins; use several to
 *    reveal the page in pieces (header first, then sidebar, then feed).
 * 7. "lazy and SSR?" -> React 18+ streaming SSR supports Suspense; frameworks
 *    (Next.js) handle it. Plain renderToString can't wait for lazy.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Declaring lazy() inside a component:
 *      function Page() { const Chart = lazy(() => import('./Chart')); ... }  // remounts each render
 * 2. No Suspense above a lazy component -> React has nowhere to show a
 *    fallback: the nearest boundary may be far up (a big area blanks) or
 *    there is none (nothing shows until the chunk arrives).
 * 3. No error boundary -> a failed chunk download blanks the app.
 * 4. Splitting tiny components -> more requests and waterfalls, no gain.
 * 5. lazy with a named export without mapping to `default` -> "Element
 *    type is invalid. Received a promise that resolves to: undefined".
 * 6. One Suspense at the root for everything -> any lazy part replaces the
 *    whole page with a spinner.
 * 7. `setLoaded(Component)` in the manual approach -> React calls it as an
 *    updater function. Use `setLoaded(() => Component)`.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 07-lazy-loading`.
export default function Demo() {
  const [showManual, setShowManual] = useState(false);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: manual import()</h3>
        <button type="button" onClick={() => setShowManual(true)}>
          Load manually
        </button>
        {showManual && <ManualLazyChart />}
      </section>
      <section>
        <h3>Approach 2: lazy + Suspense</h3>
        <p>Hover the button to preload, then click.</p>
        <ChartPanel />
      </section>
      <section>
        <h3>Approach 3: lazy route + transition</h3>
        <MiniRouter />
      </section>
    </div>
  );
}
