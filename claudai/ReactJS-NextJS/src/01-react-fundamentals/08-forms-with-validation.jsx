/**
 * ==========================================================================
 * React Fundamentals | Q08: Sign-up form with validation
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a sign-up form with: name, email, password, confirm password.
 *    Rules:
 *      - every field is required
 *      - email must look like an email
 *      - password at least 8 characters
 *      - confirm password must match password
 *    UX rules:
 *      - show a field's error only after the user has left that field
 *        ("touched") or after a submit attempt — not while they type the
 *        first letter
 *      - the submit button is disabled while the form is invalid or submitting
 *      - on submit call `onSubmit({ name, email, password })` (async, fake API)
 *
 *    Example:
 *      type email "ada@" and tab away -> "Enter a valid email"
 *      password "secret12", confirm "secret13" -> "Passwords do not match"
 *      fix both -> button enabled -> submit -> "Welcome, Ada!"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: there are THREE kinds of data here.
 *        values  — what the user typed (state)
 *        touched — which fields the user has visited (state)
 *        errors  — DERIVED from values with a pure validate() function.
 *      The key insight interviewers look for: errors are NOT state. Compute
 *      them during render, so they can never be out of sync with values.
 *    - Ask the interviewer: validate on change, on blur, or on submit? Should
 *      the button be disabled or should submit show all errors? Server-side
 *      errors (email taken)? Is a library (React Hook Form / Zod) allowed?
 *    - Expected output: a controlled form, errors visible only when relevant,
 *      accessible error messages (aria-invalid + aria-describedby).
 *    - Solution path: validate(values) -> errors object; showError(field) =
 *      (touched[field] || submitted) && errors[field]; isValid =
 *      Object.keys(errors).length === 0.
 *    - Edge cases: confirm field valid until password changes (cross-field
 *      rule — derived errors handle it for free), double submit, whitespace
 *      only names, server error after submit.
 */
import { useState } from 'react';

export const meta = {
  title: 'Sign-up form with validation',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

// Fake API: "taken@example.com" is already registered.
export function fakeSignUp({ email }, delay = 400) {
  return new Promise((resolve, reject) =>
    setTimeout(() => (email === 'taken@example.com' ? reject(new Error('Email is already registered')) : resolve({ ok: true })), delay),
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Pure function: values in, errors out. Easy to unit test and reuse.
export function validate(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Name is required';
  if (!values.email) errors.email = 'Email is required';
  else if (!EMAIL_RE.test(values.email)) errors.email = 'Enter a valid email';
  if (!values.password) errors.password = 'Password is required';
  else if (values.password.length < 8) errors.password = 'At least 8 characters';
  if (!values.confirm) errors.confirm = 'Confirm your password';
  else if (values.confirm !== values.password) errors.confirm = 'Passwords do not match';
  return errors;
}

const EMPTY = { name: '', email: '', password: '', confirm: '' };
const FIELDS = [
  ['name', 'Name', 'text'],
  ['email', 'Email', 'email'],
  ['password', 'Password', 'password'],
  ['confirm', 'Confirm password', 'password'],
];

// ==========================================================================
// 2. APPROACH 1 — NAIVE (errors stored in state, validated on every change)
// ==========================================================================
/*
 * Logic: keep `errors` in state and update it inside onChange for the field
 * being edited only.
 *
 * What's wrong:
 *   - Errors show on the FIRST keystroke ("Enter a valid email" after "a").
 *   - Cross-field bug: type password "secret12", confirm "secret12" (ok),
 *     then change password to "secret99". Confirm's error is only
 *     recalculated when CONFIRM changes, so it still says "fine" and the
 *     button is enabled with mismatched passwords. Two pieces of state
 *     (values, errors) drifted apart.
 *   - Submit isn't guarded against double clicks.
 *
 * Dry run:
 *   render 1: errors {}            -> button enabled (!) on an empty form
 *   type "a" in email -> errors {email:'Enter a valid email'} -> shown at once
 *   password "secret12", confirm "secret12" -> errors.confirm undefined
 *   password -> "secret99"  -> only errors.password re-checked; confirm stale
 *
 * Renders: one per keystroke (same as approach 2) — the cost is correctness.
 */
export function NaiveSignUpForm({ onSubmit = () => {} }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({}); // ❌ duplicated, can go stale

  function handleChange(e) {
    const { name, value } = e.target;
    const next = { ...values, [name]: value };
    setValues(next);
    // ❌ only re-validate the field that changed
    setErrors((prev) => ({ ...prev, [name]: validate(next)[name] }));
  }

  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <form
      aria-label="naive sign-up"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(values);
      }}
    >
      {FIELDS.map(([name, label, type]) => (
        <p key={name}>
          <label>
            {label} <input name={name} type={type} value={values[name]} onChange={handleChange} />
          </label>
          {errors[name] && <small style={{ color: 'crimson' }}> {errors[name]}</small>}
        </p>
      ))}
      <button type="submit" disabled={hasErrors}>
        Sign up (naive)
      </button>
    </form>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: values + touched in state, errors derived
// ==========================================================================
/*
 * Why it's better: there is one source of truth (values). Errors are
 * recomputed from ALL values on every render, so cross-field rules
 * (confirm vs password) are always right. `touched` and `submitted` decide
 * only WHEN to show an error, not WHETHER it exists.
 *
 * Code explanation:
 *   - values / touched / status are state; errors = validate(values) in render.
 *   - onBlur marks a field touched -> its error may now show.
 *   - showError(f): (touched[f] || submitAttempted) && errors[f]
 *   - The button is disabled when !isValid or status === 'submitting'
 *     (blocks double submit).
 *   - Accessibility: aria-invalid on the input, aria-describedby -> the
 *     error's id, role="alert" for the server error.
 *   - Server error (email taken) is separate state: it comes from outside
 *     and can't be derived.
 *
 * Dry run:
 *   render 1: all empty, nothing touched -> no messages, button disabled
 *   type "ada@" in email -> errors.email exists but not shown (not touched)
 *   blur email -> touched.email=true -> render: "Enter a valid email"
 *   password "secret12", confirm "secret12" -> valid
 *   password -> "secret99" -> render: validate() says confirm mismatches,
 *     button disabled again (the naive form missed this)
 *   all valid -> click -> status 'submitting' (button disabled) -> resolve
 *     -> status 'done' -> "Welcome, Ada!"
 *
 * Complexity: validate() is O(fields) per render; 1 render per keystroke,
 * 1 per blur, 2 per submit (submitting, done/error). 1 request per submit.
 */
export function SignUpForm({ onSubmit = fakeSignUp }) {
  const [values, setValues] = useState(EMPTY);
  const [touched, setTouched] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | submitting | done
  const [serverError, setServerError] = useState('');

  const errors = validate(values); // derived — never stored
  const isValid = Object.keys(errors).length === 0;
  const showError = (f) => (touched[f] || submitAttempted) && errors[f];

  function handleChange(e) {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (name === 'email') setServerError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitAttempted(true);
    if (!isValid || status === 'submitting') return;
    setStatus('submitting');
    try {
      await onSubmit({ name: values.name.trim(), email: values.email, password: values.password });
      setStatus('done');
    } catch (err) {
      setServerError(err.message);
      setStatus('idle');
    }
  }

  if (status === 'done') return <p>Welcome, {values.name.trim()}!</p>;

  return (
    <form aria-label="sign-up" noValidate onSubmit={handleSubmit}>
      {FIELDS.map(([name, label, type]) => {
        const err = showError(name);
        return (
          <p key={name}>
            <label>
              {label}{' '}
              <input
                name={name}
                type={type}
                value={values[name]}
                onChange={handleChange}
                onBlur={() => setTouched((t) => ({ ...t, [name]: true }))}
                aria-invalid={Boolean(err)}
                aria-describedby={err ? `${name}-error` : undefined}
              />
            </label>
            {err && (
              <small id={`${name}-error`} style={{ color: 'crimson' }}>
                {' '}
                {err}
              </small>
            )}
          </p>
        );
      })}
      {serverError && (
        <p role="alert" style={{ color: 'crimson' }}>
          {serverError}
        </p>
      )}
      <button type="submit" disabled={!isValid || status === 'submitting'}>
        {status === 'submitting' ? 'Signing up…' : 'Sign up'}
      </button>
    </form>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Extract a reusable hook: useForm({ initialValues, validate, onSubmit })
 *    returning { values, errors, touched, getFieldProps(name), handleSubmit }.
 *    + Every form in the app shares the logic; this is a common follow-up
 *      ("now make it reusable"). Implemented below.
 *    - Over-abstraction for a single form.
 *
 * B) Native HTML validation: required, type="email", minLength, pattern, and
 *    the Constraint Validation API (input.setCustomValidity for "match").
 *    + Zero JS for simple rules; works with uncontrolled inputs.
 *    - Hard to style consistently; cross-field rules need JS anyway.
 *
 * C) React Hook Form + a schema (Zod / Yup).
 *    + Uncontrolled under the hood -> very few re-renders on big forms;
 *      schema shared with the backend.
 *    - Dependency; interviewers usually want to see it hand-written first.
 *
 * D) React 19 form actions (<form action={fn}> + useActionState): validate
 *    on submit (often on the server) and return errors as action state.
 *    See 08-react-19-features/01.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write Approach 2 — derived errors +
 * touched is exactly what they are checking. If time remains, refactor into
 * useForm (A) and mention React Hook Form + Zod for production.
 */
export function useForm({ initialValues, validate: validateFn }) {
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({});
  const errors = validateFn(values);
  const getFieldProps = (name) => ({
    name,
    value: values[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
    'aria-invalid': Boolean(touched[name] && errors[name]),
  });
  return { values, errors, touched, isValid: Object.keys(errors).length === 0, getFieldProps, setTouched };
}

export function HookSignUpForm() {
  const form = useForm({ initialValues: EMPTY, validate });
  return (
    <form aria-label="hook sign-up" noValidate onSubmit={(e) => e.preventDefault()}>
      {FIELDS.map(([name, label, type]) => (
        <p key={name}>
          <label>
            {label} <input type={type} {...form.getFieldProps(name)} />
          </label>
          {form.touched[name] && form.errors[name] && <small style={{ color: 'crimson' }}> {form.errors[name]}</small>}
        </p>
      ))}
      <button type="submit" disabled={!form.isValid}>
        Sign up (useForm)
      </button>
    </form>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why not keep errors in state?" -> They are derived from values; a
 *    second copy can go stale (the confirm-password bug). Derive, don't sync.
 * 2. "Disable the button or show errors on submit?" -> Disabled buttons
 *    give no reason why; many teams keep it enabled and show all errors on
 *    submit (we set submitAttempted for that). Mention both.
 * 3. "How do you show a server error like 'email taken'?" -> Separate state
 *    set in the catch; clear it when the email changes.
 * 4. "Async validation (check username while typing)?" -> Debounce the value
 *    (04-custom-hooks/03), fetch with AbortController, store the result.
 * 5. "Big form re-renders on every keystroke — fix?" -> Keep state per field
 *    component, or use uncontrolled inputs (React Hook Form).
 * 6. "How do you make errors accessible?" -> aria-invalid, aria-describedby
 *    pointing at the message, focus the first invalid field on submit.
 * 7. "Prevent double submit?" -> status 'submitting' disables the button and
 *    the handler returns early.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Storing errors in state and validating only the changed field (stale
 *    cross-field errors).
 * 2. Showing errors on the first keystroke -> hostile UX. Use touched.
 * 3. Forgetting e.preventDefault() -> the page reloads on submit.
 * 4. Using `required` + type="email" AND custom errors without `noValidate`
 *    -> browser bubbles and your messages fight each other.
 * 5. Reading state right after setState in the submit handler:
 *      setTouched(all); if (Object.keys(touched).length) ...  // old value
 * 6. Not disabling during submit -> two requests on double click.
 * 7. Trimming only on display; send the trimmed value too.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [log, setLog] = useState([]);
  const record = (label) => (data) => setLog((l) => [...l, `${label}: ${JSON.stringify(data)}`]);
  return (
    <div>
      <p>
        Try: password "secret12" + confirm "secret12", then change the password. Use "taken@example.com" for a
        server error.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: errors in state (buggy)</h3>
          <NaiveSignUpForm onSubmit={record('naive')} />
        </section>
        <section>
          <h3>Approach 2: derived errors + touched</h3>
          <SignUpForm
            onSubmit={async (data) => {
              await fakeSignUp(data);
              record('correct')(data);
            }}
          />
        </section>
        <section>
          <h3>Approach 3: useForm hook</h3>
          <HookSignUpForm />
        </section>
      </div>
      <ol>
        {log.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ol>
    </div>
  );
}
