/**
 * ==========================================================================
 * Machine Coding | Q03: Accordion and Tabs
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    (a) Accordion: a list of sections (title + content). Clicking a title
 *        expands/collapses its content. Mode "single" = only one open at a
 *        time; mode "multiple" = any number open.
 *    (b) Tabs: a row of tab buttons; exactly ONE panel visible; keyboard
 *        Arrow Left/Right moves between tabs (wrapping), Home/End jump.
 *
 *    Examples:
 *      accordion single, open [0], click 2    -> open [2]
 *      accordion multiple, open [0], click 2  -> open [0, 2]
 *      click an open section                  -> it closes
 *      tabs (3), active 2, ArrowRight          -> active 0 (wraps)
 *
 *    Both are driven by the SAME idea: a tiny state + pure transitions +
 *    render(state). Data: [{ title, content }].
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - REQUIREMENTS CLARIFICATION:
 *        * Single or multiple open?  * Anything open by default?
 *        * Animate height?  * Content from API (lazy load on first open)?
 *        * Keyboard support/ARIA expected? (say yes and do it)
 *        * Tabs: remember last tab in URL hash?
 *    - COMPONENT / STATE DESIGN:
 *        Accordion: { openSet: Set<index> | array, mode }  -> toggle(i)
 *        Tabs:      { active: index, count }               -> select(i), key(k)
 *        Render: button per header with aria-expanded / aria-selected,
 *        panel with `hidden` when closed.
 *    - Thinking about a solution: Approach 1 = toggle classes on click
 *      (classList.toggle) — DOM is the state. Approach 2 = explicit state,
 *      pure functions, render with proper ARIA, one delegated listener.
 *    - Edge cases: empty list, out-of-range index, clicking the open item
 *      in single mode (closes it — or keep one always open? ask), tabs with
 *      0 items, wrapping keyboard navigation, HTML in titles (escape).
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 *
 *    MINIMAL HTML:
 *    <style>.panel[hidden]{display:none} [aria-selected="true"]{font-weight:bold}</style>
 *    <div id="accordion"></div>
 *    <div id="tabs"></div>
 *    <script src="03-accordion-and-tabs.js"></script>
 */

const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (simplest working version: DOM is the state)
// ==========================================================================
/*
 * Logic: each header gets a click listener that toggles an "open" class on
 * its panel. For single mode, first remove "open" from every other panel.
 *
 * Pure core we can test: toggleOpenArraySimple(openFlags, i, single) on a
 * boolean array — exactly what the DOM loop does.
 *
 * Dry run (single mode, flags [T, F, F], click 2):
 *   | step                        | flags     |
 *   | was = flags[2] = F          |           |
 *   | single -> clear all         | F F F     |
 *   | flags[2] = !was             | F F T     |
 *
 * Limitations: state hidden in classes, no ARIA, N listeners, can't easily
 * "open section 3 from code" or persist state.
 *
 * Time: O(n) per click (clear others). Space: O(n).
 */
function toggleOpenArraySimple(flags, i, single) {
  const out = flags.slice();
  const was = out[i];
  if (single) out.fill(false);
  out[i] = !was;
  return out;
}

function mountAccordionSimple(container, items, single = true) {
  container.innerHTML = items
    .map((it) => `<div class="item"><button class="header">${escapeHTML(it.title)}</button><div class="panel">${escapeHTML(it.content)}</div></div>`)
    .join('');
  const panels = [...container.querySelectorAll('.panel')];
  container.querySelectorAll('.header').forEach((h, i) => {
    h.addEventListener('click', () => {
      const was = panels[i].classList.contains('open');
      if (single) panels.forEach((p) => p.classList.remove('open'));
      panels[i].classList.toggle('open', !was);
    });
  });
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (state-driven, ARIA, delegation, keyboard)
// ==========================================================================
/*
 * Accordion state: { open: number[] (sorted), mode: 'single'|'multiple', count }
 *   toggleSection(s, i):
 *     if i out of range -> s
 *     if open includes i -> remove it
 *     else single -> [i] ; multiple -> [...open, i] sorted
 *
 * Tabs state: { active, count }
 *   selectTab(s, i) -> clamp; tabKey(s, key) -> wrap with modulo:
 *     ArrowRight: (active + 1) % count
 *     ArrowLeft:  (active - 1 + count) % count   <- the +count avoids -1
 *
 * Dry run tabs (count 3):
 *   | key        | active |
 *   | start      | 2      |
 *   | ArrowRight | 0      |  (2+1)%3
 *   | ArrowLeft  | 2      |  (0-1+3)%3
 *   | Home       | 0      |
 *   | End        | 2      |
 *
 * Time: O(n) per render. Space: O(n).
 * WHY: state + render makes the UI predictable; ARIA attributes are just
 * derived from the same state (aria-expanded = isOpen).
 */
function createAccordionState(count, { mode = 'single', open = [] } = {}) {
  const valid = [...new Set(open)].filter((i) => i >= 0 && i < count).sort((a, b) => a - b);
  return { count, mode, open: mode === 'single' ? valid.slice(0, 1) : valid };
}
function toggleSection(s, i) {
  if (!Number.isInteger(i) || i < 0 || i >= s.count) return s;
  if (s.open.includes(i)) return { ...s, open: s.open.filter((x) => x !== i) };
  const open = s.mode === 'single' ? [i] : [...s.open, i].sort((a, b) => a - b);
  return { ...s, open };
}

function renderAccordion(s, items, uid = 'acc') {
  return items.map((it, i) => {
    const isOpen = s.open.includes(i);
    return `<h3><button type="button" class="header" data-index="${i}" id="${uid}-h${i}" ` +
      `aria-expanded="${isOpen}" aria-controls="${uid}-p${i}">${escapeHTML(it.title)}</button></h3>` +
      `<div class="panel" id="${uid}-p${i}" role="region" aria-labelledby="${uid}-h${i}"${isOpen ? '' : ' hidden'}>${escapeHTML(it.content)}</div>`;
  }).join('');
}

function createTabsState(count, active = 0) {
  return { count, active: count === 0 ? -1 : Math.min(Math.max(active, 0), count - 1) };
}
function selectTab(s, i) {
  if (!Number.isInteger(i) || i < 0 || i >= s.count) return s;
  return i === s.active ? s : { ...s, active: i };
}
function tabKey(s, key) {
  if (s.count === 0) return s;
  if (key === 'ArrowRight') return { ...s, active: (s.active + 1) % s.count };
  if (key === 'ArrowLeft') return { ...s, active: (s.active - 1 + s.count) % s.count };
  if (key === 'Home') return { ...s, active: 0 };
  if (key === 'End') return { ...s, active: s.count - 1 };
  return s;
}
function renderTabs(s, items, uid = 'tabs') {
  const tabs = items.map((it, i) =>
    `<button type="button" role="tab" id="${uid}-t${i}" data-index="${i}" aria-selected="${i === s.active}" ` +
    `aria-controls="${uid}-p${i}" tabindex="${i === s.active ? 0 : -1}">${escapeHTML(it.title)}</button>`).join('');
  const panels = items.map((it, i) =>
    `<div role="tabpanel" class="panel" id="${uid}-p${i}" aria-labelledby="${uid}-t${i}"${i === s.active ? '' : ' hidden'}>${escapeHTML(it.content)}</div>`).join('');
  return `<div role="tablist">${tabs}</div>${panels}`;
}

function mountAccordion(container, items, options) {
  let state = createAccordionState(items.length, options);
  const paint = () => { container.innerHTML = renderAccordion(state, items, container.id || 'acc'); };
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-index]');
    if (!btn) return;
    state = toggleSection(state, Number(btn.dataset.index));
    paint();
    container.querySelector(`[data-index="${btn.dataset.index}"]`).focus(); // keep focus after re-render
  });
  paint();
}
function mountTabs(container, items, active = 0) {
  let state = createTabsState(items.length, active);
  const paint = (focus) => {
    container.innerHTML = renderTabs(state, items, container.id || 'tabs');
    if (focus) container.querySelector('[aria-selected="true"]').focus();
  };
  container.addEventListener('click', (e) => {
    const t = e.target.closest('[role="tab"]');
    if (t) { state = selectTab(state, Number(t.dataset.index)); paint(true); }
  });
  container.addEventListener('keydown', (e) => {
    if (!e.target.closest('[role="tab"]')) return;
    const next = tabKey(state, e.key);
    if (next !== state) { e.preventDefault(); state = next; paint(true); }
  });
  paint(false);
}

if (typeof document !== 'undefined' && document.getElementById('accordion')) {
  const data = [
    { title: 'What is JS?', content: 'A programming language.' },
    { title: 'What is the DOM?', content: 'A tree of objects representing the page.' },
    { title: 'What is an event?', content: 'Something that happens, like a click.' },
  ];
  mountAccordion(document.getElementById('accordion'), data, { mode: 'single', open: [0] });
  mountTabs(document.getElementById('tabs'), data, 0);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Native <details><summary> — accordion with ZERO JS, keyboard and screen
 *    reader support built in. Since 2024, <details name="group"> makes them
 *    exclusive (single mode) natively. Best real-world answer.
 *
 * B) Accordion state as a Set<number>. Pros: O(1) has/add/delete.
 *    Cons: must copy the Set for immutability.
 *
 * C) Tabs via URL hash (#tab-2) + :target CSS or hashchange listener —
 *    shareable deep links. Pure helper below parses the hash.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (shows state + ARIA +
 * keyboard). Then mention <details>/<summary> — interviewers love that you
 * know the platform can do it.
 */
function toggleSectionSet(openSet, i, single) {
  const next = new Set(single ? [] : openSet);
  if (openSet.has(i)) next.delete(i);
  else next.add(i);
  return next;
}
function tabFromHash(hash, count) {
  const m = /^#tab-(\d+)$/.exec(hash || '');
  const i = m ? Number(m[1]) : 0;
  return i >= 0 && i < count ? i : 0;
}
const detailsAccordionHTML = (items, group = 'faq') =>
  items.map((it) => `<details name="${group}"><summary>${escapeHTML(it.title)}</summary>${escapeHTML(it.content)}</details>`).join('');

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS  (+ accessibility & performance notes)
// ==========================================================================
/*
 * EXTENSIONS:
 * 1. Animate open/close -> CSS grid-template-rows: 0fr -> 1fr transition,
 *    or measure scrollHeight and transition max-height.
 * 2. Lazy content -> fetch on first open, cache it in state (loaded: {}).
 * 3. Nested accordions -> each instance owns its state; stop the click
 *    from toggling the parent (check closest container).
 * 4. Persist open sections / active tab -> localStorage or URL hash.
 * 5. "Expand all / Collapse all" (multiple mode) -> open = all indexes / [].
 * 6. Tabs overflow on mobile -> horizontal scroll or "More" dropdown.
 *
 * ACCESSIBILITY: accordion headers are <button>s inside headings with
 * aria-expanded + aria-controls; panels use `hidden`. Tabs use the WAI-ARIA
 * tabs pattern: role=tablist/tab/tabpanel, aria-selected, roving tabindex
 * (only the active tab is tabbable), arrows move between tabs.
 * PERFORMANCE: one delegated listener; for heavy panels keep them in the
 * DOM and toggle `hidden` instead of re-creating (keeps scroll/form state).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Clickable <div> headers -> no keyboard focus / Enter / Space.
 * 2. Using display:none via inline styles without aria-expanded -> screen
 *    readers don't know the state.
 * 3. (active - 1) % count -> -1 in JS for active 0! Use (active - 1 + count) % count.
 * 4. Single mode bug: closing others but forgetting the clicked one was
 *    already open (it re-opens instead of closing).
 * 5. Re-rendering with innerHTML and losing focus (restore it).
 * 6. Duplicate ids when two widgets exist -> prefix ids with an instance id.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

check('simple single toggle', toggleOpenArraySimple([true, false, false], 2, true), [false, false, true]);
check('simple single close open one', toggleOpenArraySimple([false, true, false], 1, true), [false, false, false]);
check('simple multiple', toggleOpenArraySimple([true, false, false], 2, false), [true, false, true]);

let acc = createAccordionState(3, { mode: 'single', open: [0] });
acc = toggleSection(acc, 2);
check('accordion single: open 2 closes 0', acc.open, [2]);
acc = toggleSection(acc, 2);
check('accordion single: click open one closes it', acc.open, []);
let multi = createAccordionState(3, { mode: 'multiple', open: [0] });
multi = toggleSection(toggleSection(multi, 2), 1);
check('accordion multiple: [0,1,2] sorted', multi.open, [0, 1, 2]);
check('accordion out of range ignored', toggleSection(multi, 9) === multi, true);
check('accordion single init keeps only first', createAccordionState(3, { mode: 'single', open: [2, 1] }).open, [1]);

const items = [{ title: 'A', content: 'a' }, { title: '<B>', content: 'b' }, { title: 'C', content: 'c' }];
const accHtml = renderAccordion(createAccordionState(3, { open: [1] }), items);
check('render accordion: aria-expanded + hidden counts', [(accHtml.match(/aria-expanded="true"/g) || []).length, (accHtml.match(/ hidden/g) || []).length], [1, 2]);
check('render accordion escapes titles', accHtml.includes('&lt;B&gt;'), true);

let tabs = createTabsState(3, 2);
const seq = ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'End', 'Home'].map((k) => (tabs = tabKey(tabs, k)).active);
check('tabs keyboard wrap sequence', seq, [0, 1, 0, 2, 2, 0]);
check('selectTab invalid ignored', selectTab(tabs, -1) === tabs, true);
check('empty tabs', [createTabsState(0).active, tabKey(createTabsState(0), 'ArrowRight').active], [-1, -1]);
const tabHtml = renderTabs(createTabsState(3, 1), items);
check('render tabs: one selected, roving tabindex', [(tabHtml.match(/aria-selected="true"/g) || []).length, (tabHtml.match(/tabindex="0"/g) || []).length], [1, 1]);

check('Set toggle single', [...toggleSectionSet(new Set([0]), 2, true)], [2]);
check('Set toggle multiple close', [...toggleSectionSet(new Set([0, 2]), 2, false)], [0]);
check('tabFromHash', [tabFromHash('#tab-2', 3), tabFromHash('#tab-9', 3), tabFromHash('', 3)], [2, 0, 0]);
check('<details> accordion markup', detailsAccordionHTML([items[0]]), '<details name="faq"><summary>A</summary>a</details>');
