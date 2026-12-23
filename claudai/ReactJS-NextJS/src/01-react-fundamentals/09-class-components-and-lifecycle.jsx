/**
 * ==========================================================================
 * React Fundamentals | Q09: Class components and lifecycle methods (mapped to hooks)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a <UserClock userId /> widget that:
 *      - fetches the user's name when it mounts AND whenever `userId` changes
 *      - shows a clock that ticks every second (setInterval)
 *      - stops the clock when it unmounts (no leaks)
 *    Write it as a CLASS component with lifecycle methods, then as a
 *    FUNCTION component with hooks, and explain how each lifecycle method
 *    maps to hooks.
 *
 *    Example:
 *      mount (userId=1)   -> "Loading…" -> "Ada" + clock ticking
 *      userId 1 -> 2      -> "Loading…" -> "Alan" (clock keeps ticking)
 *      unmount            -> interval cleared, no "setState on unmounted" work
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: interviewers ask this because legacy code
 *      is full of classes, and because the mapping reveals whether you really
 *      understand effects. The honest summary: hooks don't map 1:1 to
 *      lifecycles. Effects are about SYNCHRONISING with props/state, not
 *      about "moments in time".
 *    - The lifecycle table to have in your head:
 *        constructor              -> useState initialiser / useRef
 *        render                   -> the function body
 *        componentDidMount        -> useEffect(fn, [])
 *        componentDidUpdate(prev) -> useEffect(fn, [deps])  (compare deps, not prevProps)
 *        componentWillUnmount     -> the cleanup returned from useEffect
 *        shouldComponentUpdate    -> React.memo (inverse return value!)
 *        getDerivedStateFromProps -> compute during render / key reset
 *        getSnapshotBeforeUpdate  -> useLayoutEffect + ref (roughly)
 *        componentDidCatch / getDerivedStateFromError -> NO hook; still a class
 *    - Ask the interviewer: which React version (StrictMode double-mount)?
 *      Should stale responses be ignored when userId changes fast?
 *    - Solution path: in the class, fetch in didMount AND didUpdate (when
 *      prevProps.userId differs) and clear the timer in willUnmount. In the
 *      function, ONE effect per concern, each with its own cleanup.
 *    - Edge cases: forgetting componentDidUpdate (stale user), `this`
 *      binding, race conditions, StrictMode mounting twice in dev.
 */
import { Component, useEffect, useState } from 'react';

export const meta = {
  title: 'Class components and lifecycle methods (mapped to hooks)',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

const USERS = { 1: 'Ada', 2: 'Alan', 3: 'Grace' };
export function fakeFetchName(id, delay = 400) {
  return new Promise((resolve) => setTimeout(() => resolve(USERS[id] ?? 'Unknown'), delay));
}

// ==========================================================================
// 2. APPROACH 1 — CLASS COMPONENT (with the classic bug, then fixed)
// ==========================================================================
/*
 * Logic:
 *   constructor          -> initial state, bind handlers
 *   componentDidMount    -> start the interval, fetch user
 *   componentDidUpdate   -> refetch IF userId changed
 *   componentWillUnmount -> clear the interval, mark unmounted
 *
 * The classic bug (BuggyClassUserClock): only fetching in componentDidMount.
 * When the parent changes userId, the component is NOT remounted (same type,
 * same position), so didMount doesn't run again -> the old name stays.
 * That's why class code always needs the didMount + didUpdate pair.
 *
 * Dry run (correct class, userId 1 -> 2):
 *   constructor -> state {name:null, now}
 *   render 1: "Loading…"
 *   didMount: setInterval, fetch(1)
 *   400ms: setState({name:'Ada'}) -> render 2 -> didUpdate(prev userId 1 = 1, skip)
 *   parent passes userId=2 -> render 3 -> didUpdate(prev 1 !== 2) -> fetch(2)
 *   unmount -> willUnmount -> clearInterval
 *
 * Renders: 1 per tick + 2 per fetch (loading, loaded).
 */
export class BuggyClassUserClock extends Component {
  state = { name: null };
  componentDidMount() {
    fakeFetchName(this.props.userId).then((name) => this.setState({ name }));
    // ❌ no componentDidUpdate -> userId changes are ignored
  }
  render() {
    return <p>User: {this.state.name ?? 'Loading…'}</p>;
  }
}

export class ClassUserClock extends Component {
  constructor(props) {
    super(props); // must call before using `this`
    this.state = { name: null, now: new Date() };
    this.handleRefresh = this.handleRefresh.bind(this); // or use a class field arrow
  }

  componentDidMount() {
    // StrictMode (dev) calls willUnmount then didMount again on the SAME
    // instance, so reset the flag here, not only in the constructor.
    this.unmounted = false;
    this.timer = setInterval(() => this.setState({ now: new Date() }), 1000);
    this.load();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.userId !== this.props.userId) this.load(); // guard, or infinite loop
  }

  componentWillUnmount() {
    clearInterval(this.timer);
    this.unmounted = true;
  }

  load() {
    const requested = this.props.userId;
    this.setState({ name: null });
    fakeFetchName(requested).then((name) => {
      // ignore stale responses and responses after unmount
      if (!this.unmounted && requested === this.props.userId) this.setState({ name });
    });
  }

  handleRefresh() {
    this.load();
  }

  render() {
    const { name, now } = this.state;
    return (
      <div>
        <p>User: {name ?? 'Loading…'}</p>
        <p>Time: {now.toLocaleTimeString()}</p>
        <button type="button" onClick={this.handleRefresh}>
          Refresh (class)
        </button>
      </div>
    );
  }
}

// ==========================================================================
// 3. APPROACH 2 — FUNCTION COMPONENT WITH HOOKS
// ==========================================================================
/*
 * Why it's better: logic is grouped by CONCERN, not by lifecycle moment.
 * In the class, the clock is split across didMount + willUnmount and the
 * fetch across didMount + didUpdate. With hooks each concern is one effect
 * whose setup and cleanup sit together.
 *
 * Code explanation:
 *   - useState(() => new Date())         -> like the constructor (lazy init)
 *   - effect 1, deps []                   -> start interval; cleanup clears it
 *                                            (= didMount + willUnmount)
 *   - effect 2, deps [userId, reloadKey]  -> fetch; runs on mount AND when
 *                                            userId changes (= didMount +
 *                                            didUpdate with the prev check)
 *   - `ignore` flag in the cleanup        -> drops stale responses (replaces
 *                                            the `requested === props` check)
 *
 * Dry run (userId 1 -> 2):
 *   render 1: "Loading…"; effects: interval A, fetch(1)
 *   StrictMode (dev): cleanup both, run again -> interval B, fetch(1) again;
 *     the first fetch's ignore=true so it can't set state
 *   400ms: name "Ada" -> render
 *   userId=2 -> render -> cleanup effect 2 (ignore old) -> fetch(2)
 *     (effect 1 doesn't re-run: its deps didn't change)
 *   unmount -> both cleanups run -> interval cleared
 *
 * Renders: same as the class. Code: ~half, and no `this`.
 */
export function HooksUserClock({ userId }) {
  const [now, setNow] = useState(() => new Date());
  const [name, setName] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let ignore = false;
    setName(null);
    fakeFetchName(userId).then((n) => {
      if (!ignore) setName(n);
    });
    return () => {
      ignore = true;
    };
  }, [userId, reloadKey]);

  return (
    <div>
      <p>User: {name ?? 'Loading…'}</p>
      <p>Time: {now.toLocaleTimeString()}</p>
      <button type="button" onClick={() => setReloadKey((k) => k + 1)}>
        Refresh (hooks)
      </button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS / the methods with no simple hook
// ==========================================================================
/*
 * A) shouldComponentUpdate / PureComponent  <->  React.memo
 *      shouldComponentUpdate(next) { return next.id !== this.props.id }  // true = render
 *      React.memo(Comp, (prev, next) => prev.id === next.id)             // true = SKIP
 *    The return values are opposite — a favourite trick question.
 *
 * B) Error boundaries still need a class (getDerivedStateFromError +
 *    componentDidCatch). There is no hook. See 05-advanced-patterns/06.
 *    The small class below is the minimal version.
 *
 * C) getSnapshotBeforeUpdate (read scroll position before the DOM updates)
 *    -> useLayoutEffect + a ref holding the previous value. Rare in
 *    interviews; know that it exists.
 *
 * D) Data fetching library (TanStack Query) instead of either version:
 *    removes the effect, the race handling and the loading state.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write the hooks version, then draw the
 * mapping table from the mentor notes. If asked to write the class, don't
 * forget componentDidUpdate with the prevProps guard, and cleanup in
 * componentWillUnmount. Say "effects sync with deps; they are not lifecycles".
 */
export class MiniErrorBoundary extends Component {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error, info) {
    // log to a service in real apps
    void error;
    void info;
  }
  render() {
    return this.state.hasError ? <p role="alert">Something broke.</p> : this.props.children;
  }
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Is useEffect(fn, []) exactly componentDidMount?" -> No. It runs AFTER
 *    paint (didMount runs before paint, like useLayoutEffect), it captures
 *    the first render's props (closure), and in StrictMode dev it runs,
 *    cleans up and runs again.
 * 2. "Why does setState in a class merge but useState replace?" -> this.setState
 *    shallow-merges into the state object; a useState setter replaces the
 *    value. Use several useState calls or spread.
 * 3. "Why bind `this` in the constructor?" -> Class methods aren't bound;
 *    passing `this.handleClick` loses `this`. Bind, or use class-field arrows.
 * 4. "Why didn't my class re-fetch when the prop changed?" -> Same component
 *    type at the same position is updated, not remounted -> didMount doesn't
 *    run again. Use componentDidUpdate (or a `key` to force a remount).
 * 5. "What replaced componentWillMount / componentWillReceiveProps?" ->
 *    They were deprecated (UNSAFE_ prefix) because they ran in the render
 *    phase, which concurrent React may start, pause and restart.
 * 6. "Can a function component be an error boundary?" -> Not yet.
 * 7. "Order of lifecycles for parent and child?" -> Render top-down
 *    (parent render, then child render); didMount / effects bottom-up
 *    (child first, then parent).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Fetching only in componentDidMount (stale data on prop change).
 * 2. setState in componentDidUpdate without a guard -> infinite loop:
 *      componentDidUpdate() { this.setState({ x: 1 }) }   // ❌
 * 3. Forgetting cleanup (interval keeps running after unmount).
 * 4. Mutating state: this.state.count++ (no re-render) — always setState.
 * 5. Reading this.state right after this.setState (it's batched/async).
 * 6. Putting everything in one effect "because it's componentDidMount"
 *    -> split effects by concern, each with the right deps.
 * 7. Copying props into state in the constructor and expecting updates.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [userId, setUserId] = useState(1);
  const [show, setShow] = useState(true);
  return (
    <div>
      <p>
        {[1, 2, 3].map((n) => (
          <button key={n} type="button" aria-pressed={userId === n} onClick={() => setUserId(n)}>
            User {n}
          </button>
        ))}{' '}
        <button type="button" onClick={() => setShow((s) => !s)}>
          {show ? 'Unmount all' : 'Mount all'}
        </button>
      </p>
      {show && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
          <section>
            <h3>Approach 1a: class, didMount only (buggy)</h3>
            <BuggyClassUserClock userId={userId} />
            <small>Switch users: the name never changes.</small>
          </section>
          <section>
            <h3>Approach 1b: class with didUpdate + willUnmount</h3>
            <ClassUserClock userId={userId} />
          </section>
          <section>
            <h3>Approach 2: hooks</h3>
            <HooksUserClock userId={userId} />
          </section>
        </div>
      )}
    </div>
  );
}
