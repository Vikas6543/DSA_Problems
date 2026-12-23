/**
 * ==========================================================================
 * Performance | Q03: Splitting context for performance
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    An app has one SettingsContext holding { theme, user, notifications,
 *    setTheme, login, logout, addNotification }. The Profiler shows that
 *    changing the theme, receiving a notification, or even an unrelated parent
 *    re-render re-renders EVERY consumer — the avatar, the bell, the theme
 *    toggle. Diagnose and fix it.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: all consumers of a context re-render when
 *      the Provider's `value` changes by Object.is. Two separate problems:
 *        P1. value={{...}} is a new object on EVERY provider render, even when
 *            nothing inside changed (e.g. the provider's parent re-rendered).
 *        P2. One context mixes unrelated, differently-changing data, and
 *            stable functions with changing state, so a consumer that needs
 *            only `setTheme` re-renders when notifications arrive.
 *      memo() on consumers can't help: context bypasses memo.
 *    - Ask the interviewer: which values change often? Which components only
 *      call actions? Can we add a library (use-context-selector / Zustand)?
 *    - Expected output: P1 fixed with useMemo/useCallback; P2 fixed by
 *      splitting into contexts by change frequency, and a separate ACTIONS
 *      context whose value never changes.
 *    - Edge cases: setters from useState are already stable; functions that
 *      close over state (logout using `user`) must use functional updates to
 *      stay stable; providers order; default values.
 *    - Architecture version of this idea (cart/auth store):
 *      src/05-advanced-patterns/08-context-plus-reducer-global-state.jsx.
 */
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

export const meta = {
  title: 'Splitting context for performance',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

function useCommitCount() {
  const count = useRef(0);
  const el = useRef(null);
  useEffect(() => {
    count.current += 1;
    if (el.current) el.current.textContent = String(count.current);
  });
  return el;
}
const Count = ({ el }) => <small style={{ color: '#a33' }}> [commits: <span ref={el}>0</span>]</small>;

// ==========================================================================
// 2. APPROACH 1 — NAIVE: one big context with an inline value
// ==========================================================================
/*
 * Logic: one provider, one useState per field, value={{ ...everything }}.
 *
 * Dry run (consumers are memo'd and take no props):
 *   mount                 -> ThemeToggle 1, Avatar 1, Bell 1
 *   parent "Unrelated"    -> Provider re-renders -> NEW value object -> all 3 re-render (P1)
 *   click "Notify"        -> notifications changes -> all 3 re-render (P2)
 *   click "Toggle theme"  -> all 3 re-render, Avatar didn't need it
 *
 * Renders: every change = every consumer. O(consumers) per update.
 */
const BigContext = createContext(null);

export function NaiveSettingsProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const [user, setUser] = useState(null);
  const [notifications, setNotifications] = useState(0);
  return (
    <BigContext.Provider
      value={{
        theme,
        user,
        notifications,
        setTheme,
        login: (name) => setUser(name),
        logout: () => setUser(null),
        addNotification: () => setNotifications((n) => n + 1),
      }}
    >
      {children}
    </BigContext.Provider>
  );
}

const NaiveThemeToggle = memo(function NaiveThemeToggle() {
  const { setTheme } = useContext(BigContext); // only needs a setter
  const el = useCommitCount();
  return (
    <div>
      <button onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>Toggle theme</button>
      <Count el={el} />
    </div>
  );
});
const NaiveAvatar = memo(function NaiveAvatar() {
  const { user, theme, login, logout } = useContext(BigContext);
  const el = useCommitCount();
  return (
    <div>
      [{theme}] {user ?? 'Guest'}{' '}
      <button onClick={() => (user ? logout() : login('Asha'))}>{user ? 'Logout' : 'Login'}</button>
      <Count el={el} />
    </div>
  );
});
const NaiveBell = memo(function NaiveBell() {
  const { notifications, addNotification } = useContext(BigContext);
  const el = useCommitCount();
  return (
    <div>
      🔔 {notifications} <button onClick={addNotification}>Notify</button>
      <Count el={el} />
    </div>
  );
});

export function NaiveApp() {
  return (
    <>
      <NaiveThemeToggle />
      <NaiveAvatar />
      <NaiveBell />
    </>
  );
}

// ==========================================================================
// 3. APPROACH 2 — FIXED: split by change frequency + stable actions + memo'd value
// ==========================================================================
/*
 * Steps:
 *   1) ThemeContext   value = theme (a string: primitive, compared by value)
 *   2) UserContext    value = user
 *   3) NotificationsContext value = count
 *   4) ActionsContext value = useMemo(() => ({ setTheme, login, logout,
 *      addNotification }), []) — built from stable setters and functional
 *      updates, so it is created ONCE. Components that only act never re-render.
 *   If a context value must be an object (e.g. { user, permissions }), wrap it
 *   in useMemo with the right deps so P1 can't happen.
 *
 * Dry run:
 *   parent "Unrelated"  -> Provider re-renders, but every value is
 *                          Object.is-equal -> 0 consumer re-renders
 *   click "Notify"      -> only Bell (reads NotificationsContext)
 *   click "Toggle theme"-> only Avatar (reads ThemeContext); ThemeToggle reads
 *                          only ActionsContext -> stays at its count
 *   click "Login"       -> only Avatar
 *
 * Renders: an update touches only consumers of the context that changed.
 */
const ThemeContext = createContext('light');
const UserContext = createContext(null);
const NotificationsContext = createContext(0);
const ActionsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const [user, setUser] = useState(null);
  const [notifications, setNotifications] = useState(0);

  const login = useCallback((name) => setUser(name), []);
  const logout = useCallback(() => setUser(null), []);
  const addNotification = useCallback(() => setNotifications((n) => n + 1), []);
  const actions = useMemo(
    () => ({ setTheme, login, logout, addNotification }),
    [login, logout, addNotification] // all stable -> created once
  );

  return (
    <ActionsContext.Provider value={actions}>
      <ThemeContext.Provider value={theme}>
        <UserContext.Provider value={user}>
          <NotificationsContext.Provider value={notifications}>{children}</NotificationsContext.Provider>
        </UserContext.Provider>
      </ThemeContext.Provider>
    </ActionsContext.Provider>
  );
}

// Small hooks hide which context holds what (and are easy to refactor later).
export const useTheme = () => useContext(ThemeContext);
export const useUser = () => useContext(UserContext);
export const useNotifications = () => useContext(NotificationsContext);
export function useSettingsActions() {
  const a = useContext(ActionsContext);
  if (!a) throw new Error('useSettingsActions must be used inside <SettingsProvider>');
  return a;
}

const ThemeToggle = memo(function ThemeToggle() {
  const { setTheme } = useSettingsActions();
  const el = useCommitCount();
  return (
    <div>
      <button onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>Toggle theme</button>
      <Count el={el} />
    </div>
  );
});
const Avatar = memo(function Avatar() {
  const theme = useTheme();
  const user = useUser();
  const { login, logout } = useSettingsActions();
  const el = useCommitCount();
  return (
    <div>
      [{theme}] {user ?? 'Guest'}{' '}
      <button onClick={() => (user ? logout() : login('Asha'))}>{user ? 'Logout' : 'Login'}</button>
      <Count el={el} />
    </div>
  );
});
const Bell = memo(function Bell() {
  const notifications = useNotifications();
  const { addNotification } = useSettingsActions();
  const el = useCommitCount();
  return (
    <div>
      🔔 {notifications} <button onClick={addNotification}>Notify</button>
      <Count el={el} />
    </div>
  );
});

export function SplitApp() {
  return (
    <>
      <ThemeToggle />
      <Avatar />
      <Bell />
    </>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Only fix P1: value={useMemo(() => ({...all}), [theme, user, notifications])}.
 *    + Stops re-renders from unrelated parent renders. - Any field change still
 *    re-renders all consumers.
 *
 * B) Context carries a STORE, not state (how react-redux / Zustand work):
 *    put a stable store object in context; components subscribe with a
 *    selector via useSyncExternalStore and re-render only when THEIR slice
 *    changes. See src/07-state-management/03-build-a-mini-zustand-store.jsx.
 *    + Fine-grained, scales. - More code (or a dependency).
 *
 * C) use-context-selector (library): useContextSelector(Ctx, s => s.theme).
 *    + Minimal API change. - Extra dependency, relies on internals.
 *
 * D) Wrap the expensive part of a consumer: read context in a thin parent and
 *    pass only the needed primitive to a memo'd child.
 *    + Works with an existing big context. - Boilerplate per component.
 *
 * Note: React 19's use(Context) reads context conditionally but has the same
 * re-render behaviour. React Compiler does not fix context-driven re-renders.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, then mention B when the data
 * is large or changes often: "context is great for low-frequency values
 * (theme, locale, auth); for hot data I use a store with selectors."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why doesn't memo on Avatar stop the re-render?" -> memo checks props;
 *    context changes are delivered directly to consumers.
 * 2. "Why is `setTheme` safe to put in a [] memo?" -> useState setters have a
 *    stable identity guaranteed by React.
 * 3. "Your logout used `user` — how keep it stable?" -> Don't read state in
 *    the callback; use functional updates or useReducer's dispatch.
 * 4. "How many contexts is too many?" -> Split by change frequency and
 *    domain, not per field. Compose them in one AppProviders component.
 * 5. "How do you find this problem?" -> Profiler "Why did this render? Context
 *    changed" (see src/06-performance/01-identifying-unnecessary-rerenders.jsx).
 * 6. "Does the Provider's children re-render when its state changes?" -> Not
 *    when they're passed as `children` (created by the parent). Only context
 *    consumers are re-rendered.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. value={{ a, b }} inline — new object every render.
 * 2. useMemo(() => ({ user, login }), []) — missing `user` dep -> stale value.
 * 3. Putting fast-changing values (mouse position, input text) in a context
 *    shared by half the app.
 * 4. Splitting state but putting actions inside the state context, so action-
 *    only components still re-render.
 * 5. Rendering children inline inside the provider component
 *    (<Provider><Header/></Provider> written IN the provider) — then they
 *    re-render because their parent did, context split or not.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, open the gallery, click the buttons and watch the counters.
function Section({ title, Provider, App }) {
  const [unrelated, setUnrelated] = useState(0);
  return (
    <section>
      <h3>{title}</h3>
      <button onClick={() => setUnrelated((n) => n + 1)}>Unrelated parent re-render ({unrelated})</button>
      <Provider>
        <App />
      </Provider>
    </section>
  );
}

export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <Section title="Approach 1: one big context" Provider={NaiveSettingsProvider} App={NaiveApp} />
      <Section title="Approach 2: split contexts + stable actions" Provider={SettingsProvider} App={SplitApp} />
    </div>
  );
}
