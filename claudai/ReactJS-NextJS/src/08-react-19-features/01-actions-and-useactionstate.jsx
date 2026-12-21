/**
 * ==========================================================================
 * React 19 Features | Q01: Actions and useActionState — async submit with pending and errors
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build an "update your name" form that calls an async API. While the
 *    request runs, show "Saving…" and disable nothing the user still needs;
 *    on failure show the error message; on success show the saved name.
 *    First write it the "before React 19" way (useState for pending/error/
 *    result + try/catch/finally), then rewrite it with React 19 Actions and
 *    `useActionState`, and explain what changed.
 *
 *    Example:
 *      type "Ada" → Save → "Saving…" (300ms) → "Saved: Ada"
 *      type ""    → Save → "Saving…"         → "Name is required"
 *      type "taken" → Save                  → "That name is taken"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: an ACTION in React 19 is just a function
 *      (sync or async) that you run inside a transition. React tracks it for
 *      you: it knows when it starts, when it finishes, and it gives you a
 *      `isPending` flag. `useActionState(action, initialState)` wraps an action
 *      and stores "the last thing it returned" as state.
 *    - Ask the interviewer: should double submits be blocked or queued? Do we
 *      want optimistic UI (see Q02)? Is this a Next.js Server Action or a
 *      client fetch? (The hook is the same for both.)
 *    - Expected output: the same UI twice; the React 19 version has no manual
 *      isPending/error state, no try/finally for the flag, and correct pending
 *      state even when the user submits twice.
 *    - Solution path: the action signature is `(previousState, payload) =>
 *      newState`. Return `{ error }` or `{ savedName }` — don't throw (a thrown
 *      error goes to the nearest Error Boundary).
 *    - Edge cases: submitting twice quickly (overlapping requests), errors,
 *      unmount mid-request, the form resetting after a successful action.
 */
import { startTransition, useActionState, useState, useTransition } from 'react';

export const meta = {
  title: 'Actions and useActionState — async submit with pending and errors',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// Fake API — never touches the network.
export function fakeSaveName(name, delay = 300) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const clean = String(name ?? '').trim();
      if (!clean) reject(new Error('Name is required'));
      else if (clean.toLowerCase() === 'taken') reject(new Error('That name is taken'));
      else resolve({ name: clean });
    }, delay);
  });
}

// ==========================================================================
// 2. APPROACH 1 — BEFORE REACT 19: manual isPending / error / result state
// ==========================================================================
/*
 * Logic: the classic pattern every React developer has written:
 *   onSubmit → preventDefault → setIsPending(true) → await api →
 *   setResult / setError → finally setIsPending(false).
 *
 * Code explanation:
 *   - 4 pieces of state: name (controlled input), isPending, error, saved.
 *   - `inFlight` is extra state only so the demo can SHOW the bug.
 *   - The button is not disabled (very common — and disabling it only hides
 *     the problem; pressing Enter or a slow re-render still lets two submits through).
 *
 * What's wrong / limited:
 *   1. Boilerplate: three state variables + try/catch/finally per form.
 *   2. A single boolean can't describe OVERLAPPING requests. Submit twice:
 *      the first request's `finally` sets isPending=false while the second is
 *      still running → the UI says "done" when it isn't.
 *   3. Out-of-order responses: whichever request resolves last wins, even if
 *      it was the older one.
 *
 * Dry run (delay 300, submit at t=0 and t=100):
 *   t=0    submit #1 → isPending=true, inFlight=1
 *   t=100  submit #2 → isPending=true, inFlight=2
 *   t=300  #1 resolves → saved="Ada", finally → isPending=false   ← BUG: #2 still running
 *          screen: no "Saving…", but "In flight: 1"
 *   t=400  #2 resolves → inFlight=0
 *
 * Renders: ~2 per request (start + end), plus one per keystroke.
 */
export function ManualSaveName({ delay = 300, api = fakeSaveName }) {
  const [name, setName] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);
  const [inFlight, setInFlight] = useState(0);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsPending(true);
    setError(null);
    setInFlight((n) => n + 1);
    try {
      const result = await api(name, delay);
      setSaved(result.name);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsPending(false); // turns the spinner off even if another request is running
      setInFlight((n) => n - 1);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <input aria-label="manual name" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="submit">Save (manual)</button>
      {isPending && <p>Saving…</p>}
      {error && <p role="alert">{error}</p>}
      {saved && <p>Saved: {saved}</p>}
      <p>In flight: {inFlight}</p>
    </form>
  );
}

// ==========================================================================
// 3. APPROACH 2 — REACT 19: useActionState + <form action>
// ==========================================================================
/*
 * Why approach 1 can be improved: React already knows how to track async work
 * started inside a transition. In React 19, `startTransition` accepts ASYNC
 * functions, and anything passed to `<form action>` or wrapped by
 * `useActionState` runs as such a transition ("an Action").
 *
 * Logic:
 *   const [state, formAction, isPending] = useActionState(saveAction, initialState)
 *   - saveAction(prevState, formData) runs the request and RETURNS the next
 *     state: { error } or { savedName }. No setState calls inside.
 *   - formAction is passed to <form action={formAction}>. React calls it
 *     with the FormData when the form submits (no preventDefault needed).
 *   - isPending is true from submit until the action (and all queued ones) finish.
 *
 * Code explanation:
 *   - The input is UNCONTROLLED (`name="name"`): we read it from FormData.
 *     After a successful action React resets the form automatically
 *     (uncontrolled fields go back to their defaultValue).
 *   - Errors are returned as data, not thrown. A thrown error would be
 *     re-thrown during render and caught by the nearest Error Boundary.
 *   - Calls to the same useActionState dispatcher are QUEUED: the second
 *     submit waits for the first to finish, and `prevState` is the result of
 *     the first. So isPending stays true until the queue is empty, and
 *     responses can't arrive out of order.
 *
 * Dry run (delay 300, submit at t=0 and t=100):
 *   t=0    submit #1 → action #1 starts, isPending=true
 *   t=100  submit #2 → queued (not started yet), isPending still true
 *   t=300  #1 returns {savedName:"Ada"} → action #2 starts, isPending still true
 *   t=600  #2 returns → state updated, isPending=false, form resets
 *   → the "Saving…" indicator is honest the whole time.
 *
 * WHY it's better: less code, no try/finally bookkeeping, correct pending
 * state, sequential processing, works with progressive enhancement and with
 * Next.js Server Actions using the exact same hook.
 *
 * Renders: one on submit (isPending=true), one per completed action.
 */
export async function saveNameAction(prevState, formData, { delay = 300, api = fakeSaveName } = {}) {
  const name = formData.get('name');
  try {
    const result = await api(name, delay);
    return { error: null, savedName: result.name, count: prevState.count + 1 };
  } catch (err) {
    return { ...prevState, error: err.message };
  }
}

const initialState = { error: null, savedName: null, count: 0 };

export function ActionStateSaveName({ delay = 300, api = fakeSaveName }) {
  const [state, formAction, isPending] = useActionState(
    (prev, formData) => saveNameAction(prev, formData, { delay, api }),
    initialState,
  );

  return (
    <form action={formAction}>
      <input aria-label="action name" name="name" defaultValue="" />
      <button type="submit">Save (useActionState)</button>
      {isPending && <p>Saving…</p>}
      {state.error && <p role="alert">{state.error}</p>}
      {state.savedName && <p>Saved: {state.savedName}</p>}
      <p>Successful saves: {state.count}</p>
    </form>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useTransition with an async function (no form needed).
 *      const [isPending, startTransition] = useTransition();
 *      startTransition(async () => { const r = await api(); startTransition(() => setSaved(r)); });
 *    + Good for buttons that aren't forms (e.g. "Archive" in a list row).
 *    + isPending covers ALL async work started in that transition.
 *    - You still manage error/result state yourself.
 *    - Caveat (React 19): state updates AFTER an `await` are not automatically
 *      part of the transition; wrap them in startTransition again (shown below).
 *
 * B) Calling the useActionState dispatcher without a form:
 *      startTransition(() => dispatch(payload))
 *    The dispatcher must run inside a transition when not used as a form action,
 *    otherwise React warns and isPending won't update.
 *
 * C) A data library: TanStack Query `useMutation` gives isPending/error/data,
 *    retries, cache invalidation.
 *    + Best when the mutation must update cached server data elsewhere.
 *    - Extra dependency; for a simple form useActionState is enough.
 *
 * D) Next.js Server Actions: `<form action={serverFn}>` + useActionState —
 *    identical client code, the action runs on the server.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 1 quickly to show you know
 * the "old way" and its overlapping-request bug, then Approach 2. Mention
 * useTransition for non-form buttons and useMutation when there's a cache.
 */
export function TransitionSaveName({ delay = 300, api = fakeSaveName }) {
  const [isPending, startSave] = useTransition();
  const [name, setName] = useState('');
  const [result, setResult] = useState({ error: null, saved: null });

  function handleClick() {
    startSave(async () => {
      try {
        const r = await api(name, delay);
        startTransition(() => setResult({ error: null, saved: r.name }));
      } catch (err) {
        startTransition(() => setResult({ error: err.message, saved: null }));
      }
    });
  }

  return (
    <div>
      <input aria-label="transition name" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="button" onClick={handleClick}>
        Save (useTransition)
      </button>
      {isPending && <p>Saving…</p>}
      {result.error && <p role="alert">{result.error}</p>}
      {result.saved && <p>Saved: {result.saved}</p>}
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What is an Action in React 19?"
 *    -> A function (often async) run inside a transition. React tracks its
 *       pending state, handles errors via Error Boundaries, supports optimistic
 *       updates (useOptimistic) and resets forms after it finishes.
 * 2. "What does useActionState return?"
 *    -> [state, dispatchAction, isPending]. The action receives (prevState, payload).
 * 3. "What happens if the action throws?"
 *    -> The error is thrown during render and caught by the nearest Error
 *       Boundary; queued actions are cancelled. Return errors as state for
 *       validation-type failures.
 * 4. "Two submits quickly — what happens?"
 *    -> They are queued and run in order; prevState of the second is the
 *       result of the first. isPending stays true until both finish.
 * 5. "Was it called useFormState before?"
 *    -> Yes. In the React 19 canary it was `ReactDOM.useFormState`; it was
 *       renamed to `React.useActionState` and gained `isPending`.
 * 6. "Why did the input clear after saving?"
 *    -> React 19 resets uncontrolled form fields after a successful form
 *       action. Use `requestFormReset` manually or controlled inputs if you need
 *       different behaviour; return the submitted values in state to re-fill on error.
 * 7. "What's the third argument to useActionState?"
 *    -> `permalink` — for progressive enhancement with Server Components (the
 *       URL to navigate to if the form submits before JS loads).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting the action's FIRST parameter is prevState:
 *      useActionState(async (formData) => formData.get('name'))  // formData is actually prevState!
 * 2. Calling the dispatcher outside a transition / form:
 *      onClick={() => dispatch(x)}   // warning; wrap in startTransition
 * 3. Throwing for expected validation errors → whole subtree replaced by the
 *    Error Boundary. Return `{ error }` instead.
 * 4. Mixing controlled inputs with the auto-reset and wondering why the value
 *    "doesn't clear" (controlled inputs are owned by your state, not reset).
 * 5. Calling e.preventDefault() in a form action — there is no event; React
 *    already prevents the default navigation for function actions.
 * 6. Keeping a separate `useState(isPending)` next to useActionState —
 *    duplicate source of truth; use the third return value.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
//       Click Save twice quickly in each column and watch "Saving…" vs "In flight".
// Tests: `npm test -- 01-actions-and-useactionstate`.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: manual state (before React 19)</h3>
        <ManualSaveName delay={1200} />
      </section>
      <section>
        <h3>Approach 2: useActionState</h3>
        <ActionStateSaveName delay={1200} />
      </section>
      <section>
        <h3>Approach 3A: useTransition</h3>
        <TransitionSaveName delay={1200} />
      </section>
      <p style={{ gridColumn: '1 / -1' }}>Try "taken" or an empty name to see errors.</p>
    </div>
  );
}
