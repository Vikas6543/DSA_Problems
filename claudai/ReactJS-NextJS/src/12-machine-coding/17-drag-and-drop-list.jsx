/**
 * ==========================================================================
 * Machine Coding | Q17: Drag-and-drop reorderable list (+ keyboard)
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Render a list of tasks the user can reorder by dragging (HTML5 drag and
 *    drop, no libraries). Show where the item will land while dragging.
 *    Because drag-and-drop is mouse-only, also provide a keyboard way:
 *    focus an item, press Space to "grab", ArrowUp/ArrowDown to move, Space
 *    to drop, Escape to cancel. Announce moves to screen readers.
 *
 *    Example: [A, B, C, D]. Drag A onto C → [B, C, A, D].
 *    Keyboard: focus D, Space, ArrowUp ×2, Space → [A, D, B, C].
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the data operation is tiny — `move(list,
 *      from, to)`. The real test is knowing the HTML5 DnD event model:
 *        draggable  → dragstart (on source) → dragover (on targets, MUST
 *        preventDefault or drop never fires) → drop (on target) → dragend
 *        (on source, always — even if cancelled).
 *      and knowing DnD has NO keyboard / touch support → you add one.
 *    - Clarifying questions to ask:
 *        * Reorder within one list, or move between lists (Kanban)?
 *        * Touch devices required? (HTML5 DnD doesn't fire on most mobile
 *          browsers → pointer events or a library.)
 *        * Live reordering while dragging, or only on drop?
 *        * Persist the order (API call on drop, optimistic)?
 *    - Component tree:
 *        <SortableList items onReorder>
 *          <li draggable> handle + label + ↑/↓ buttons </li> × items
 *          <div aria-live> announcements </div>
 *    - State shape: items: Item[]; dragIndex: number | null;
 *      overIndex: number | null; grabbed (keyboard): number | null
 *    - Suggested 60–90 min plan:
 *        0–10   clarify; write and test move(list, from, to)
 *        10–35  HTML5 DnD: dragstart / dragover / drop / dragend
 *        35–50  drop indicator, dragging style, edge cases
 *        50–70  keyboard: grab / move / drop / cancel, aria-live messages
 *        70–90  persist, touch discussion, Kanban extension
 *    - Edge cases: drop on itself (no-op), drop outside the list (dragend
 *      must still clear state), Firefox requires dataTransfer.setData() in
 *      dragstart or the drag won't start, Escape restores the original order.
 */
import { useRef, useState } from 'react';

export const meta = {
  title: 'Drag-and-drop reorderable list (+ keyboard)',
  difficulty: 'Advanced',
  importance: 'Less Common',
};

const INITIAL = [
  { id: 'a', label: 'Write spec' },
  { id: 'b', label: 'Design API' },
  { id: 'c', label: 'Build UI' },
  { id: 'd', label: 'Write tests' },
  { id: 'e', label: 'Ship it' },
];

/** Pure: returns a new array with the item at `from` moved to index `to`. */
export function move(list, from, to) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: HTML5 DnD, reorder on drop, index in a ref
// ==========================================================================
/*
 * Logic: every <li> is draggable. On dragstart remember the source index in
 * a ref (no re-render needed). On dragover call preventDefault (this marks
 * the element as a valid drop target). On drop: move(items, from, to).
 *
 * Code explanation:
 *   dragFrom (ref)     → the source index; a ref because nothing renders from it.
 *   onDragStart        → set ref + dataTransfer.setData (Firefox needs it).
 *   onDragOver         → e.preventDefault()   ← without this, drop NEVER fires.
 *   onDrop             → setItems(move(...)).
 *
 * What's limited:
 *   - No visual feedback for where it will land.
 *   - Mouse only: keyboard and screen-reader users can't reorder at all.
 *   - No touch support on mobile.
 *
 * Dry run: [A,B,C,D], drag A (index 0) onto C (index 2)
 *   dragstart A → dragFrom=0 (no render)
 *   dragover B, C … (no render)
 *   drop on C → move([A,B,C,D], 0, 2) → [B,C,A,D] → 1 render
 *
 * Renders: exactly 1 per drop. move() is O(n).
 */
export function SimpleDragList() {
  const [items, setItems] = useState(INITIAL);
  const dragFrom = useRef(null);
  return (
    <ul style={{ padding: 0 }}>
      {items.map((item, i) => (
        <li
          key={item.id}
          draggable
          onDragStart={(e) => {
            dragFrom.current = i;
            e.dataTransfer.setData('text/plain', item.id);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            setItems((list) => move(list, dragFrom.current, i));
          }}
          style={{ listStyle: 'none', padding: 8, margin: '4px 0', border: '1px solid #ccc', cursor: 'grab', background: '#fff' }}
        >
          ☰ {item.label}
        </li>
      ))}
    </ul>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ROBUST: drop indicator + keyboard grab/move + announcements
// ==========================================================================
/*
 * What changes and why:
 *   - dragIndex / overIndex in STATE (they drive styles): the dragged item is
 *     faded, the target shows a blue line above/below where it will land.
 *   - onDragEnd always clears state — it fires even when dropped outside or
 *     cancelled with Escape, unlike drop.
 *   - Keyboard (the WAI-ARIA "sortable" pattern used by dnd-kit):
 *       Space/Enter  → grab (remember original order for cancel) / drop
 *       ArrowUp/Down → while grabbed, move the item live, keep focus on it
 *       Escape       → restore the original order
 *     Focus follows the moved item: after the render, focus the <li> by id
 *     (refs Map keyed by id, so the DOM node survives the reorder).
 *   - Also visible ↑ / ↓ buttons: the simplest accessible fallback, works on
 *     touch too.
 *   - aria-live region announces "Build UI grabbed. Position 3 of 5.",
 *     "moved to position 2", "dropped", "cancelled".
 *   - onReorder(items) callback so the parent can persist the order.
 *
 * Dry run (keyboard): [A,B,C,D,E], focus C (index 2)
 *   Space   → grabbed='c', snapshot=[A..E], announce "Build UI grabbed, position 3 of 5"
 *   ArrowUp → items=[A,C,B,D,E], focus stays on C, announce "position 2 of 5"
 *   Escape  → items=snapshot [A,B,C,D,E], grabbed=null, announce "cancelled"
 *
 * Renders: mouse ~1 per hovered row change (overIndex) + 1 on drop.
 *          keyboard 1 per key press.
 */
export function SortableList({ initial = INITIAL, onReorder, label = 'Tasks' }) {
  const [items, setItems] = useState(initial);
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);
  const [grabbed, setGrabbed] = useState(null); // id of keyboard-grabbed item
  const [message, setMessage] = useState('');
  const snapshot = useRef(null);
  const rowRefs = useRef(new Map());

  const commit = (next) => {
    setItems(next);
    onReorder?.(next);
  };

  const focusItem = (id) => requestAnimationFrame(() => rowRefs.current.get(id)?.focus());

  const moveBy = (index, delta, { announce = true } = {}) => {
    const to = index + delta;
    if (to < 0 || to >= items.length) return;
    const next = move(items, index, to);
    commit(next);
    focusItem(items[index].id);
    if (announce) setMessage(`${items[index].label} moved to position ${to + 1} of ${items.length}`);
  };

  const onKeyDown = (e, index) => {
    const item = items[index];
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (grabbed === item.id) {
        setGrabbed(null);
        snapshot.current = null;
        setMessage(`${item.label} dropped at position ${index + 1}`);
      } else {
        setGrabbed(item.id);
        snapshot.current = items;
        setMessage(`${item.label} grabbed. Position ${index + 1} of ${items.length}. Use arrow keys, Space to drop, Escape to cancel.`);
      }
    } else if (grabbed === item.id && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      moveBy(index, e.key === 'ArrowUp' ? -1 : 1);
    } else if (e.key === 'Escape' && grabbed) {
      commit(snapshot.current);
      focusItem(grabbed);
      setGrabbed(null);
      setMessage('Reorder cancelled');
    }
  };

  const endDrag = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <div>
      <p id="dnd-help" style={{ fontSize: 12, margin: '0 0 4px' }}>
        Drag with the mouse, or focus an item and press Space, then arrow keys.
      </p>
      <ul aria-label={label} aria-describedby="dnd-help" style={{ padding: 0 }}>
        {items.map((item, i) => {
          const isOver = overIndex === i && dragIndex !== null && dragIndex !== i;
          const lineBelow = isOver && dragIndex < i; // dropping lower → line under target
          return (
            <li
              key={item.id}
              ref={(el) => (el ? rowRefs.current.set(item.id, el) : rowRefs.current.delete(item.id))}
              tabIndex={0}
              draggable
              aria-roledescription="sortable item"
              aria-pressed={grabbed === item.id}
              onKeyDown={(e) => onKeyDown(e, i)}
              onDragStart={(e) => {
                setDragIndex(i);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', item.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (overIndex !== i) setOverIndex(i); // avoid a render on every mouse move
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== i) {
                  commit(move(items, dragIndex, i));
                  setMessage(`${items[dragIndex].label} moved to position ${i + 1}`);
                }
                endDrag();
              }}
              onDragEnd={endDrag}
              style={{
                listStyle: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: 8, margin: '4px 0',
                border: '1px solid #ccc', background: grabbed === item.id ? '#fff7d6' : '#fff',
                opacity: dragIndex === i ? 0.4 : 1, cursor: 'grab',
                borderTop: isOver && !lineBelow ? '3px solid #2457c5' : '1px solid #ccc',
                borderBottom: lineBelow ? '3px solid #2457c5' : '1px solid #ccc',
              }}
            >
              <span aria-hidden="true">☰</span>
              <span style={{ flex: 1 }}>{item.label}</span>
              <button tabIndex={-1} onClick={() => moveBy(i, -1)} disabled={i === 0} aria-label={`Move ${item.label} up`}>↑</button>
              <button tabIndex={-1} onClick={() => moveBy(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${item.label} down`}>↓</button>
            </li>
          );
        })}
      </ul>
      <div aria-live="assertive" style={{ fontSize: 12, minHeight: 16 }}>{message}</div>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Pointer events (pointerdown/move/up + setPointerCapture): works on
 *    touch, full control over the "ghost" (translate the item with CSS
 *    transform), smooth animations. - You compute the target index from
 *    element rects yourself; much more code.
 *
 * B) Live reorder on dragenter (instead of on drop): items shift as you drag,
 *    like iOS. Needs care to avoid flicker (only move when crossing the
 *    midpoint of the target).
 *
 * C) Libraries: dnd-kit (accessible, keyboard + touch sensors, the modern
 *    choice), @hello-pangea/dnd (fork of react-beautiful-dnd). Mention them.
 *
 * D) Buttons only (↑ / ↓, "move to top"): zero DnD code, fully accessible.
 *    Often an acceptable MVP; we included it inside Approach 2.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 1 in ~15 min to prove you know
 * the event model, then add drop indicator + dragend cleanup + keyboard
 * (Approach 2). Mention A for touch and C for production.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why doesn't my drop handler fire?" → dragover must call
 *    e.preventDefault(); the default is "not a drop target".
 * 2. "Move items between two lists (Kanban)." → state { [columnId]: Item[] };
 *    dataTransfer carries { id, fromColumn }; drop removes from source and
 *    inserts into target at index. Empty columns need their own drop zone.
 * 3. "Persist order to the server." → Optimistic: update state, send
 *    PATCH with the new order (or fractional `position`), roll back on error.
 * 4. "Why fractional positions?" → Moving one item updates ONE row
 *    (position = avg of neighbours) instead of renumbering every row.
 * 5. "Does it work on mobile?" → HTML5 DnD mostly doesn't fire on touch.
 *    Use pointer events or dnd-kit's touch sensor.
 * 6. "Why keep focus on the moved item?" → Otherwise focus stays at the old
 *    index (now a different item) and keyboard users lose their place.
 * 7. "Why is drag index a ref in Approach 1 but state in Approach 2?" → In 1
 *    nothing renders from it; in 2 it drives styles, so it must be state.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting preventDefault in onDragOver → drop never fires.
 * 2. Clearing drag state only in onDrop → dropping outside leaves the item
 *    faded forever. Clear in onDragEnd.
 * 3. key={index}: after reordering, React keeps DOM nodes by position, so
 *    focus and internal state stick to the wrong item. Use item.id.
 * 4. Mutating: `items.splice(from, 1)` on state, then setItems(items).
 * 5. setState on EVERY dragover event (fires ~every 50ms): guard with
 *    `if (overIndex !== i)`.
 * 6. No keyboard alternative → fails WCAG 2.1.1 (keyboard) and 2.5.7
 *    (dragging movements).
 * 7. Firefox: no dataTransfer.setData in dragstart → the drag never starts.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery; try mouse AND keyboard.
export default function Demo() {
  const [order, setOrder] = useState(INITIAL.map((i) => i.id).join(', '));
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: HTML5 DnD, drop only</h3>
        <SimpleDragList />
      </section>
      <section>
        <h3>Approach 2: indicator + keyboard + live region</h3>
        <SortableList onReorder={(items) => setOrder(items.map((i) => i.id).join(', '))} />
        <small>onReorder → [{order}]</small>
      </section>
    </div>
  );
}
