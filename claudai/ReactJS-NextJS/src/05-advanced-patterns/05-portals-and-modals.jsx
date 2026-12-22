/**
 * ==========================================================================
 * Advanced Patterns | Q05: Portals and Modals (createPortal, event bubbling)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a <Modal open onClose title> that:
 *      - is rendered into document.body (not inside the card that opened it),
 *        so `overflow: hidden` and `z-index` stacking contexts of ancestors
 *        can't clip or hide it;
 *      - closes on Escape and on a backdrop click, but NOT on a click inside
 *        the dialog;
 *      - uses role="dialog", aria-modal and aria-labelledby.
 *    Then explain: "a click inside a portal — which onClick handlers run?"
 *
 *    Example:
 *      <div onClick={() => log('card')} style={{ overflow: 'hidden' }}>
 *        <Modal open>...<button>OK</button></Modal>
 *      </div>
 *      click OK -> DOM: button is a child of <body>
 *               -> React: 'card' is still logged (bubbles through the React tree)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a portal changes WHERE the DOM nodes go,
 *      not where the component lives in the React tree. Context, state and
 *      synthetic events all follow the React tree.
 *    - Ask the interviewer: one modal or stacked modals? Focus trap required?
 *      Server rendering (document is undefined on the server)? Scroll lock?
 *    - Expected output: a Modal using createPortal(children, document.body),
 *      plus a demo proving event bubbling through the React tree.
 *    - Solution path: inline modal first (show the clipping bug) ->
 *      createPortal -> keyboard + backdrop + focus -> stopPropagation where
 *      you don't want parent handlers to see the click.
 *    - Edge cases: Escape listener cleanup, restoring focus to the opener,
 *      several modals open, SSR, clicks that start inside and end on backdrop.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export const meta = {
  title: 'Portals and Modals (createPortal, event bubbling)',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE: render the modal inline
// ==========================================================================
/*
 * Logic: `{open && <div className="modal">...</div>}` right where the button is.
 *
 * What's wrong:
 *   - position: fixed is relative to the viewport ONLY if no ancestor has a
 *     transform/filter/perspective; otherwise it becomes relative to that
 *     ancestor and gets clipped by its `overflow: hidden`.
 *   - z-index only competes inside the same stacking context: a parent with
 *     `z-index: 1; position: relative` traps the modal under later siblings.
 *   - The modal's DOM sits inside the card, so screen readers and CSS see it
 *     as part of the card.
 *
 * Dry run: card has `overflow: hidden; height: 60px; transform: translateZ(0)`
 *   open=true -> modal div is a DOM child of the card -> only its first 60px
 *   are visible inside the card. The test checks the DOM parent.
 *
 * Complexity: O(1); the problem is layout, not speed.
 */
export function InlineModal({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div data-testid="inline-modal" style={{ position: 'fixed', inset: 0, background: '#0006' }}>
      <div role="dialog" aria-label="inline dialog" style={{ background: 'white', padding: 16 }}>
        {children}
        <button type="button" onClick={onClose}>
          Close inline
        </button>
      </div>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — createPortal into document.body
// ==========================================================================
/*
 * Why it's better: createPortal(children, domNode) renders children into
 * `domNode` while keeping them in the SAME React tree. Layout escapes the
 * card; React behaviour (context, state, events) stays as if inline.
 *
 * Code explanation:
 *   if (!open) return null                     -> nothing mounted when closed
 *   useEffect: keydown listener for Escape     -> cleanup removes it
 *   useEffect: save document.activeElement,    -> focus the dialog on open,
 *              restore focus on close             restore it on close (a11y)
 *   backdrop onMouseDown: close only if the target IS the backdrop
 *              (e.target === e.currentTarget)  -> clicks inside the dialog
 *              don't close it
 *   createPortal(<backdrop>...</backdrop>, container ?? document.body)
 *
 * EVENT BUBBLING THROUGH PORTALS:
 *   React attaches listeners at the root and replays bubbling along the FIBER
 *   tree. A click on a button inside the portal bubbles to the Modal, then to
 *   the component that rendered <Modal>, then to ITS parents — even though in
 *   the DOM the button is a child of <body>. Native listeners
 *   (addEventListener on the card) do NOT see it, because the DOM path is
 *   different. To stop parents seeing it: e.stopPropagation() in the portal.
 *
 * Dry run (card has onClick -> log 'card'):
 *   open modal      -> DOM: <body><div id=root>...card...</div><div backdrop>...</div></body>
 *   click "Confirm" -> React path: Confirm -> dialog -> backdrop -> Modal ->
 *                      card div  => 'card' logged
 *   press Escape    -> keydown listener -> onClose() -> open=false -> portal unmounts,
 *                      focus goes back to the "Open modal" button
 *
 * Complexity: O(1) per open/close; one keydown listener while open.
 */
export function Modal({ open, onClose, title, children, container }) {
  const titleId = useId();
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    dialogRef.current?.focus();
    return () => previouslyFocused?.focus?.();
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      data-testid="backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.4)',
        display: 'grid',
        placeItems: 'center',
        zIndex: 1000,
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{ background: 'white', color: 'black', padding: 20, borderRadius: 8, minWidth: 260 }}
      >
        <h2 id={titleId} style={{ marginTop: 0 }}>
          {title}
        </h2>
        {children}
      </div>
    </div>,
    container ?? document.body,
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Native <dialog> + showModal() (shown below).
 *    + The browser puts it in the "top layer" (above every z-index), gives
 *      Escape-to-close, ::backdrop styling, focus handling and `inert`
 *      behaviour for the rest of the page. No portal needed.
 *    - Must call showModal()/close() imperatively from an effect; older
 *      browsers/test DOMs may lack it (guard with `?.`).
 *
 * B) A dedicated container: <div id="modal-root"> in index.html, and
 *    createPortal(..., document.getElementById('modal-root')).
 *    + Predictable order of stacked modals; easy to style.
 *    - Must exist before render; in tests you create it manually.
 *
 * C) Libraries: Radix Dialog, React Aria, Headless UI — portal + focus trap +
 *    scroll lock + aria-hidden on siblings, all done right.
 *
 * Other portal uses: tooltips, dropdown menus, toasts — anything that must
 * escape an `overflow: hidden` parent.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: createPortal (Approach 2) — it's what
 * they're testing. Mention the native <dialog> as the modern no-portal option
 * and a focus trap as the next step.
 */
export function NativeDialog({ open, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Fallbacks keep it working in DOMs without the <dialog> API (old browsers, some test DOMs).
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-label="native dialog">
      {children}
      <button type="button" onClick={onClose}>
        Close native
      </button>
    </dialog>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Does context work inside a portal?" -> Yes. The portal is still a
 *    child in the React tree, so it reads the nearest provider above <Modal>.
 * 2. "A click inside the modal triggers the parent card's onClick. Why, and
 *    how do you stop it?" -> React events bubble along the React tree. Call
 *    e.stopPropagation() on the portal root, or check the target.
 * 3. "What about native listeners?" -> They follow the DOM tree, so a
 *    document-level 'click outside' listener sees portal clicks as OUTSIDE
 *    the card. Check `cardRef.contains(target)` OR the portal ref too.
 * 4. "How do you trap focus?" -> On Tab/Shift+Tab, cycle between the first
 *    and last focusable elements; or set `inert` on the app root.
 * 5. "How do you lock body scroll?" -> `document.body.style.overflow =
 *    'hidden'` while open, restored in cleanup (count nested modals).
 * 6. "Portals and SSR?" -> document doesn't exist on the server. Render the
 *    portal only after mount (a `mounted` state set in useEffect) or only
 *    when `open` (which is false on the server).
 * 7. "Why onMouseDown instead of onClick for the backdrop?" -> If the user
 *    starts a text selection inside the dialog and releases on the backdrop,
 *    onClick fires on the backdrop and closes it by accident.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Fighting clipping with `z-index: 99999` instead of escaping the
 *    stacking context with a portal.
 * 2. Closing on any click: `<div onClick={onClose}>` on the backdrop without
 *    checking `e.target === e.currentTarget` -> clicks inside close it.
 * 3. Adding a keydown listener without cleanup -> listeners pile up and
 *    onClose fires several times.
 * 4. Assuming a portal stops event bubbling (it doesn't, React-wise).
 * 5. Calling document.body in render during SSR -> "document is not defined".
 * 6. Forgetting role="dialog", aria-modal and a label -> screen readers just
 *    see a random div.
 * 7. Not returning focus to the opener -> keyboard users lose their place.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 05-portals-and-modals`.
export default function Demo() {
  const [inlineOpen, setInlineOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [nativeOpen, setNativeOpen] = useState(false);
  const [log, setLog] = useState([]);
  const clippedCard = {
    overflow: 'hidden',
    height: 90,
    border: '1px solid #999',
    padding: 8,
    transform: 'translateZ(0)', // makes position:fixed children relative to this card
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: inline (clipped)</h3>
        <div style={clippedCard}>
          <button type="button" onClick={() => setInlineOpen(true)}>
            Open inline modal
          </button>
          <InlineModal open={inlineOpen} onClose={() => setInlineOpen(false)}>
            <p>I am trapped inside the card.</p>
          </InlineModal>
        </div>
      </section>

      <section>
        <h3>Approach 2: portal</h3>
        <div style={clippedCard} onClick={() => setLog((l) => [...l, 'card onClick ran'])}>
          <button type="button" onClick={() => setPortalOpen(true)}>
            Open modal
          </button>
          <Modal open={portalOpen} onClose={() => setPortalOpen(false)} title="Delete file?">
            <p>The DOM is in body, but clicks still bubble to the card.</p>
            <button type="button" onClick={() => setPortalOpen(false)}>
              Confirm
            </button>
          </Modal>
        </div>
        <ol aria-label="event log">
          {log.map((entry, i) => (
            <li key={i}>{entry}</li>
          ))}
        </ol>
      </section>

      <section>
        <h3>Approach 3: native dialog</h3>
        <button type="button" onClick={() => setNativeOpen(true)}>
          Open native dialog
        </button>
        <NativeDialog open={nativeOpen} onClose={() => setNativeOpen(false)}>
          <p>Top layer, no portal needed.</p>
        </NativeDialog>
      </section>
    </div>
  );
}
