/**
 * ==========================================================================
 * Hooks | Q07: useContext — theme & auth without prop drilling
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    An app has a theme (light/dark) and a logged-in user. Deeply nested
 *    components (Header → Toolbar → ThemeButton, UserBadge) need them.
 *    1) Show the prop-drilling version and its problems.
 *    2) Rewrite with Context: a Provider with a stable value, a sensible
 *       default value, and a custom hook `useAuth()` that throws a clear error
 *       when used outside its Provider.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: Context is dependency injection for the
 *      component tree. A component reads the value from the NEAREST Provider
 *      above it; if there is none, it gets the default passed to createContext.
 *    - Ask the interviewer: how often does the value change? (Context is fine
 *      for low-frequency data — theme, locale, auth — not for fast-changing
 *      state like a text input.) Do we need multiple themes in one subtree?
 *    - Expected output: middle components no longer mention theme/user props;
 *      a guard hook gives a helpful error.
 *    - Solution path: createContext(default) → Provider at the top holding
 *      state → useMemo the value object → custom hook wrapping useContext.
 *    - Edge cases: every consumer re-renders when the value changes (memo
 *      doesn't stop it); a new value object each render re-renders ALL
 *      consumers; consumer outside the Provider.
 */
import { createContext, memo, use, useCallback, useContext, useMemo, useRef, useState } from 'react';

export const meta = {
  title: 'useContext — theme & auth without prop drilling',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const palette = {
  light: { background: '#fff', color: '#222', border: '1px solid #ccc' },
  dark: { background: '#222', color: '#eee', border: '1px solid #555' },
};

function useRenderCount() {
  const r = useRef(0);
  r.current += 1;
  return r.current;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: prop drilling
// ==========================================================================
/*
 * Logic: the top component owns theme/user and passes them down through every
 * level, even components that don't use them (Header, Toolbar).
 *
 * What's wrong:
 *   - Middle components must accept and forward props they don't care about.
 *   - Adding a new piece of shared data means editing every level.
 *   - Renaming a prop is a multi-file change.
 *
 * Dry run: toggle theme → App state changes → Header, Toolbar, ThemeButton,
 * UserBadge all re-render (they're all in the prop chain). 4 component renders.
 *
 * Note: prop drilling 2–3 levels is FINE and explicit. It becomes a problem
 * with depth and many unrelated middle components.
 */
function DrillThemeButton({ theme, onToggle }) {
  return <button onClick={onToggle}>theme: {theme}</button>;
}
function DrillUserBadge({ user, theme }) {
  return <span style={{ ...palette[theme], padding: 4 }}>{user ? `Hi ${user.name}` : 'Guest'}</span>;
}
function DrillToolbar({ theme, onToggle, user }) {
  return (
    <div>
      <DrillThemeButton theme={theme} onToggle={onToggle} /> <DrillUserBadge user={user} theme={theme} />
    </div>
  );
}
function DrillHeader(props) {
  return <header style={{ ...palette[props.theme], padding: 8 }}><DrillToolbar {...props} /></header>;
}
export function PropDrillingApp() {
  const [theme, setTheme] = useState('light');
  const [user] = useState({ name: 'Asha' });
  return <DrillHeader theme={theme} user={user} onToggle={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))} />;
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: Context + Provider + guarded custom hooks
// ==========================================================================
/*
 * Code explanation:
 *   createContext('light')     → ThemeContext default = 'light'. Used only when
 *                                a component has NO ThemeProvider above it. Good
 *                                for theme (a sane fallback exists).
 *   createContext(null)        → AuthContext default = null, so useAuth() can
 *                                detect "no provider" and throw a clear error.
 *   useMemo(() => ({...}), [user, login, logout])
 *                              → the value object keeps the same identity until
 *                                something inside changes. Without it, every
 *                                AuthProvider re-render creates a new object and
 *                                ALL consumers re-render.
 *   useCallback for login/logout → stable functions inside the value.
 *   memo(Header)               → Header doesn't use context; memo + no props
 *                                means it never re-renders when theme changes,
 *                                but the consumers deep inside still DO (context
 *                                "tunnels" through memo).
 *
 * Dry run:
 *   render 1: ThemeProvider(theme=light) → Header (memo) → ThemeButton, UserBadge
 *   click theme → ThemeProvider state changes → value 'dark'
 *     → Header SKIPPED (memo, same props)
 *     → ThemeButton + UserBadge re-render (they read ThemeContext)
 *   click logout → only AuthContext consumers re-render.
 *
 * Renders per theme toggle: provider + consumers only (not the middle layers).
 */
const ThemeContext = createContext('light');
const ThemeToggleContext = createContext(() => {});
const AuthContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const toggle = useCallback(() => setTheme((t) => (t === 'light' ? 'dark' : 'light')), []);
  return (
    <ThemeContext value={theme}>
      <ThemeToggleContext value={toggle}>{children}</ThemeToggleContext>
    </ThemeContext>
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState({ name: 'Asha' });
  const login = useCallback((name) => setUser({ name }), []);
  const logout = useCallback(() => setUser(null), []);
  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (ctx === null) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

function ThemeButton() {
  const theme = useTheme();
  const toggle = useContext(ThemeToggleContext);
  const n = useRenderCount();
  return <button onClick={toggle}>theme: {theme} (renders {n})</button>;
}

function UserBadge() {
  const theme = useTheme();
  const { user, login, logout } = useAuth();
  const n = useRenderCount();
  return (
    <span style={{ ...palette[theme], padding: 4 }}>
      {user ? `Hi ${user.name}` : 'Guest'} (renders {n}){' '}
      {user ? <button onClick={logout}>logout</button> : <button onClick={() => login('Asha')}>login</button>}
    </span>
  );
}

function ThemedHeaderBox({ children }) {
  const theme = useTheme();
  return <header style={{ ...palette[theme], padding: 8 }}>{children}</header>;
}

const Header = memo(function Header() {
  const n = useRenderCount();
  return (
    <ThemedHeaderBox>
      <small>Header renders: {n}</small>
      <div>
        <ThemeButton /> <UserBadge />
      </div>
    </ThemedHeaderBox>
  );
});

export function ContextApp() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Header />
      </AuthProvider>
    </ThemeProvider>
  );
}

// Shows what happens with no Provider: theme falls back to its default,
// useAuth throws our clear error (caught here so the demo doesn't crash).
function NoProviderProbe() {
  const theme = useTheme();
  let authMsg;
  try {
    useAuth(); // still called on every render, in the same order — just wrapped in try
    authMsg = 'found provider';
  } catch (e) {
    authMsg = e.message;
  }
  return (
    <p>
      Default theme without Provider: <b>{theme}</b>. useAuth(): <code>{authMsg}</code>
    </p>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Split contexts (state vs actions), as done with ThemeContext and
 *    ThemeToggleContext: components that only toggle don't re-render when the
 *    value changes (well, here ThemeButton reads both, but a toggle-only
 *    component would not).
 *
 * B) React 19 `use(Context)`: like useContext but can be called inside if/loops
 *    (it's not bound by "top level only"). `<Context value>` replaces
 *    `<Context.Provider value>` in React 19.
 *      function Badge({ show }) { if (!show) return null; const t = use(ThemeContext); ... }
 *
 * C) Component composition (pass `children` / slots) — often removes drilling
 *    without context: <Layout header={<UserBadge user={user} />} />.
 *
 * D) External store (Zustand, Redux, useSyncExternalStore) with selectors —
 *    consumers subscribe to SLICES and re-render only when their slice
 *    changes. Better for frequently-changing or large shared state.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 with the guarded hook and
 * memoized value. Then mention: context isn't a state manager (it's
 * transport), all consumers re-render on change, so split contexts or use a
 * store with selectors for hot data.
 */
function ConditionalThemeLabel({ show }) {
  if (!show) return null;
  const theme = use(ThemeContext); // allowed after an early return — `use` is not a classic hook
  return <small>use(ThemeContext) → {theme}</small>;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "When is the default value used?" → Only when no matching Provider is
 *    above the component. NOT when the Provider passes `undefined`.
 * 2. "Does React.memo stop context re-renders?" → No. A consumer re-renders
 *    whenever the nearest Provider's value changes (Object.is comparison).
 * 3. "How do you avoid re-rendering all consumers?" → Memoize the value,
 *    split contexts by update frequency, or use a store with selectors.
 * 4. "Can you nest the same Provider?" → Yes; the nearest wins. Useful for a
 *    dark sidebar inside a light page.
 * 5. "Context vs Redux?" → Context passes a value down; Redux is a store with
 *    subscriptions, selectors, middleware, devtools. Context + useReducer is
 *    a mini-Redux without selective subscriptions.
 * 6. "Why the custom hook with a throw?" → Fails fast with a clear message
 *    instead of `Cannot read properties of null (reading 'user')` deep inside.
 * 7. "Context in Server Components?" → Not available; Providers must be
 *    Client Components ('use client'), but they can wrap server children.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. New value object every render:
 *      <AuthContext value={{ user, logout }}>   // all consumers re-render
 * 2. One giant AppContext for everything — any change re-renders everyone.
 * 3. Using context for fast-changing values (mouse position, input text).
 * 4. Forgetting the Provider and silently getting the default value.
 * 5. Expecting memo to block context updates.
 * 6. Creating the context INSIDE a component (new context each render).
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: prop drilling</h3>
        <p>Header and Toolbar must forward theme/user/onToggle.</p>
        <PropDrillingApp />
      </section>
      <section>
        <h3>Approach 2: Context + guarded hooks</h3>
        <p>Toggle theme: "Header renders" stays at 1 (memo), consumers update.</p>
        <ContextApp />
        <NoProviderProbe />
        <ThemeProvider>
          <ConditionalThemeLabel show />
        </ThemeProvider>
      </section>
    </div>
  );
}
