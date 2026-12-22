/**
 * ==========================================================================
 * Advanced Patterns | Q06: Error Boundaries (fallback, reset, and what they don't catch)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    One broken widget should not blank the whole page. Build an
 *    <ErrorBoundary> that:
 *      - catches errors thrown while rendering its children,
 *      - shows a fallback with the error message and a "Try again" button,
 *      - resets when the button is clicked OR when `resetKeys` change,
 *      - reports the error (onError) for logging (Sentry etc.).
 *    Then explain which errors it does NOT catch and how to handle those.
 *
 *    Example:
 *      <ErrorBoundary fallbackRender={({ error, resetErrorBoundary }) => ...}>
 *        <Profile user={null} />       // throws "Cannot read 'name' of null"
 *      </ErrorBoundary>
 *      -> the fallback shows; the rest of the page keeps working.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: when a component throws during render,
 *      React unmounts the WHOLE tree up to the nearest error boundary. With no
 *      boundary, the entire app unmounts (white screen). A boundary is a
 *      try/catch for the component tree.
 *    - Ask the interviewer: where to place boundaries (route, widget)? Should
 *      it auto-reset on navigation? Do we need to catch async errors too?
 *    - Expected output: a class component with static
 *      getDerivedStateFromError + componentDidCatch, a fallback API, a reset.
 *    - Solution path: show why try/catch in a function component can't do
 *      it -> class boundary -> reset -> forward handler/async errors into it.
 *    - Edge cases: an error in the fallback itself, an error in the boundary,
 *      errors in event handlers, setTimeout and promises, SSR.
 *
 *    WHAT ERROR BOUNDARIES DO NOT CATCH (memorise this list):
 *      1. Errors in event handlers (they don't happen during rendering).
 *      2. Async code: setTimeout, promises, fetch callbacks.
 *      3. Errors thrown in the boundary component itself.
 *      4. Server-side rendering errors (frameworks have their own error files).
 *    They DO catch: render, lifecycle methods, constructors, useEffect /
 *    useLayoutEffect bodies of children, and (React 19) errors from rejected
 *    promises read with use() and from Actions.
 */
import { Component, useState } from 'react';

export const meta = {
  title: "Error Boundaries (fallback, reset, and what they don't catch)",
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// A component that throws while rendering when `explode` is true.
export function Bomb({ explode = true, label = 'Bomb' }) {
  if (explode) throw new Error(`${label} exploded`);
  return <p>{label} is fine</p>;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: try/catch around children
// ==========================================================================
/*
 * Logic: "wrap the children in try/catch and return a fallback".
 *
 * Why it fails: `children` is just a description (React element objects).
 * Returning it can't throw. The child component's function is called LATER,
 * by React, outside this try block. So the error escapes and the whole tree
 * unmounts.
 *
 * Dry run:
 *   TryCatchWrapper runs  -> try { return children } -> returns {type: Bomb}
 *   (no error yet)        -> React calls Bomb()      -> throws
 *   React looks for an error boundary up the tree -> none -> root unmounts
 *
 * Complexity: O(1); the issue is that it doesn't work at all.
 */
export function TryCatchWrapper({ children }) {
  try {
    return children;
  } catch {
    return <p>This fallback never shows</p>;
  }
}

// ==========================================================================
// 3. APPROACH 2 — CLASS ERROR BOUNDARY with fallback and reset
// ==========================================================================
/*
 * Why a class: there is still no hook equivalent of getDerivedStateFromError
 * / componentDidCatch (React 19 included). Write it once, reuse it everywhere.
 *
 * Code explanation:
 *   static getDerivedStateFromError(error) -> { error }
 *       Called during render; return the state that shows the fallback.
 *   componentDidCatch(error, info)          -> onError?.(error, info)
 *       Called after commit; the place for side effects like logging.
 *       info.componentStack tells you WHERE it happened.
 *   resetErrorBoundary()                    -> setState({ error: null }),
 *       which re-renders the children (they may throw again).
 *   componentDidUpdate(prevProps, prevState) -> if we were ALREADY in the
 *       error state and any of `resetKeys` changed (e.g. the route or a user
 *       id), reset automatically.
 *   render: error ? fallback : children. The fallback can be an element,
 *       a render function, or a component — same API as react-error-boundary.
 *
 * Dry run (Try again):
 *   render: Bomb throws -> getDerivedStateFromError -> state.error = Error
 *   -> render fallback -> commit -> componentDidCatch -> onError(...)
 *   user fixes the input and clicks "Try again" -> state.error = null ->
 *   children render again -> Bomb(explode=false) -> "Bomb is fine"
 *
 * Complexity: O(1) overhead; the subtree under the boundary is re-mounted
 * on reset (its state is lost — that's intentional).
 */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    this.props.onError?.(error, info);
  }

  componentDidUpdate(prevProps, prevState) {
    const { resetKeys = [] } = this.props;
    const prev = prevProps.resetKeys ?? [];
    const changed =
      resetKeys.length !== prev.length || resetKeys.some((key, i) => !Object.is(key, prev[i]));
    // prevState.error check: if the SAME update that changed the keys also
    // caused the error, don't reset straight away (it would throw again).
    if (this.state.error && prevState.error && changed) this.resetErrorBoundary();
  }

  resetErrorBoundary = () => {
    this.props.onReset?.();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    const { fallback, fallbackRender, FallbackComponent, children } = this.props;
    if (!error) return children;
    const props = { error, resetErrorBoundary: this.resetErrorBoundary };
    if (fallbackRender) return fallbackRender(props);
    if (FallbackComponent) return <FallbackComponent {...props} />;
    return fallback ?? <p role="alert">Something went wrong.</p>;
  }
}

export function DefaultFallback({ error, resetErrorBoundary }) {
  return (
    <div role="alert" style={{ border: '1px solid crimson', padding: 8 }}>
      <p>Something went wrong: {error.message}</p>
      <button type="button" onClick={resetErrorBoundary}>
        Try again
      </button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS: handler and async errors
// ==========================================================================
/*
 * A) Handle event-handler errors where they happen (try/catch + state).
 *    This is usually right: the user stays on the page and sees a message.
 *
 * B) Forward handler/async errors INTO the nearest boundary with
 *    useShowBoundary(): set state with an updater that throws. The updater
 *    runs during the next render, so React treats it as a render error and
 *    the boundary catches it. (react-error-boundary ships this as
 *    `useErrorBoundary().showBoundary`.)
 *
 * C) The react-error-boundary library: <ErrorBoundary>, resetKeys,
 *    withErrorBoundary HOC, useErrorBoundary. Use it in real projects.
 *
 * D) Global reporting: createRoot(el, { onCaughtError, onUncaughtError,
 *    onRecoverableError }) in React 19, plus window 'error' and
 *    'unhandledrejection' listeners for everything React never sees.
 *
 * E) Framework files: Next.js `error.tsx` per route segment is an error
 *    boundary generated for you; React Router has `errorElement`.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write the class boundary (Approach 2)
 * with reset, recite the "doesn't catch" list, then show useShowBoundary as
 * the trick for async errors.
 */
export function useShowBoundary() {
  const [, setState] = useState(null);
  return (error) =>
    setState(() => {
      throw error;
    });
}

export function SaveButton({ failWith = 'Save failed' }) {
  const [message, setMessage] = useState('');
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          try {
            throw new Error(failWith); // pretend validation/saving failed
          } catch (err) {
            setMessage(`Handled in the handler: ${err.message}`);
          }
        }}
      >
        Save (handler error)
      </button>
      {message && <p>{message}</p>}
    </div>
  );
}

export function AsyncLoader({ delay = 10 }) {
  const showBoundary = useShowBoundary();
  return (
    <button
      type="button"
      onClick={() => {
        // A rejected promise would NOT reach the boundary on its own.
        new Promise((_, reject) => setTimeout(() => reject(new Error('Network error')), delay)).catch(
          showBoundary,
        );
      }}
    >
      Load (async error)
    </button>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why can't error boundaries be function components?" -> No hook for
 *    getDerivedStateFromError/componentDidCatch exists yet; use a class or a
 *    library that wraps one.
 * 2. "getDerivedStateFromError vs componentDidCatch?" -> The first runs in
 *    the render phase and must be pure (return state). The second runs in
 *    the commit phase for side effects (logging).
 * 3. "Where would you put boundaries?" -> One at the app root (last resort),
 *    one per route, and around independent widgets (charts, feeds, ads) so
 *    one failure doesn't take down the page.
 * 4. "How do you reset on navigation?" -> resetKeys={[location.pathname]}
 *    or key={pathname} on the boundary.
 * 5. "What happens in development vs production?" -> In dev React logs the
 *    error and the component stack to the console (and an overlay may show)
 *    even when caught; in prod only the fallback appears.
 * 6. "Does a boundary catch an error in its own fallback?" -> No; it goes
 *    to the next boundary up.
 * 7. "How do Suspense and error boundaries relate?" -> Suspense handles
 *    'loading', the boundary handles 'failed'. Wrap lazy components and
 *    use() in both (see Q07).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Expecting a boundary to catch onClick errors -> it doesn't; use
 *    try/catch or showBoundary.
 * 2. Side effects in getDerivedStateFromError -> it's render phase; log in
 *    componentDidCatch.
 * 3. A single root boundary only -> any small error still blanks everything
 *    except a generic message.
 * 4. No reset -> the user must reload the page to recover.
 * 5. Resetting without fixing the cause -> it throws again immediately
 *    (an infinite fallback). Reset when inputs (resetKeys) change.
 * 6. Swallowing errors without reporting -> production bugs stay invisible.
 *    Always onError -> logging service.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 06-error-boundaries`.
export default function Demo() {
  const [explode, setExplode] = useState(false);
  const [log, setLog] = useState([]);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 2: boundary with reset</h3>
        <label>
          <input type="checkbox" checked={explode} onChange={(e) => setExplode(e.target.checked)} />{' '}
          Make the widget throw
        </label>
        <ErrorBoundary
          FallbackComponent={DefaultFallback}
          resetKeys={[explode]}
          onError={(error) => setLog((l) => [...l, `logged: ${error.message}`])}
        >
          <Bomb explode={explode} label="Widget" />
        </ErrorBoundary>
        <p>Unchecking the box changes resetKeys, so the boundary resets itself.</p>
        <ul>
          {log.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </section>
      <section>
        <h3>Approach 3: errors a boundary doesn't catch</h3>
        <ErrorBoundary FallbackComponent={DefaultFallback}>
          <SaveButton />
        </ErrorBoundary>
        <ErrorBoundary FallbackComponent={DefaultFallback}>
          <AsyncLoader />
        </ErrorBoundary>
      </section>
    </div>
  );
}
