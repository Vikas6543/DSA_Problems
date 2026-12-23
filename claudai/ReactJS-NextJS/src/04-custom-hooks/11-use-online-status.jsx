/**
 * ==========================================================================
 * Custom Hooks | Q11: useOnlineStatus — useEffect vs useSyncExternalStore
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write `useOnlineStatus()` that returns true/false and updates when the
 *    browser goes offline/online. Show a banner "You are offline" and disable
 *    a Save button while offline. Then write the same hook with
 *    useSyncExternalStore and explain why React recommends it.
 *
 *    Example:
 *      render 1: navigator.onLine = true -> "Online"
 *      DevTools > Network > Offline -> 'offline' event -> "You are offline"
 *      back online -> 'online' event -> "Online"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: navigator.onLine is a browser-owned value
 *      (an EXTERNAL STORE). The 'online'/'offline' window events tell you when
 *      it changes. Any external store = subscribe + read current value.
 *    - Ask the interviewer: SSR? Do we need "real" connectivity (navigator.onLine
 *      true only means "has a network interface", not "the internet works")?
 *    - Expected output: two versions of the hook + a demo with a Save button.
 *    - Solution path (effect version): useState(navigator.onLine) + listeners in
 *      useEffect + cleanup. (Store version): useSyncExternalStore(subscribe,
 *      () => navigator.onLine, () => true).
 *    - Edge cases: no `navigator` on the server, value changing between render
 *      and effect subscription, StrictMode, false positives (captive portals).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

export const meta = {
  title: 'useOnlineStatus — useEffect vs useSyncExternalStore',
  difficulty: 'Intermediate',
  importance: 'Less Common',
};

const readOnline = () => (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true);

// ==========================================================================
// 2. APPROACH 1 — NAIVE (read navigator.onLine during render only)
// ==========================================================================
/*
 * Logic: `const online = navigator.onLine` in the component body.
 *
 * What's wrong: React re-renders only on state/prop/context changes. Going
 * offline changes a BROWSER value, not React state -> nothing re-renders,
 * the UI shows the stale value until something else causes a render (the
 * demo's "force re-render" button proves it). Also crashes on the server
 * without a guard.
 *
 * Dry run:
 *   render 1: online=true
 *   go offline -> no render -> still shows "Online"
 *   click "force re-render" -> render 2 reads navigator.onLine -> "Offline"
 *
 * Renders: 0 on network change (that's the bug).
 */
export function NaiveStatus() {
  const [, force] = useState(0);
  const online = readOnline(); // just a read; nothing subscribes
  return (
    <div>
      <p>{online ? '🟢 Online' : '🔴 Offline'}</p>
      <button onClick={() => force((n) => n + 1)}>force re-render</button>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — useEffect + useState subscription
// ==========================================================================
/*
 * Logic:
 *   - Initial state from navigator.onLine (lazy, guarded).
 *   - Effect subscribes to 'online' and 'offline' on window; each handler
 *     sets state. Cleanup removes both (same references).
 *   - Re-sync once inside the effect: the value could have changed between
 *     the first render and the effect running.
 *
 * Dry run:
 *   render 1: online=true -> effect adds 2 listeners
 *   'offline' event -> setOnline(false) -> render 2
 *   'online'  event -> setOnline(true)  -> render 3
 *   unmount -> listeners removed
 *
 * StrictMode: subscribe -> unsubscribe -> subscribe. 2 listeners alive (one
 * per event type), as intended.
 *
 * Time: O(1) per event. Renders: 1 per network change.
 */
export function useOnlineStatusEffect() {
  const [online, setOnline] = useState(readOnline);
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    setOnline(readOnline()); // re-sync
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  return online;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (useSyncExternalStore — recommended)
// ==========================================================================
/*
 * A) useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot):
 *      subscribe(callback): add listeners that call `callback`, return an
 *                           unsubscribe function. Defined OUTSIDE the
 *                           component so its identity is stable (otherwise
 *                           React resubscribes every render).
 *      getSnapshot():       return navigator.onLine (a boolean -> stable).
 *      getServerSnapshot(): what to render on the server / during hydration
 *                           (true) -> no hydration mismatch handling needed.
 *    Why it's better than Approach 2:
 *      + No "value changed between render and subscribe" gap — React reads the
 *        snapshot synchronously and re-checks it.
 *      + No tearing in concurrent rendering: all components read the same
 *        value during one render.
 *      + Less code, explicit SSR value. This exact example is in the React docs.
 *    - Snapshot must be immutable/cached; returning a new object each call
 *      loops forever.
 *
 * B) Real connectivity check: ping a tiny endpoint (e.g. /health) on an
 *    interval or after 'online' fires; navigator.onLine === true can still
 *    mean "no internet" (captive portal, router up but ISP down).
 *
 * C) Libraries: react-use's useNetworkState, TanStack Query's onlineManager
 *    (pauses mutations while offline).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 2 if they ask "a hook with
 * useEffect", then say "in React 18+ I'd use useSyncExternalStore" and write
 * 3A — it's 10 lines and shows you know when an effect is the wrong tool.
 */
function subscribeOnline(callback) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

export function useOnlineStatus() {
  return useSyncExternalStore(subscribeOnline, readOnline, () => true);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why define subscribe outside the component?" -> A new function each
 *    render makes React unsubscribe/resubscribe every render.
 * 2. "Does navigator.onLine guarantee internet access?" -> No; false is
 *    reliable ("definitely offline"), true is not.
 * 3. "Where else would you use useSyncExternalStore?" -> matchMedia, a
 *    module-level store (mini Redux/Zustand), localStorage, history/URL.
 * 4. "How to simulate offline?" -> DevTools Network > Offline; in tests,
 *    redefine navigator.onLine and dispatch new Event('offline') in act().
 * 5. "What does the server render?" -> getServerSnapshot's value (true); the
 *    client then re-renders if the real value differs.
 * 6. "Queue failed saves while offline?" -> Store pending actions, flush on
 *    'online' (or TanStack Query paused mutations).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Reading navigator.onLine in render without subscribing (Approach 1).
 * 2. Forgetting removeEventListener -> leaks.
 * 3. Listening on `document` instead of `window` — the events fire on window.
 * 4. Inline subscribe function in useSyncExternalStore -> resubscribe each render.
 * 5. getSnapshot returning `{ online: navigator.onLine }` -> new object each
 *    time -> "getSnapshot should be cached" warning / infinite loop.
 * 6. Accessing navigator at module top level -> crashes during SSR.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, open this question in the gallery, then toggle
// DevTools > Network > Offline.
function SaveForm({ label, online }) {
  const [saved, setSaved] = useState(0);
  return (
    <div>
      {!online && <p role="status" style={{ background: '#fdd', padding: 4 }}>You are offline</p>}
      <p>{online ? '🟢 Online' : '🔴 Offline'}</p>
      <button disabled={!online} onClick={() => setSaved((n) => n + 1)} aria-label={`${label} save`}>
        {online ? 'Save' : 'Reconnecting…'}
      </button>
      <span> saved {saved}×</span>
    </div>
  );
}

function EffectPanel() {
  return <SaveForm label="effect" online={useOnlineStatusEffect()} />;
}
function StorePanel() {
  return <SaveForm label="store" online={useOnlineStatus()} />;
}

export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: read in render (no subscription)</h3>
        <NaiveStatus />
      </section>
      <section>
        <h3>Approach 2: useEffect + useState</h3>
        <EffectPanel />
      </section>
      <section>
        <h3>Approach 3A: useSyncExternalStore</h3>
        <StorePanel />
      </section>
    </div>
  );
}
