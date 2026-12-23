/**
 * ==========================================================================
 * Routing | Q01: React Router basics — Routes, Link/NavLink, nested layouts with Outlet, 404
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a small site with React Router:
 *      /                 → Home
 *      /about            → About
 *      /dashboard        → Dashboard layout (sidebar) + Overview (index route)
 *      /dashboard/settings → same layout + Settings
 *      anything else     → 404 page with a link home
 *    The top nav highlights the active link. The header/nav must NOT re-mount
 *    when you move between pages (shared layout).
 *
 *    Example: click "Dashboard" → URL /dashboard, nav "Dashboard" is bold,
 *    sidebar visible, "Overview" content. Click "Settings" → only the content
 *    area changes; sidebar stays.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: client-side routing = map the URL to a
 *      component tree WITHOUT a full page reload. The URL is the source of
 *      truth, so back/forward, refresh and deep links all work.
 *    - Ask the interviewer: which router version (v6/v7/v8 share this API)?
 *      Declarative <Routes> or data router (createBrowserRouter + loaders)?
 *      Do we need code splitting per route?
 *    - Expected output: a route tree where layouts render <Outlet /> for their
 *      children, an index route, and a catch-all `path="*"`.
 *    - Solution path: <Router> at the top (BrowserRouter in a real app;
 *      MemoryRouter here because the gallery owns the URL) → <Routes> →
 *      nested <Route>s mirroring the UI nesting → <Link>/<NavLink> instead of <a>.
 *    - Edge cases: unknown URL, trailing slashes, nested 404s, active-link
 *      matching for "/" (use `end`), relative links inside nested routes.
 */
import { useState } from 'react';
import {
  Link,
  MemoryRouter,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useRoutes,
} from 'react-router';

export const meta = {
  title: 'React Router basics — Routes, Link/NavLink, nested layouts with Outlet, 404',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

const box = { border: '1px solid #ccc', padding: 8, borderRadius: 6 };

// ==========================================================================
// 2. APPROACH 1 — NAIVE: "routing" with useState and conditional rendering
// ==========================================================================
/*
 * Logic: keep `page` in state and render a component per value.
 *
 * What's wrong:
 *   - The URL never changes → can't bookmark/share /dashboard/settings,
 *     refresh goes back to Home, the browser back button leaves the app.
 *   - Nested layouts mean nested if/else trees; a 404 is impossible because
 *     there's no URL to be "unknown".
 *   - Using <a href="/about"> instead would work but reloads the whole page
 *     and loses all state.
 *
 * Dry run: render 1 page="home" → click About → render 2 page="about".
 *   Browser back → leaves the site entirely (there was no history entry).
 *
 * Renders per navigation: 1. History entries created: 0.
 */
export function StateRouterApp() {
  const [page, setPage] = useState('home');
  return (
    <div style={box}>
      <nav style={{ display: 'flex', gap: 8 }}>
        {['home', 'about', 'dashboard'].map((p) => (
          <button key={p} onClick={() => setPage(p)} style={{ fontWeight: page === p ? 'bold' : 'normal' }}>
            {p}
          </button>
        ))}
      </nav>
      <p>
        URL: <code>(never changes)</code>
      </p>
      {page === 'home' && <p>Home page</p>}
      {page === 'about' && <p>About page</p>}
      {page === 'dashboard' && <p>Dashboard (nested pages would need more if/else)</p>}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: nested <Routes> with layout routes and <Outlet>
// ==========================================================================
/*
 * Why it's better: the URL drives the UI. Each navigation pushes a history
 * entry (back/forward work), every page has a shareable path, and layouts are
 * declared ONCE as parent routes.
 *
 * Code explanation:
 *   <MemoryRouter initialEntries={['/']}>  keeps history in memory (tests,
 *        gallery). In a real app: <BrowserRouter> (or createBrowserRouter).
 *   <Route element={<RootLayout />}>  a pathless LAYOUT route: renders header
 *        + nav + <Outlet />. Every child route renders into that Outlet.
 *   <Route index element={<Home />}>  the INDEX route = what renders at the
 *        parent's exact path ("/" or "/dashboard").
 *   <Route path="dashboard" element={<DashboardLayout />}>  child paths are
 *        RELATIVE ("settings" → /dashboard/settings).
 *   <Route path="*">  catch-all; matched only when nothing more specific
 *        matches (React Router ranks routes by specificity, not order).
 *   <NavLink to="/" end>  NavLink gives you isActive; `end` stops "/" from
 *        being active on every page.
 *   <Link to="settings">  relative link — resolves against the current route.
 *
 * Dry run:
 *   render 1: location "/" → RootLayout + Home
 *   click "Dashboard" → history.push("/dashboard") → RootLayout (same
 *     instance, NOT re-mounted) + DashboardLayout + Overview (index)
 *   click "Settings" → "/dashboard/settings" → only Outlet content changes
 *   click "Back" (navigate(-1)) → "/dashboard" again
 *   go to "/nope" → RootLayout + NotFound
 *
 * Renders per navigation: the router context changes, so the matched route
 * elements re-render; layouts keep their state because they stay mounted.
 */
function AddressBar() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <button onClick={() => navigate(-1)} aria-label="back">←</button>
      <button onClick={() => navigate(1)} aria-label="forward">→</button>
      <code>{location.pathname}</code>
    </div>
  );
}

const navStyle = ({ isActive }) => ({ fontWeight: isActive ? 'bold' : 'normal', marginRight: 8 });

export function RootLayout() {
  const [mounts] = useState(() => Date.now() % 10000); // stays the same → layout not re-mounted
  return (
    <div style={box}>
      <AddressBar />
      <nav>
        <NavLink to="/" end style={navStyle}>Home</NavLink>
        <NavLink to="/about" style={navStyle}>About</NavLink>
        <NavLink to="/dashboard" style={navStyle}>Dashboard</NavLink>
        <NavLink to="/does-not-exist" style={navStyle}>Broken link</NavLink>
      </nav>
      <small>layout instance id: {mounts}</small>
      <main style={{ marginTop: 8 }}>
        <Outlet />
      </main>
    </div>
  );
}

export function DashboardLayout() {
  const [clicks, setClicks] = useState(0);
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <aside style={{ borderRight: '1px solid #ddd', paddingRight: 8 }}>
        <NavLink to="." end style={navStyle}>Overview</NavLink>
        <br />
        <NavLink to="settings" style={navStyle}>Settings</NavLink>
        <br />
        <button onClick={() => setClicks((c) => c + 1)}>sidebar state: {clicks}</button>
      </aside>
      <section>
        <Outlet />
      </section>
    </div>
  );
}

const Home = () => <p>Home page</p>;
const About = () => <p>About page</p>;
const Overview = () => <p>Dashboard overview (index route)</p>;
const Settings = () => <p>Dashboard settings — sidebar state survived the navigation</p>;
function NotFound() {
  const { pathname } = useLocation();
  return (
    <p>
      404 — no page at <code>{pathname}</code>. <Link to="/">Go home</Link>
    </p>
  );
}

export function RouterApp({ initialEntries = ['/'] }) {
  return (
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="dashboard" element={<DashboardLayout />}>
            <Route index element={<Overview />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Route objects + useRoutes — same tree as plain data:
 *      const element = useRoutes([{ path: '/', element: <RootLayout />, children: [...] }]);
 *    + Easy to generate from config, share with breadcrumbs/menus.
 *    - Less readable for small apps.
 *
 * B) Data router: createBrowserRouter(routes) + <RouterProvider router={router} />
 *    (createMemoryRouter in tests). Adds loaders/actions, errorElement,
 *    pending UI and lazy routes — fetch-then-render instead of fetch-in-effect.
 *    + Avoids request waterfalls, per-route error boundaries.
 *    - More concepts; in React Router v7+ "framework mode" this becomes the
 *      Remix-style file-based setup.
 *
 * C) File-system routing (Next.js app/, TanStack Router file routes).
 *    + Layouts and 404s are files (layout.tsx, not-found.tsx).
 *    - Tied to the framework.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — it shows layouts, Outlet,
 * index, `*` and NavLink in 20 lines. Mention data routers (loaders) as the
 * "production" step up.
 */
const routeConfig = [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'about', element: <About /> },
      {
        path: 'dashboard',
        element: <DashboardLayout />,
        children: [
          { index: true, element: <Overview /> },
          { path: 'settings', element: <Settings /> },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
];

function ConfigRoutes() {
  return useRoutes(routeConfig);
}

export function RoutesFromObjects() {
  return (
    <MemoryRouter initialEntries={['/dashboard/settings']}>
      <ConfigRoutes />
    </MemoryRouter>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Link vs <a>?" -> Link calls history.pushState and lets React re-render;
 *    <a href> makes the browser load a new document (full reload, state lost).
 * 2. "Link vs NavLink?" -> NavLink knows whether it matches the current URL
 *    (isActive / isPending) and sets aria-current="page".
 * 3. "What is an index route?" -> The child that renders at the parent's own
 *    path, e.g. /dashboard → Overview. It has no path of its own.
 * 4. "BrowserRouter vs HashRouter vs MemoryRouter?" -> Browser: real URLs,
 *    needs the server to serve index.html for every path. Hash: #/path, works
 *    on static hosts. Memory: no URL — tests, React Native, embedded widgets.
 * 5. "Why does a refresh on /dashboard give a 404 in production?" -> The
 *    server looks for a /dashboard file; configure a SPA fallback to index.html.
 * 6. "How do you lazy-load a route?" -> React.lazy + <Suspense> around the
 *    element, or `lazy` on a data-router route.
 * 7. "Does route order matter?" -> No: routes are ranked by specificity
 *    (static > dynamic :id > splat *).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting <Outlet /> in a layout → child routes match but render nothing.
 * 2. Using <a href> for internal links → full reload.
 * 3. NavLink to "/" without `end` → Home is always "active".
 * 4. Leading slash in nested paths: <Route path="/settings"> inside dashboard
 *    is absolute and won't be /dashboard/settings.
 * 5. Rendering <Routes> outside a Router → "useRoutes() may be used only in
 *    the context of a <Router>".
 * 6. Two routers nested (e.g. BrowserRouter inside MemoryRouter) → error.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: useState "router" (no URL, no back button)</h3>
        <StateRouterApp />
      </section>
      <section>
        <h3>Approach 2: MemoryRouter + nested routes + Outlet + 404</h3>
        <RouterApp />
        <h3>Approach 3A: same tree via useRoutes (starts at /dashboard/settings)</h3>
        <RoutesFromObjects />
      </section>
    </div>
  );
}
