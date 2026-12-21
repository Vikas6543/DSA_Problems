/**
 * ==========================================================================
 * Advanced Patterns | Q01: Higher-Order Components (withLoading, withAuth)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write two higher-order components (HOCs):
 *      - withLoading(Component): if the `isLoading` prop is true, render a
 *        "Loading..." message; otherwise render Component with the remaining props.
 *      - withAuth(Component): if there is no `user` prop, render "Please log in";
 *        otherwise render Component.
 *    They must compose: `withAuth(withLoading(Profile))`, forward all other
 *    props and refs, and show a readable name in React DevTools.
 *
 *    Example:
 *      const SecureProfile = withAuth(withLoading(Profile));
 *      <SecureProfile user={null} />                    -> "Please log in"
 *      <SecureProfile user={u} isLoading />             -> "Loading..."
 *      <SecureProfile user={u} isLoading={false} />     -> <Profile user={u} />
 *      SecureProfile.displayName                        -> "withAuth(withLoading(Profile))"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: an HOC is just a FUNCTION that takes a
 *      component and returns a NEW component. It's the React version of a
 *      decorator / function composition (claudai has `compose`/`pipe`). The
 *      wrapper adds behaviour (a guard, data, a subscription) and renders the
 *      wrapped component with props.
 *    - Ask the interviewer: should the HOC consume its own props (isLoading)
 *      or pass them through? Do we need ref forwarding? Class or function
 *      components? Is a hook acceptable instead?
 *    - Expected output: HOCs that (1) pass through every prop, (2) forward refs,
 *      (3) set displayName, (4) are created ONCE at module level, not in render.
 *    - Solution path: `function withX(Wrapped) { function WithX(props) {...};
 *      WithX.displayName = ...; return WithX; }`.
 *    - Edge cases: props the HOC "eats" (isLoading) shouldn't leak to the DOM;
 *      static methods on Wrapped are lost (hoist them); calling the HOC inside
 *      render creates a new component type every render (state is wiped).
 */
import { forwardRef, useRef, useState } from 'react';

export const meta = {
  title: 'Higher-Order Components (withLoading, withAuth)',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

const getName = (C) => C.displayName || C.name || 'Component';

// A small component we will wrap. It accepts a ref (React 19: ref is a normal prop
// for function components) so we can prove the ref reaches it.
export function Profile({ user, ref, ...rest }) {
  return (
    <div ref={ref} data-testid="profile" {...rest}>
      Hello, {user?.name}
    </div>
  );
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE HOC (drops props, no displayName, made inside render)
// ==========================================================================
/*
 * Logic: wrap the component and render it with only the props we "think"
 * it needs.
 *
 * What's wrong:
 *   - It forwards only `user`: any other prop (className, onClick, data-*) and
 *     the ref are silently dropped.
 *   - It returns an anonymous arrow, so DevTools shows "Anonymous" / "_c".
 *   - The demo below shows the WORST mistake: calling the HOC inside render.
 *     `withLoading(Counter)` runs on every render and returns a NEW component
 *     type. React compares types by reference during reconciliation: new type
 *     => unmount the old subtree, mount a new one => all state is lost.
 *
 * Dry run (HOC created inside render, inner counter):
 *   render 1: type T1 mounted, inner count = 0 -> click inner +1 -> count = 1
 *   parent re-renders (any reason) -> render 2: withLoading() returns T2
 *   React sees T1 !== T2 -> unmounts T1, mounts T2 -> inner count back to 0
 *
 * Time: O(1) per render, but O(subtree) remount cost every parent render.
 */
export function naiveWithLoading(Wrapped) {
  // eslint-disable-next-line react/display-name
  return (props) => (props.isLoading ? <p>Loading...</p> : <Wrapped user={props.user} />);
}

function InnerCounter() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount((c) => c + 1)}>
      inner count: {count}
    </button>
  );
}

export function NaiveHocInRender() {
  const [parentTicks, setParentTicks] = useState(0);
  // BUG: a brand-new component type on every render.
  const Wrapped = naiveWithLoading(InnerCounter);
  return (
    <div>
      <Wrapped isLoading={false} />
      <button type="button" onClick={() => setParentTicks((t) => t + 1)}>
        re-render parent ({parentTicks})
      </button>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — PRODUCTION HOCs (pass-through props, refs, displayName)
// ==========================================================================
/*
 * Why it's better: the wrapper is invisible — every prop and the ref reach the
 * wrapped component, the HOC only consumes its own prop, and DevTools shows
 * "withAuth(withLoading(Profile))".
 *
 * Logic:
 *   - Destructure the HOC's own prop (isLoading) and spread the REST onto
 *     Wrapped, so it doesn't leak into the DOM.
 *   - React 19: `ref` is a regular prop on function components, so `{...rest}`
 *     forwards it automatically. (React <=18 needed `forwardRef` — shown in
 *     Approach 3 because interviewers still ask.)
 *   - Set `displayName = withLoading(Profile)`.
 *   - Create the enhanced component ONCE at module level.
 *
 * Code explanation:
 *   function WithLoading({ isLoading, ...rest })   -> eat our prop, keep the rest
 *   return <Wrapped {...rest} />                     -> pass everything through
 *   WithLoading.displayName = `withLoading(${name})` -> readable DevTools tree
 *
 * Dry run: <SecureProfile user={u} isLoading className="card" />
 *   withAuth: user present -> render WithLoading with all props
 *   withLoading: isLoading true -> "Loading..."
 *   parent sets isLoading=false -> Profile gets { user, className } (no isLoading)
 *
 * Renders: each HOC layer adds one component to the tree (one extra function
 * call per render). Space: O(1).
 */
export function withLoading(Wrapped) {
  function WithLoading({ isLoading = false, ...rest }) {
    if (isLoading) return <p role="status">Loading...</p>;
    return <Wrapped {...rest} />;
  }
  WithLoading.displayName = `withLoading(${getName(Wrapped)})`;
  return WithLoading;
}

export function withAuth(Wrapped) {
  function WithAuth(props) {
    if (!props.user) return <p>Please log in</p>;
    return <Wrapped {...props} />;
  }
  WithAuth.displayName = `withAuth(${getName(Wrapped)})`;
  return WithAuth;
}

// Created once, at module level.
export const SecureProfile = withAuth(withLoading(Profile));

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) forwardRef HOC (React 16.3–18 style). Before React 19, `ref` was NOT a
 *    prop, so `{...props}` didn't carry it. You had to wrap with forwardRef:
 *      const WithLoading = forwardRef((props, ref) => <Wrapped {...props} ref={ref} />)
 *    + Works in every React version; still common in codebases and libraries.
 *    - More boilerplate; forwardRef is deprecated-in-spirit in React 19.
 *
 * B) Custom hook instead of an HOC (the modern default):
 *      function useAuthGuard(user) { return { allowed: Boolean(user) }; }
 *    + No wrapper hell, no prop-name collisions, explicit data flow (you SEE
 *      where `allowed` comes from), works naturally with TypeScript.
 *    - A hook can't stop a component from rendering by itself — the component
 *      still writes `if (!allowed) return ...`. HOCs are still nice for
 *      cross-cutting wrappers (route guards, error boundaries, analytics,
 *      Redux's old `connect`, `React.memo` itself is an HOC!).
 *
 * C) Render props (see Q02) — similar power, more JSX nesting.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 2 (pass-through props,
 * displayName, module-level creation), mention forwardRef for React <=18, then
 * say "today I'd usually reach for a custom hook, and keep HOCs for wrappers
 * that decide WHETHER to render (auth guards) or for library integration".
 */
export function withLoadingForwardRef(Wrapped) {
  const WithLoading = forwardRef(function WithLoading({ isLoading = false, ...rest }, ref) {
    if (isLoading) return <p role="status">Loading...</p>;
    return <Wrapped {...rest} ref={ref} />;
  });
  WithLoading.displayName = `withLoadingForwardRef(${getName(Wrapped)})`;
  return WithLoading;
}

export function useAuthGuard(user) {
  return { allowed: Boolean(user), name: user?.name ?? null };
}

export function HookProfile({ user }) {
  const { allowed, name } = useAuthGuard(user);
  if (!allowed) return <p>Please log in</p>;
  return <div>Hello, {name} (hook version)</div>;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What is an HOC?" -> A function `Component => Component`. It's a pattern,
 *    not a React API. React.memo and Redux's connect() are HOCs.
 * 2. "Why not call the HOC inside render?" -> New component type each render;
 *    React unmounts/remounts the subtree and state is lost (Approach 1 demo).
 * 3. "How do refs work through an HOC?" -> React 19: ref is a prop, spread it.
 *    React <=18: wrap with forwardRef and pass `ref` explicitly.
 * 4. "Static methods disappear — why?" -> The returned component is a new
 *    function; copy statics with `hoist-non-react-statics` or manually.
 * 5. "HOCs vs hooks?" -> Hooks share LOGIC without adding tree depth or prop
 *    collisions; HOCs wrap RENDERING. Most HOCs were replaced by hooks.
 * 6. "Two HOCs both inject a `data` prop — what happens?" -> The outer one is
 *    overwritten silently (prop collision). A classic HOC drawback.
 * 7. "Does the order of composition matter?" -> Yes. withAuth(withLoading(X))
 *    checks auth first; reversing shows a spinner to logged-out users.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Creating the HOC in render: `const W = withAuth(X)` inside a component.
 * 2. Forgetting to pass props: `<Wrapped />` instead of `<Wrapped {...rest} />`.
 * 3. Leaking HOC-only props to the DOM: `<div {...props}>` with isLoading ->
 *    "React does not recognize the `isLoading` prop" warning.
 * 4. Mutating the wrapped component (`Wrapped.prototype.x = ...`) instead of
 *    composing.
 * 5. No displayName -> DevTools full of "Anonymous".
 * 6. Losing the ref (React <=18) because ref isn't part of props.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 01-higher-order-components`.
const stableInnerWithLoading = withLoading(InnerCounter);

function StableHocDemo() {
  const [parentTicks, setParentTicks] = useState(0);
  const Wrapped = stableInnerWithLoading;
  return (
    <div>
      <Wrapped isLoading={false} />
      <button type="button" onClick={() => setParentTicks((t) => t + 1)}>
        re-render parent ({parentTicks})
      </button>
    </div>
  );
}

export default function Demo() {
  const [loggedIn, setLoggedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const profileRef = useRef(null);
  const [refInfo, setRefInfo] = useState('');
  const user = loggedIn ? { name: 'Ada' } : null;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: HOC created inside render</h3>
        <p>Click "inner count", then "re-render parent": the count resets.</p>
        <NaiveHocInRender />
      </section>
      <section>
        <h3>Approach 2: module-level HOCs</h3>
        <p>Same test: the count survives parent re-renders.</p>
        <StableHocDemo />
        <hr />
        <label>
          <input type="checkbox" checked={loggedIn} onChange={(e) => setLoggedIn(e.target.checked)} />{' '}
          logged in
        </label>{' '}
        <label>
          <input type="checkbox" checked={loading} onChange={(e) => setLoading(e.target.checked)} />{' '}
          loading
        </label>
        <SecureProfile user={user} isLoading={loading} ref={profileRef} style={{ fontWeight: 'bold' }} />
        <button type="button" onClick={() => setRefInfo(profileRef.current ? profileRef.current.tagName : 'null')}>
          read ref
        </button>{' '}
        <span>ref points to: {refInfo || '—'}</span>
        <p>displayName: {SecureProfile.displayName}</p>
        <h4>Approach 3: hook version</h4>
        <HookProfile user={user} />
      </section>
    </div>
  );
}
