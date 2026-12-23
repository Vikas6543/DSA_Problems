/**
 * ==========================================================================
 * Machine Coding | Q16: Toast notifications (context + useToast, portal)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a toast system any component can use:
 *        const toast = useToast();
 *        toast.success('Saved!');  toast.error('Failed', { duration: 0 });
 *    - Toasts stack in a corner (newest on top), max 3 visible.
 *    - Each auto-dismisses after `duration` ms (default 3000; 0 = sticky).
 *    - Hovering a toast pauses its timer; there is a close (×) button.
 *    - Rendered through a portal so parent overflow/z-index can't clip them.
 *
 *    Example: click "Save" 4 times quickly → 3 toasts visible, the oldest is
 *    dropped. After 3 s each one disappears in order.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this tests the "provider + hook" API
 *      design, timers in effects (cleanup!), and portals. The caller should
 *      not render anything — it just calls a function.
 *    - Clarifying questions to ask:
 *        * Positions (top-right only, or configurable)? Max visible?
 *        * Pause on hover? On window blur?
 *        * Action button inside a toast ("Undo")?
 *        * Dedupe identical messages?
 *        * Must it work outside React (e.g. in an axios interceptor)?
 *    - Component tree:
 *        <ToastProvider>
 *          {children}                    ← any of them may call useToast()
 *          createPortal(<ToastViewport>
 *              <Toast /> × toasts        ← each owns its own timer
 *          </ToastViewport>, document.body)
 *    - State shape: toasts: [{ id, type, message, duration }] (in provider)
 *      API in context: { show, success, error, info, dismiss } — STABLE
 *      (useMemo/useCallback), so consumers don't re-render on every toast.
 *    - Suggested 60–90 min plan:
 *        0–10   clarify; write the useToast() API you want first
 *        10–30  provider with toasts array + add/remove, render list
 *        30–45  auto-dismiss timer per toast with cleanup
 *        45–60  portal, stacking, max visible, close button
 *        60–75  pause on hover (remaining time), types/colors
 *        75–90  a11y: role=status vs alert, aria-live; split contexts
 *    - Edge cases: provider unmounts with timers pending (cleanup), useToast
 *      used outside the provider (throw a clear error), SSR (no document →
 *      don't portal), duration 0 (sticky), very long messages.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

export const meta = {
  title: 'Toast notifications (context + useToast, portal)',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

const COLORS = { success: '#1b7f3b', error: '#b3261e', info: '#2457c5' };
let seq = 0;
const uid = () => `t${++seq}`;

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: local state + setTimeout in the add function
// ==========================================================================
/*
 * Logic: one component keeps `toasts` in state. addToast pushes a toast and
 * immediately schedules `setTimeout(remove, 3000)`. Rendered inline (no
 * portal), no context — whoever owns the state shows the toasts.
 *
 * Code explanation:
 *   add(msg) → setToasts(t => [...t, {id, msg}]); setTimeout(() => remove(id), 3000)
 *   remove   → functional update, so the timeout's stale closure is harmless.
 *
 * What's limited:
 *   - Only this component can toast. Deep children would need prop drilling.
 *   - Timers are never cleared: if the component unmounts, they still fire
 *     (setState on an unmounted component — a no-op in React 18+, but a leak).
 *   - No pause on hover, no max, no portal (a parent with overflow:hidden
 *     clips it).
 *
 * Dry run:
 *   click → toasts=[A] (render) → +3000ms → toasts=[] (render)
 *   click, click at t=0 and t=1s → [A] → [A,B] → t=3s [B] → t=4s []
 *
 * Renders: 2 per toast (add + remove).
 */
export function SimpleToasts() {
  const [toasts, setToasts] = useState([]);
  const remove = (id) => setToasts((t) => t.filter((x) => x.id !== id));
  const add = (message) => {
    const id = uid();
    setToasts((t) => [...t, { id, message }]);
    setTimeout(() => remove(id), 3000); // ⚠ never cleared
  };
  return (
    <div>
      <button onClick={() => add(`Saved at ${new Date().toLocaleTimeString()}`)}>Show toast</button>
      <div style={{ marginTop: 8 }}>
        {toasts.map((t) => (
          <div key={t.id} role="status" style={{ background: '#333', color: '#fff', padding: 6, marginBottom: 4, borderRadius: 4 }}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ROBUST: provider + stable useToast(), per-toast timer, portal
// ==========================================================================
/*
 * What changes and why:
 *   - ToastProvider owns the list. The API object { show, success, error,
 *     info, dismiss } is created with useCallback + useMemo and has NO
 *     dependency on `toasts` (uses functional setState) → it never changes,
 *     so components calling useToast() do not re-render when toasts change.
 *     (Only the viewport, which reads `toasts`, re-renders.)
 *   - Each <Toast> owns its timer in a useEffect with cleanup. Unmount
 *     (dismiss or provider unmount) clears it — no leaks. StrictMode mounts,
 *     cleans up, and re-mounts: the cleanup cancels the first timer, so we
 *     still get exactly one dismiss.
 *   - Pause on hover: store `remaining` in a ref; on mouseenter clear the
 *     timer and subtract elapsed time; on mouseleave restart with remaining.
 *   - max: `[toast, ...prev].slice(0, max)` → newest first, oldest dropped.
 *   - Portal to document.body (guarded for SSR/tests without document).
 *   - a11y: errors use role="alert" (assertive), others role="status"
 *     (polite). The close button has an aria-label.
 *   - useToast() outside a provider throws a helpful error.
 *
 * Dry run (hover):
 *   t=0 toast added, duration 3000 → timer set (start=0, remaining=3000)
 *   t=1000 mouseenter → clearTimeout, remaining = 3000 - 1000 = 2000
 *   t=5000 mouseleave → timer set for 2000 → t=7000 dismiss → removed
 *
 * Renders: provider 2 per toast (add, remove). Consumers: 0.
 */
const ToastContext = createContext(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

function Toast({ toast, onDismiss }) {
  const timer = useRef(null);
  const remaining = useRef(toast.duration);
  const startedAt = useRef(0);

  const start = useCallback(() => {
    if (!toast.duration || timer.current) return; // 0 → sticky; already running → no-op
    startedAt.current = Date.now();
    timer.current = setTimeout(() => onDismiss(toast.id), remaining.current);
  }, [toast.id, toast.duration, onDismiss]);

  // Guarded so hover + focus together don't subtract the elapsed time twice.
  const pause = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    remaining.current -= Date.now() - startedAt.current;
  };

  useEffect(() => {
    start();
    return () => {
      clearTimeout(timer.current);
      timer.current = null; // StrictMode re-runs start() after this cleanup
    };
  }, [start]);

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      onMouseEnter={pause}
      onMouseLeave={start}
      onFocus={pause}
      onBlur={start}
      style={{
        display: 'flex', gap: 8, alignItems: 'center', minWidth: 220, maxWidth: 320,
        padding: '8px 12px', borderRadius: 6, color: '#fff', background: COLORS[toast.type],
        boxShadow: '0 2px 8px rgba(0,0,0,.25)',
      }}
    >
      <span style={{ flex: 1 }}>{toast.message}</span>
      <button onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification" style={{ background: 'none', border: 0, color: '#fff', cursor: 'pointer' }}>
        ×
      </button>
    </div>
  );
}

export function ToastProvider({ children, max = 3, defaultDuration = 3000, portal = true }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const show = useCallback(
    (message, { type = 'info', duration = defaultDuration } = {}) => {
      const id = uid();
      setToasts((prev) => [{ id, type, message, duration }, ...prev].slice(0, max));
      return id; // caller can dismiss(id) later (e.g. "Uploading…" → done)
    },
    [max, defaultDuration],
  );

  const api = useMemo(
    () => ({
      show,
      dismiss,
      success: (m, o) => show(m, { ...o, type: 'success' }),
      error: (m, o) => show(m, { ...o, type: 'error' }),
      info: (m, o) => show(m, { ...o, type: 'info' }),
    }),
    [show, dismiss],
  );

  const viewport = (
    <div aria-label="Notifications" style={{ position: 'fixed', top: 16, right: 16, display: 'flex', flexDirection: 'column', gap: 8, zIndex: 1000 }}>
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} onDismiss={dismiss} />
      ))}
    </div>
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {portal && typeof document !== 'undefined' ? createPortal(viewport, document.body) : viewport}
    </ToastContext.Provider>
  );
}

// A consumer deep in the tree. Note: it does not re-render when toasts change.
function SaveButtons() {
  const toast = useToast();
  const renders = useRef(0);
  renders.current += 1;
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      <button onClick={() => toast.success('Profile saved')}>Success</button>
      <button onClick={() => toast.error('Payment failed — hover me', { duration: 6000 })}>Error</button>
      <button onClick={() => toast.info('Sticky: close me', { duration: 0 })}>Sticky</button>
      <small>consumer renders: {renders.current}</small>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) External store (module-level) + useSyncExternalStore: `toast()` is a
 *    plain function you can import anywhere — even outside React (axios
 *    interceptors, Redux middleware). The <Toaster/> subscribes. This is how
 *    react-hot-toast / sonner work.
 *    + No provider needed for callers. - Global singleton (harder to test,
 *    one instance per app).
 *
 * B) Two contexts: one for the API (stable) and one for the list. Same
 *    effect as our "API doesn't depend on toasts" trick, but explicit.
 *
 * C) useReducer in the provider: ADD / DISMISS / PAUSE actions. Nice when
 *    you add "update toast" (loading → success) or dedupe logic.
 *
 * D) CSS animations: keep a `leaving` flag, play the exit animation, remove
 *    on `animationend`. Interviewers like hearing it; not essential.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. If asked "call toast() from a
 * non-React file", explain A with useSyncExternalStore.
 */
const store = {
  toasts: [],
  listeners: new Set(),
  emit() { this.listeners.forEach((l) => l()); },
};
export function toast(message) {
  const id = uid();
  store.toasts = [...store.toasts, { id, message }];
  store.emit();
  setTimeout(() => { store.toasts = store.toasts.filter((t) => t.id !== id); store.emit(); }, 2500);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why a portal?" → Escape parent overflow:hidden / transform / z-index
 *    stacking contexts. Events still bubble through the REACT tree, and
 *    context still works, because the portal is a React child.
 * 2. "Why does every consumer re-render when a toast is added?" → The
 *    context value changed. Make the API stable (our approach) or split
 *    contexts.
 * 3. "Update a toast: 'Uploading…' → 'Done'." → show returns id; add
 *    update(id, patch) that maps over the list.
 * 4. "Pause all timers when the tab is hidden." → visibilitychange listener
 *    in the provider; broadcast paused state via context.
 * 5. "role=alert vs role=status?" → alert = assertive, interrupts the screen
 *    reader (errors). status = polite, waits.
 * 6. "Dedupe the same message clicked 5 times." → Key by message; if exists,
 *    reset its timer / bump a count badge.
 * 7. "How do you test auto-dismiss?" → vi.useFakeTimers(), advance 3000ms
 *    inside act(), assert it's gone.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Timer without cleanup → leaks; double toasts removed in StrictMode bugs.
 * 2. Removing by index: `toasts.splice(i, 1)` from a timer — the index is
 *    stale after other toasts were removed. Remove by id.
 * 3. Using `toasts` from closure inside setTimeout:
 *      setTimeout(() => setToasts(toasts.filter(...)), 3000); // stale list!
 *    Use the functional form setToasts(t => t.filter(...)).
 * 4. Context value `{ toasts, add }` created inline → every consumer
 *    re-renders on every toast.
 * 5. key={index} → when the top toast is removed, timers/hover state jump
 *    to the wrong toast.
 * 6. createPortal at module level or during SSR → `document is not defined`.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery (toasts appear top-right).
const subscribe = (l) => {
  store.listeners.add(l);
  return () => store.listeners.delete(l);
};
const getSnapshot = () => store.toasts; // same array until emit() → no extra renders

function StoreToaster() {
  const list = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return list.map((t) => (
    <div key={t.id} role="status" style={{ background: '#555', color: '#fff', padding: 6, marginTop: 4, borderRadius: 4 }}>{t.message}</div>
  ));
}

export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: local state, inline</h3>
        <SimpleToasts />
      </section>
      <section>
        <h3>Approach 2: provider + useToast + portal</h3>
        <ToastProvider>
          <SaveButtons />
        </ToastProvider>
      </section>
      <section>
        <h3>Approach 3A: global toast() store</h3>
        <button onClick={() => toast('Called from a plain function')}>toast()</button>
        <StoreToaster />
      </section>
    </div>
  );
}
