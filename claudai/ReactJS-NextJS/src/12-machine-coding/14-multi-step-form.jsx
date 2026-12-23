/**
 * ==========================================================================
 * Machine Coding | Q14: Multi-step form (wizard with per-step validation)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a sign-up wizard with 3 steps and a summary:
 *      Step 1 "Account":  email, password
 *      Step 2 "Profile":  full name, age
 *      Step 3 "Plan":     plan (free / pro), agree to terms
 *      Summary:           show everything, "Edit" links per step, Submit
 *    "Next" validates ONLY the current step and blocks on errors. "Back" never
 *    validates and never loses data. A progress indicator shows "Step 2 of 3".
 *
 *    Example: fill email "a@b", click Next → "Enter a valid email" under the
 *    email field, still on step 1. Fix it → Next → step 2, and Back shows the
 *    email still filled in.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the trap is putting state INSIDE each step
 *      component. Steps unmount when you move on, so their useState is gone.
 *      All form data must live in the wizard (parent) — "lift state up".
 *    - Clarifying questions to ask:
 *        * Can the user jump to any step, or only to steps already completed?
 *        * Validate on Next only, or also on blur / on change?
 *        * Should data survive a page reload (sessionStorage)?
 *        * Are steps dynamic (e.g. "pro" plan adds a "Billing" step)?
 *        * What happens on submit — fake API with loading + error?
 *    - Component tree:
 *        <Wizard steps>
 *          <Progress current total />
 *          <StepComponent values errors onChange />   (one at a time)
 *          <Summary values onEdit />                    (after last step)
 *          <Nav onBack onNext />
 *    - State shape (all in Wizard):
 *        values:  { email, password, name, age, plan, terms }
 *        errors:  { [field]: message }       (only for the current step)
 *        step:    0..steps.length            (=== length means "summary")
 *        status:  'idle' | 'submitting' | 'done' | 'error'
 *    - Suggested 60–90 min plan:
 *        0–10   clarify, write the steps config array (fields + validate fn)
 *        10–30  wizard shell: step index, Back/Next, progress text
 *        30–45  step forms bound to lifted `values`
 *        45–60  per-step validation, error messages, focus first invalid field
 *        60–75  summary with Edit-per-step, fake submit with loading/error
 *        75–90  a11y (aria-invalid, aria-describedby, live region), polish
 *    - Edge cases: pressing Enter inside an input (form submit → should mean
 *      "Next"), double-clicking Submit (disable while submitting), "Edit" from
 *      summary then Next should go back through the steps (or straight to
 *      summary — ask), age typed as text ("12a"), whitespace-only names.
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'Multi-step form (wizard with per-step validation)',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

const INITIAL = { email: '', password: '', name: '', age: '', plan: 'free', terms: false };

const fakeSubmit = (values) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (values.email.includes('fail') ? reject(new Error('Server rejected the email')) : resolve({ id: 42 })), 400),
  );

// ==========================================================================
// 2. APPROACH 1 — SIMPLEST: one component, `step` number, if/else validation
// ==========================================================================
/*
 * Logic: one component holds `step` and ALL values in a single object. Render
 * the fields for the current step with a chain of `step === 0 && ...`. On
 * Next, a switch validates the current step and sets one error string.
 *
 * Code explanation:
 *   values / setField(name)(e) → one generic change handler for all inputs.
 *   validateStep(step, values) → returns the first error string or ''.
 *   next()                     → validate; if ok, step + 1.
 *
 * What's limited:
 *   - Steps are hard-coded in JSX and in the switch — adding a step means
 *     editing 3 places.
 *   - One error string, not per field; no aria wiring; no focus management.
 *   - No summary edit links; submit isn't async-safe.
 *
 * Dry run:
 *   render 1: step=0, values.email=''        → click Next → error "Email required"
 *   type "a@b.co"  → render per keystroke (values change)
 *   click Next → validateStep ok → render: step=1 (step 1 fields unmount)
 *   click Back → step=0 → email input shows "a@b.co" (it's in parent state ✓)
 *
 * Renders: 1 per keystroke + 1 per Next/Back. Validation O(fields in step).
 */
function validateStepSimple(step, v) {
  if (step === 0) {
    if (!v.email) return 'Email is required';
    if (v.password.length < 6) return 'Password must be 6+ characters';
  }
  if (step === 1 && !v.name.trim()) return 'Name is required';
  if (step === 2 && !v.terms) return 'You must accept the terms';
  return '';
}

export function SimpleWizard() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(INITIAL);
  const [error, setError] = useState('');
  const setField = (name) => (e) =>
    setValues((v) => ({ ...v, [name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const next = () => {
    const err = validateStepSimple(step, values);
    setError(err);
    if (!err) setStep((s) => s + 1);
  };

  return (
    <div>
      <p>Step {Math.min(step + 1, 3)} of 3</p>
      {step === 0 && (
        <>
          <input aria-label="Email" value={values.email} onChange={setField('email')} />
          <input aria-label="Password" type="password" value={values.password} onChange={setField('password')} />
        </>
      )}
      {step === 1 && <input aria-label="Full name" value={values.name} onChange={setField('name')} />}
      {step === 2 && (
        <label>
          <input type="checkbox" checked={values.terms} onChange={setField('terms')} /> Accept terms
        </label>
      )}
      {step === 3 && <pre style={{ fontSize: 12 }}>{JSON.stringify({ ...values, password: '••••' }, null, 2)}</pre>}
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {step > 0 && <button onClick={() => setStep((s) => s - 1)}>Back</button>}
      {step < 3 && <button onClick={next}>Next</button>}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — ROBUST: steps as config, per-field errors, a11y, async submit
// ==========================================================================
/*
 * What changes and why:
 *   - STEPS is data: { id, title, fields: [...], validate(values) → errors }.
 *     The wizard is generic; adding a step = adding an object.
 *   - errors is an object { field: message } so each input shows its own
 *     message, wired with aria-invalid + aria-describedby.
 *   - <form onSubmit> wraps each step, so pressing Enter = Next (free keyboard
 *     support) and we preventDefault to stop a page reload.
 *   - After a failed Next, focus moves to the first invalid field (effect
 *     after commit — the DOM must exist before we can focus it).
 *   - When the step changes, focus moves to the step heading so screen-reader
 *     users hear "Profile, step 2 of 3".
 *   - Summary has "Edit" per step; `returnToSummary` sends the user straight
 *     back to the summary after fixing a step.
 *   - Submit: status machine idle → submitting → done | error; button disabled
 *     while submitting (no double submit).
 *
 * Dry run (Edit from summary):
 *   step=3 (summary) → click "Edit Profile" → step=1, returnToSummary=true
 *   change name → Next → validate(step 1) ok → returnToSummary → step=3
 *
 * Renders: same as Approach 1 + 1 for errors + 2 for submit (submitting, done).
 */
const STEPS = [
  {
    id: 'account',
    title: 'Account',
    fields: [
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'password', label: 'Password', type: 'password' },
    ],
    validate: (v) => ({
      ...(!/^\S+@\S+\.\S+$/.test(v.email) && { email: 'Enter a valid email' }),
      ...(v.password.length < 6 && { password: 'At least 6 characters' }),
    }),
  },
  {
    id: 'profile',
    title: 'Profile',
    fields: [
      { name: 'name', label: 'Full name' },
      { name: 'age', label: 'Age', type: 'number' },
    ],
    validate: (v) => ({
      ...(!v.name.trim() && { name: 'Name is required' }),
      ...(!(Number(v.age) >= 13 && Number(v.age) <= 120) && { age: 'Age must be 13–120' }),
    }),
  },
  {
    id: 'plan',
    title: 'Plan',
    fields: [
      { name: 'plan', label: 'Plan', type: 'select', options: ['free', 'pro'] },
      { name: 'terms', label: 'I accept the terms', type: 'checkbox' },
    ],
    validate: (v) => (v.terms ? {} : { terms: 'You must accept the terms' }),
  },
];

function Field({ field, value, error, onChange, idPrefix }) {
  const id = `${idPrefix}-${field.name}`;
  const errId = `${id}-err`;
  const common = {
    id,
    name: field.name,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? errId : undefined,
  };
  let input;
  if (field.type === 'checkbox') {
    input = <input {...common} type="checkbox" checked={value} onChange={(e) => onChange(field.name, e.target.checked)} />;
  } else if (field.type === 'select') {
    input = (
      <select {...common} value={value} onChange={(e) => onChange(field.name, e.target.value)}>
        {field.options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  } else {
    input = <input {...common} type={field.type ?? 'text'} value={value} onChange={(e) => onChange(field.name, e.target.value)} />;
  }
  return (
    <div style={{ marginBottom: 8 }}>
      <label htmlFor={id} style={{ display: 'block' }}>{field.label}</label>
      {input}
      {error && <div id={errId} style={{ color: 'crimson', fontSize: 12 }}>{error}</div>}
    </div>
  );
}

export function Wizard({ steps = STEPS, initial = INITIAL, onSubmit = fakeSubmit, idPrefix = 'wiz' }) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [returnToSummary, setReturnToSummary] = useState(false);
  const [status, setStatus] = useState({ type: 'idle' });
  const formRef = useRef(null);
  const headingRef = useRef(null);
  const isSummary = step === steps.length;
  const prevStep = useRef(step);

  // Move focus to the heading when the step CHANGES. Comparing with the
  // previous step (not a "mounted" flag) keeps StrictMode's double effect run
  // from stealing focus on page load.
  useEffect(() => {
    if (prevStep.current !== step) headingRef.current?.focus();
    prevStep.current = step;
  }, [step]);

  // After a failed Next, focus the first invalid field.
  useEffect(() => {
    const first = Object.keys(errors)[0];
    if (first) formRef.current?.elements.namedItem(first)?.focus();
  }, [errors]);

  const onChange = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => {
      if (!e[name]) return e; // keep the same reference → no extra effect run
      const { [name]: _removed, ...rest } = e;
      return rest;
    });
  };

  const next = (e) => {
    e.preventDefault();
    const errs = steps[step].validate(values);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (returnToSummary) {
      setReturnToSummary(false);
      setStep(steps.length);
    } else setStep(step + 1);
  };

  const back = () => {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
  };

  const submit = async () => {
    setStatus({ type: 'submitting' });
    try {
      const res = await onSubmit(values);
      setStatus({ type: 'done', id: res.id });
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    }
  };

  if (status.type === 'done') return <p role="status">Account #{status.id} created for {values.email}.</p>;

  return (
    <div>
      <ol aria-label="Progress" style={{ display: 'flex', gap: 8, padding: 0, listStyle: 'none' }}>
        {steps.map((s, i) => (
          <li key={s.id} aria-current={i === step ? 'step' : undefined} style={{ fontWeight: i === step ? 700 : 400, opacity: i > step ? 0.5 : 1 }}>
            {i + 1}. {s.title}
          </li>
        ))}
        <li aria-current={isSummary ? 'step' : undefined} style={{ fontWeight: isSummary ? 700 : 400 }}>✓ Review</li>
      </ol>

      {isSummary ? (
        <section>
          <h4 tabIndex={-1} ref={headingRef}>Review</h4>
          {steps.map((s, i) => (
            <div key={s.id} style={{ marginBottom: 6 }}>
              <strong>{s.title}</strong>{' '}
              <button onClick={() => { setReturnToSummary(true); setStep(i); }}>Edit {s.title}</button>
              <ul style={{ margin: 0 }}>
                {s.fields.map((f) => (
                  <li key={f.name}>
                    {f.label}: {f.type === 'password' ? '••••••' : String(values[f.name])}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {status.type === 'error' && <p role="alert" style={{ color: 'crimson' }}>{status.message}</p>}
          <button onClick={back}>Back</button>{' '}
          <button onClick={submit} disabled={status.type === 'submitting'}>
            {status.type === 'submitting' ? 'Submitting…' : 'Submit'}
          </button>
        </section>
      ) : (
        <form ref={formRef} onSubmit={next} noValidate aria-labelledby={`${idPrefix}-h`}>
          <h4 id={`${idPrefix}-h`} tabIndex={-1} ref={headingRef}>
            {steps[step].title} — step {step + 1} of {steps.length}
          </h4>
          {steps[step].fields.map((f) => (
            <Field key={f.name} field={f} value={values[f.name]} error={errors[f.name]} onChange={onChange} idPrefix={idPrefix} />
          ))}
          {step > 0 && <button type="button" onClick={back}>Back</button>}{' '}
          <button type="submit">{returnToSummary ? 'Save & review' : 'Next'}</button>
        </form>
      )}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) useReducer: actions NEXT / BACK / CHANGE / GOTO / SUBMIT_*. Good when
 *    the transitions get complicated (conditional steps, return-to-summary).
 *    + All transitions in one pure, testable function. - More boilerplate.
 *
 * B) Uncontrolled inputs + FormData per step: read `new FormData(form)` on
 *    Next and merge into a ref/state. + Zero re-renders while typing.
 *    - You must re-supply defaultValue when coming Back; harder live validation.
 *
 * C) Libraries: react-hook-form (one useForm across steps, `trigger(fields)`
 *    to validate only the current step's fields) + zod schema per step.
 *    The real-world choice; mention it, but write it by hand in the interview.
 *
 * D) URL-driven step (?step=2) with a router: Back button of the browser
 *    works, steps are shareable. Must still guard skipping ahead.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: start with Approach 1 shape (lifted
 * state + step index) to get it working, then refactor into the steps config
 * of Approach 2. Mention C as "what I'd use in production".
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why not keep each step's fields in the step component?" → The step
 *    unmounts when you leave it; its state is destroyed. Lift it up.
 * 2. "Make a step conditional (Billing only for pro)." → Give each step an
 *    optional `when(values)`; compute `activeSteps = steps.filter(...)` during
 *    render and index into that.
 * 3. "Persist progress across reloads." → Save { step, values } to
 *    sessionStorage in an effect; NEVER save the password.
 * 4. "Async validation (is email taken?)." → On Next, await a fake check
 *    with a loading state; abort it if the user goes Back.
 * 5. "Warn before leaving with unsaved data." → `beforeunload` listener while
 *    the form is dirty (values !== initial).
 * 6. "How would you test it?" → RTL: type, click Next, assert error text and
 *    that the step heading didn't change; fill valid, assert next heading.
 * 7. "Why does Enter submit the form?" → Native implicit submission: Enter in
 *    a text input submits the form that has a submit button.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. useState inside each step → Back shows empty fields.
 * 2. Validating ALL fields on Next → step 1 shows errors for step 3 fields.
 * 3. Forgetting e.preventDefault() in onSubmit → the page reloads.
 * 4. Buttons inside a <form> without type="button":
 *      <button onClick={back}>Back</button>   // ← type defaults to "submit"!
 *    Back now ALSO validates and goes forward.
 * 5. Reading the new step right after setStep:
 *      setStep(step + 1); console.log(step); // still the old value (closure)
 * 6. Allowing Submit to be clicked twice → two accounts. Disable while pending.
 * 7. Errors only as color → add text + aria-invalid for screen readers.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery (try an email with "fail").
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: one component, if/else</h3>
        <SimpleWizard />
      </section>
      <section>
        <h3>Approach 2: steps config + a11y + async submit</h3>
        <Wizard />
      </section>
    </div>
  );
}
