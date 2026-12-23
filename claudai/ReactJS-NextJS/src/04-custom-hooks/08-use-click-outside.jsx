/**
 * ==========================================================================
 * Custom Hooks | Q08: useClickOutside — close a dropdown on outside click / Escape
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a dropdown menu that opens on button click and closes when:
 *      - the user clicks/taps anywhere OUTSIDE the menu, or
 *      - the user presses Escape.
 *    Extract the logic into `useClickOutside(ref, handler)` so any popover,
 *    modal or menu can reuse it.
 *
 *    Example:
 *      click "Menu"        -> open
 *      click inside menu   -> stays open
 *      click page body     -> closes
 *      open + press Escape -> closes, focus returns to the button
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: listen on the DOCUMENT, and ask "was the
 *      event target inside my element?" -> `ref.current.contains(e.target)`.
 *      Event bubbling/delegation basics are in claudai/12-dom-and-browser.
 *    - Ask the interviewer: touch devices? Should the toggle button count as
 *      inside? Multiple nested popovers? Portals?
 *    - Expected output: a reusable hook + accessible dropdown demo.
 *    - Solution path: useEffect adds `mousedown`/`touchstart` listeners on
 *      document; handler checks contains(); cleanup removes them. Keep the
 *      latest handler in a ref so the effect doesn't resubscribe every render.
 *    - Edge cases: the toggle button (click outside closes, then the button's
 *      click re-opens!), ref not yet attached (null), portals (DOM tree ≠ React
 *      tree), iframes (clicks inside don't reach your document).
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export const meta = {
  title: 'useClickOutside — close a dropdown on outside click / Escape',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const menuStyle = { position: 'absolute', top: '100%', left: 0, background: '#fff', border: '1px solid #ccc', padding: 8, zIndex: 1, listStyle: 'none', margin: 0 };

// ==========================================================================
// 2. APPROACH 1 — NAIVE (document 'click', handler in deps, no Escape)
// ==========================================================================
/*
 * Logic: document.addEventListener('click', ...) and close if target is not
 * inside the menu.
 *
 * What's wrong:
 *   1. 'click' fires AFTER mouseup. If the user presses the mouse inside the
 *      menu (e.g. starts selecting text) and releases outside, it closes.
 *   2. Effect depends on an inline handler -> re-subscribes on every render.
 *   3. The listener is added while the click that OPENED the menu may still
 *      be bubbling (React 17+ attaches at the root, so usually fine — but in
 *      some setups the opening click immediately closes it).
 *   4. No Escape key -> not keyboard accessible.
 *   5. Only checks the menu: the toggle button is "outside", so clicking it
 *      closes (document) then re-opens (button) -> appears stuck open.
 *      Here we exclude the wrapper to avoid that; the deeper bugs remain.
 *
 * Dry run: click "Menu" -> open; press mouse in menu, drag out, release ->
 *   'click' target is outside -> closes unexpectedly.
 */
export function NaiveDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }); // no deps: re-subscribes every render
  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button onClick={() => setOpen((o) => !o)}>Menu (naive)</button>
      {open && (
        <ul style={menuStyle}>
          <li>Profile</li>
          <li>Settings</li>
        </ul>
      )}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — useClickOutside (mousedown/touchstart + latest handler ref)
// ==========================================================================
/*
 * Logic:
 *   - Listen to `mousedown` and `touchstart` (pointerdown also works): they fire
 *     when the interaction STARTS, which matches user intent ("I pressed
 *     outside") and avoids the drag-select bug.
 *   - `refs` can be one ref or an array (menu + its toggle button / a portal).
 *   - Keep the latest handler in a ref -> the effect subscribes once (or when
 *     `enabled` changes), not every render.
 *   - `enabled` lets you attach listeners only while the menu is open.
 *
 * Code explanation:
 *   handlerRef.current = handler (in an effect) -> always calls fresh code.
 *   isInside = refs.some(r => r.current?.contains(e.target))
 *              -> ?. handles a ref not yet attached (null).
 *   cleanup removes both listeners with the same function references.
 *
 * Escape: a separate keydown listener in the dropdown, which also returns
 * focus to the button (a11y: focus shouldn't be lost into <body>).
 *
 * Dry run:
 *   render 1: open=false, enabled=false -> no listeners
 *   click Menu -> render 2: open=true -> effect adds mousedown/touchstart
 *   mousedown inside menu -> contains=true -> ignored
 *   mousedown on body -> handler -> setOpen(false) -> render 3 -> cleanup removes listeners
 *
 * Time: O(depth of DOM) per contains() check. Renders: 1 per open/close.
 */
export function useClickOutside(refs, handler, enabled = true) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const list = Array.isArray(refs) ? refs : [refs];
    function onPointerDown(e) {
      const inside = list.some((r) => r.current && r.current.contains(e.target));
      if (!inside) handlerRef.current(e);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
    // refs are stable objects from useRef; pass them as a stable array or single ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}

export function Dropdown({ usePortal = false }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  // Button counts as "inside" so its own onClick can toggle without a fight.
  useClickOutside([buttonRef, menuRef], () => setOpen(false), open);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const menu = (
    <ul ref={menuRef} role="menu" style={usePortal ? { ...menuStyle, position: 'fixed', top: 20, left: 20 } : menuStyle}>
      <li role="menuitem"><button onClick={() => setOpen(false)}>Profile</button></li>
      <li role="menuitem"><button onClick={() => setOpen(false)}>Settings</button></li>
    </ul>
  );

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button ref={buttonRef} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Menu {usePortal ? '(portal)' : ''}
      </button>
      {open && (usePortal && typeof document !== 'undefined' ? createPortal(menu, document.body) : menu)}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) PORTALS CAVEAT: a menu rendered with createPortal lives in document.body,
 *    so wrapperRef.contains(menuNode) is FALSE even though React considers it
 *    a child (React synthetic events bubble through the React tree, native
 *    DOM events don't). Fix: pass the portal's own ref too (as above, refs
 *    array), or use React's onMouseDown on the portal content with a
 *    "clicked inside" flag (React events DO bubble through portals).
 *
 * B) Full-screen invisible backdrop behind the menu that closes on click.
 *    + Dead simple, no document listeners, blocks clicks on the page.
 *    - Swallows the first outside click (the user must click twice to hit a
 *      button behind it); stacking/z-index issues.
 *
 * C) onBlur/focusout on the wrapper: close when focus leaves
 *    (`!e.currentTarget.contains(e.relatedTarget)`).
 *    + Handles keyboard Tab-out too.
 *    - Clicking non-focusable areas doesn't always move focus (Safari).
 *
 * D) Native <dialog> / Popover API (`popover` attribute): browser provides
 *    light-dismiss (outside click + Escape) for free.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say "mousedown, not click",
 * "contains()", "cleanup", "latest-handler ref", "Escape + focus return",
 * and mention the portal caveat — that's usually the follow-up.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why mousedown instead of click?" -> Intent is decided on press; click
 *    fires after release, so press-inside/release-outside closes wrongly, and
 *    mousedown closes before focus moves to the outside element.
 * 2. "Clicking the toggle button closes and immediately re-opens. Why?"
 *    -> Document handler closes it, then the button's onClick toggles it
 *       open. Treat the button as inside.
 * 3. "The menu is in a portal — clicks inside close it." -> DOM contains() is
 *    false across portals; pass the portal's ref (see 3A).
 * 4. "Why store the handler in a ref?" -> So the effect doesn't re-subscribe
 *    on every render when the parent passes an inline function.
 * 5. "Nested popovers?" -> Each registers its own listener; a child inside a
 *    portal must be counted as inside its parent (pass refs up / a context
 *    of registered nodes).
 * 6. "Accessibility?" -> aria-expanded, aria-haspopup, Escape closes and
 *    restores focus, arrow-key navigation for role=menu.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Listening to 'click' -> drag-out bug, and closes after focus moved.
 * 2. Not excluding the toggle button -> can't close via the button.
 * 3. `ref.current.contains` without a null check -> crash when unmounted.
 * 4. Forgetting cleanup -> every open adds another document listener.
 * 5. e.stopPropagation() inside the menu to "prevent" closing -> breaks every
 *    other outside-click handler on the page (analytics, other menus).
 * 6. Ignoring portals and iframes.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24, minHeight: 160 }}>
      <section>
        <h3>Approach 1: naive 'click'</h3>
        <NaiveDropdown />
        <p>Press inside the open menu, drag outside, release: it closes. Escape does nothing.</p>
      </section>
      <section>
        <h3>Approach 2: useClickOutside</h3>
        <Dropdown />
        <p>mousedown outside or Escape closes; focus returns to the button.</p>
      </section>
      <section>
        <h3>Approach 2 + portal ref</h3>
        <Dropdown usePortal />
        <p>Menu lives in document.body but still counts as inside.</p>
      </section>
    </div>
  );
}
