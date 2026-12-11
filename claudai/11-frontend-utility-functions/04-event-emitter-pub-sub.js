/**
 * ==========================================================================
 * Frontend Utility Functions | Q04: Event Emitter / Pub-Sub (on, off, emit, once)
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement an EventEmitter class:
 *      on(event, listener)    -> subscribe; returns an unsubscribe function
 *      off(event, listener)   -> unsubscribe
 *      once(event, listener)  -> subscribe for ONE emit only
 *      emit(event, ...args)   -> call all listeners in subscription order;
 *                                returns true if there were listeners
 *
 *    Example:
 *      const bus = new EventEmitter();
 *      const log = (msg) => console.log('got', msg);
 *      bus.on('message', log);
 *      bus.emit('message', 'hi');    // got hi   -> true
 *      bus.off('message', log);
 *      bus.emit('message', 'bye');   // (nothing) -> false
 *
 *    Real uses: cross-component communication, Node's EventEmitter, DOM
 *    events, WebSocket message routing, analytics bus, micro-frontends.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a registry "event name -> list of
 *      listeners". Ask: "Can the same listener be added twice?" (Node: yes,
 *      it runs twice), "Does off remove all copies or one?", "What happens
 *      if a listener throws?", "Should once listeners be removable via off
 *      with the ORIGINAL function?" (yes — tricky part).
 *    - Identifying the expected output: class with 4 methods.
 *    - Thinking about a solution: Map<string, Function[]>. emit iterates a
 *      COPY of the array (listeners may unsubscribe during emit).
 *      once = wrapper that removes itself, then calls the original; store
 *      the original on the wrapper so off(event, original) works.
 *    - Edge cases: emit with no listeners, off for unknown event/listener,
 *      listener removing itself or another listener during emit, once +
 *      off before emit, listener throwing (should others still run?),
 *      memory leaks (forgetting to unsubscribe), clean up empty arrays.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain object of arrays)
// ==========================================================================
/*
 * Logic: events = {}; on pushes; off filters; emit loops directly.
 *
 * Problems:
 *   - Iterating the live array: if a listener calls off() during emit, the
 *     array shifts and the NEXT listener is skipped.
 *   - Plain object keys: event names like '__proto__' / 'constructor'
 *     collide with Object.prototype.
 *   - No once, no unsubscribe handle.
 *
 * Dry run: on('a', L1); on('a', L2); emit('a') -> L1(), L2()
 *   If L1 calls off('a', L1) during emit with splice: array [L1, L2] ->
 *   [L2], loop index moves to 1 -> L2 is SKIPPED.
 *
 * Time: on O(1), off O(n), emit O(n). Space: O(total listeners).
 */
class EventEmitterNaive {
  constructor() { this.events = {}; }
  on(event, listener) {
    (this.events[event] || (this.events[event] = [])).push(listener);
  }
  off(event, listener) {
    const list = this.events[event];
    if (!list) return;
    const i = list.indexOf(listener);
    if (i !== -1) list.splice(i, 1); // mutates live array
  }
  emit(event, ...args) {
    const list = this.events[event];
    if (!list) return false;
    for (let i = 0; i < list.length; i++) list[i](...args); // live iteration
    return true;
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Map, safe emit, once, unsubscribe handle)
// ==========================================================================
/*
 * Logic:
 *   - this.events: Map<event, listener[]>
 *   - on: push; return () => this.off(event, listener)
 *   - once: wrapper calls off(event, wrapper) THEN original. wrapper.original
 *     = listener so off(event, listener) can find it.
 *   - off: remove the LAST matching registration (like Node), comparing both
 *     l === listener and l.original === listener. Delete empty arrays.
 *   - emit: iterate a COPY ([...list]); call each with `this` = emitter.
 *     Errors: collect and rethrow after all listeners ran (one bad
 *     listener doesn't stop others).
 *
 * Dry run:
 *   bus.on('x', A); bus.once('x', B); bus.on('x', C)
 *   events: x -> [A, wB, C]
 *   emit('x', 1): copy [A, wB, C]
 *     A(1); wB(1): off -> [A, C] then B(1); C(1)   <- C not skipped (copy)
 *   emit('x', 2): A(2), C(2)   (B gone)
 *
 * Time: on/once O(1); off O(n) per event; emit O(n) (copy + calls).
 * Space: O(total listeners) + O(n) temporary copy in emit.
 * WHY copy in emit: a snapshot guarantees "listeners registered at the
 * moment of emit get called exactly once", regardless of mutations.
 */
class EventEmitter {
  constructor() {
    this.events = new Map();
  }

  on(event, listener) {
    if (typeof listener !== 'function') throw new TypeError('listener must be a function');
    if (!this.events.has(event)) this.events.set(event, []);
    this.events.get(event).push(listener);
    return () => this.off(event, listener); // unsubscribe handle
  }

  once(event, listener) {
    const wrapper = (...args) => {
      this.off(event, wrapper);
      return listener.apply(this, args);
    };
    wrapper.original = listener;
    return this.on(event, wrapper);
  }

  off(event, listener) {
    const list = this.events.get(event);
    if (!list) return this;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] === listener || list[i].original === listener) {
        list.splice(i, 1);
        break;
      }
    }
    if (list.length === 0) this.events.delete(event);
    return this;
  }

  emit(event, ...args) {
    const list = this.events.get(event);
    if (!list || list.length === 0) return false;
    const errors = [];
    for (const listener of [...list]) {
      try {
        listener.apply(this, args);
      } catch (err) {
        errors.push(err);
      }
    }
    if (errors.length) throw errors.length === 1 ? errors[0] : new AggregateError(errors, 'Multiple listeners failed');
    return true;
  }

  listenerCount(event) {
    return this.events.get(event)?.length ?? 0;
  }

  removeAllListeners(event) {
    if (event === undefined) this.events.clear();
    else this.events.delete(event);
    return this;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Set-based listeners: O(1) add/remove, no duplicates, insertion order
 *     preserved. Iterating a Set while deleting is safe in JS (deleted,
 *     not-yet-visited items are skipped; added items ARE visited — so
 *     still copy for strict snapshot semantics).
 *     Pros: fast off. Cons: same listener can't be registered twice.
 */
function createPubSub() {
  const topics = new Map();
  return {
    subscribe(topic, fn) {
      if (!topics.has(topic)) topics.set(topic, new Set());
      topics.get(topic).add(fn);
      return () => topics.get(topic)?.delete(fn);
    },
    publish(topic, data) {
      const subs = topics.get(topic);
      if (!subs) return 0;
      [...subs].forEach((fn) => fn(data));
      return subs.size;
    },
  };
}

/*
 * (b) Browser-native: EventTarget + CustomEvent (also exists in Node >= 15).
 *     Pros: built in, supports { once: true } and AbortSignal removal.
 *     Cons: payload goes in event.detail; string events only.
 */
function nativeEventTargetDemo() {
  const target = new EventTarget();
  const received = [];
  const controller = new AbortController();
  target.addEventListener('ping', (e) => received.push(e.detail), { signal: controller.signal });
  target.addEventListener('ping', (e) => received.push(`once:${e.detail}`), { once: true });
  target.dispatchEvent(new CustomEvent('ping', { detail: 1 }));
  controller.abort(); // removes the first listener
  target.dispatchEvent(new CustomEvent('ping', { detail: 2 }));
  return received;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 class. Call out: Map, return unsubscribe, emit over a copy,
 *   once wrapper with .original for off, error isolation. Mention Set
 *   version and EventTarget as alternatives.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why iterate over a copy in emit?
 *     A: Listeners may call off/once-removal during emit; a live array would
 *        skip the next listener.
 * Q2. How do you prevent memory leaks?
 *     A: Always unsubscribe (return the handle and call it in React's
 *        useEffect cleanup), warn when listenerCount > maxListeners (Node
 *        warns at 10).
 * Q3. Support wildcard '*' listeners?
 *     A: In emit, also call listeners of '*' with (event, ...args).
 * Q4. Async emit?
 *     A: emitAsync = await Promise.all(listeners.map(l => l(...args))) or
 *        sequentially with for...of + await.
 * Q5. Pub-sub vs Observer pattern?
 *     A: Observer: subject knows its observers directly. Pub-sub: a broker
 *        (the emitter / topic) decouples publishers from subscribers.
 * Q6. What does Node do when 'error' is emitted with no listener?
 *     A: Throws the error. A nice extension to mention.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Iterating the live array during emit (skipped listeners).
 * 2. once implemented with a wrapper but off(event, original) can't remove it.
 * 3. off removing ALL listeners of the event instead of the given one.
 * 4. Using a plain object with names like 'constructor' -> collisions.
 * 5. Arrow function `on = () => {}` class fields everywhere -> fine, but
 *    remember `this` inside listeners (we bind it to the emitter).
 * 6. One throwing listener prevents the rest from running.
 * 7. Forgetting to clean up empty arrays -> Map grows with dead keys.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1: naive ---');
const naive = new EventEmitterNaive();
const naiveLog = [];
const selfRemoving = () => { naiveLog.push('A'); naive.off('x', selfRemoving); };
naive.on('x', selfRemoving);
naive.on('x', () => naiveLog.push('B'));
naive.emit('x');
check('naive skips B when A removes itself (bug)', naiveLog, ['A']);

console.log('--- Approach 2: EventEmitter ---');
const bus = new EventEmitter();
const got = [];
const log = (msg) => got.push(msg);
bus.on('message', log);
check('emit returns true with listeners', bus.emit('message', 'hi'), true);
bus.off('message', log);
check('emit returns false after off', bus.emit('message', 'bye'), false);
check('only first message received', got, ['hi']);

const order = [];
const bus2 = new EventEmitter();
bus2.on('x', (v) => order.push(`A${v}`));
bus2.once('x', (v) => order.push(`B${v}`));
bus2.on('x', (v) => order.push(`C${v}`));
bus2.emit('x', 1);
bus2.emit('x', 2);
check('order + once', order, ['A1', 'B1', 'C1', 'A2', 'C2']);

const bus3 = new EventEmitter();
const seen = [];
const removeMe = () => { seen.push('A'); bus3.off('y', removeMe); };
bus3.on('y', removeMe);
bus3.on('y', () => seen.push('B'));
bus3.emit('y');
check('self-removal during emit does not skip others', seen, ['A', 'B']);

const bus4 = new EventEmitter();
const onceFn = () => seen.push('never');
bus4.once('z', onceFn);
bus4.off('z', onceFn); // remove using ORIGINAL function
check('off removes once-listener by original', bus4.emit('z'), false);

const bus5 = new EventEmitter();
const hits = [];
const unsubscribe = bus5.on('tick', (n) => hits.push(n));
bus5.emit('tick', 1); unsubscribe(); bus5.emit('tick', 2);
check('unsubscribe handle', hits, [1]);

const bus6 = new EventEmitter();
const dupe = [];
const d = () => dupe.push(1);
bus6.on('d', d); bus6.on('d', d);
bus6.emit('d');
bus6.off('d', d);
check('duplicate listener: off removes one copy', [dupe.length, bus6.listenerCount('d')], [2, 1]);

const bus7 = new EventEmitter();
const survived = [];
bus7.on('e', () => { throw new Error('boom'); });
bus7.on('e', () => survived.push('ok'));
let caught = '';
try { bus7.emit('e'); } catch (e) { caught = e.message; }
check('error isolated, others still run, then rethrown', [survived, caught], [['ok'], 'boom']);

const bus8 = new EventEmitter();
bus8.on('__proto__', () => {});
bus8.on('constructor', () => {});
check('special event names are safe with Map', [bus8.listenerCount('__proto__'), bus8.listenerCount('toString')], [1, 0]);
bus8.removeAllListeners();
check('removeAllListeners', bus8.events.size, 0);
const bus9 = new EventEmitter();
bus9.on('k', () => {}); bus9.off('k', bus9.events.get('k')[0]);
check('empty arrays cleaned up', bus9.events.has('k'), false);
check('off unknown event is safe', bus9.off('nope', () => {}) === bus9, true);

console.log('--- Approach 3: alternatives ---');
const ps = createPubSub();
const psLog = [];
const unsub = ps.subscribe('news', (d) => psLog.push(d));
ps.publish('news', 'a'); unsub(); ps.publish('news', 'b');
check('Set-based pub-sub', psLog, ['a']);
check('EventTarget + once + AbortSignal', nativeEventTargetDemo(), [1, 'once:1']);
