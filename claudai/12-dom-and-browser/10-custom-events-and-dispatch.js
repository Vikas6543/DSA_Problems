/**
 * ==========================================================================
 * DOM & Browser | Q10: Custom Events and dispatchEvent
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Components often need to talk without knowing each other. Show how to:
 *      - create and dispatch a custom event with data:
 *            new CustomEvent('cart:add', { detail: { id: 7 }, bubbles: true })
 *      - listen with addEventListener, read event.detail
 *      - make your OWN class an event source by extending EventTarget
 *      - cancel an action: listener calls preventDefault() and the
 *        dispatcher checks the return value of dispatchEvent()
 *
 *    Examples:
 *      cart.addItem({ id: 1 })  -> listeners of 'item-added' get detail {id:1}
 *      a 'before-remove' listener calls preventDefault()
 *          -> cart.removeItem(1) returns false and the item stays
 *      listener added with { once: true } runs only the first time
 *
 *    Node 24 has EventTarget, Event and CustomEvent built in, so this file
 *    runs the REAL APIs (not mocks). Only the bubbling-through-DOM demo
 *    needs a browser.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it's the observer / pub-sub pattern, but
 *      using the platform's API instead of a hand-written emitter.
 *      Ask: "Should the event bubble through the DOM?", "Must listeners be
 *      able to cancel?", "Is it inside a Web Component (composed: true to
 *      cross shadow DOM)?"
 *    - Identifying the expected output: listeners get an Event object with
 *      `type` and `detail`; dispatchEvent returns false if canceled.
 *    - Thinking about a solution: first write a tiny emitter (to show you
 *      understand the pattern), then use EventTarget/CustomEvent (standard,
 *      supports once, signal, preventDefault, capture/bubble in the DOM).
 *    - Edge cases: preventDefault without cancelable: true (ignored),
 *      removing a listener during emit, the same listener added twice
 *      (EventTarget dedupes), errors thrown in a listener (EventTarget keeps
 *      calling the others and reports the error), dispatchEvent is
 *      SYNCHRONOUS.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (hand-written emitter)
// ==========================================================================
/*
 * Logic: Map<type, Function[]>. on() pushes, off() filters, emit() calls
 * each listener with the payload.
 *
 * Dry run:
 *   | call                    | listeners map              | output   |
 *   | on('add', A)            | add: [A]                   |          |
 *   | on('add', B)            | add: [A, B]                |          |
 *   | emit('add', 5)          |                            | A(5) B(5)|
 *   | off('add', A)           | add: [B]                   |          |
 *
 * Limitations: no cancel (preventDefault), no `once`, no standard Event
 * object, an exception in A stops B, duplicates allowed, iterating the live
 * array while a listener calls off() can skip listeners (we copy to fix).
 *
 * Time: emit O(k) for k listeners; off O(k). Space: O(total listeners).
 */
class SimpleEmitter {
  constructor() { this.map = new Map(); }
  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, []);
    this.map.get(type).push(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) {
    const list = this.map.get(type);
    if (list) this.map.set(type, list.filter((f) => f !== fn));
  }
  emit(type, payload) {
    for (const fn of (this.map.get(type) || []).slice()) fn(payload);
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (extend EventTarget + CustomEvent)
// ==========================================================================
/*
 * Why better: EventTarget is the platform standard (DOM elements, window,
 * WebSocket, AbortSignal all use it). We get for free:
 *   - { once: true }, { signal } (remove via AbortController), dedupe
 *   - preventDefault + dispatchEvent() return value for "cancelable" actions
 *   - stopImmediatePropagation, consistent Event objects (type, detail,
 *     timeStamp, defaultPrevented)
 *   - an exception in one listener doesn't stop the others
 *
 * Design: class Cart extends EventTarget.
 *   addItem(item): push, then dispatch 'item-added' with detail.
 *   removeItem(id): dispatch CANCELABLE 'before-remove'. If dispatchEvent
 *   returns false -> someone called preventDefault -> abort, return false.
 *
 * Dry run removeItem(1) with a listener that blocks id 1:
 *   | step                                   | value  |
 *   | dispatch before-remove (cancelable)    |        |
 *   | listener: detail.id === 1 -> preventDefault |   |
 *   | dispatchEvent returns                  | false  |
 *   | removeItem returns                     | false (item kept) |
 *
 * Time: dispatch O(k) listeners. Space: O(listeners).
 * WHY: dispatchEvent is synchronous; by the time it returns, every listener
 * has run, so its boolean is a reliable "allowed?" answer.
 */
class Cart extends EventTarget {
  #items = [];
  get items() { return [...this.#items]; }
  addItem(item) {
    this.#items.push(item);
    this.dispatchEvent(new CustomEvent('item-added', { detail: { item, count: this.#items.length } }));
  }
  removeItem(id) {
    const allowed = this.dispatchEvent(new CustomEvent('before-remove', { detail: { id }, cancelable: true }));
    if (!allowed) return false;
    this.#items = this.#items.filter((i) => i.id !== id);
    this.dispatchEvent(new CustomEvent('item-removed', { detail: { id } }));
    return true;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Subclass Event for typed payloads (nice with TypeScript):
 *      class ItemAddedEvent extends Event { constructor(item) { super('item-added'); this.item = item; } }
 *    Pros: real properties instead of `detail`. Cons: more classes.
 *
 * B) Dispatch on DOM elements with bubbles: true so ANY ancestor (or
 *    document) can listen — great for decoupled widgets. In Web Components
 *    add composed: true so the event crosses the shadow root.
 *
 * C) A global event bus: const bus = new EventTarget(); — simple app-wide
 *    pub/sub without a library. Cons: hidden coupling; hard to trace.
 *
 * D) Node's EventEmitter (node:events) — Node-only API (on/emit/once), not
 *    available in browsers.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write the SimpleEmitter if asked to
 * "implement an event emitter"; otherwise show EventTarget + CustomEvent
 * (Approach 2) and explain cancelable + dispatchEvent's return value.
 */
class ItemAddedEvent extends Event {
  constructor(item) { super('item-added'); this.item = item; }
}

// Browser demo: bubbling custom event through the real DOM.
// Paste into the browser console / an HTML page to see the DOM part.
if (typeof document !== 'undefined') {
  const btn = document.createElement('button');
  btn.textContent = 'Add to cart';
  document.body.appendChild(btn);
  document.addEventListener('cart:add', (e) => console.log('document heard', e.detail, 'from', e.target));
  btn.addEventListener('click', () => {
    btn.dispatchEvent(new CustomEvent('cart:add', { detail: { id: 7 }, bubbles: true, composed: true }));
  });
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Is dispatchEvent sync or async? -> SYNC. Code after it runs after all
 *    listeners. (Native user events like clicks are queued as tasks, but
 *    your dispatchEvent call itself is synchronous.)
 * 2. Event vs CustomEvent? -> CustomEvent adds the `detail` property.
 * 3. Why does my document listener not fire? -> custom events DON'T bubble
 *    by default; pass bubbles: true.
 * 4. Remove many listeners at once? -> pass { signal } from one
 *    AbortController and call controller.abort().
 * 5. What does el.click() vs dispatchEvent(new MouseEvent('click')) do? ->
 *    both run listeners; click() also triggers default activation behavior
 *    (e.g. checkbox toggle). Synthetic events have isTrusted === false.
 * 6. How do React components use custom events? -> usually via props /
 *    context; custom events are used for Web Components interop
 *    (React 19 supports custom element events properly).
 * 7. Implement once() in your emitter? -> wrap: const w = (p) => { off(w); fn(p); }.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Passing data as the 2nd arg directly: new CustomEvent('x', { id: 1 })
 *    -> lost; it must be { detail: { id: 1 } }.
 * 2. Calling preventDefault but forgetting cancelable: true -> no effect.
 * 3. Expecting bubbling without bubbles: true.
 * 4. Event names with uppercase in HTML attributes (onMyEvent) — custom
 *    events have no on* properties; use addEventListener.
 * 5. Re-dispatching the SAME event object while it's being dispatched ->
 *    InvalidStateError; create a new Event each time.
 * 6. Hand-written emitter iterating the live array while off() is called
 *    -> skipped listeners (copy the array first).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

// Approach 1
{
  const em = new SimpleEmitter();
  const log = [];
  const offA = em.on('add', (p) => log.push(`A${p}`));
  em.on('add', (p) => { log.push(`B${p}`); offA(); }); // B removes A during emit
  em.emit('add', 1);
  em.emit('add', 2);
  check('SimpleEmitter: emit, unsubscribe, safe removal during emit', log, ['A1', 'B1', 'B2']);
}

// Approach 2: real EventTarget + CustomEvent
{
  const cart = new Cart();
  const log = [];
  cart.addEventListener('item-added', (e) => log.push(e.detail));
  cart.addItem({ id: 1 });
  cart.addItem({ id: 2 });
  check('CustomEvent detail delivered', log, [{ item: { id: 1 }, count: 1 }, { item: { id: 2 }, count: 2 }]);

  cart.addEventListener('before-remove', (e) => { if (e.detail.id === 1) e.preventDefault(); });
  const removed = [];
  cart.addEventListener('item-removed', (e) => removed.push(e.detail.id));
  check('canceled remove returns false', cart.removeItem(1), false);
  check('allowed remove returns true', cart.removeItem(2), true);
  check('cart state after cancel + remove', [cart.items, removed], [[{ id: 1 }], [2]]);
}
// dispatch is synchronous
{
  const et = new EventTarget();
  const order = [];
  et.addEventListener('ping', () => order.push('listener'));
  order.push('before');
  et.dispatchEvent(new Event('ping'));
  order.push('after');
  check('dispatchEvent is synchronous', order, ['before', 'listener', 'after']);
}
// once, signal, dedupe, cancelable false
{
  const et = new EventTarget();
  let onceCount = 0, signalCount = 0, dupCount = 0;
  et.addEventListener('x', () => onceCount++, { once: true });
  const ac = new AbortController();
  et.addEventListener('x', () => signalCount++, { signal: ac.signal });
  const dup = () => dupCount++;
  et.addEventListener('x', dup);
  et.addEventListener('x', dup); // same fn + same capture -> ignored
  et.dispatchEvent(new Event('x'));
  ac.abort();
  et.dispatchEvent(new Event('x'));
  check('once / AbortSignal / dedupe', [onceCount, signalCount, dupCount], [1, 1, 2]);

  et.addEventListener('y', (e) => e.preventDefault());
  check('preventDefault ignored when not cancelable', et.dispatchEvent(new Event('y')), true);
  check('preventDefault works when cancelable', et.dispatchEvent(new Event('y', { cancelable: true })), false);
}
// stopImmediatePropagation + typed event subclass
{
  const et = new EventTarget();
  const log = [];
  et.addEventListener('item-added', (e) => { log.push(e instanceof ItemAddedEvent ? e.item.name : '?'); e.stopImmediatePropagation(); });
  et.addEventListener('item-added', () => log.push('never'));
  et.dispatchEvent(new ItemAddedEvent({ name: 'pen' }));
  check('Event subclass + stopImmediatePropagation', log, ['pen']);
}
// re-dispatching an event object
{
  const et = new EventTarget();
  const ev = new CustomEvent('z', { detail: 1 });
  let err = null;
  // Browsers throw DOMException "InvalidStateError"; Node throws code ERR_EVENT_RECURSION.
  et.addEventListener('z', () => { try { et.dispatchEvent(ev); } catch (e) { err = e; } });
  et.dispatchEvent(ev);
  check('re-dispatching the same event during dispatch throws', err !== null, true);
}
