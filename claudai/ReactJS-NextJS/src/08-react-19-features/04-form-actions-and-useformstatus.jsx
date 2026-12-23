/**
 * ==========================================================================
 * React 19 Features | Q04: Form actions and useFormStatus — <form action={fn}> with a smart SubmitButton
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a "join the newsletter" form that:
 *      - submits with React 19's `<form action={fn}>` (no onSubmit, no
 *        e.preventDefault()),
 *      - has a reusable <SubmitButton> that disables itself and shows
 *        "Submitting…" while ITS form is submitting, without receiving any
 *        `pending` prop,
 *      - shows the submitted email while pending, and resets the inputs after
 *        a successful submit.
 *
 *    Example:
 *      type "a@b.com" → click Join → button: "Submitting…" (disabled)
 *      ~800ms later → "Subscribed a@b.com", input is empty again
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: React 19 lets `action` on a <form> be a
 *      FUNCTION. React calls it with a FormData, runs it inside a transition
 *      (so there is a pending state), and resets uncontrolled fields when it
 *      succeeds. `useFormStatus()` (from 'react-dom') reads the pending state of
 *      the NEAREST PARENT <form> — like a context the form provides.
 *    - Ask the interviewer: controlled or uncontrolled inputs? Do we need the
 *      action's return value (then it's useActionState, Q01)? Should errors
 *      keep the input values?
 *    - Expected output: a form with zero submit bookkeeping in the parent and a
 *      SubmitButton that "just knows" when its form is busy.
 *    - Solution path: action fn receives FormData → await fake API → set
 *      result. SubmitButton is a SEPARATE component rendered INSIDE the form and
 *      calls useFormStatus().
 *    - Edge cases: useFormStatus called in the component that renders the
 *      <form> (always idle — the classic bug), double submit, errors thrown in
 *      the action (go to the nearest error boundary unless you catch them),
 *      StrictMode (doesn't double-run actions; only render/effects).
 */
import { useState } from 'react';
import { useFormStatus } from 'react-dom';

export const meta = {
  title: 'Form actions and useFormStatus — <form action={fn}> with a smart SubmitButton',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

// Fake API: never touches the network.
const fakeSubscribe = (email) =>
  new Promise((resolve, reject) =>
    setTimeout(() => {
      if (!email.includes('@')) reject(new Error('Please enter a valid email'));
      else resolve({ email });
    }, 800),
  );

// ==========================================================================
// 2. APPROACH 1 — NAIVE (onSubmit + manual pending state, prop-drilled)
// ==========================================================================
/*
 * Logic: the "React 18 way". onSubmit → preventDefault → setPending(true) →
 * await → setPending(false). Pass `pending` down to the button as a prop.
 * Reset the form yourself.
 *
 * What's limited:
 *   - Every form repeats the same 4 lines of pending/try/finally bookkeeping.
 *   - The button needs a `pending` prop, so a design-system <SubmitButton>
 *     can't be dropped into any form; the parent must wire it up.
 *   - Reading values means controlled state or e.currentTarget + FormData anyway.
 *
 * Also shown: the classic React 19 bug — calling useFormStatus() in the SAME
 * component that renders the <form>. It looks at a form ABOVE this component,
 * there is none, so `pending` is always false (visible in the demo).
 *
 * Dry run (manual form):
 *   render 1: pending=false
 *   submit → setPending(true) → render 2: button disabled
 *   800ms → setResult, setPending(false) → render 3 (batched into one)
 *
 * Renders per submit: 2 (pending on, pending off + result). Requests: 1.
 */
export function ManualSubmitButton({ pending }) {
  return (
    <button type="submit" disabled={pending}>
      {pending ? 'Submitting…' : 'Join'}
    </button>
  );
}

export function ManualNewsletterForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget; // read it before await: React may reuse the event
    const email = new FormData(form).get('email');
    setPending(true);
    try {
      await fakeSubscribe(email);
      setMessage(`Subscribed ${email}`);
      form.reset();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <input name="email" aria-label="manual email" placeholder="you@example.com" />
      <ManualSubmitButton pending={pending} />
      <p>{message}</p>
    </form>
  );
}

// BUG: useFormStatus in the component that RENDERS the form.
export function BrokenStatusForm() {
  const { pending } = useFormStatus(); // no parent <form> → always { pending: false }
  const [message, setMessage] = useState('');

  async function action(formData) {
    const email = formData.get('email');
    await fakeSubscribe(email).then(
      () => setMessage(`Subscribed ${email}`),
      (err) => setMessage(err.message),
    );
  }

  return (
    <form action={action}>
      <input name="email" aria-label="broken email" placeholder="you@example.com" />
      <button type="submit" disabled={pending}>
        {pending ? 'Submitting…' : 'Join'}
      </button>
      <p>pending from useFormStatus: {String(pending)} (never changes)</p>
      <p>{message}</p>
    </form>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: form action + useFormStatus in a child SubmitButton
// ==========================================================================
/*
 * Why it's better:
 *   - No preventDefault, no pending state, no try/finally for pending: React
 *     runs the action in a transition and tracks "is this form submitting".
 *   - <SubmitButton> reads the status of whichever form it is placed in.
 *     It's a fully reusable, prop-less component.
 *   - Uncontrolled inputs are reset automatically after the action resolves.
 *   - The same `action` prop also works with Server Functions in Next.js
 *     ("use server") and progressively enhances (form works before JS loads).
 *
 * Code explanation:
 *   <form action={subscribe}>  React calls subscribe(formData) on submit.
 *   useFormStatus()            returns { pending, data, method, action } for
 *                              the PARENT form. `data` is the FormData being
 *                              submitted, so we can show "Subscribing a@b.com…".
 *   setMessage inside action   a normal state update after `await`. (Known
 *                              caveat: updates after an await are not marked as
 *                              part of the transition; that's fine here, the
 *                              pending flag still covers the whole async action.)
 *   try/catch                  an uncaught error inside a form action is thrown
 *                              to the nearest error boundary — catch expected
 *                              validation errors and turn them into UI.
 *
 * Dry run:
 *   render 1: SubmitButton pending=false
 *   click Join → React starts transition → SubmitButton re-renders pending=true,
 *                data.get('email')="a@b.com" → shows "Subscribing a@b.com…"
 *   800ms → setMessage("Subscribed a@b.com") → transition ends →
 *           pending=false, input reset to ""
 *
 * Renders: same count as Approach 1, but the bookkeeping lives in React.
 * Requests: 1 per submit. Rapid double-click: the button is disabled while
 * pending, so 1.
 */
export function SubmitButton({ children = 'Join' }) {
  const { pending, data } = useFormStatus();
  return (
    <>
      <button type="submit" disabled={pending}>
        {pending ? 'Submitting…' : children}
      </button>
      {pending && <small> Subscribing {String(data?.get('email') ?? '')}…</small>}
    </>
  );
}

export function NewsletterForm() {
  const [message, setMessage] = useState('');

  async function subscribe(formData) {
    const email = String(formData.get('email') ?? '');
    try {
      await fakeSubscribe(email);
      setMessage(`Subscribed ${email}`);
    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <form action={subscribe}>
      <input name="email" aria-label="email" placeholder="you@example.com" />
      <SubmitButton />
      <p>{message}</p>
    </form>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useActionState (Q01) — when you need the action's RESULT as state.
 *      const [state, formAction, isPending] = useActionState(fn, initial);
 *      <form action={formAction}>
 *    + Return value becomes state (errors, success message); no setMessage.
 *    + isPending available in the parent too.
 *    - The action signature changes to (prevState, formData).
 *    Combine it with <SubmitButton> — they work together.
 *
 * B) useTransition + onSubmit — manual control.
 *      const [isPending, startTransition] = useTransition();
 *      onSubmit={e => { e.preventDefault(); startTransition(async () => {...}) }}
 *    + Works for non-form triggers too.
 *    - No automatic reset, no useFormStatus for children, no progressive enhancement.
 *
 * C) formAction on a specific button: <button formAction={saveDraft}>.
 *    Different buttons in one form can call different actions;
 *    useFormStatus().action tells the button which one is running.
 *
 * D) A form library (React Hook Form, Formik) — for complex validation, field
 *    arrays, dirty tracking. Actions don't replace them; they replace the
 *    "submit + pending" boilerplate.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2, and say "if I need the
 * returned value I'd switch to useActionState and keep the same SubmitButton".
 * Point out the "useFormStatus must be in a child of the form" rule yourself.
 */
export function DraftOrPublishForm() {
  const [log, setLog] = useState([]);
  const save = (kind) => async (formData) => {
    await new Promise((r) => setTimeout(r, 500));
    setLog((l) => [...l, `${kind}: ${formData.get('title') || '(untitled)'}`]);
  };
  return (
    <form action={save('published')}>
      <input name="title" aria-label="post title" placeholder="Post title" />
      <button formAction={save('draft saved')}>Save draft</button>
      <SubmitButton>Publish</SubmitButton>
      <ul>{log.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </form>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why is useFormStatus imported from react-dom, not react?"
 *    -> It's about DOM <form> elements; react (core) is renderer-agnostic.
 * 2. "Why does my useFormStatus always return pending=false?"
 *    -> It's called in the component that renders the <form>. It only reads a
 *       PARENT form; move it into a child component.
 * 3. "Does the form reset on error?" -> React resets uncontrolled fields after
 *    the action completes; if you need to keep values on error, return them
 *    via useActionState (defaultValue={state.email}) or use controlled inputs.
 *    `requestFormReset(form)` (react-dom) resets manually.
 * 4. "What happens if the action throws?" -> The error propagates to the
 *    nearest error boundary. Catch expected errors and render them.
 * 5. "How is this different from Next.js Server Actions?" -> Same `action`
 *    prop; a Server Function ("use server") runs on the server and the form
 *    works without client JS (progressive enhancement). Here it's a client fn.
 * 6. "Can I still use controlled inputs?" -> Yes; the action still gets
 *    FormData built from the `name`d fields. Auto-reset only affects
 *    uncontrolled ones.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. useFormStatus in the form's own component (see BrokenStatusForm).
 * 2. Forgetting `name` on inputs:
 *      <input aria-label="email" />   // formData.get('email') === null
 * 3. Calling e.preventDefault() — an action receives FormData, not an event:
 *      async function action(e) { e.preventDefault(); }   // TypeError
 * 4. Using `onSubmit` AND `action` and expecting both — pick one model.
 * 5. Letting expected validation errors throw → the whole section is replaced
 *    by the error boundary.
 * 6. Expecting a controlled input to clear itself after submit — only
 *    uncontrolled fields are reset.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1a: onSubmit + prop-drilled pending</h3>
        <ManualNewsletterForm />
        <h3>Approach 1b (bug): useFormStatus in the form's own component</h3>
        <BrokenStatusForm />
      </section>
      <section>
        <h3>Approach 2: form action + SubmitButton (useFormStatus)</h3>
        <NewsletterForm />
        <h3>Approach 3C: formAction per button</h3>
        <DraftOrPublishForm />
      </section>
    </div>
  );
}
