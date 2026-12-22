/**
 * ==========================================================================
 * Machine Coding | Q03: Tabs (tablist / tab / tabpanel roles, arrow keys)
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a Tabs component from `[{ id, label, content, disabled? }]`.
 *      - Clicking a tab shows its panel; only one panel is visible.
 *      - Keyboard: ArrowRight/ArrowLeft move to the next/previous tab
 *        (wrapping), Home/End jump to first/last, disabled tabs are skipped.
 *      - Correct ARIA: role="tablist", role="tab" with aria-selected and
 *        aria-controls, role="tabpanel" with aria-labelledby.
 *
 *    Example: tabs [Profile, Billing, Security(disabled), Team]
 *      focus Profile, press ArrowRight -> Billing selected
 *      press ArrowRight                -> Team selected (Security skipped)
 *      press ArrowRight                -> Profile (wraps)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: same skeleton as an accordion, but exactly
 *      ONE item is active, and the keyboard model is "roving tabindex": the
 *      tab list is ONE stop in the Tab order; arrows move inside it.
 *    - Requirement clarification questions to ask:
 *        * Activate on arrow (automatic) or only on Enter/Space (manual)?
 *        * Keep inactive panels mounted (keeps form state) or unmount them?
 *        * Should the active tab live in the URL (?tab=billing)?
 *        * Horizontal or vertical? Can tabs be disabled, added, closed?
 *    - Component tree:
 *        Tabs (owns activeId)
 *        ├── div role="tablist"
 *        │   └── button role="tab" × n  (aria-selected, tabIndex 0 / -1)
 *        └── div role="tabpanel" × n    (hidden unless active)
 *    - State shape:
 *        activeId: string       <- the only state (id, not index)
 *        DERIVED: the active panel, the enabled tab list for arrow keys
 *    - Suggested 60–90 min plan:
 *        0–10  clarify, sketch
 *        10–25 click-to-switch version
 *        25–45 ARIA roles + roving tabindex + arrow/Home/End
 *        45–60 disabled tabs, controlled/uncontrolled API
 *        60–75 tests
 *        75–90 follow-ups (URL sync, lazy panels, compound API)
 *    - Edge cases: defaultId that is disabled or missing (fall back to the
 *      first enabled tab), all tabs disabled, a single tab, an empty list.
 */
import { useId, useRef, useState } from 'react';

export const meta = {
  title: 'Tabs (tablist / tab / tabpanel roles, arrow keys)',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

export const TABS = [
  { id: 'profile', label: 'Profile', content: 'Your name and photo.' },
  { id: 'billing', label: 'Billing', content: 'Cards and invoices.' },
  { id: 'security', label: 'Security', content: 'Password and 2FA.', disabled: true },
  { id: 'team', label: 'Team', content: 'Invite your teammates.' },
];

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST WORKING VERSION (under time pressure)
// ==========================================================================
/*
 * Logic: `active` index in state; a row of buttons sets it; render
 * items[active].content.
 *
 * It works with a mouse and even with Tab + Enter (they are buttons). Limits:
 *   - No roles: a screen reader hears "button, button, button", not "tab 2 of 4,
 *     selected".
 *   - Every tab is its own Tab stop; arrow keys do nothing.
 *   - The disabled flag is ignored.
 *   - Only the active panel is mounted, so typing in a panel and switching
 *     away loses that text (sometimes that is what you want — ask!).
 *
 * Time: O(1) per click. Render: O(n) buttons.
 */
export function NaiveTabs({ items = TABS }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div>
        {items.map((t, i) => (
          <button key={t.id} onClick={() => setActive(i)} style={{ fontWeight: i === active ? 700 : 400 }}>
            {t.label}
          </button>
        ))}
      </div>
      <div data-testid="naive-panel" style={{ padding: 8 }}>
        {items[active]?.content}
      </div>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CLEAN, ACCESSIBLE, REUSABLE
// ==========================================================================
/*
 * Why approach 1 can be improved: tabs have a well-known ARIA pattern; the
 * interviewer expects roles, aria-selected, aria-controls and arrow keys.
 *
 * Logic:
 *   - activeId (controlled via `value` + `onChange`, or uncontrolled via
 *     `defaultValue`). If the given id is missing/disabled, fall back to the
 *     first enabled tab.
 *   - Roving tabindex: active tab has tabIndex=0, others -1. So Tab enters the
 *     list on the active tab and the next Tab leaves the list.
 *   - onKeyDown on the tablist: compute the next ENABLED index with wrapping,
 *     select it (automatic activation) and focus it.
 *   - All panels stay mounted with `hidden` (keeps their state, aria-controls
 *     always has a target). Panel gets tabIndex=0 so keyboard users can reach
 *     panels that contain no focusable element.
 *
 * Code explanation:
 *   nextEnabledIndex(items, from, step) -> walks forward/backward, wrapping,
 *     skipping disabled. Returns `from` if nothing else is enabled.
 *   tabRefs -> DOM nodes, only used to move focus.
 *
 * Dry run (TABS, active = profile(0)), ArrowRight:
 *   step +1 -> 1 billing (enabled) -> select + focus billing
 *   ArrowRight -> 2 security disabled -> 3 team -> select team
 *   ArrowRight -> 4 wraps to 0 profile
 *
 * Time: O(n) worst case per arrow key (skipping disabled tabs). Render: O(n).
 */
export function nextEnabledIndex(items, from, step) {
  const n = items.length;
  for (let k = 1; k <= n; k++) {
    const i = (((from + step * k) % n) + n) % n;
    if (!items[i].disabled) return i;
  }
  return from;
}

function firstEnabledId(items) {
  return items.find((t) => !t.disabled)?.id;
}

function resolveActive(items, id) {
  const tab = items.find((t) => t.id === id);
  return tab && !tab.disabled ? id : firstEnabledId(items);
}

export function Tabs({ items = TABS, defaultValue, value, onChange, label = 'Tabs' }) {
  const [internal, setInternal] = useState(() => resolveActive(items, defaultValue));
  const isControlled = value !== undefined;
  const activeId = resolveActive(items, isControlled ? value : internal);
  const baseId = useId();
  const tabRefs = useRef([]);

  function select(id) {
    if (!isControlled) setInternal(id);
    if (id !== activeId) onChange?.(id);
  }

  function handleKeyDown(e) {
    const current = items.findIndex((t) => t.id === activeId);
    let next;
    if (e.key === 'ArrowRight') next = nextEnabledIndex(items, current, 1);
    else if (e.key === 'ArrowLeft') next = nextEnabledIndex(items, current, -1);
    else if (e.key === 'Home') next = nextEnabledIndex(items, -1, 1);
    else if (e.key === 'End') next = nextEnabledIndex(items, items.length, -1);
    else return;
    e.preventDefault();
    select(items[next].id);
    tabRefs.current[next]?.focus();
  }

  if (items.length === 0) return <p>No tabs.</p>;

  return (
    <div>
      <div role="tablist" aria-label={label} onKeyDown={handleKeyDown} style={{ display: 'flex', gap: 4 }}>
        {items.map((t, i) => {
          const selected = t.id === activeId;
          return (
            <button
              key={t.id}
              ref={(el) => (tabRefs.current[i] = el)}
              role="tab"
              id={`${baseId}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${t.id}`}
              aria-disabled={t.disabled || undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => !t.disabled && select(t.id)}
              style={{
                borderBottom: selected ? '2px solid currentColor' : '2px solid transparent',
                opacity: t.disabled ? 0.5 : 1,
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {items.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${baseId}-panel-${t.id}`}
          aria-labelledby={`${baseId}-tab-${t.id}`}
          hidden={t.id !== activeId}
          tabIndex={0}
          style={{ padding: 8 }}
        >
          {t.content}
        </div>
      ))}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Headless hook: `useTabs(items)` returns `getTabProps(id)` and
 *    `getPanelProps(id)` (prop getters). The consumer renders any markup and
 *    spreads the props. Same logic as Approach 2, zero opinions on styling.
 *    + Maximum flexibility (design systems do this).
 *    - The consumer can forget to spread the props and break a11y.
 *
 * B) Compound components: <Tabs><TabList><Tab id="a"/></TabList>
 *    <TabPanel id="a"/></Tabs> with context
 *    (see 05-advanced-patterns/03-compound-components).
 *
 * C) URL as state: `?tab=billing` with useSearchParams. Shareable, survives
 *    reload, the back button switches tabs (ask if they want that!).
 *
 * D) Manual activation: arrows only move FOCUS; Enter/Space selects. Use it
 *    when showing a panel is expensive (it fetches data).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Offer A or B when they ask
 * for "a reusable component for a design system".
 */
export function useTabs(items, defaultValue) {
  const [activeId, setActiveId] = useState(() => resolveActive(items, defaultValue));
  const baseId = useId();
  const refs = useRef({});

  function getTabProps(id) {
    const index = items.findIndex((t) => t.id === id);
    const tab = items[index];
    return {
      role: 'tab',
      id: `${baseId}-t-${id}`,
      'aria-selected': id === activeId,
      'aria-controls': `${baseId}-p-${id}`,
      'aria-disabled': tab.disabled || undefined,
      tabIndex: id === activeId ? 0 : -1,
      ref: (el) => (refs.current[id] = el),
      onClick: () => !tab.disabled && setActiveId(id),
      onKeyDown: (e) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = items[nextEnabledIndex(items, index, step)].id;
        setActiveId(next);
        refs.current[next]?.focus();
      },
    };
  }

  function getPanelProps(id) {
    return {
      role: 'tabpanel',
      id: `${baseId}-p-${id}`,
      'aria-labelledby': `${baseId}-t-${id}`,
      hidden: id !== activeId,
      tabIndex: 0,
    };
  }

  return { activeId, setActiveId, getTabProps, getPanelProps };
}

export function HeadlessTabsExample({ items = TABS }) {
  const { getTabProps, getPanelProps } = useTabs(items);
  return (
    <div>
      <div role="tablist" aria-label="Headless tabs">
        {items.map((t) => (
          <button key={t.id} {...getTabProps(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {items.map((t) => (
        <section key={t.id} {...getPanelProps(t.id)}>
          {t.content}
        </section>
      ))}
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Automatic vs manual activation?" -> Automatic (select on arrow) is
 *    fine when panels are instant; manual when switching is costly.
 * 2. "Lazy-load panel content." -> Render content only for the active tab,
 *    or keep a `visited` set so a panel mounts on first visit then stays.
 *    Combine with React.lazy + Suspense for heavy panels.
 * 3. "Sync with the URL." -> Controlled mode: value from searchParams,
 *    onChange writes it (replace, not push, unless back should switch tabs).
 * 4. "Vertical tabs?" -> aria-orientation="vertical" and use ArrowUp/Down.
 * 5. "Closable / addable tabs?" -> Tabs come from state; when closing the
 *    active one, select its neighbour first.
 * 6. "Animated underline indicator." -> Measure the active tab
 *    (offsetLeft/offsetWidth) in useLayoutEffect and transform a single bar.
 * 7. "Overflow with many tabs." -> Horizontal scroll + scrollIntoView on
 *    the active tab, or a "More" dropdown.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. aria-selected on the panel, or role="tab" without a role="tablist" parent.
 * 2. Every tab has tabIndex 0 -> users tab through 10 tabs to reach content.
 * 3. Using the native `disabled` attribute -> the tab can't be focused or
 *    announced. aria-disabled keeps it discoverable.
 * 4. Storing the active INDEX: inserting a tab before it silently changes
 *    which tab is active. Store the id.
 * 5. Changing selection with arrow keys but not moving focus (or the reverse).
 * 6. Unmounting panels that hold form input without asking whether state
 *    should survive the switch.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 03-tabs` (see 03-tabs.test.jsx).
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive (no roles, no arrows)</h3>
        <NaiveTabs />
      </section>
      <section>
        <h3>Approach 2: accessible (focus a tab, use arrows)</h3>
        <Tabs label="Account settings" />
      </section>
      <section>
        <h3>Approach 3: headless useTabs</h3>
        <HeadlessTabsExample />
      </section>
    </div>
  );
}
