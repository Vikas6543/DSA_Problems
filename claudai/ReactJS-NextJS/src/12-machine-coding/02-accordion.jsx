/**
 * ==========================================================================
 * Machine Coding | Q02: Accordion (single vs multiple open, keyboard, aria-expanded)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build an accordion from a list of sections `[{ id, title, content }]`.
 *      - Clicking a header opens its panel; clicking again closes it.
 *      - Mode "single": opening one section closes the others.
 *      - Mode "multiple": any number can be open at once.
 *      - It must work with the keyboard and announce open/closed state to
 *        screen readers (aria-expanded).
 *
 *    Example (single mode):
 *      open "Shipping"  -> Shipping open
 *      open "Returns"   -> Returns open, Shipping closed
 *      click "Returns"  -> everything closed
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the logic is tiny. What they really grade
 *      is the state shape (one index vs a set of ids), a clean component API
 *      and accessibility (real buttons, aria-expanded, aria-controls).
 *    - Requirement clarification questions to ask:
 *        * Single or multiple open? Should it be a prop?
 *        * Can every section be closed in single mode, or must one stay open?
 *        * Any section open by default? Should the parent control it?
 *        * Animate height? Lazy-render panel content, or keep it mounted?
 *    - Component tree:
 *        Accordion (owns openIds, mode)
 *        └── AccordionItem × n
 *            ├── <h3><button aria-expanded aria-controls>  header
 *            └── <div role="region" aria-labelledby hidden> panel
 *    - State shape:
 *        openIds: Set<id>    <- works for BOTH modes (single = size <= 1)
 *        (an index number only works for single mode; a Set of ids survives
 *         reordering and switching to multiple mode)
 *    - Suggested 60–90 min plan:
 *        0–10  clarify, sketch tree + state
 *        10–25 working version (click to toggle, single mode)
 *        25–40 multiple mode via prop, defaultOpen
 *        40–60 a11y: buttons, aria-expanded/controls, region, Arrow/Home/End keys
 *        60–75 controlled API (openIds + onChange), tests
 *        75–90 follow-ups (animation, compound components, <details>)
 *    - Edge cases: empty list, duplicate ids, a defaultOpen id that does not
 *      exist, several defaultOpen ids in single mode (keep only the first),
 *      very long content.
 */
import { useId, useRef, useState } from 'react';

export const meta = {
  title: 'Accordion (single vs multiple open, keyboard, aria-expanded)',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

export const SECTIONS = [
  { id: 'shipping', title: 'Shipping', content: 'Orders ship within 2 business days.' },
  { id: 'returns', title: 'Returns', content: 'Return any item within 30 days.' },
  { id: 'warranty', title: 'Warranty', content: 'All products have a 1-year warranty.' },
];

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (under time pressure)
// ==========================================================================
/*
 * Logic: store the index of the open section (or null). Clicking a header
 * sets it to that index, or back to null if it was already open.
 *
 * It works with a mouse. What it is missing:
 *   - Headers are <div onClick>: not focusable, Enter/Space do nothing,
 *     screen readers don't know they are buttons.
 *   - No aria-expanded, so the open/closed state is invisible to assistive tech.
 *   - `openIndex` can only express ONE open section, so "multiple" mode needs
 *     a rewrite. And an index points at a position, not a section.
 *
 * Dry run: openIndex=null -> click 0 -> 0 -> click 1 -> 1 -> click 1 -> null
 *
 * Time: O(1) per click. Render: O(n) sections.
 */
export function NaiveAccordion({ items = SECTIONS }) {
  const [openIndex, setOpenIndex] = useState(null);

  return (
    <div>
      {items.map((item, i) => (
        <div key={item.id} style={{ borderBottom: '1px solid #ddd' }}>
          <div
            data-testid={`naive-header-${item.id}`}
            style={{ cursor: 'pointer', fontWeight: 600, padding: 6 }}
            onClick={() => setOpenIndex(openIndex === i ? null : i)}
          >
            {item.title} {openIndex === i ? '−' : '+'}
          </div>
          {openIndex === i && <div style={{ padding: 6 }}>{item.content}</div>}
        </div>
      ))}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CLEAN, ACCESSIBLE, REUSABLE
// ==========================================================================
/*
 * Why approach 1 can be improved: real buttons give us focus, Enter and Space
 * for free. A Set of ids supports both modes with one state shape. And a
 * controlled/uncontrolled API lets a parent drive it ("open the FAQ answer
 * from the URL hash").
 *
 * Logic:
 *   - openIds is a Set. toggle(id):
 *       open already -> remove it
 *       single mode  -> new Set([id])          (closes everything else)
 *       multiple     -> copy of the set + id
 *   - Controlled when the parent passes `openIds`; otherwise internal state
 *     seeded from `defaultOpenIds`. Either way `onChange(nextIds)` fires.
 *   - Each header is <h3><button>, with aria-expanded and aria-controls
 *     pointing at the panel. The panel has role="region" + aria-labelledby
 *     and the `hidden` attribute when closed (stays in the DOM, so the
 *     aria-controls target always exists).
 *   - Keyboard (WAI-ARIA accordion pattern, optional but impressive):
 *     ArrowDown/ArrowUp move focus between headers (wrapping), Home/End jump
 *     to first/last. Enter/Space come from <button>.
 *   - useId() makes ids unique even with two accordions on the page.
 *
 * Code explanation:
 *   headerRefs = useRef([])   -> DOM nodes of the header buttons, by position,
 *                                used only for moving focus.
 *   new Set(prev)             -> never mutate the Set in state; React compares
 *                                by reference.
 *
 * Dry run (single mode, openIds = {})
 *   click Shipping -> {shipping}
 *   click Returns  -> {returns}               (shipping closed)
 *   multiple mode: click Shipping, Returns -> {shipping, returns}
 *
 * Time: O(1) toggle (Set copy is O(open count)). Render: O(n).
 */
function toggleId(openIds, id, allowMultiple) {
  if (openIds.has(id)) {
    const next = new Set(openIds);
    next.delete(id);
    return next;
  }
  if (!allowMultiple) return new Set([id]);
  const next = new Set(openIds);
  next.add(id);
  return next;
}

export function Accordion({
  items = SECTIONS,
  allowMultiple = false,
  defaultOpenIds = [],
  openIds: controlledOpenIds,
  onChange,
}) {
  const [internalOpenIds, setInternalOpenIds] = useState(
    () => new Set(allowMultiple ? defaultOpenIds : defaultOpenIds.slice(0, 1)),
  );
  const isControlled = controlledOpenIds !== undefined;
  const openIds = isControlled ? new Set(controlledOpenIds) : internalOpenIds;
  const baseId = useId();
  const headerRefs = useRef([]);

  function toggle(id) {
    const next = toggleId(openIds, id, allowMultiple);
    if (!isControlled) setInternalOpenIds(next);
    onChange?.([...next]);
  }

  function handleKeyDown(e, index) {
    const last = items.length - 1;
    const target = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowUp: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[e.key];
    if (target === undefined) return;
    e.preventDefault(); // stop the page from scrolling
    headerRefs.current[target]?.focus();
  }

  if (items.length === 0) return <p>No sections.</p>;

  return (
    <div className="accordion">
      {items.map((item, index) => {
        const isOpen = openIds.has(item.id);
        const headerId = `${baseId}-header-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;
        return (
          <div key={item.id} style={{ borderBottom: '1px solid #ddd' }}>
            <h3 style={{ margin: 0 }}>
              <button
                id={headerId}
                ref={(el) => (headerRefs.current[index] = el)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                style={{ width: '100%', textAlign: 'left', padding: 6 }}
              >
                {item.title}
                <span aria-hidden="true" style={{ float: 'right' }}>
                  {isOpen ? '−' : '+'}
                </span>
              </button>
            </h3>
            <div id={panelId} role="region" aria-labelledby={headerId} hidden={!isOpen} style={{ padding: 6 }}>
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Native <details>/<summary>.
 *    The browser gives you toggle, keyboard and screen-reader semantics with
 *    zero JS. Giving several <details> the same `name` attribute makes them
 *    exclusive (single mode) in modern browsers.
 *    + No state at all; works without JavaScript.
 *    - Harder to animate; older browsers ignore `name`; no controlled API.
 *
 * B) Compound components:
 *      <Accordion type="single">
 *        <Accordion.Item value="a">
 *          <Accordion.Trigger>Title</Accordion.Trigger>
 *          <Accordion.Content>Body</Accordion.Content>
 *        </Accordion.Item>
 *      </Accordion>
 *    State lives in Accordion and is shared through context
 *    (see 05-advanced-patterns/03-compound-components).
 *    + The consumer controls the markup (icons, custom headers).
 *    - More code; overkill for a 45-minute round.
 *
 * C) A headless library (Radix, Headless UI, Reach). Same API as B with every
 *    a11y detail done. Mention it; don't use it in the interview.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Mention <details> to show
 * you know the platform, and compound components if they ask for a
 * "reusable library component".
 */
export function DetailsAccordion({ items = SECTIONS, exclusive = true }) {
  const name = useId();
  return (
    <div>
      {items.map((item) => (
        <details key={item.id} name={exclusive ? name : undefined}>
          <summary>{item.title}</summary>
          <p>{item.content}</p>
        </details>
      ))}
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Animate the height." -> You can't transition `height: auto`. Options:
 *    measure scrollHeight and set max-height; use `grid-template-rows: 0fr ->
 *    1fr` (pure CSS); or `interpolate-size: allow-keywords` in new browsers.
 *    Keep the panel mounted while it closes, then hide it.
 * 2. "One section must always stay open." -> In toggle, ignore the click
 *    when the section is open and it is the only one (`collapsible={false}`).
 * 3. "Panel content is expensive." -> Render content only when open
 *    (lazy), or only after it was opened once (keep a `visited` set).
 * 4. "Let the parent control it." -> Already supported: pass `openIds` +
 *    `onChange` (controlled), or `defaultOpenIds` (uncontrolled).
 * 5. "Open the section from the URL hash." -> Read `location.hash` into
 *    defaultOpenIds; update the hash in onChange.
 * 6. "Why index or id?" -> Ids: sections can be filtered, sorted or loaded
 *    async; an index would then point at the wrong section.
 * 7. "Nested accordions?" -> Works: each Accordion has its own state and
 *    useId prefix. Keep arrow-key handling inside each level.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Clickable <div> headers -> no keyboard access, no role. Use <button>.
 * 2. Forgetting aria-expanded, or putting it on the panel instead of the button.
 * 3. Mutating the Set: `openIds.add(id); setOpenIds(openIds)` -> same
 *    reference, React skips the render.
 * 4. Removing the panel from the DOM while aria-controls still points at it
 *    (use `hidden` or keep a stable target).
 * 5. Hard-coding ids like "panel-1": two accordions on one page clash.
 *    Use useId().
 * 6. Storing `isOpen` in each item AND a "current" index in the parent -> two
 *    sources of truth that disagree.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 02-accordion` (see 02-accordion.test.jsx).
export default function Demo() {
  const [multiple, setMultiple] = useState(false);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (try Tab: headers are not focusable)</h3>
        <NaiveAccordion />
      </section>
      <section>
        <h3>Approach 2: accessible</h3>
        <label>
          <input type="checkbox" checked={multiple} onChange={(e) => setMultiple(e.target.checked)} /> Allow
          multiple open
        </label>
        {/* key resets the internal state when the mode changes */}
        <Accordion key={String(multiple)} allowMultiple={multiple} defaultOpenIds={['shipping']} />
      </section>
      <section>
        <h3>Approach 3: native &lt;details name&gt;</h3>
        <DetailsAccordion />
      </section>
    </div>
  );
}
