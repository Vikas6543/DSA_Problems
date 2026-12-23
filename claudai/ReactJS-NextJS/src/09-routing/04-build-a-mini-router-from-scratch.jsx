/**
 * ==========================================================================
 * Routing | Q04: Build a mini router from scratch — Router, Routes/Route, Link, useParams
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Without react-router, implement:
 *      <Router history={...}>      provides the current location
 *      <Routes> + <Route path element>  renders the FIRST route that matches,
 *                                   supports dynamic segments (/users/:id) and "*"
 *      <Link to>                   navigates without a page reload
 *      useNavigate(), useParams(), useLocation()
 *    Back/forward must update the UI.
 *
 *    In the browser this is built on history.pushState + the `popstate`
 *    event. Here we use an IN-MEMORY history with the same shape (push,
 *    replace, go, listen) so it runs inside the gallery, which owns the real URL.
 *
 *    Example: click "User 7" → location "/users/7" → <UserPage> shows "id = 7"
 *    → Back → "/" again.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a router is three things:
 *        1) a HISTORY: a list of locations + a way to subscribe to changes,
 *        2) a React binding: put the current location in context and
 *           RE-RENDER when history changes,
 *        3) MATCHING: turn "/users/:id" + "/users/7" into { id: '7' }.
 *    - Ask the interviewer: browser URLs or hash? Nested routes needed?
 *      Ranking (most specific wins) or first match? Query strings?
 *    - Expected output: ~80 lines of router + a demo app using it.
 *    - Solution path: createMemoryHistory → Router subscribes with
 *      useSyncExternalStore → RouterContext {location, navigate} → matchPath →
 *      Routes picks the first match and provides params → Link = <a> with
 *      preventDefault + navigate.
 *    - Edge cases: modifier-click (Cmd/Ctrl → let the browser open a new
 *      tab), trailing slashes, encoded segments (%20), unsubscribe on
 *      unmount, external links, navigate during render (don't).
 *    - Browser background: pushState changes the URL WITHOUT reloading and
 *      WITHOUT firing any event. `popstate` fires only for back/forward. So a
 *      router must notify its own listeners after pushState, and listen to
 *      popstate for back/forward.
 */
import { createContext, useContext, useReducer, useState, useSyncExternalStore } from 'react';

export const meta = {
  title: 'Build a mini router from scratch — Router, Routes/Route, Link, useParams',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

const box = { border: '1px solid #ccc', padding: 8, borderRadius: 6 };

// ---------------------------------------------------------------------------
// History objects. Same interface for memory and browser.
// ---------------------------------------------------------------------------
function toLocation(path) {
  const [pathname, search = ''] = path.split('?');
  return { pathname: pathname || '/', search: search ? `?${search}` : '', key: Math.random().toString(36).slice(2) };
}

export function createMemoryHistory(initialEntries = ['/']) {
  let entries = initialEntries.map(toLocation);
  let index = entries.length - 1;
  const listeners = new Set();
  const notify = () => listeners.forEach((l) => l());

  return {
    get location() {
      return entries[index];
    },
    get length() {
      return entries.length;
    },
    get index() {
      return index;
    },
    push(path) {
      entries = [...entries.slice(0, index + 1), toLocation(path)]; // drop "forward" entries
      index = entries.length - 1;
      notify();
    },
    replace(path) {
      entries = entries.map((e, i) => (i === index ? toLocation(path) : e));
      notify();
    },
    go(delta) {
      const next = Math.min(Math.max(index + delta, 0), entries.length - 1);
      if (next !== index) {
        index = next;
        notify();
      }
    },
    listen(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/*
 * The browser version (not used in the demo — the gallery owns the URL).
 * Note `location` must be cached so useSyncExternalStore gets a STABLE
 * snapshot (a new object every call would loop forever).
 */
export function createBrowserHistory() {
  const listeners = new Set();
  const read = () => toLocation(window.location.pathname + window.location.search);
  let location = read();
  const update = () => {
    location = read();
    listeners.forEach((l) => l());
  };
  return {
    get location() {
      return location;
    },
    push(path) {
      window.history.pushState(null, '', path); // URL changes, NO event fires
      update(); //                                 so we notify ourselves
    },
    replace(path) {
      window.history.replaceState(null, '', path);
      update();
    },
    go(delta) {
      window.history.go(delta); // async; popstate will fire
    },
    listen(listener) {
      listeners.add(listener);
      if (listeners.size === 1) window.addEventListener('popstate', update); // back/forward
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener('popstate', update);
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Path matching: "/users/:id" vs "/users/7" → { id: "7" } | null
// ---------------------------------------------------------------------------
export function matchPath(pattern, pathname) {
  if (pattern === '*') return {};
  const split = (p) => p.split('/').filter(Boolean);
  const patternParts = split(pattern);
  const pathParts = split(pathname);
  const params = {};
  for (let i = 0; i < patternParts.length; i++) {
    const part = patternParts[i];
    if (part === '*') {
      params['*'] = pathParts.slice(i).join('/');
      return params;
    }
    if (i >= pathParts.length) return null;
    if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(pathParts[i]);
    else if (part !== pathParts[i]) return null;
  }
  return patternParts.length === pathParts.length ? params : null;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: read history.location during render, no subscription
// ==========================================================================
/*
 * Logic: the Router puts the `history` object in context; Routes reads
 * `history.location.pathname` during render; Link calls history.push().
 *
 * What's wrong: React re-renders only when STATE/PROPS/CONTEXT change.
 * history.push mutates an external object — React never hears about it. The
 * history really changes (see "entries" after you force a render), but the
 * screen stays on the old page. Exactly what happens in the browser if you
 * call window.history.pushState and nothing listens.
 *
 * Dry run:
 *   render 1: location "/" → Home
 *   click "About" → history.push('/about') → entries=2 → NO render → still Home
 *   click "force re-render" → render 2 reads history.location → About appears
 *
 * Renders per navigation: 0 (that's the bug).
 */
const NaiveCtx = createContext(null);

function NaiveRouter({ history, children }) {
  return <NaiveCtx value={history}>{children}</NaiveCtx>;
}
function NaiveRoutes({ routes }) {
  const history = useContext(NaiveCtx);
  const match = routes.find((r) => matchPath(r.path, history.location.pathname));
  return match ? match.element : null;
}
function NaiveLink({ to, children }) {
  const history = useContext(NaiveCtx);
  return (
    <a href={to} onClick={(e) => { e.preventDefault(); history.push(to); }}>
      {children}
    </a>
  );
}

export function NaiveRouterApp() {
  const [history] = useState(() => createMemoryHistory(['/']));
  const [, forceRender] = useReducer((n) => n + 1, 0);
  return (
    <NaiveRouter history={history}>
      <div style={box}>
        <nav style={{ display: 'flex', gap: 8 }}>
          <NaiveLink to="/">Home</NaiveLink>
          <NaiveLink to="/about">About</NaiveLink>
        </nav>
        <NaiveRoutes
          routes={[
            { path: '/', element: <p>Home page</p> },
            { path: '/about', element: <p>About page</p> },
          ]}
        />
        <p>
          history entries (as of last render): {history.length}, current: <code>{history.location.pathname}</code>
        </p>
        <button onClick={forceRender}>force re-render</button>
      </div>
    </NaiveRouter>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: subscribe with useSyncExternalStore + context + matching
// ==========================================================================
/*
 * Why it's better: history is an EXTERNAL STORE. useSyncExternalStore
 * subscribes to it (history.listen) and re-renders the Router whenever the
 * snapshot (history.location) changes. Everything below reads the location
 * from context, so one navigation = one re-render of the routed tree.
 *
 * Code explanation:
 *   Router         location = useSyncExternalStore(history.listen, () => history.location)
 *                  context value = { location, history }. React unsubscribes on unmount.
 *   Routes/Route   <Route> renders nothing itself; <Routes> reads its children's
 *                  props, tries matchPath in order, renders the first match's
 *                  element and provides its params in a second context.
 *   Link           real <a href> (accessible, copyable, middle-click works);
 *                  onClick: if no modifier key and left button → preventDefault
 *                  + history.push(to).
 *   useNavigate    returns (to | number, { replace }) => push / replace / go.
 *   useParams      reads the params context set by Routes.
 *
 * Dry run:
 *   render 1: "/" → Home
 *   click "User 7" → push('/users/7') → listeners fire → useSyncExternalStore
 *     sees a new location object → render 2: UserPage, params { id: '7' }
 *   click "Next user" (navigate) → "/users/8" → render 3
 *   click Back (go(-1)) → "/users/7" → render 4
 *   go to "/nope" → "*" route → NotFound
 *
 * Complexity: matching is O(routes × segments) per render. One render per
 * navigation. Space: O(entries) for the history stack.
 */
const RouterCtx = createContext(null);
const ParamsCtx = createContext({});

export function Router({ history, children }) {
  const location = useSyncExternalStore(history.listen, () => history.location);
  return <RouterCtx value={{ location, history }}>{children}</RouterCtx>;
}

function useRouter() {
  const ctx = useContext(RouterCtx);
  if (!ctx) throw new Error('Router hooks must be used inside <Router>');
  return ctx;
}

export const useLocation = () => useRouter().location;
export const useParams = () => useContext(ParamsCtx);

export function useNavigate() {
  const { history } = useRouter();
  return (to, { replace = false } = {}) => {
    if (typeof to === 'number') history.go(to);
    else if (replace) history.replace(to);
    else history.push(to);
  };
}

export function Route() {
  return null; // configuration only; <Routes> reads its props
}

export function Routes({ children }) {
  const { location } = useRouter();
  const routes = (Array.isArray(children) ? children : [children]).filter(Boolean);
  for (const route of routes) {
    const params = matchPath(route.props.path, location.pathname);
    if (params) return <ParamsCtx value={params}>{route.props.element}</ParamsCtx>;
  }
  return null;
}

export function Link({ to, children, ...rest }) {
  const navigate = useNavigate();
  const { location } = useRouter();
  function handleClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  }
  return (
    <a href={to} onClick={handleClick} aria-current={location.pathname === to ? 'page' : undefined} {...rest}>
      {children}
    </a>
  );
}

// --- demo app built on our router -----------------------------------------
function UserPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  return (
    <div>
      <p>User page, id = {id}</p>
      <button onClick={() => navigate(`/users/${Number(id) + 1}`)}>Next user</button>{' '}
      <button onClick={() => navigate('/', { replace: true })}>Home (replace)</button>
    </div>
  );
}

function NotFound() {
  const { pathname } = useLocation();
  return <p>404 — nothing at {pathname}</p>;
}

function Toolbar({ history }) {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <p>
      <button onClick={() => navigate(-1)}>Back</button> <button onClick={() => navigate(1)}>Forward</button>{' '}
      <code>{location.pathname}</code> · entry {history.index + 1}/{history.length}
    </p>
  );
}

export function MiniRouterApp({ initialEntries = ['/'] }) {
  const [history] = useState(() => createMemoryHistory(initialEntries));
  return (
    <Router history={history}>
      <div style={box}>
        <Toolbar history={history} />
        <nav style={{ display: 'flex', gap: 8 }}>
          <Link to="/">Home</Link>
          <Link to="/about">About</Link>
          <Link to="/users/7">User 7</Link>
          <Link to="/nope">Broken</Link>
        </nav>
        <Routes>
          <Route path="/" element={<p>Home page</p>} />
          <Route path="/about" element={<p>About page</p>} />
          <Route path="/users/:id" element={<UserPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </Router>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useState + useEffect subscription instead of useSyncExternalStore:
 *      const [loc, setLoc] = useState(history.location);
 *      useEffect(() => history.listen(() => setLoc(history.location)), [history]);
 *    + Works on old React. - A navigation between render and effect can be
 *      missed (must re-read after subscribing); can "tear" in concurrent
 *      rendering. useSyncExternalStore is the purpose-built API.
 *
 * B) Hash router: read `location.hash`, listen to `hashchange`.
 *    + Works on any static host without server config. - Ugly URLs, no SSR.
 *
 * C) Navigation API (`window.navigation.addEventListener('navigate', e =>
 *    e.intercept(...))`): one event for links, forms, back/forward.
 *    + Much simpler routers. - Newer API; check browser support.
 *
 * D) Ranking instead of first-match: score each route (static segment >
 *    :param > *) and pick the highest, like React Router. Order-independent.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Explain pushState vs popstate
 * first, then write history → Router (useSyncExternalStore) → matchPath →
 * Routes → Link. Mention nesting (Outlet = render the child match) as the
 * next step if time allows.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Does pushState fire popstate?" -> No. popstate fires only on
 *    back/forward (and history.go). That's why push must notify listeners itself.
 * 2. "Why does Link still render an <a href>?" -> Accessibility, SEO,
 *    "open in new tab", copy link. We only intercept plain left-clicks.
 * 3. "How would you add nested routes + Outlet?" -> Match the parent with a
 *    prefix (pattern + '/*'), render its element, and put the remaining
 *    child match in an OutletContext that <Outlet /> reads.
 * 4. "How do you support query strings?" -> Keep `search` in the location
 *    and expose useSearchParams = new URLSearchParams(location.search).
 * 5. "What about scroll restoration?" -> Save scrollY per location.key
 *    before navigating; restore on popstate; scroll to top on push.
 * 6. "Why must getSnapshot return a cached object?" -> useSyncExternalStore
 *    compares with Object.is; a new object every call = infinite re-renders.
 * 7. "Server side?" -> Use a static history built from the request URL (no
 *    listeners), like StaticRouter.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not subscribing (Approach 1): the URL changes but the UI doesn't.
 * 2. getSnapshot returning a fresh object: `() => ({ ...history.location })` → loop.
 * 3. Forgetting to unsubscribe / remove the popstate listener → leaks and
 *    double renders after remount.
 * 4. Intercepting Cmd/Ctrl-click → users can't open links in new tabs.
 * 5. Exact-match only (`pattern === pathname`) → /users/7 never matches.
 * 6. Calling navigate() during render → infinite loops; do it in handlers
 *    or effects (or render a <Navigate> component that navigates in an effect).
 * 7. Forgetting to drop forward entries on push after going back.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: no subscription (click About — nothing happens until you force a render)</h3>
        <NaiveRouterApp />
      </section>
      <section>
        <h3>Approach 2: useSyncExternalStore + context + matchPath</h3>
        <MiniRouterApp />
      </section>
    </div>
  );
}
