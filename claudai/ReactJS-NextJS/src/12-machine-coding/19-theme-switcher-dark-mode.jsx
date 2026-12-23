/**
 * ==========================================================================
 * Machine Coding | Q19: Theme switcher (dark mode with context)
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Add a dark mode to an app:
 *      - A toggle (or select: Light / Dark / System) anywhere in the tree.
 *      - Any component can read the current theme (useTheme()).
 *      - The choice is saved and restored on reload (localStorage).
 *      - "System" follows the OS setting (prefers-color-scheme) and updates
 *        live when the OS switches.
 *
 *    Example: OS is dark, nothing saved → app is dark. User picks "Light" →
 *    app is light, reload → still light. User picks "System" → dark again.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: separate the user's PREFERENCE
 *      ('light' | 'dark' | 'system') from the RESOLVED theme ('light' |
 *      'dark'). Only the preference is stored; resolved is derived from
 *      preference + OS. This distinction is what interviewers look for.
 *    - Clarifying questions to ask:
 *        * Two states (toggle) or three (with System)?
 *        * Styling approach: CSS variables, class on <html>, or JS objects?
 *        * SSR (Next.js)? → flash of wrong theme; needs an inline script.
 *        * Persist per device (localStorage) or per account (API)?
 *    - Component tree:
 *        <ThemeProvider>              (preference state, persistence, OS listener)
 *          <Header> <ThemeSelect/> </Header>    ← uses useTheme()
 *          <Card/>                               ← reads CSS variables
 *    - State shape: preference: 'light' | 'dark' | 'system' (stored);
 *      systemDark: boolean (from matchMedia); resolved = derived
 *    - Suggested 60–90 min plan (usually a 30–45 min round):
 *        0–5    clarify
 *        5–15   context + provider + toggle
 *        15–25  CSS variables applied at the root
 *        25–35  localStorage persistence (lazy initializer)
 *        35–45  System option + matchMedia listener
 *        45+    SSR flash discussion, transitions, a11y (color-scheme)
 *    - Edge cases: localStorage throws (Safari private mode, disabled
 *      storage), invalid stored value, matchMedia missing (tests/old
 *      browsers), useTheme outside the provider, multiple tabs (storage event).
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

export const meta = {
  title: 'Theme switcher (dark mode with context)',
  difficulty: 'Beginner',
  importance: 'Moderately Asked',
};

const PALETTES = {
  light: { '--bg': '#ffffff', '--fg': '#1d1d1f', '--card': '#f2f2f5', '--accent': '#2457c5' },
  dark: { '--bg': '#121212', '--fg': '#e8e8e8', '--card': '#1f1f24', '--accent': '#8ab4ff' },
};

// Safe storage: never throws (private mode, disabled storage, SSR, tests).
const storage = {
  get(key) {
    try { return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null; } catch { return null; }
  },
  set(key, value) {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, value); } catch { /* ignore */ }
  },
};

const query = '(prefers-color-scheme: dark)';
const getMql = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: context with a boolean, persisted in an effect
// ==========================================================================
/*
 * Logic: provider holds `dark` (boolean). Lazy initializer reads localStorage
 * once. An effect writes it back on change. Consumers call useContext.
 *
 * Code explanation:
 *   useState(() => storage.get('simple-theme') === 'dark') → read ONCE, not
 *     on every render (that's the point of the function form).
 *   useEffect([dark]) → save.
 *   value={{ dark, toggle }} → a new object every render (fine here: the only
 *     time the provider re-renders is when dark changes).
 *
 * What's limited:
 *   - Ignores the OS preference: first visit is always light.
 *   - No "System" option; can't go back to following the OS once toggled.
 *   - Styles applied by passing colors around in JS.
 *
 * Dry run:
 *   mount: storage empty → dark=false → effect saves 'light'
 *   click toggle → dark=true → render (provider + consumers) → effect saves 'dark'
 *   reload → initializer reads 'dark' → dark=true on the FIRST render ✓
 *
 * Renders: 1 per toggle (provider + all consumers of the context).
 */
const SimpleThemeContext = createContext({ dark: false, toggle: () => {} });

export function SimpleThemeProvider({ children }) {
  const [dark, setDark] = useState(() => storage.get('simple-theme') === 'dark');
  useEffect(() => storage.set('simple-theme', dark ? 'dark' : 'light'), [dark]);
  return (
    <SimpleThemeContext.Provider value={{ dark, toggle: () => setDark((d) => !d) }}>
      {children}
    </SimpleThemeContext.Provider>
  );
}

function SimpleCard() {
  const { dark, toggle } = useContext(SimpleThemeContext);
  return (
    <div style={{ background: dark ? '#121212' : '#fff', color: dark ? '#eee' : '#111', padding: 12, border: '1px solid #888' }}>
      <p>Current: {dark ? 'dark' : 'light'}</p>
      <button onClick={toggle} aria-pressed={dark}>Toggle dark mode</button>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ROBUST: preference vs resolved, System, CSS variables
// ==========================================================================
/*
 * What changes and why:
 *   - preference ('light' | 'dark' | 'system') is stored; resolved is DERIVED:
 *        resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference
 *     No second state to keep in sync.
 *   - systemDark comes from matchMedia, with a 'change' listener (cleaned
 *     up) so the app flips live when the OS switches at sunset.
 *   - Stored value is validated (garbage in localStorage → 'system').
 *   - Theme is applied as CSS custom properties on a wrapper (in a real app:
 *     document.documentElement.dataset.theme = resolved in an effect). Child
 *     components just use var(--bg) — they DON'T need to re-render or even
 *     read the context to restyle.
 *   - `color-scheme` CSS property set too → native form controls and
 *     scrollbars turn dark.
 *   - Context value memoized → consumers re-render only when theme changes.
 *   - useTheme() throws outside the provider.
 *   - `storage` event → other tabs pick up the change.
 *
 * Dry run (OS dark, nothing stored):
 *   render 1: preference='system', systemDark=true → resolved='dark'
 *   select "Light" → preference='light' → resolved='light' → effect stores it
 *   OS switches to light → listener sets systemDark=false → render, but
 *     resolved stays 'light' (preference wins) ✓
 *   select "System" → resolved = systemDark ? … → 'light' (OS is now light)
 *
 * Renders: 1 per preference change or OS change.
 */
const ThemeContext = createContext(null);
const VALID = ['light', 'dark', 'system'];

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

export function resolveTheme(preference, systemDark) {
  return preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
}

export function ThemeProvider({ children, storageKey = 'theme-preference' }) {
  const [preference, setPreference] = useState(() => {
    const saved = storage.get(storageKey);
    return VALID.includes(saved) ? saved : 'system';
  });
  const [systemDark, setSystemDark] = useState(() => getMql()?.matches ?? false);

  // Follow OS changes live.
  useEffect(() => {
    const mql = getMql();
    if (!mql) return;
    const onChange = (e) => setSystemDark(e.matches);
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);

  // Persist + sync across tabs.
  useEffect(() => storage.set(storageKey, preference), [preference, storageKey]);
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === storageKey && VALID.includes(e.newValue)) setPreference(e.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [storageKey]);

  const resolved = resolveTheme(preference, systemDark);
  const value = useMemo(() => ({ preference, resolved, setPreference }), [preference, resolved]);

  return (
    <ThemeContext.Provider value={value}>
      <div
        data-theme={resolved}
        style={{
          ...PALETTES[resolved],
          colorScheme: resolved,
          background: 'var(--bg)',
          color: 'var(--fg)',
          padding: 12,
          borderRadius: 8,
          transition: 'background 200ms, color 200ms',
        }}
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

function ThemeSelect() {
  const { preference, resolved, setPreference } = useTheme();
  return (
    <fieldset style={{ border: '1px solid var(--accent)' }}>
      <legend>Theme (now: {resolved})</legend>
      {VALID.map((p) => (
        <label key={p} style={{ marginRight: 8 }}>
          <input type="radio" name="theme-pref" value={p} checked={preference === p} onChange={() => setPreference(p)} /> {p}
        </label>
      ))}
    </fieldset>
  );
}

// Doesn't use the context at all — restyles via CSS variables.
function ThemedCard() {
  return (
    <div style={{ background: 'var(--card)', padding: 12, marginTop: 8, borderRadius: 6 }}>
      <p style={{ margin: 0 }}>This card only uses <code style={{ color: 'var(--accent)' }}>var(--card)</code>.</p>
      <input aria-label="Sample input" placeholder="native controls follow color-scheme" />
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Pure CSS, no React state:
 *      :root { --bg: #fff } @media (prefers-color-scheme: dark) { :root { --bg: #121212 } }
 *    + Zero JS, no flash. - No user override (add [data-theme] selectors for that).
 *
 * B) Class/attribute on <html> (Tailwind `dark:` style): an effect sets
 *    document.documentElement.classList.toggle('dark', resolved === 'dark').
 *    Works with portals and the <body> background (our wrapper div doesn't).
 *
 * C) SSR (Next.js): the server doesn't know localStorage → wrong theme
 *    flashes. Fix: a tiny blocking inline <script> in <head> that reads
 *    localStorage + matchMedia and sets data-theme BEFORE paint; mark <html>
 *    suppressHydrationWarning. Or store the preference in a cookie so the
 *    server can render it. (Library: next-themes.)
 *
 * D) useSyncExternalStore for matchMedia: subscribe to 'change',
 *    getSnapshot = () => mql.matches. Tear-free and no effect+state pair.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (it's small). Mention B for
 * real apps and C if they say "Next.js" — the flash question is common.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why a lazy initializer for localStorage?" → useState(fn) runs fn once;
 *    useState(localStorage.getItem(...)) reads storage on EVERY render.
 * 2. "Why store 'system' instead of the resolved value?" → If you store
 *    'dark' you can never follow the OS again.
 * 3. "Context changes re-render all consumers — is that a problem?" → Theme
 *    changes are rare; and with CSS variables most components don't consume
 *    the context at all.
 * 4. "Flash of wrong theme in Next.js?" → See 3C (blocking script / cookie).
 * 5. "Sync across tabs?" → window 'storage' event fires in OTHER tabs.
 * 6. "Accessibility?" → Respect the OS by default, use radios/aria-pressed
 *    for state, check contrast in both palettes, set color-scheme.
 * 7. "Animate the switch?" → CSS transition on background/color; or the View
 *    Transitions API (document.startViewTransition) for a circular reveal.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Reading localStorage during render without a guard → crashes in SSR /
 *    private mode. Wrap in try/catch and typeof checks.
 * 2. Storing both `theme` and `isDark` in state → they drift apart. Derive.
 * 3. Forgetting to remove the matchMedia listener → leak; in StrictMode
 *    you'd add it twice.
 * 4. `mql.addListener` only (deprecated) or only `addEventListener` (old
 *    Safari lacks it) — feature-detect.
 * 5. Inline object value with a function: value={{ theme, setTheme: (t) => … }}
 *    re-creates every render → every consumer re-renders whenever the
 *    provider's parent renders. Memoize.
 * 6. Hard-coding colors in every component instead of CSS variables → each
 *    component must read the context and re-render to restyle.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery; change your OS theme while on "system".
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: boolean context</h3>
        <SimpleThemeProvider>
          <SimpleCard />
        </SimpleThemeProvider>
      </section>
      <section>
        <h3>Approach 2: preference + system + CSS vars</h3>
        <ThemeProvider>
          <ThemeSelect />
          <ThemedCard />
        </ThemeProvider>
      </section>
    </div>
  );
}
