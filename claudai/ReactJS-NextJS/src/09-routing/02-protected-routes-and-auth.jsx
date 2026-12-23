/**
 * ==========================================================================
 * Routing | Q02: Protected routes — redirect to login and back after sign-in
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    An app has public pages (/, /login) and private pages (/account,
 *    /orders). If a signed-out user opens a private page:
 *      - they are redirected to /login (the private page never renders),
 *      - after signing in they land back on the page they originally wanted,
 *      - pressing Back after sign-in must NOT return to /login.
 *    Signing out from a private page sends you to /.
 *
 *    Example: signed out → open /orders → see /login → sign in → /orders.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it's a gate in the ROUTE TREE, plus
 *      "remember where they wanted to go". The auth state lives in context;
 *      the route guard reads it during render and redirects declaratively.
 *    - Ask the interviewer: where does the session come from (cookie, token,
 *      /me request)? Is there a loading state while we check it? Role-based
 *      access too? Is this also enforced on the server? (It must be: client
 *      guards are UX only, not security.)
 *    - Expected output: <RequireAuth> layout route + AuthProvider + Login page
 *      that reads `location.state.from`.
 *    - Solution path: AuthContext {user, signIn, signOut} → RequireAuth: if no
 *      user, <Navigate to="/login" replace state={{ from: location }} />, else
 *      <Outlet /> → Login: after signIn, navigate(from, { replace: true }).
 *    - Edge cases: session still loading (don't redirect yet), deep link with
 *      query string (keep search + hash, not just pathname), login page
 *      visited directly (from = "/"), already signed-in user on /login.
 */
import { createContext, startTransition, useContext, useEffect, useRef, useState } from 'react';
import {
  Link,
  MemoryRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router';

export const meta = {
  title: 'Protected routes — redirect to login and back after sign-in',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const box = { border: '1px solid #ccc', padding: 8, borderRadius: 6 };

// Fake auth API: never touches the network.
const fakeLogin = (name) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (name.trim() ? resolve({ name: name.trim() }) : reject(new Error('Name required'))), 300),
  );

// --- shared auth context (used by both approaches) --------------------------
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const value = {
    user,
    async signIn(name) {
      setUser(await fakeLogin(name));
    },
    signOut() {
      setUser(null);
    },
  };
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

function Location() {
  const { pathname, search } = useLocation();
  return <code>{pathname + search}</code>;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: check auth inside each page with useEffect
// ==========================================================================
/*
 * Logic: each private page does
 *     useEffect(() => { if (!user) navigate('/login') }, [user])
 *
 * What's wrong:
 *   - The private page RENDERS FIRST (effects run after paint) → private
 *     content flashes / private requests start. The demo counts these leaks.
 *   - navigate('/login') PUSHES an entry: after login, Back returns to the
 *     private page → redirect → you're stuck in a loop of Back presses.
 *   - It forgets where the user wanted to go: login always goes to "/".
 *   - The check is copy-pasted into every private page.
 *
 * Dry run (signed out, open /orders):
 *   render 1: OrdersPage renders "secret orders" (leak #1, StrictMode may
 *             double it) → paint → effect → navigate('/login')
 *   render 2: Login. Sign in → navigate('/') — not /orders.
 */
function NaiveOrders({ leaks }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  if (!user) leaks.current += 1; // counting how often private UI rendered while signed out
  useEffectRedirect(!user, () => navigate('/login'));
  return <p>Secret orders list for {user?.name ?? '???'}</p>;
}

// tiny helper: the usual "useEffect(() => { if (!user) navigate('/login') })"
function useEffectRedirect(shouldRedirect, go) {
  useEffect(() => {
    if (shouldRedirect) go();
  });
}

function NaiveLogin({ leaks }) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  return (
    <div>
      <p>Login page. Private page rendered while signed out: <b>{leaks.current}</b> time(s)</p>
      <button onClick={() => signIn('Ada').then(() => navigate('/'))}>Sign in as Ada</button>
    </div>
  );
}

export function NaiveAuthApp() {
  const leaks = useRef(0);
  return (
    <AuthProvider>
      <MemoryRouter initialEntries={['/', '/orders']} initialIndex={1}>
        <div style={box}>
          <p>URL: <Location /></p>
          <nav style={{ display: 'flex', gap: 8 }}>
            <Link to="/">Home</Link>
            <Link to="/orders">Orders (private)</Link>
          </nav>
          <Routes>
            <Route path="/" element={<p>Public home</p>} />
            <Route path="/login" element={<NaiveLogin leaks={leaks} />} />
            <Route path="/orders" element={<NaiveOrders leaks={leaks} />} />
          </Routes>
        </div>
      </MemoryRouter>
    </AuthProvider>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: <RequireAuth> layout route + Navigate replace + state.from
// ==========================================================================
/*
 * Why it's better:
 *   - The guard decides DURING RENDER. If signed out it returns <Navigate>,
 *     so the private element is never rendered (0 leaks, no private fetches).
 *   - `replace` swaps the private URL for /login in history, so Back after
 *     login doesn't bounce through the guard again.
 *   - `state={{ from: location }}` carries the whole target location
 *     (pathname + search + hash) to the login page in router state, not in
 *     the URL.
 *   - One guard wraps any number of private routes (it's a layout route).
 *
 * Code explanation:
 *   RequireAuth          if (!user) return <Navigate to="/login" replace state={{ from: location }} />
 *                        else return <Outlet /> → the matched private child.
 *   LoginPage            from = location.state?.from ?? { pathname: '/' }
 *                        after signIn → navigate(from, { replace: true }).
 *                        If already signed in → <Navigate to={from} replace />.
 *   Sign out             signOut() → the guard re-renders with user=null →
 *                        we navigate home explicitly first so the user isn't
 *                        sent to /login with "from=/account".
 *
 * Dry run (signed out, open /orders?status=open):
 *   render 1: RequireAuth → <Navigate> (Orders NOT rendered)
 *   render 2: /login, state.from = { pathname: '/orders', search: '?status=open' }
 *   click "Sign in" → 300ms → user set → navigate(from, replace)
 *   render 3: /orders?status=open — history: [/, /orders?status=open]
 *   Back → "/" (the login entry was replaced away)
 *
 * Renders: 1 redirect render, then the page. Private requests before login: 0.
 */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function LoginPage() {
  const { user, signIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const from = location.state?.from ?? { pathname: '/' };

  if (user) return <Navigate to={from} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setPending(true);
    setError('');
    try {
      await signIn(name);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <p>
        Please sign in to continue to <code>{from.pathname + (from.search ?? '')}</code>
      </p>
      <input aria-label="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
      <button disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function AccountPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <div>
      <p>Account of {user.name}</p>
      <button
        onClick={() => {
          // One transition for both updates, so the guard never renders
          // "signed out but still on /account" (which would redirect to /login).
          startTransition(() => {
            navigate('/', { replace: true });
            signOut();
          });
        }}
      >
        Sign out
      </button>
    </div>
  );
}

const OrdersPage = () => <p>Secret orders list (rendered only when signed in)</p>;

export function ProtectedApp({ initialEntries = ['/', '/orders?status=open'], initialIndex = 1 }) {
  return (
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries} initialIndex={initialIndex}>
        <ProtectedShell />
      </MemoryRouter>
    </AuthProvider>
  );
}

function ProtectedShell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <div style={box}>
      <p>
        URL: <Location /> · {user ? `signed in as ${user.name}` : 'signed out'}{' '}
        <button onClick={() => navigate(-1)}>Back</button>
      </p>
      <nav style={{ display: 'flex', gap: 8 }}>
        <Link to="/">Home</Link>
        <Link to="/account">Account (private)</Link>
        <Link to="/orders?status=open">Orders (private)</Link>
      </nav>
      <Routes>
        <Route path="/" element={<p>Public home</p>} />
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/account" element={<AccountPage />} />
          <Route path="/orders" element={<OrdersPage />} />
        </Route>
      </Routes>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Wrapper component per route: <Route path="/orders" element={<RequireAuth><Orders/></RequireAuth>} />
 *    + Explicit per route. - Repetitive; the layout-route version is cleaner.
 *
 * B) Data router loader redirect (createBrowserRouter):
 *      loader: async ({ request }) => {
 *        const user = await getUser();
 *        if (!user) {
 *          const from = new URL(request.url).pathname;
 *          throw redirect(`/login?from=${encodeURIComponent(from)}`);
 *        }
 *        return user;
 *      }
 *    + Runs BEFORE rendering and before child loaders fetch private data.
 *    - Needs the data router; `from` goes in the query string (survives refresh
 *      — but validate it to avoid open redirects to other domains).
 *
 * C) Next.js: check the session in middleware/proxy.ts or in the server
 *    layout and call redirect() — the guard runs on the server.
 *
 * D) Role-based: <RequireAuth roles={['admin']}> → signed in but wrong role →
 *    show 403 (don't send to login; they ARE logged in).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Then say "this is UX, the
 * API must still check the token", and mention loader redirects for data routers.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why `replace` on the redirect?" -> Otherwise history is
 *    [/orders, /login, /orders]; Back from /orders hits the guard or /login.
 * 2. "Session is loaded async (GET /me). What changes?" -> Add `status:
 *    'loading' | 'authed' | 'anon'`; RequireAuth renders a spinner while
 *    loading and redirects only when 'anon'. Otherwise a refresh always
 *    kicks a signed-in user to /login.
 * 3. "Is a protected route secure?" -> No. All JS ships to the client; the
 *    server must authorise every request. The guard is about UX.
 * 4. "state.from vs ?from= query param?" -> state is hidden and survives
 *    in-app navigation but is lost if the user refreshes /login; the query
 *    param survives refresh but must be validated (same-origin, starts with "/").
 * 5. "How would you test it?" -> Render with <MemoryRouter initialEntries={['/orders']}>,
 *    assert the login form, sign in, assert the orders page (see 10-testing).
 * 6. "Where do tokens live?" -> Prefer an httpOnly cookie set by the server;
 *    localStorage tokens are readable by any XSS.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Redirecting in useEffect (Approach 1): private UI flashes.
 * 2. Calling navigate() during render instead of returning <Navigate>:
 *      if (!user) navigate('/login');   // warning: navigate during render
 * 3. Forgetting `replace` → Back-button loops.
 * 4. Saving only pathname as `from` → the ?filters and #hash are lost.
 * 5. Redirecting while the session is still loading → signed-in users get
 *    bounced to /login on every refresh.
 * 6. Signing out while still on a private route without navigating → the
 *    guard sends the user to /login?from=/account, which is confusing.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: useEffect redirect inside the page (leaks, forgets "from")</h3>
        <NaiveAuthApp />
      </section>
      <section>
        <h3>Approach 2: RequireAuth layout route + Navigate replace + state.from</h3>
        <ProtectedApp />
      </section>
    </div>
  );
}
