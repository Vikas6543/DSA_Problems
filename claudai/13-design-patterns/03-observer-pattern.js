/**
 * ==========================================================================
 * Design Patterns | Q03: Observer Pattern (Subject / Observers, store.subscribe)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement a Subject that holds some state and notifies all its
 *    observers whenever the state changes.
 *      subject.subscribe(fn)  -> returns an unsubscribe function
 *      subject.setState(next) -> updates state, calls every observer with
 *                                (newState, prevState)
 *      subject.getState()     -> current state
 *
 *    Examples:
 *      const counter = createSubject({ count: 0 });
 *      const unsub = counter.subscribe((s) => console.log(s.count));
 *      counter.setState({ count: 1 });   // logs 1
 *      unsub();
 *      counter.setState({ count: 2 });   // logs nothing
 *
 *    This is the core of Redux's store.subscribe, Zustand, MobX reactions,
 *    RxJS Observables, React's useSyncExternalStore, and DOM addEventListener.
 *
 *    NOTE: The event-emitter / pub-sub version (on/off/emit with NAMED
 *    events) is covered in 11-frontend-utility-functions/04-event-emitter-pub-sub.js.
 *    This file focuses on the classic Observer: ONE subject, its state, and
 *    the objects that watch it — and how a store notifies React.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: subject keeps a LIST of callbacks; on
 *      change it loops and calls them. Ask: "Notify if the value didn't
 *      change?", "Should observers get the previous state?", "Can an observer
 *      unsubscribe while being notified?", "Sync or async notification?"
 *    - Identifying the expected output: subscribe returns a cleanup function
 *      (React useEffect style), observers are called in subscription order.
 *    - Thinking about a solution: an array of listeners -> works, but
 *      removing is O(n) and duplicates sneak in. A Set gives O(1) add/remove
 *      and no duplicates. Then handle the tricky parts: unsubscribe during
 *      notify, an observer that throws, skipping no-op updates.
 *    - Observer vs Pub/Sub (common interview question): in Observer the
 *      subject knows its observers directly. In Pub/Sub publishers and
 *      subscribers only know a CHANNEL/event name via a broker (the emitter).
 *    - Edge cases: same function subscribed twice, unsubscribe called twice,
 *      unsubscribe inside a callback, subscribe inside a callback (infinite
 *      loop risk), observer throws, setState with the same value.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (array of observers, class with attach/detach)
// ==========================================================================
/*
 * Logic: classic GoF shape. Observers are objects with an update() method.
 *   attach(o) pushes, detach(o) filters out, notify() loops.
 *
 * Problems:
 *   - Same observer attached twice -> notified twice.
 *   - detach needs the original object (no cleanup function returned).
 *   - If an observer detaches itself during notify(), we modify the array
 *     while looping over it (with splice this skips the next observer).
 *   - One throwing observer stops all the others.
 *
 * Dry run: attach(A), attach(B), setState(5)
 *   observers = [A, B] -> A.update(5) -> B.update(5)
 *
 * Time: notify O(n), detach O(n). Space: O(n) for n observers.
 */
class SubjectNaive {
  constructor(state) { this.state = state; this.observers = []; }
  attach(observer) { this.observers.push(observer); }
  detach(observer) {
    const i = this.observers.indexOf(observer);
    if (i !== -1) this.observers.splice(i, 1); // mutates the array in place
  }
  setState(state) {
    this.state = state;
    for (let i = 0; i < this.observers.length; i++) this.observers[i].update(state);
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Set of listeners, unsubscribe fn, safe notify)
// ==========================================================================
/*
 * Logic:
 *   - listeners = new Set(): O(1) add/delete, no duplicates.
 *   - subscribe(fn) validates fn, adds it, returns `unsubscribe` (idempotent).
 *   - setState(next): accepts a value OR an updater fn (like React's
 *     setState(prev => ...)). If Object.is(next, prev) -> do nothing
 *     (avoids useless re-renders).
 *   - notify over a SNAPSHOT ([...listeners]) so unsubscribing or
 *     subscribing during notification doesn't affect the current round.
 *   - Each listener in try/catch: one bad observer can't break the rest.
 *     Errors are collected and reported via onError.
 *
 * Dry run: counter = createSubject(0); A, B subscribed; A unsubscribes B
 *   inside its callback.
 *   | step              | listeners | snapshot | calls        |
 *   |-------------------|-----------|----------|--------------|
 *   | setState(1)       | {A, B}    | [A, B]   | A(1,0)       |
 *   |   A removes B     | {A}       | [A, B]   | B(1,0) still runs this round (snapshot) |
 *   | setState(2)       | {A}       | [A]      | A(2,1)       |
 *
 * Time: subscribe/unsubscribe O(1); setState O(n) — must call n observers.
 * Space: O(n) listeners + O(n) temporary snapshot during notify.
 * WHY it is better: predictable order (Set keeps insertion order), no
 * duplicates, cleanup is a returned function (fits React useEffect), safe
 * against mutation and exceptions during notification.
 */
function createSubject(initialState, { onError = () => {} } = {}) {
  let state = initialState;
  const listeners = new Set();

  function getState() { return state; }

  function subscribe(listener) {
    if (typeof listener !== 'function') throw new TypeError('Listener must be a function');
    listeners.add(listener);
    return function unsubscribe() { listeners.delete(listener); };
  }

  function setState(next) {
    const prev = state;
    const value = typeof next === 'function' ? next(prev) : next;
    if (Object.is(value, prev)) return;
    state = value;
    for (const listener of [...listeners]) {
      try {
        listener(state, prev);
      } catch (err) {
        onError(err);
      }
    }
  }

  return { getState, subscribe, setState, get size() { return listeners.size; } };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Selector-based subscription (like Zustand / react-redux useSelector):
 *     observer is called only when the SELECTED slice changes.
 *     Pros: fewer re-renders. Cons: selector must be cheap & pure.
 */
function subscribeWithSelector(subject, selector, listener, isEqual = Object.is) {
  let current = selector(subject.getState());
  return subject.subscribe((state) => {
    const nextSlice = selector(state);
    if (!isEqual(nextSlice, current)) {
      const prevSlice = current;
      current = nextSlice;
      listener(nextSlice, prevSlice);
    }
  });
}

/*
 * (b) Batched / async notification with queueMicrotask: many setState calls
 *     in the same tick -> observers notified ONCE with the final state.
 *     Pros: like React 18 automatic batching. Cons: notifications are async.
 */
function createBatchedSubject(initialState) {
  let state = initialState;
  let scheduled = false;
  const listeners = new Set();
  return {
    getState: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setState(next) {
      state = typeof next === 'function' ? next(state) : next;
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        [...listeners].forEach((fn) => fn(state));
      });
    },
  };
}

/*
 * (c) How React connects to such a store — useSyncExternalStore:
 *       const count = useSyncExternalStore(store.subscribe, () => store.getState().count);
 *     React calls subscribe(callback) and expects an unsubscribe back —
 *     exactly the API of createSubject. (Shown as comment: needs React.)
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2. Key talking points: Set, returned unsubscribe, snapshot during
 *   notify, Object.is bail-out, try/catch per listener. Then mention selectors
 *   and useSyncExternalStore to show real-world understanding.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Observer vs Pub/Sub?
 *     A: Observer: subject holds observers directly, usually one "change"
 *        signal. Pub/Sub: a broker with named channels decouples both sides
 *        (see 11/04 event emitter).
 * Q2. How can the observer pattern cause memory leaks?
 *     A: Forgetting to unsubscribe (e.g. in a React component without
 *        cleanup) keeps the callback and its closure alive. Always return
 *        the unsubscribe from useEffect.
 * Q3. What happens if an observer calls setState inside its callback?
 *     A: Re-entrant notify. Can loop forever; guard with Object.is bail-out
 *        or queue updates (Redux throws if you dispatch inside a reducer).
 * Q4. Why snapshot the listeners before notifying?
 *     A: Subscribing/unsubscribing during the loop would change what's
 *        iterated (a Set iterator WOULD visit newly added items -> possible
 *        infinite loop).
 * Q5. Push vs pull model?
 *     A: Push sends data in the notification (listener(state)). Pull only
 *        signals "changed" and the observer calls getState() — that's Redux.
 * Q6. How does RxJS differ?
 *     A: Observables are lazy streams with next/error/complete and operators;
 *        the Subject here is closer to an RxJS BehaviorSubject.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not returning an unsubscribe function -> leaks in components.
 * 2. Splicing the observers array while iterating it -> skips an observer.
 * 3. Notifying even when nothing changed -> extra renders.
 * 4. Mutating state in place (state.count++) then setState(state) ->
 *    Object.is says "same" and nobody is notified. Create a new object.
 * 5. One throwing observer stopping the rest of the notifications.
 * 6. Iterating the live Set while a listener subscribes another listener ->
 *    the new one is called in the same round (sometimes forever).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

async function main() {
  console.log('--- Approach 1: naive subject ---');
  const seen = [];
  const naive = new SubjectNaive(0);
  const obsA = { update: (s) => seen.push(`A${s}`) };
  const obsB = { update: (s) => seen.push(`B${s}`) };
  naive.attach(obsA); naive.attach(obsB); naive.attach(obsA);
  naive.setState(1);
  check('naive duplicate observer called twice', seen, ['A1', 'B1', 'A1']);
  const skipLog = [];
  const naive2 = new SubjectNaive(0);
  const selfRemover = { update: () => { skipLog.push('X'); naive2.detach(selfRemover); } };
  naive2.attach(selfRemover); naive2.attach({ update: () => skipLog.push('Y') });
  naive2.setState(1);
  check('naive: detach during notify skips next observer (bug)', skipLog, ['X']);

  console.log('--- Approach 2: createSubject ---');
  const counter = createSubject({ count: 0 });
  const log = [];
  const unsub = counter.subscribe((s, prev) => log.push([prev.count, s.count]));
  counter.setState({ count: 1 });
  counter.setState((prev) => ({ count: prev.count + 1 }));
  unsub();
  counter.setState({ count: 3 });
  check('notified with (state, prev), stops after unsubscribe', log, [[0, 1], [1, 2]]);
  check('getState', counter.getState(), { count: 3 });

  const s2 = createSubject(0);
  let calls = 0; const fn = () => calls++;
  s2.subscribe(fn); s2.subscribe(fn);
  s2.setState(1);
  check('same fn subscribed twice -> called once', calls, 1);
  s2.setState(1);
  check('same value -> no notify', calls, 1);

  const s3 = createSubject(0);
  const order = [];
  let unsubB;
  s3.subscribe(() => { order.push('A'); unsubB(); });
  unsubB = s3.subscribe(() => order.push('B'));
  s3.setState(1); s3.setState(2);
  check('unsubscribe during notify is safe (snapshot)', order, ['A', 'B', 'A']);

  const errors = [];
  const s4 = createSubject(0, { onError: (e) => errors.push(e.message) });
  const got = [];
  s4.subscribe(() => { throw new Error('boom'); });
  s4.subscribe((v) => got.push(v));
  s4.setState(7);
  check('throwing observer does not block others', [got, errors], [[7], ['boom']]);
  const un = s4.subscribe(() => {}); un(); un();
  check('unsubscribe is idempotent', s4.size, 2);

  console.log('--- Approach 3: alternatives ---');
  const store = createSubject({ user: 'A', theme: 'light' });
  const themeChanges = [];
  subscribeWithSelector(store, (s) => s.theme, (t, p) => themeChanges.push(`${p}->${t}`));
  store.setState((s) => ({ ...s, user: 'B' }));
  store.setState((s) => ({ ...s, theme: 'dark' }));
  check('selector: only notified when slice changes', themeChanges, ['light->dark']);

  const batched = createBatchedSubject(0);
  const batchedLog = [];
  batched.subscribe((v) => batchedLog.push(v));
  batched.setState(1); batched.setState(2); batched.setState((v) => v + 1);
  check('batched: nothing yet (sync)', batchedLog, []);
  await Promise.resolve();
  check('batched: one notify with final state', batchedLog, [3]);
}

main();
