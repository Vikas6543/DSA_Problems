/**
 * ==========================================================================
 * DOM & Browser | Q02: Event Delegation
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You have a list with 1,000 <li> items (and items get added/removed
 *    dynamically). Handle clicks on every item WITHOUT attaching 1,000
 *    listeners. Then write a reusable helper:
 *
 *        delegate(parent, eventType, selector, handler) -> unsubscribe()
 *
 *    The handler runs only when the click happened on an element matching
 *    `selector` (or INSIDE such an element), and that element is inside
 *    `parent`. Inside the handler, the matched element is passed in.
 *
 *    Examples:
 *      <ul id="list"><li class="item"><span>A</span></li></ul>
 *      click on <span>A</span>  -> handler called with the <li class="item">
 *      click on the <ul> itself -> handler NOT called
 *      a new <li class="item"> added later -> works automatically
 *
 *    Constraints: selector support for the Node demo: "tag", ".class",
 *    "#id", "[data-x]" (simple selectors). In the browser use el.matches().
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: delegation = put ONE listener on a common
 *      ancestor and use bubbling. Inside, find which child was really
 *      clicked using event.target (and walk up with closest()).
 *      Ask: "Should it work for items added later?" (yes — that's the point),
 *      "Do we need to support events that don't bubble, like focus?"
 *    - Identifying the expected output: an unsubscribe function; handler
 *      called with (event, matchedElement).
 *    - Thinking about a solution: simplest = check `event.target.matches(sel)`.
 *      That breaks when the click lands on a CHILD of the item (the <span>).
 *      Improve: walk up from target to parent with closest(), and make sure
 *      the match is still INSIDE parent (closest could escape above it).
 *    - Edge cases: click on nested child, click on the container itself,
 *      a matching element OUTSIDE the container (closest walks past parent),
 *      non-bubbling events (focus -> use focusin), target is a text node
 *      (old browsers), stopPropagation in a child handler kills delegation.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 */

// --------------------------------------------------------------------------
// Tiny mock DOM so this file runs in Node (only what we need).
// --------------------------------------------------------------------------
class MockElement {
  constructor(tagName, { id = '', className = '', dataset = {} } = {}) {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.classList = new Set(className.split(/\s+/).filter(Boolean));
    this.dataset = dataset;
    this.parentElement = null;
    this.children = [];
    this._listeners = {};
  }
  appendChild(child) { child.parentElement = this; this.children.push(child); return child; }
  removeChild(child) { this.children = this.children.filter((c) => c !== child); child.parentElement = null; }
  // Simple selector matcher: tag | .class | #id | [data-key]
  matches(sel) {
    if (sel.startsWith('.')) return this.classList.has(sel.slice(1));
    if (sel.startsWith('#')) return this.id === sel.slice(1);
    if (sel.startsWith('[data-')) return sel.slice(6, -1).replace(/-([a-z])/g, (_, c) => c.toUpperCase()) in this.dataset;
    return this.tagName === sel.toUpperCase();
  }
  closest(sel) {
    for (let el = this; el; el = el.parentElement) if (el.matches(sel)) return el;
    return null;
  }
  contains(other) {
    for (let el = other; el; el = el.parentElement) if (el === this) return true;
    return false;
  }
  addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this._listeners[type] = (this._listeners[type] || []).filter((f) => f !== fn); }
  // Bubble-only dispatch is enough for delegation.
  dispatch(type) {
    const event = { type, target: this, currentTarget: null, _stop: false, stopPropagation() { this._stop = true; } };
    for (let el = this; el && !event._stop; el = el.parentElement) {
      event.currentTarget = el;
      for (const fn of (el._listeners[type] || []).slice()) fn.call(el, event);
    }
  }
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (one listener per item)
// ==========================================================================
/*
 * Logic: loop over all items and attach a click listener to each one.
 *
 * Code explanation: items.forEach(li => li.addEventListener('click', ...)).
 *
 * Dry run: 3 items -> 3 listeners -> click item 2 -> its own listener runs.
 *   Add item 4 later -> NO listener -> clicking it does nothing (bug!).
 *
 * Problems: O(n) listeners = more memory + slower setup; new items need
 * manual wiring; removed items must be cleaned up to avoid leaks.
 *
 * Time: O(n) setup (double the items -> double the work). Space: O(n)
 * listener closures.
 */
function attachToEachItem(items, handler) {
  const cleanups = items.map((item) => {
    const fn = (e) => handler(e, item);
    item.addEventListener('click', fn);
    return () => item.removeEventListener('click', fn);
  });
  return () => cleanups.forEach((c) => c());
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (delegate with closest + contains)
// ==========================================================================
/*
 * Why better: ONE listener on the parent, works for future children.
 *
 * Logic:
 *   1. Listen on `parent`.
 *   2. On event, matched = event.target.closest(selector).
 *   3. If matched exists AND parent.contains(matched) -> call handler.
 *      (contains check prevents matching an ancestor ABOVE the parent, e.g.
 *       parent is inside a <div class="item"> too.)
 *   4. Return unsubscribe that removes the single listener.
 *
 * Dry run: <ul> > <li.item> > <span>. Click span.
 *   | step | value                          |
 *   | target | span                         |
 *   | closest('.item') | li                 |
 *   | ul.contains(li) | true -> handler(li) |
 *
 * Time: setup O(1); per event O(d) where d = depth from target to parent
 * (closest walks up). Space: O(1) — one listener regardless of item count.
 *
 * WHY it works: bubbling guarantees every click inside the parent reaches
 * the parent's listener; closest() recovers WHICH item it came from.
 */
function delegate(parent, type, selector, handler) {
  const listener = function (event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return; // text nodes etc.
    const matched = target.closest(selector);
    if (matched && parent.contains(matched) && matched !== parent) {
      handler.call(matched, event, matched);
    }
  };
  parent.addEventListener(type, listener);
  return () => parent.removeEventListener(type, listener);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Manual walk-up loop (when closest() is not available, e.g. IE11):
 *    Pros: no dependency on closest, stops at parent naturally (no contains).
 *    Cons: a bit more code.
 *
 * B) Data-attribute action routing — very common in real apps:
 *      <button data-action="delete" data-id="3">
 *    One listener reads target.closest('[data-action]').dataset.action and
 *    calls actions[action](id). Pros: scales to many button types.
 *
 * C) Just `event.target.matches(selector)` — simplest, but fails when the
 *    click is on a nested child (icon inside a button). Avoid.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (closest + contains). Mention
 * the manual loop as a fallback and data-action routing as the real-world
 * pattern.
 */
function delegateManualWalk(parent, type, selector, handler) {
  const listener = (event) => {
    let el = event.target;
    while (el && el !== parent) {
      if (el.matches && el.matches(selector)) return handler.call(el, event, el);
      el = el.parentElement;
    }
  };
  parent.addEventListener(type, listener);
  return () => parent.removeEventListener(type, listener);
}

function delegateActions(parent, actions) {
  return delegate(parent, 'click', '[data-action]', (event, el) => {
    const fn = actions[el.dataset.action];
    if (fn) fn(el.dataset, event);
  });
}

// Browser demo. Paste into the browser console / an HTML page to see the DOM part.
function browserDemo() {
  const ul = document.createElement('ul');
  ul.innerHTML = '<li class="item"><b>One</b></li><li class="item">Two</li>';
  document.body.appendChild(ul);
  delegate(ul, 'click', '.item', (e, li) => console.log('clicked', li.textContent));
  const li = document.createElement('li');
  li.className = 'item';
  li.textContent = 'Added later (still works)';
  ul.appendChild(li);
}
if (typeof document !== 'undefined') browserDemo();

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Benefits? -> fewer listeners, less memory, dynamic children handled,
 *    easier cleanup (one removeEventListener).
 * 2. Downsides? -> doesn't work for non-bubbling events (use focusin /
 *    focusout, or capture: true); a child's stopPropagation breaks it;
 *    slightly more work per event (closest walk).
 * 3. How does React do it? -> React 17+ attaches one listener per event
 *    type on the root container and dispatches synthetic events itself.
 * 4. mouseenter can't be delegated — what then? -> use mouseover/mouseout
 *    and check relatedTarget.
 * 5. How to delegate focus? -> 'focusin' bubbles, or addEventListener('focus',
 *    fn, true) to catch it in capture phase.
 * 6. How to pass the item id? -> data-id attribute, read via dataset.
 * 7. What if the table has 100k rows? -> delegation + virtualization
 *    (render only visible rows).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using event.target directly: clicking <i> inside <button> gives the <i>.
 *      if (e.target.matches('button')) ...   // misses icon clicks
 * 2. Forgetting parent.contains(matched): closest can match an ancestor
 *    OUTSIDE the container.
 * 3. Using event.currentTarget as the item — it's always the parent here.
 * 4. Delegating 'focus'/'blur'/'mouseenter' (they don't bubble).
 * 5. Not returning an unsubscribe -> listener leaks on component unmount.
 * 6. Attaching the delegate to document for everything — works, but every
 *    click in the app runs your handler; scope it to the nearest container.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

function buildList() {
  const outer = new MockElement('div', { className: 'item' }); // tricky ancestor
  const ul = outer.appendChild(new MockElement('ul', { id: 'list' }));
  const items = ['a', 'b', 'c'].map((id) => {
    const li = ul.appendChild(new MockElement('li', { className: 'item', id }));
    li.appendChild(new MockElement('span'));
    return li;
  });
  return { outer, ul, items };
}

// Approach 1
{
  const { ul, items } = buildList();
  const log = [];
  attachToEachItem(items, (e, li) => log.push(li.id));
  items[1].dispatch('click');
  const late = ul.appendChild(new MockElement('li', { className: 'item', id: 'late' }));
  late.dispatch('click');
  check('Approach 1: per-item works, but NEW item is missed', log, ['b']);
}

for (const [name, fn] of [['delegate', delegate], ['delegateManualWalk', delegateManualWalk]]) {
  const { ul, items } = buildList();
  const log = [];
  const off = fn(ul, 'click', '.item', (e, li) => log.push(li.id));
  items[0].children[0].dispatch('click'); // click the inner <span>
  items[2].dispatch('click');
  ul.dispatch('click'); // container itself: ignored (outer .item is outside)
  const late = ul.appendChild(new MockElement('li', { className: 'item', id: 'late' }));
  late.dispatch('click');
  check(`${name}: nested click, direct click, new item; container ignored`, log, ['a', 'c', 'late']);
  off();
  items[0].dispatch('click');
  check(`${name}: unsubscribe removes the listener`, log.length, 3);
}

// data-action routing
{
  const root = new MockElement('div');
  const del = root.appendChild(new MockElement('button', { dataset: { action: 'delete', id: '7' } }));
  const icon = del.appendChild(new MockElement('i'));
  const log = [];
  delegateActions(root, { delete: (d) => log.push(`delete ${d.id}`) });
  icon.dispatch('click');
  check('Approach 3: data-action routing via nested icon', log, ['delete 7']);
}

// stopPropagation in child breaks delegation
{
  const { ul, items } = buildList();
  const log = [];
  delegate(ul, 'click', '.item', (e, li) => log.push(li.id));
  items[0].addEventListener('click', (e) => e.stopPropagation());
  items[0].dispatch('click');
  check('child stopPropagation prevents delegated handler', log, []);
}
