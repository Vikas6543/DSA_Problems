/**
 * ==========================================================================
 * Machine Coding | Q05: Modal Dialog (portal, Escape, focus trap, scroll lock)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a reusable <Modal open onClose title>children</Modal>.
 *      - Renders above everything (portal to document.body) with a dark overlay.
 *      - Closes on Escape, on overlay click, and on a close button.
 *      - While open: Tab/Shift+Tab stay inside the modal (focus trap),
 *        the page behind does not scroll (scroll lock).
 *      - On open, focus moves into the modal; on close, focus returns to the
 *        element that opened it.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the open/close state is trivial. The
 *      grading is on the SIDE EFFECTS a modal needs and on cleaning them up:
 *      keydown listener, body overflow, focus save/restore. Every effect that
 *      changes something global must undo it in its cleanup.
 *    - Requirement clarification questions to ask:
 *        * Who owns `open` — the parent (controlled) or the modal? (Parent.)
 *        * Should overlay click close it? (Not for "unsaved changes" forms.)
 *        * Nested modals (confirm inside a modal)?
 *        * Animation on enter/exit? SSR (no document on the server)?
 *    - Component tree:
 *        App (open state, trigger button)
 *        └── Modal  --createPortal--> document.body
 *            └── overlay div (click -> close)
 *                └── div role="dialog" aria-modal aria-labelledby
 *                    ├── h2 title, close button
 *                    └── children
 *    - State shape: `open: boolean` in the PARENT. The modal only keeps refs:
 *        dialogRef (DOM), previouslyFocused (element to restore).
 *    - Suggested 60–90 min plan:
 *        0–10  clarify, API: <Modal open onClose title>
 *        10–25 portal + overlay + close button
 *        25–40 Escape + overlay click (ignore clicks inside the dialog)
 *        40–60 focus: move in on open, trap Tab, restore on close
 *        60–75 scroll lock (with scrollbar-width compensation), aria
 *        75–90 follow-ups: <dialog>, nested modals, animation
 *    - Edge cases: no focusable children (focus the dialog itself,
 *      tabIndex=-1), opener removed from the DOM before close, mousedown
 *      inside + mouseup on overlay (text selection drag must NOT close),
 *      two modals open (only the top one handles Escape), StrictMode running
 *      effects twice (cleanup must be correct).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export const meta = {
  title: 'Modal Dialog (portal, Escape, focus trap, scroll lock)',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const overlayStyle = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.45)',
  display: 'grid',
  placeItems: 'center',
  zIndex: 1000,
};
const boxStyle = { background: '#fff', color: '#111', padding: 20, borderRadius: 8, minWidth: 280, maxWidth: '90vw' };

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (under time pressure)
// ==========================================================================
/*
 * Logic: if open, render an overlay + box in place (no portal). Overlay
 * onClick closes; the box stops propagation so clicks inside don't close.
 *
 * Limits:
 *   - Rendered inside the parent: a parent with `overflow: hidden` or a
 *     `transform` / low z-index stacking context can clip or hide it.
 *   - No Escape, no focus management: Tab walks into the page behind,
 *     screen readers don't know it's a dialog.
 *   - Page behind still scrolls.
 *   - stopPropagation can break other listeners (analytics, outside-click).
 *
 * Dry run: open=false -> click "Open" -> open=true (overlay rendered)
 *          -> click inside box -> propagation stopped -> still open
 *          -> click overlay -> onClose -> open=false
 */
export function NaiveModal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={boxStyle} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — PORTAL, ESCAPE, FOCUS TRAP, RESTORE FOCUS, SCROLL LOCK
// ==========================================================================
/*
 * Why it is better: it behaves like a real dialog for keyboard and
 * screen-reader users, and it escapes any parent's clipping.
 *
 * Logic, one effect per concern (each cleans up after itself):
 *   1. Portal: createPortal(jsx, document.body). React events still bubble
 *      through the REACT tree (not the DOM tree) — a portal's onClick
 *      reaches React ancestors.
 *   2. Focus in / restore: on open, remember document.activeElement, focus
 *      the first focusable element (or the dialog). Cleanup focuses the
 *      remembered element again.
 *   3. Keydown on document: Escape -> onClose. Tab -> if focus is on the last
 *      focusable and not Shift, wrap to first (and vice versa).
 *   4. Scroll lock: save body.style.overflow, set 'hidden', add padding-right
 *      equal to the scrollbar width so the page doesn't jump. Restore both.
 *   5. Overlay close: only when the press STARTED on the overlay
 *      (onMouseDown target === currentTarget), so dragging text from inside
 *      the box and releasing outside does not close it. No stopPropagation.
 *   6. onClose is read through a ref so the effects don't re-run (and
 *      re-steal focus) every time the parent passes a new inline function.
 *
 * Code explanation:
 *   FOCUSABLE selector -> buttons, links, inputs, [tabindex]:not(-1).
 *   aria-modal="true" + role="dialog" + aria-labelledby={titleId}.
 *
 * Dry run:
 *   click "Open" (focus on Open button) -> open=true -> commit -> effects:
 *     saved = <Open button>, focus -> first input, body overflow hidden
 *   Tab on last button -> preventDefault, focus first input
 *   Escape -> onClose -> parent open=false -> cleanup: overflow restored,
 *     focus back on <Open button>
 *   StrictMode: effect, cleanup, effect again -> focus saved/restored twice,
 *     still ends on the right element because cleanup undoes everything.
 *
 * Renders: 1 per open/close. Listeners: 1 keydown while open.
 */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useLatest(value) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

export function Modal({ open, onClose, title, children, closeOnOverlay = true }) {
  const dialogRef = useRef(null);
  const pressStartedOnOverlay = useRef(false);
  const onCloseRef = useLatest(onClose);
  const titleId = useId();

  // Focus in + restore, Escape, Tab trap
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;
    const first = dialog?.querySelector(FOCUSABLE);
    (first ?? dialog)?.focus();

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== 'Tab' || !dialog) return;
      const items = [...dialog.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      } else if (!dialog.contains(document.activeElement)) {
        e.preventDefault();
        firstEl.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function' && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open, onCloseRef]);

  // Scroll lock
  useEffect(() => {
    if (!open) return;
    const { body, documentElement } = document;
    const prevOverflow = body.style.overflow;
    const prevPadding = body.style.paddingRight;
    const scrollbar = window.innerWidth - documentElement.clientWidth;
    body.style.overflow = 'hidden';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPadding;
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      style={overlayStyle}
      onMouseDown={(e) => (pressStartedOnOverlay.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (closeOnOverlay && pressStartedOnOverlay.current && e.target === e.currentTarget) onClose?.();
      }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} style={boxStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id={titleId} style={{ margin: 0 }}>
            {title}
          </h2>
          <button type="button" aria-label="Close dialog" onClick={onClose}>
            ×
          </button>
        </div>
        <div style={{ marginTop: 12 }}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Native <dialog> + showModal().
 *    The browser gives: top layer (no z-index or portal needed), Escape to
 *    close (fires `cancel`/`close`), focus moved in, inert background, and
 *    ::backdrop styling. React only syncs `open` -> showModal()/close().
 *    + Least code, real platform semantics.
 *    - Scroll lock still manual; overlay click needs a check
 *      (e.target === dialog); older test environments may not implement
 *      showModal (we guard for that below).
 *
 * B) The `inert` attribute on the app root while the modal is open.
 *    Makes everything behind unfocusable and hidden from AT — a "trap" by
 *    removing the outside instead of looping Tab inside.
 *
 * C) Libraries: Radix Dialog, Headless UI, react-aria's useModal. Mention
 *    them for production; write your own in the interview.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (shows you know every
 * concern). Then say "in production I'd use <dialog> or Radix".
 */
export function NativeDialogModal({ open, onClose, title, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || typeof dialog.showModal !== 'function') return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
      style={{ padding: 20, borderRadius: 8 }}
    >
      <h2>{title}</h2>
      {children}
      <button onClick={onClose}>Close</button>
    </dialog>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why a portal?" -> Ancestors with overflow:hidden, transform or their
 *    own stacking context can clip it or put it under other content.
 * 2. "Do React events from a portal bubble to the parent?" -> Yes, through
 *    the React tree. A parent onClick fires for clicks inside the modal.
 * 3. "Nested modals?" -> Keep a modal stack (context or module array); only
 *    the top one handles Escape/Tab; scroll lock uses a counter so closing
 *    the inner one doesn't unlock the page.
 * 4. "Animate the exit." -> Keep it mounted with a `closing` state until
 *    the transitionend/animationend, then unmount.
 * 5. "SSR?" -> document doesn't exist on the server. Render nothing until
 *    mounted (useEffect sets mounted=true) or guard typeof document.
 * 6. "Confirm before closing a dirty form?" -> onClose asks; pass
 *    closeOnOverlay={false} and handle Escape via a beforeClose callback.
 * 7. "Why the useLatest ref for onClose?" -> Parents pass inline arrows; with
 *    onClose in the deps the effect would re-run each render and re-focus
 *    the first element while the user types.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not removing the keydown listener -> Escape closes modals that are gone.
 * 2. Setting `body.style.overflow = 'auto'` on close instead of restoring
 *    the previous value (breaks pages that had their own overflow).
 * 3. Closing on overlay `click` without checking where the press started:
 *    selecting text inside and releasing outside closes the modal.
 * 4. `e.stopPropagation()` in the box to stop overlay close -> silently
 *    breaks other document listeners. Compare e.target === e.currentTarget.
 * 5. Forgetting focus restore -> keyboard users land at the top of the page.
 * 6. Putting `open` state inside the modal -> the parent can't open/close it.
 * 7. Only `aria-label` on the overlay; role="dialog" + aria-modal +
 *    aria-labelledby belong on the dialog box.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [naiveOpen, setNaiveOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [nativeOpen, setNativeOpen] = useState(false);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (Tab escapes, no Escape key)</h3>
        <button onClick={() => setNaiveOpen(true)}>Open naive modal</button>
        <NaiveModal open={naiveOpen} onClose={() => setNaiveOpen(false)} title="Naive modal">
          <input aria-label="Naive name" placeholder="Name" />
        </NaiveModal>
      </section>
      <section>
        <h3>Approach 2: portal + focus trap + scroll lock</h3>
        <button onClick={() => setOpen(true)}>Open modal</button>
        <Modal open={open} onClose={() => setOpen(false)} title="Edit profile">
          <label>
            Name <input defaultValue="Ada" />
          </label>
          <p>Press Tab / Shift+Tab: focus stays here. Escape closes.</p>
          <button onClick={() => setOpen(false)}>Save</button>
        </Modal>
      </section>
      <section>
        <h3>Approach 3: native &lt;dialog&gt;</h3>
        <button onClick={() => setNativeOpen(true)}>Open &lt;dialog&gt;</button>
        <NativeDialogModal open={nativeOpen} onClose={() => setNativeOpen(false)} title="Native dialog">
          <p>Top layer, Escape and ::backdrop come from the browser.</p>
        </NativeDialogModal>
      </section>
    </div>
  );
}
