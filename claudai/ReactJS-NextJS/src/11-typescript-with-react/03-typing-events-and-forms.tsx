/**
 * ==========================================================================
 * TypeScript with React | Q03: Typing events and forms
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a small sign-up form (name, age, plan <select>, "agree" checkbox) and
 *    a reusable <TextField label ...nativeInputProps /> component. Type:
 *      - change handlers for input, select and checkbox
 *      - the form submit handler
 *      - a callback prop `onSubmit(values: SignupValues)`
 *      - a wrapper component that accepts every native <input> attribute
 *
 *    Example:
 *      function onChange(e: ChangeEvent<HTMLInputElement>) { e.target.value }   -> string
 *      function onChange(e) { ... }                                             -> error: implicit any
 *      <TextField label="Email" type="email" autoComplete="email" />           -> OK, native props pass through
 *      <TextField label="Email" autoComplete={42} />                           -> compile error
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: React wraps native events in SyntheticEvent
 *      types that are generic over the ELEMENT. The element type decides what
 *      `e.target` / `e.currentTarget` has (`.value`, `.checked`, `.files`).
 *    - Ask the interviewer: Controlled or uncontrolled form? Should the wrapper
 *      forward refs? Is this a design-system input (accept all native props)?
 *    - Expected output: no `any`, handlers typed by element, values converted
 *      to the right types (age is a number), wrapper typed with
 *      `ComponentProps<'input'>`.
 *    - Solution path: inline handlers get their types for free (contextual
 *      typing) -> extracted handlers need `ChangeEvent<HTMLInputElement>` etc.
 *      -> submit is `FormEvent<HTMLFormElement>` in most codebases and tutorials;
 *      in current @types/react (19.2+) FormEvent is DEPRECATED and the precise
 *      type is `SubmitEvent<HTMLFormElement>`. Know both names.
 *      -> wrapper: `ComponentProps<'input'> & { label: string }`.
 *    - Edge cases: `e.target` vs `e.currentTarget`; number inputs return strings;
 *      checkbox uses `.checked` not `.value`; select needs `HTMLSelectElement`;
 *      a custom prop name that collides with a native one (`onChange`, `size`).
 */
import { useId, useState, type ChangeEvent, type ComponentProps, type SubmitEvent } from 'react';

export const meta: {
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  importance: 'Frequently Asked' | 'Moderately Asked' | 'Less Common';
} = {
  title: 'Typing events and forms',
  difficulty: 'Intermediate',
  importance: 'Frequently Asked',
};

export type Plan = 'free' | 'pro';

export interface SignupValues {
  name: string;
  age: number;
  plan: Plan;
  agree: boolean;
}

// ==========================================================================
// 2. APPROACH 1 — WRONG TYPING (e: any, values: any)
// ==========================================================================
/*
 * Logic: extract the handler, TS says "Parameter 'e' implicitly has an 'any'
 * type", so annotate `e: any` and move on.
 *
 * What's wrong:
 *   - `e: any` -> `e.target.value` for EVERY field, including the checkbox,
 *     whose `.value` is always "on". Tick then untick the box and the demo
 *     still submits agree: "on".
 *   - The number input's value is a string; with `any` nobody notices, so
 *     `age` is "30" and `age + 1` becomes "301".
 *   - `onSubmit: (values: any) => void` -> the parent gets no help either.
 *
 * Code explanation:
 *   handleChange(e: any) -> setValues({ ...values, [e.target.name]: e.target.value })
 *   one handler, all strings, checkbox broken.
 *
 * Dry run (demo):
 *   type age "30", tick then untick the checkbox, submit
 *     -> submitted { age: "30", agree: "on" }  — two bugs, zero compile errors.
 */
export function LooseSignupForm({
  onSubmit,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onSubmit: (values: any) => void;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [values, setValues] = useState<any>({ name: '', age: '', plan: 'free', agree: false });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function handleChange(e: any) {
    // checkbox .value is always "on"; number input .value is a string
    setValues({ ...values, [e.target.name]: e.target.value });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function handleSubmit(e: any) {
    e.preventDefault();
    onSubmit(values);
  }

  return (
    <form onSubmit={handleSubmit} aria-label="loose form">
      <input name="age" type="number" aria-label="loose age" value={values.age} onChange={handleChange} />
      <label>
        <input name="agree" type="checkbox" onChange={handleChange} /> agree
      </label>
      <button type="submit">Submit loose</button>
    </form>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT TYPING
// ==========================================================================
/*
 * Block by block:
 *
 *   ChangeEvent<HTMLInputElement>
 *     -> e.target is HTMLInputElement: `.value: string`, `.checked: boolean`,
 *        `.valueAsNumber: number`. Generic param = the element, NOT the value.
 *   ChangeEvent<HTMLSelectElement>
 *     -> e.target.value is string; we narrow it to Plan with a type guard
 *        (`isPlan`) instead of an unsafe `as Plan`.
 *   SubmitEvent<HTMLFormElement>   (older name: FormEvent<HTMLFormElement>)
 *     -> e.preventDefault(), e.currentTarget is the form (for `new FormData(...)`).
 *        `onSubmit` is typed as SubmitEventHandler in @types/react 19.2+.
 *        FormEvent still compiles (it's a wider type) but is marked @deprecated
 *        because "form event" isn't a real DOM event; SubmitEvent also exposes
 *        `nativeEvent.submitter` (which button submitted the form).
 *   onSubmit: (values: SignupValues) => void
 *     -> the parent gets a fully typed object: age is a number, agree a boolean.
 *
 *   Inline handlers need NO annotation:
 *     <input onChange={(e) => setName(e.target.value)} />
 *     -> `e` is contextually typed from the `onChange` prop. Only EXTRACTED
 *        handlers need an explicit event type.
 *
 *   e.target vs e.currentTarget:
 *     currentTarget = element the handler is attached to (always typed as the
 *     generic element). target = element that fired the event (for bubbling
 *     events like onClick it's just EventTarget, because it could be a child).
 *     For ChangeEvent, React types `target` as the element too, so both work.
 *
 *   TextField wrapper:
 *     type TextFieldProps = ComponentProps<'input'> & { label: string };
 *     -> accepts type, placeholder, autoComplete, onChange, ref (React 19), aria-*...
 *        with the exact native types. `...rest` is spread onto <input>.
 *     ComponentProps<'input'> vs InputHTMLAttributes<HTMLInputElement>:
 *        ComponentProps also includes `ref` and `key`; the attributes type does not.
 *        Use ComponentPropsWithoutRef<'input'> if you must NOT accept a ref.
 *
 * Dry run:
 *   type age "30" -> handleAge: e.target.valueAsNumber = 30 -> age: 30 (number)
 *   check agree   -> handleAgree: e.target.checked = true
 *   submit        -> onSubmit({ name, age: 30, plan: 'free', agree: true })
 *
 * WHY it's better: the element type tells you which property to read, and the
 * callback type tells the parent exactly what it receives.
 */
function isPlan(value: string): value is Plan {
  return value === 'free' || value === 'pro';
}

export type TextFieldProps = ComponentProps<'input'> & { label: string };

export function TextField({ label, id, ...rest }: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div>
      <label htmlFor={inputId}>{label}</label> <input id={inputId} {...rest} />
    </div>
  );
}

export function SignupForm({ onSubmit }: { onSubmit: (values: SignupValues) => void }) {
  const [name, setName] = useState('');
  const [age, setAge] = useState(0);
  const [plan, setPlan] = useState<Plan>('free');
  const [agree, setAgree] = useState(false);

  function handleAge(e: ChangeEvent<HTMLInputElement>) {
    // valueAsNumber is NaN for an empty field
    const n = e.target.valueAsNumber;
    setAge(Number.isNaN(n) ? 0 : n);
  }

  function handlePlan(e: ChangeEvent<HTMLSelectElement>) {
    if (isPlan(e.target.value)) setPlan(e.target.value); // narrowed to Plan
  }

  function handleAgree(e: ChangeEvent<HTMLInputElement>) {
    setAgree(e.target.checked); // .checked, not .value
  }

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    // (FormEvent<HTMLFormElement> also compiles here, but is deprecated in @types/react 19.2+)
    e.preventDefault();
    onSubmit({ name, age, plan, agree });
  }

  return (
    <form onSubmit={handleSubmit} aria-label="typed form">
      {/* inline handler: `e` is inferred, no annotation needed */}
      <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <TextField label="Age" type="number" value={age || ''} onChange={handleAge} min={0} />
      <label>
        Plan{' '}
        <select value={plan} onChange={handlePlan}>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </select>
      </label>
      <label>
        <input type="checkbox" checked={agree} onChange={handleAgree} /> I agree
      </label>
      <button type="submit">Submit typed</button>
    </form>
  );
}

// Compile-time checks. Never called; `npx tsc --noEmit` fails if any of the
// expect-error lines below stops being an error.
function _compileTimeChecks() {
  const onSelect = (e: ChangeEvent<HTMLSelectElement>) => void e;
  const onInput = (e: ChangeEvent<HTMLInputElement>) => e.target.checked;
  const onSubmit = (v: SignupValues) => void v;
  return (
    <>
      {/* @ts-expect-error a select handler cannot be used on an <input> */}
      <input onChange={onSelect} />
      {/* @ts-expect-error autoComplete must be a string */}
      <TextField label="x" autoComplete={42} />
      {/* @ts-expect-error label is required */}
      <TextField placeholder="no label" />
      {/* OK: native props pass straight through */}
      <TextField label="Email" type="email" required onBlur={() => {}} />
      <input type="checkbox" onChange={onInput} />
      <SignupForm onSubmit={onSubmit} />
    </>
  );
}
void _compileTimeChecks;

// @ts-expect-error extracted handler without a type: implicit any under strict
function _untypedHandler(e) {
  return e;
}
void _untypedHandler;

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Handler type aliases instead of event types
 *      const handleAge: React.ChangeEventHandler<HTMLInputElement> = (e) => ...
 *    Same thing, typed on the variable. Nice for props: `onChange?: ChangeEventHandler<HTMLInputElement>`.
 *
 * B) Uncontrolled form + FormData (React 19 form actions style)
 *      function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
 *        const data = new FormData(e.currentTarget);
 *        const age = Number(data.get('age'));     // FormDataEntryValue | null -> convert!
 *      }
 *    + Fewer re-renders, works with `<form action={fn}>` in React 19.
 *    - `data.get()` returns `string | File | null`, so you still parse/validate
 *      (zod is common here).
 *
 * C) One generic handler keyed by name
 *      function handleChange(e: ChangeEvent<HTMLInputElement>) {
 *        const { name, type, value, checked } = e.target;
 *        setValues((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }));
 *      }
 *    + Less code for big forms. - `name` is just string, so TS can't check keys;
 *    add a guard `if (!(name in v)) return` or use a form library.
 *
 * D) Form libraries (React Hook Form + zod resolver)
 *    + Typed `register('age', { valueAsNumber: true })`, errors, schema-driven types.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: inline handlers where possible, explicit
 * `ChangeEvent<HTMLXElement>` / `SubmitEvent<HTMLFormElement>` (say "FormEvent,
 * now deprecated in favour of SubmitEvent") for extracted ones,
 * `ComponentProps<'input'>` for wrapper components.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What's the type of an onClick handler for a button?"
 *    -> `(e: React.MouseEvent<HTMLButtonElement>) => void`, or
 *       `React.MouseEventHandler<HTMLButtonElement>`.
 * 2. "Why is e.target typed as EventTarget in onClick but not e.currentTarget?"
 *    -> The click can come from a child element; only currentTarget is guaranteed
 *       to be the element with the handler.
 * 3. "How do you find the right event type?"
 *    -> Hover the prop in the editor (`onKeyDown: KeyboardEventHandler<...>`),
 *       or write the handler inline once and copy the inferred type.
 * 4. "How do you extend native props but change one of them?"
 *    -> `Omit<ComponentProps<'input'>, 'onChange'> & { onChange: (value: string) => void }`.
 * 5. "ComponentProps vs ComponentPropsWithoutRef vs InputHTMLAttributes?"
 *    -> ComponentProps<'input'> includes ref (React 19 passes ref as a prop);
 *       WithoutRef excludes it; InputHTMLAttributes is attributes only.
 * 6. "FormEvent or SubmitEvent for onSubmit?"
 *    -> Both compile. FormEvent is the classic answer; @types/react 19.2+ marks
 *       it deprecated and types onSubmit with SubmitEvent. For onChange use
 *       ChangeEvent, for onInput use InputEvent.
 * 7. "How do you type a keyboard shortcut handler?"
 *    -> `(e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') ... }`
 *       (import KeyboardEvent from 'react', not the DOM global).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `e: any` on extracted handlers (Approach 1).
 * 2. Using the DOM's global `Event`/`KeyboardEvent` instead of React's
 *    (`import type { KeyboardEvent } from 'react'`).
 * 3. Wrong generic: `ChangeEvent<HTMLInputElement>` on a <select> or <textarea>.
 * 4. Reading `.value` on a checkbox (always "on") instead of `.checked`.
 * 5. Treating number inputs as numbers — `.value` is a string; use
 *    `valueAsNumber` or `Number(...)` and handle NaN.
 * 6. `as Plan` on a select value instead of a type guard.
 * 7. Using FormEvent for onChange handlers. It's deprecated, and ChangeEvent
 *    is what narrows `target` to your element.
 * 8. Wrapper components that re-declare every native prop by hand instead of
 *    `ComponentProps<'input'>`, or forget to spread `...rest`.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 03-typing-events-and-forms`
// Types: `npx tsc --noEmit -p .` (the expect-error lines prove the checks).
export default function Demo() {
  const [looseResult, setLooseResult] = useState('');
  const [typedResult, setTypedResult] = useState('');
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: e: any</h3>
        <LooseSignupForm onSubmit={(v) => setLooseResult(JSON.stringify(v))} />
        <pre data-testid="loose-result">{looseResult}</pre>
        <p>Type an age, tick then untick agree, submit: age is a string and agree is "on".</p>
      </section>
      <section>
        <h3>Approach 2: typed events</h3>
        <SignupForm onSubmit={(v) => setTypedResult(JSON.stringify(v))} />
        <pre data-testid="typed-result">{typedResult}</pre>
      </section>
    </div>
  );
}
