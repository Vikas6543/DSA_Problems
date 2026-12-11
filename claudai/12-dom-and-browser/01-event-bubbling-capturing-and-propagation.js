/**
 * ==========================================================================
 * DOM & Browser | Q01: Event Bubbling, Capturing and Propagation
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Explain how a DOM event travels through the tree (capture -> target ->
 *    bubble), and the difference between:
 *      - event.stopPropagation()
 *      - event.stopImmediatePropagation()
 *      - event.preventDefault()
 *    Then SIMULATE the propagation algorithm in plain JS (a mock tree) so we
 *    can prove the order of listener calls in Node.
 *
 *    Example tree:   html > body > div#parent > button#child
 *    Listeners: capture + bubble listeners on every node. Click on button.
 *    Expected order:
 *      capture html -> capture body -> capture div -> target button (capture)
 *      -> target button (bubble) -> bubble div -> bubble body -> bubble html
 *
 *    Example 2: div's bubble listener calls stopPropagation()
 *      -> body and html bubble listeners never run.
 *
 *    Example 3: button has two listeners, the first calls
 *      stopImmediatePropagation() -> the second listener on the SAME button
 *      does not run either, and nothing above it runs.
 *
 *    Constraints: a node can have many listeners per phase; listeners on one
 *    node run in the order they were added.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the interviewer wants to know that an event
 *      does NOT just fire on the element you clicked. The browser builds a
 *      "propagation path" (target + all ancestors) ONCE, then walks it down
 *      (capturing) and up (bubbling).
 *      Questions to ask: "Do you want me to cover focus/blur (which don't
 *      bubble)?", "Should I talk about passive listeners / once?".
 *    - Identifying the expected output: for the simulation, an array of
 *      strings describing which listener ran, in order.
 *    - Thinking about a solution: compute path = [target, parent, ..., root].
 *      Capture phase: iterate the path from root down to the parent of target.
 *      Target phase: run target listeners. Bubble phase: iterate from parent
 *      of target up to root. Check a "stopped" flag between nodes.
 *    - Edge cases: event that does not bubble (bubbles: false), stop during
 *      capture (bubble never happens), listener added during dispatch (path
 *      is already fixed; new listeners on the CURRENT node don't run in
 *      modern browsers), preventDefault with cancelable: false (ignored).
 *
 *    KEY FACTS TO SAY OUT LOUD
 *    - addEventListener(type, fn, true) or { capture: true } -> capture phase.
 *      Default (false) -> bubble phase.
 *    - event.target = the element where the event originated (deepest).
 *      event.currentTarget = the element whose listener is running now.
 *    - event.eventPhase: 1 = CAPTURING, 2 = AT_TARGET, 3 = BUBBLING.
 *    - stopPropagation(): finish the listeners on the CURRENT node, but don't
 *      go to the next node.
 *    - stopImmediatePropagation(): stop right now, even other listeners on
 *      the same node are skipped.
 *    - preventDefault(): has NOTHING to do with propagation. It cancels the
 *      browser's default action (follow link, submit form, check checkbox).
 *      Propagation continues normally.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (naive: bubble-only simulation)
// ==========================================================================
/*
 * Logic in simple English:
 *   The first thing most people think of: "events bubble up". So walk from
 *   the target up to the root and call every listener. That models bubbling
 *   only — it ignores capture listeners and stopImmediatePropagation.
 *
 * Code explanation:
 *   - Mock node: { name, parent, listeners: [{ fn, capture }] }.
 *   - Walk node = target; while node: call its non-capture listeners; if the
 *     event was stopped, break; node = node.parent.
 *
 * Dry run (button -> div -> body, div calls stopPropagation):
 *   | node   | listeners run | stopped? |
 *   | button | bubble button | no       |
 *   | div    | bubble div    | yes      | -> break, body never runs
 *
 * What's wrong / limited: no capture phase, no "immediate" stop, ignores
 * preventDefault. Good as a first step, not complete.
 *
 * Time: O(d * L) — d = depth of the tree, L = listeners per node. Deeper
 * tree -> more nodes to visit.  Space: O(1) extra (we just walk pointers).
 */
function createNode(name, parent = null) {
  return { name, parent, listeners: [] };
}
function addListener(node, fn, capture = false) {
  node.listeners.push({ fn, capture });
}

function dispatchBubbleOnly(target, type) {
  const event = {
    type,
    target,
    currentTarget: null,
    _stop: false,
    stopPropagation() { this._stop = true; },
  };
  let node = target;
  while (node) {
    event.currentTarget = node;
    for (const l of node.listeners) {
      if (!l.capture) l.fn(event);
    }
    if (event._stop) break;
    node = node.parent;
  }
  return event;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (full, spec-like capture/target/bubble model)
// ==========================================================================
/*
 * Why approach 1 can be improved: real browsers run THREE phases and support
 * stopImmediatePropagation + preventDefault. We model the DOM spec closely.
 *
 * Logic:
 *   1. Build path once: [target, parent, ..., root]. (Spec: path is fixed at
 *      dispatch time, so moving nodes during dispatch doesn't change it.)
 *   2. CAPTURE: for i from path.length-1 down to 1 -> run capture listeners.
 *   3. AT_TARGET: run target listeners. (Modern Chrome/Firefox run target's
 *      capture listeners first, then its bubble listeners.)
 *   4. BUBBLE (only if event.bubbles): for i from 1 up to path.length-1 ->
 *      run non-capture listeners.
 *   Between nodes check `stopped`. Between listeners check `stoppedImmediate`.
 *   We copy the listener list before looping, so listeners added during
 *   dispatch don't run in this dispatch (same as browsers).
 *
 * Dry run (click button; div bubble listener calls stopPropagation):
 *   | step | phase   | node   | stopped after? |
 *   | 1    | CAPTURE | html   | no             |
 *   | 2    | CAPTURE | body   | no             |
 *   | 3    | CAPTURE | div    | no             |
 *   | 4    | TARGET  | button | no             |
 *   | 5    | BUBBLE  | div    | YES            |  -> body/html bubble skipped
 *
 * Time: O(d * L) — each node visited at most twice (down + up).
 * Space: O(d) — the path array holds every ancestor.
 *
 * WHY it works: separating "stop the walk" (stopPropagation) from "stop the
 * inner loop too" (stopImmediatePropagation) is exactly the spec's two flags:
 * "stop propagation flag" and "stop immediate propagation flag".
 */
const PHASE = { NONE: 0, CAPTURING: 1, AT_TARGET: 2, BUBBLING: 3 };

function dispatchEventSim(target, type, { bubbles = true, cancelable = true } = {}) {
  const event = {
    type,
    target,
    bubbles,
    cancelable,
    currentTarget: null,
    eventPhase: PHASE.NONE,
    defaultPrevented: false,
    _stop: false,
    _stopImmediate: false,
    stopPropagation() { this._stop = true; },
    stopImmediatePropagation() { this._stop = true; this._stopImmediate = true; },
    preventDefault() { if (this.cancelable) this.defaultPrevented = true; },
  };

  // 1. Build the path once.
  const path = [];
  for (let n = target; n; n = n.parent) path.push(n);

  const invoke = (node, phase, wantCapture) => {
    event.currentTarget = node;
    event.eventPhase = phase;
    const snapshot = node.listeners.slice(); // listeners added now won't run
    for (const l of snapshot) {
      if (wantCapture !== null && l.capture !== wantCapture) continue;
      l.fn(event);
      if (event._stopImmediate) return;
    }
  };

  // 2. Capture phase: root -> parent of target.
  for (let i = path.length - 1; i >= 1; i--) {
    invoke(path[i], PHASE.CAPTURING, true);
    if (event._stop) return finish();
  }
  // 3. At target: capture listeners first, then bubble listeners.
  invoke(target, PHASE.AT_TARGET, true);
  if (!event._stopImmediate) invoke(target, PHASE.AT_TARGET, false);
  if (event._stop) return finish();
  // 4. Bubble phase: parent of target -> root.
  if (bubbles) {
    for (let i = 1; i < path.length; i++) {
      invoke(path[i], PHASE.BUBBLING, false);
      if (event._stop) break;
    }
  }
  return finish();

  function finish() {
    event.currentTarget = null;
    event.eventPhase = PHASE.NONE;
    // Like real dispatchEvent: returns false if default was prevented.
    return { event, notCanceled: !event.defaultPrevented };
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Use Node's REAL EventTarget (Node 15+). It implements listeners,
 *    stopImmediatePropagation and preventDefault — but it has NO tree, so
 *    there is no capture/bubble walk. Good to prove "immediate" behaviour.
 *      Pros: real implementation.  Cons: no parent chain.
 *
 * B) Real browser demo (guarded below). Pros: the truth. Cons: needs a page.
 *
 * C) Recursive dispatch: capture(node) { if(node.parent) capture(parent); run }
 *    Pros: elegant. Cons: harder to stop early cleanly; recursion depth.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: explain with Approach 2's mental model
 * (path built once, three phases, two stop flags). If asked to code it,
 * write Approach 2; it shows you understand the spec, not just "it bubbles".
 */
function realEventTargetDemo() {
  const log = [];
  const et = new EventTarget();
  et.addEventListener('ping', (e) => { log.push('first'); e.stopImmediatePropagation(); });
  et.addEventListener('ping', () => log.push('second')); // skipped
  const ev = new Event('ping', { cancelable: true });
  et.addEventListener('ping2', (e) => e.preventDefault());
  const ev2 = new Event('ping2', { cancelable: true });
  et.dispatchEvent(ev);
  const returned = et.dispatchEvent(ev2); // false because default prevented
  return { log, defaultPrevented: ev2.defaultPrevented, returned };
}

// Browser-only demo. Paste into the browser console / an HTML page to see the DOM part.
function browserDemo() {
  const parent = document.createElement('div');
  const child = document.createElement('button');
  child.textContent = 'Click me';
  parent.appendChild(child);
  document.body.appendChild(parent);
  const phases = ['NONE', 'CAPTURING', 'AT_TARGET', 'BUBBLING'];
  const log = (label) => (e) =>
    console.log(label, phases[e.eventPhase], 'target=', e.target.tagName, 'current=', e.currentTarget.tagName);
  document.body.addEventListener('click', log('body capture'), true);
  parent.addEventListener('click', log('div capture'), { capture: true });
  child.addEventListener('click', log('button'));
  parent.addEventListener('click', log('div bubble'));
  document.body.addEventListener('click', log('body bubble'));
  child.click();
}
if (typeof document !== 'undefined') browserDemo();

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Which events don't bubble? -> focus, blur, mouseenter, mouseleave, load
 *    (on elements), scroll on elements. Use focusin/focusout for bubbling
 *    versions of focus/blur.
 * 2. target vs currentTarget? -> target = where it started; currentTarget =
 *    whose listener is running (same as `this` in a non-arrow handler).
 * 3. Does `return false` stop anything? -> In addEventListener: NO. Only in
 *    jQuery or inline onclick="return false" (which only prevents default).
 * 4. Does preventDefault stop bubbling? -> No. They are independent.
 * 5. How do you remove a listener? -> removeEventListener with the SAME
 *    function reference and the SAME capture flag; or AbortController signal.
 * 6. What is { passive: true }? -> promise you won't call preventDefault,
 *    lets the browser scroll without waiting for JS (touch/wheel).
 * 7. Why does stopPropagation hurt analytics / delegation? -> handlers on
 *    document (analytics, close-on-outside-click) never see the event.
 * 8. React? -> React 17+ attaches listeners at the root container; its
 *    synthetic event still models capture (onClickCapture) and bubble.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Thinking preventDefault stops bubbling (it doesn't).
 * 2. Removing a capture listener without the capture flag:
 *      el.addEventListener('click', fn, true);
 *      el.removeEventListener('click', fn);        // NOT removed!
 * 3. Using an anonymous function and then trying to remove it.
 * 4. Using `this` inside an arrow handler expecting currentTarget.
 * 5. Calling stopPropagation "just in case" — breaks outside-click handlers.
 * 6. Calling preventDefault in a passive listener (ignored + console warning).
 * 7. Using event.target where you need event.currentTarget (clicking an
 *    <span> inside a <button> gives target = span).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

function buildTree() {
  const html = createNode('html');
  const body = createNode('body', html);
  const div = createNode('div', body);
  const button = createNode('button', div);
  return { html, body, div, button };
}
function listenAll(tree, log) {
  for (const n of Object.values(tree)) {
    addListener(n, () => log.push(`capture ${n.name}`), true);
    addListener(n, () => log.push(`bubble ${n.name}`), false);
  }
}

// Approach 1
{
  const t = buildTree();
  const log = [];
  addListener(t.button, () => log.push('button'));
  addListener(t.div, (e) => { log.push('div'); e.stopPropagation(); });
  addListener(t.body, () => log.push('body'));
  dispatchBubbleOnly(t.button, 'click');
  check('Approach 1: bubble-only stops at div', log, ['button', 'div']);
}

// Approach 2: full order
{
  const t = buildTree();
  const log = [];
  listenAll(t, log);
  dispatchEventSim(t.button, 'click');
  check('Approach 2: full capture -> target -> bubble order', log, [
    'capture html', 'capture body', 'capture div',
    'capture button', 'bubble button',
    'bubble div', 'bubble body', 'bubble html',
  ]);
}
// stopPropagation during bubble at div
{
  const t = buildTree();
  const log = [];
  listenAll(t, log);
  addListener(t.div, (e) => { log.push('div second'); e.stopPropagation(); });
  dispatchEventSim(t.button, 'click');
  check('stopPropagation: other div listeners still run, body/html skipped', log.slice(-3), [
    'bubble button', 'bubble div', 'div second',
  ]);
}
// stopImmediatePropagation on target
{
  const t = buildTree();
  const log = [];
  addListener(t.button, (e) => { log.push('b1'); e.stopImmediatePropagation(); });
  addListener(t.button, () => log.push('b2'));
  addListener(t.div, () => log.push('div'));
  dispatchEventSim(t.button, 'click');
  check('stopImmediatePropagation skips same-node + ancestors', log, ['b1']);
}
// stop during capture
{
  const t = buildTree();
  const log = [];
  listenAll(t, log);
  addListener(t.body, (e) => e.stopPropagation(), true);
  dispatchEventSim(t.button, 'click');
  check('stop in capture: target never reached', log, ['capture html', 'capture body']);
}
// preventDefault does not stop propagation
{
  const t = buildTree();
  const log = [];
  addListener(t.button, (e) => { e.preventDefault(); log.push('button'); });
  addListener(t.html, () => log.push('html'));
  const { event, notCanceled } = dispatchEventSim(t.button, 'click');
  check('preventDefault: still bubbles', log, ['button', 'html']);
  check('preventDefault: defaultPrevented true, dispatch returns false', [event.defaultPrevented, notCanceled], [true, false]);
}
// cancelable false
{
  const t = buildTree();
  addListener(t.button, (e) => e.preventDefault());
  const { event } = dispatchEventSim(t.button, 'x', { cancelable: false });
  check('preventDefault ignored when cancelable=false', event.defaultPrevented, false);
}
// non-bubbling event
{
  const t = buildTree();
  const log = [];
  listenAll(t, log);
  dispatchEventSim(t.button, 'focus', { bubbles: false });
  check('bubbles:false -> capture still runs, no bubble', log, [
    'capture html', 'capture body', 'capture div', 'capture button', 'bubble button',
  ]);
}
// listener added during dispatch does not run
{
  const t = buildTree();
  const log = [];
  addListener(t.button, () => { log.push('a'); addListener(t.button, () => log.push('late')); });
  dispatchEventSim(t.button, 'click');
  check('listener added during dispatch skipped this time', log, ['a']);
}
// Approach 3: real EventTarget
check('Approach 3: real EventTarget', realEventTargetDemo(), {
  log: ['first'], defaultPrevented: true, returned: false,
});
