/**
 * ==========================================================================
 * Custom Hooks | Q12: useForm — values, errors, touched, validate, submit
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a mini Formik: `useForm({ initialValues, validate, onSubmit })`
 *    returns { values, errors, touched, isSubmitting, handleChange,
 *    handleBlur, handleSubmit, reset, getFieldProps }.
 *    - validate(values) returns an errors object ({} = valid).
 *    - Show a field's error only after it was touched (blurred) or after a
 *      submit attempt.
 *    - handleSubmit: mark all fields touched, validate, call onSubmit only if
 *      valid, track isSubmitting for async submits, prevent double submit.
 *    - reset() returns to initialValues.
 *    Demo: a sign-up form (email, password, confirm, terms checkbox).
 *
 *    Example:
 *      type "a" in email -> no error yet (not touched)
 *      blur email        -> "Enter a valid email"
 *      submit empty form -> all errors shown, onSubmit NOT called
 *      fix all, submit   -> isSubmitting=true ... fake API ... "Welcome!"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: three pieces of state keyed by field name
 *      (values, touched, errors) + generic handlers driven by `e.target.name`.
 *      Errors are DERIVED from values -> compute them, don't store them
 *      separately if you can avoid it.
 *    - Ask the interviewer: validate on change, blur, or submit? Async
 *      validation (username taken)? Checkbox/select/number inputs? Nested
 *      fields (address.city)? Controlled or uncontrolled?
 *    - Expected output: the hook + a form using it, accessible errors.
 *    - Solution path: one handleChange for all inputs (name/value/checked),
 *      handleBlur sets touched[name]=true, errors = validate(values) via
 *      useMemo, handleSubmit with preventDefault + touch-all + guard.
 *    - Edge cases: checkbox uses `checked`, number inputs give strings,
 *      submit while already submitting, onSubmit throwing, unmount during
 *      submit, reset after submit.
 */
import { useCallback, useMemo, useRef, useState } from 'react';

export const meta = {
  title: 'useForm — values, errors, touched, validate, submit',
  difficulty: 'Advanced',
  importance: 'Moderately Asked',
};

// Fake API: rejects a "taken" email, otherwise succeeds after 600ms.
const fakeSignup = (values) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (values.email === 'taken@test.com' ? reject(new Error('Email already registered')) : resolve({ ok: true })), 600),
  );

const initialValues = { email: '', password: '', confirm: '', terms: false };

function validateSignup(v) {
  const e = {};
  if (!/^\S+@\S+\.\S+$/.test(v.email)) e.email = 'Enter a valid email';
  if (v.password.length < 8) e.password = 'At least 8 characters';
  if (v.confirm !== v.password) e.confirm = 'Passwords do not match';
  if (!v.terms) e.terms = 'You must accept the terms';
  return e;
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE (one useState per field, validate on every keystroke)
// ==========================================================================
/*
 * Logic: useState for each field, a separate onChange per input, errors
 * computed and shown immediately.
 *
 * What's wrong:
 *   1. Errors appear while the user is still typing the first character
 *      ("Enter a valid email" after typing "a") -> hostile UX.
 *   2. Doesn't scale: 10 fields = 10 states + 10 handlers; nothing reusable.
 *   3. No submitting state -> double clicks send 2 requests (demo counter).
 *   4. No reset; no "touch all on submit".
 *
 * Dry run: type "a" -> render 2: email error shown immediately.
 *   double-click Submit -> 2 requests.
 */
export function NaiveSignup() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [requests, setRequests] = useState(0);
  const errors = validateSignup({ email, password, confirm: password, terms: true });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setRequests((n) => n + 1);
        fakeSignup({ email }).catch(() => {});
      }}
    >
      <label>
        Email <input value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <div style={{ color: 'crimson' }}>{errors.email}</div>
      <label>
        Password <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <div style={{ color: 'crimson' }}>{errors.password}</div>
      <button type="submit">Submit</button>
      <p>requests sent: {requests}</p>
    </form>
  );
}

// ==========================================================================
// 3. APPROACH 2 — useForm hook (generic handlers, touched, derived errors)
// ==========================================================================
/*
 * Logic:
 *   - values: one object. handleChange reads name/type/value/checked from
 *     e.target and does setValues(prev => ({ ...prev, [name]: next })).
 *   - touched: handleBlur sets touched[name] = true.
 *   - errors: DERIVED = useMemo(() => validate(values), [values]). No
 *     separate state to keep in sync.
 *   - visibleError(name) = touched[name] || submitCount > 0 ? errors[name] : undefined.
 *   - handleSubmit: preventDefault; submitCount++; touch all fields; if
 *     errors exist -> stop. If already submitting (ref guard) -> stop.
 *     Otherwise await onSubmit(values, helpers) in try/finally.
 *   - helpers.setFieldError lets the server's error ("email taken") show on
 *     the field (stored in serverErrors, merged over client errors, cleared
 *     when that field changes).
 *   - getFieldProps(name) returns { name, value, onChange, onBlur, aria-* }
 *     to cut boilerplate.
 *
 * Code explanation:
 *   submittingRef   -> synchronous guard; state would allow a second click in
 *                      the same tick (state updates are async/batched).
 *   functional setValues -> no stale closure when typing fast.
 *   useCallback on handlers -> stable identities for memoised inputs.
 *
 * Dry run:
 *   render 1: values empty, touched {}, errors {email, password, confirm, terms} (hidden)
 *   type "a" in email -> render 2: values.email="a", error hidden (not touched)
 *   blur email -> render 3: touched.email=true -> "Enter a valid email" shown
 *   click Submit with errors -> render 4: submitCount=1, all errors shown, no request
 *   fix fields, click Submit twice fast -> 1st: submittingRef=true, request;
 *     2nd: ignored -> exactly 1 request -> success -> isSubmitting=false
 *
 * Time: validate is O(fields) per render where values changed.
 * Renders: 1 per keystroke (same as any controlled input).
 */
export function useForm({ initialValues: init, validate = () => ({}), onSubmit }) {
  const initialRef = useRef(init);
  const [values, setValues] = useState(init);
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [submitCount, setSubmitCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const errors = useMemo(() => ({ ...validate(values), ...serverErrors }), [values, validate, serverErrors]);
  const isValid = Object.keys(errors).length === 0;

  const handleChange = useCallback((e) => {
    const { name, type, value, checked } = e.target;
    const next = type === 'checkbox' ? checked : type === 'number' ? (value === '' ? '' : Number(value)) : value;
    setValues((prev) => ({ ...prev, [name]: next }));
    setServerErrors((prev) => {
      if (!(name in prev)) return prev;
      const { [name]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const handleBlur = useCallback((e) => {
    const { name } = e.target;
    setTouched((prev) => (prev[name] ? prev : { ...prev, [name]: true }));
  }, []);

  const reset = useCallback(() => {
    setValues(initialRef.current);
    setTouched({});
    setServerErrors({});
    setSubmitCount(0);
  }, []);

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (submittingRef.current) return; // double-submit guard
    setSubmitCount((n) => n + 1);
    setTouched(Object.fromEntries(Object.keys(values).map((k) => [k, true])));
    if (Object.keys(validate(values)).length > 0) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit?.(values, {
        reset,
        setFieldError: (name, msg) => setServerErrors((prev) => ({ ...prev, [name]: msg })),
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const showError = (name) => (touched[name] || submitCount > 0 ? errors[name] : undefined);

  const getFieldProps = (name) => {
    const err = showError(name);
    const isCheckbox = typeof values[name] === 'boolean';
    return {
      name,
      id: `field-${name}`,
      ...(isCheckbox ? { checked: values[name] } : { value: values[name] }),
      onChange: handleChange,
      onBlur: handleBlur,
      'aria-invalid': err ? true : undefined,
      'aria-describedby': err ? `field-${name}-error` : undefined,
    };
  };

  return { values, errors, touched, isValid, isSubmitting, submitCount, handleChange, handleBlur, handleSubmit, reset, showError, getFieldProps };
}

function FieldError({ name, form }) {
  const msg = form.showError(name);
  return msg ? (
    <div id={`field-${name}-error`} role="alert" style={{ color: 'crimson', fontSize: 13 }}>
      {msg}
    </div>
  ) : null;
}

export function Signup() {
  const [result, setResult] = useState('');
  const [requests, setRequests] = useState(0);
  const form = useForm({
    initialValues,
    validate: validateSignup, // module-level -> stable reference for useMemo
    onSubmit: async (values, { setFieldError }) => {
      setRequests((n) => n + 1);
      setResult('');
      try {
        await fakeSignup(values);
        setResult(`Welcome, ${values.email}!`);
      } catch (err) {
        setFieldError('email', err.message);
      }
    },
  });

  return (
    <form onSubmit={form.handleSubmit} noValidate>
      <div>
        <label htmlFor="field-email">Email</label> <input type="email" {...form.getFieldProps('email')} />
        <FieldError name="email" form={form} />
      </div>
      <div>
        <label htmlFor="field-password">Password</label> <input type="password" {...form.getFieldProps('password')} />
        <FieldError name="password" form={form} />
      </div>
      <div>
        <label htmlFor="field-confirm">Confirm</label> <input type="password" {...form.getFieldProps('confirm')} />
        <FieldError name="confirm" form={form} />
      </div>
      <div>
        <input type="checkbox" {...form.getFieldProps('terms')} /> <label htmlFor="field-terms">I accept the terms</label>
        <FieldError name="terms" form={form} />
      </div>
      <button type="submit" disabled={form.isSubmitting}>{form.isSubmitting ? 'Submitting…' : 'Sign up'}</button>{' '}
      <button type="button" onClick={form.reset}>Reset</button>
      <p>requests sent: {requests} {result && `— ${result}`}</p>
      <p style={{ fontSize: 12, color: '#666' }}>Try taken@test.com to see a server error on the field.</p>
    </form>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useReducer instead of several useStates:
 *    actions CHANGE / BLUR / SUBMIT_START / SUBMIT_END / RESET.
 *    + All transitions in one pure function; easy to test and log.
 *    - More ceremony for a small form.
 *
 * B) Uncontrolled inputs + FormData (or React 19 form actions):
 *      <form action={async (formData) => ...}> with useActionState for
 *      errors/pending and useFormStatus for the button.
 *    + No re-render per keystroke; works with progressive enhancement
 *      (Next.js Server Actions).
 *    - Live "on blur" validation needs extra code.
 *
 * C) Schema validation: zod/yup schema -> validate(values) maps issues to
 *    { field: message }. + One source of truth shared with the server.
 *
 * D) Libraries: React Hook Form (uncontrolled, ref-based, very few renders),
 *    Formik (controlled, the API this question mimics), TanStack Form.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 — the interviewer wants to see
 * generic handlers via `name`, derived errors, touched-gated messages, a
 * synchronous double-submit guard and accessible error wiring. Mention React
 * Hook Form / React 19 actions as what you'd use in production.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why derive errors instead of storing them?" -> Stored errors can drift
 *    from values (forget to re-validate on some path). Derived = always in sync.
 * 2. "Why a ref for the submitting guard?" -> setIsSubmitting(true) doesn't
 *    change `isSubmitting` until the next render; two clicks in one tick both
 *    see false. A ref changes synchronously.
 * 3. "Async field validation (username taken)?" -> Debounce the value (Q03),
 *    fetch with AbortController, store result in a separate asyncErrors map.
 * 4. "Every keystroke re-renders the whole form — 50 fields?" -> Split fields
 *    into memoised components with stable handlers, or go uncontrolled
 *    (React Hook Form).
 * 5. "Nested values like address.city?" -> Parse the name path and set
 *    immutably (lodash set / a small setIn helper).
 * 6. "Focus the first invalid field on submit?" -> After touch-all, find the
 *    first key in errors and document.getElementById(`field-${key}`).focus().
 * 7. "validate passed inline — any problem?" -> New function each render
 *    breaks useMemo; keep it at module level or wrap in useCallback/ref.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Showing errors before the field is touched (Approach 1).
 * 2. Using `value` for checkboxes -> always "on"; use `checked`.
 * 3. setValues({ ...values, [name]: v }) with the closure `values` -> lost
 *    keystrokes under batching; use the functional update.
 * 4. Forgetting e.preventDefault() -> full page reload on submit.
 * 5. Disabling the button as the ONLY double-submit guard -> Enter key / fast
 *    double click can still fire twice before re-render.
 * 6. Errors not linked to inputs -> screen readers never announce them
 *    (use aria-invalid + aria-describedby + role="alert").
 * 7. reset() not clearing touched/submitCount -> errors reappear instantly.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive per-field state</h3>
        <NaiveSignup />
        <p>Errors show while typing; double-click Submit = 2 requests.</p>
      </section>
      <section>
        <h3>Approach 2: useForm</h3>
        <Signup />
      </section>
    </div>
  );
}
