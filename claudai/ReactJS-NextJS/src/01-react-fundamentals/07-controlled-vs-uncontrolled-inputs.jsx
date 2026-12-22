/**
 * ==========================================================================
 * React Fundamentals | Q07: Controlled vs uncontrolled inputs
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a profile form with four fields: name (text), bio (textarea),
 *    country (select) and "subscribe to newsletter" (checkbox). Build it
 *    twice:
 *      a) CONTROLLED: React state is the single source of truth; show a live
 *         preview ("Ada from India, subscribed") while the user types.
 *      b) UNCONTROLLED: the DOM keeps the values; read them only on submit.
 *    Both call `onSubmit({ name, bio, country, subscribe })`.
 *
 *    Example:
 *      type "Ada", pick "India", tick subscribe, submit
 *      -> onSubmit({ name: 'Ada', bio: '', country: 'IN', subscribe: true })
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question:
 *        controlled   = `value` (or `checked`) + `onChange`. React decides what
 *                       the input shows on every render.
 *        uncontrolled = `defaultValue` (or `defaultChecked`) + a ref/FormData.
 *                       The browser owns the value; React only sets the start.
 *    - In React, <textarea> and <select> also use `value` / `defaultValue`
 *      (not children / `selected`), and checkboxes use `checked`, not `value`.
 *    - Ask the interviewer: do we need live validation or formatting (->
 *      controlled)? Is it a big form where re-rendering per keystroke matters
 *      (-> uncontrolled or a form library)? Is there a file input (always
 *      uncontrolled)?
 *    - Expected output: both forms submit the same object; only the
 *      controlled one can show the live preview.
 *    - Solution path: one state object + one generic change handler that
 *      reads `name`, `type`, `value`, `checked` from the event target.
 *    - Edge cases: initial value `undefined` (switches modes!), checkbox using
 *      `value` by mistake, resetting the form.
 */
import { useRef, useState } from 'react';

export const meta = {
  title: 'Controlled vs uncontrolled inputs',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

const COUNTRIES = [
  ['', 'Choose…'],
  ['IN', 'India'],
  ['US', 'United States'],
  ['DE', 'Germany'],
];
const countryName = (code) => COUNTRIES.find(([c]) => c === code)?.[1];

// ==========================================================================
// 2. APPROACH 1 — NAIVE (value without onChange; undefined initial state)
// ==========================================================================
/*
 * Logic (two common first attempts):
 *   a) `<input value={name} />` and read it later. No onChange.
 *   b) `const [name, setName] = useState()` then `value={name}` + onChange.
 *
 * Why it's wrong:
 *   a) A `value` prop without onChange makes the input READ-ONLY: every render
 *      React puts `name` back. Typing appears to do nothing. React warns:
 *      "You provided a `value` prop to a form field without an `onChange`
 *      handler."
 *   b) `value={undefined}` means "uncontrolled". After the first keystroke
 *      state becomes a string, so the input switches to controlled. React
 *      warns: "A component is changing an uncontrolled input to be
 *      controlled." Same issue for `checked={undefined}` and for API data
 *      like `user.name` that is undefined until it loads.
 *
 * Dry run (a):
 *   render: value="" -> user types "A" -> DOM shows "A" for a moment
 *   React re-applies value="" -> input is "" again
 *
 * Complexity: O(1); the problem is correctness, not speed.
 */
export function NaiveReadOnlyInput() {
  const [name] = useState('');
  return <input aria-label="naive read-only name" value={name} />; // ❌ no onChange
}

export function NaiveSwitchingInput() {
  const [name, setName] = useState(); // ❌ undefined -> starts uncontrolled
  return (
    <div>
      <input aria-label="naive switching name" value={name} onChange={(e) => setName(e.target.value)} />
      <p>Hello, {name}</p>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CONTROLLED: value/checked + onChange, state is the truth
// ==========================================================================
/*
 * Why approach 1 can be improved: always pair `value` with `onChange`, and
 * always start with a defined value ('' for text, false for checkboxes).
 *
 * Logic:
 *   - One state object with every field initialised.
 *   - One handler: `const { name, type, value, checked } = e.target;`
 *     `setValues(v => ({ ...v, [name]: type === 'checkbox' ? checked : value }))`
 *   - Text/textarea/select use `value`; the checkbox uses `checked`.
 *   - The preview is DERIVED from state during render (no extra state).
 *
 * Dry run (type "Ad"):
 *   key "A" -> onChange -> setValues({...name:'A'}) -> render value="A"
 *   key "d" -> onChange -> setValues({...name:'Ad'}) -> render value="Ad"
 *   preview "Ad from —" updates on the same render
 *
 * WHY it works: React's value and the DOM's value are always equal, so you
 * can validate, format (e.g. uppercase), disable submit, or reset by just
 * setting state.
 *
 * Complexity: one re-render of the form per keystroke: fine for normal
 * forms; for very large ones keep field state close to each field.
 */
const EMPTY = { name: '', bio: '', country: '', subscribe: false };

export function ControlledProfileForm({ onSubmit = () => {}, initialValues = EMPTY }) {
  const [values, setValues] = useState(initialValues);

  function handleChange(e) {
    const { name, type, value, checked } = e.target;
    setValues((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit(values);
  }

  return (
    <form aria-label="controlled form" onSubmit={handleSubmit}>
      <label>
        Name <input name="name" value={values.name} onChange={handleChange} />
      </label>
      <label>
        Bio <textarea name="bio" value={values.bio} onChange={handleChange} />
      </label>
      <label>
        Country{' '}
        <select name="country" value={values.country} onChange={handleChange}>
          {COUNTRIES.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" name="subscribe" checked={values.subscribe} onChange={handleChange} />{' '}
        Subscribe
      </label>
      <p data-testid="preview">
        {values.name || 'Anonymous'} from {countryName(values.country) || '—'}
        {values.subscribe ? ', subscribed' : ''}
      </p>
      <button type="submit">Save (controlled)</button>{' '}
      <button type="button" onClick={() => setValues(EMPTY)}>
        Clear (controlled)
      </button>
    </form>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE: UNCONTROLLED with defaultValue + ref/FormData
// ==========================================================================
/*
 * Logic:
 *   - `defaultValue` / `defaultChecked` set the starting value only.
 *   - On submit, read everything with `new FormData(form)` (needs `name`
 *     attributes), or read a single field with a ref: `nameRef.current.value`.
 *   - `<button type="reset">` resets to the defaults natively.
 *
 * + No re-render per keystroke; less code; works with native validation and
 *   with React 19 form actions (`<form action={fn}>` passes FormData).
 * + Required for <input type="file"> (its value is read-only).
 * - No live preview, formatting or "disable submit until valid" without
 *   extra listeners. Changing `defaultValue` later does NOT update the input
 *   (use a `key` to remount it).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: controlled (Approach 2) by default,
 * because most interview forms need validation or live UI. Say that
 * uncontrolled + FormData is simpler and faster for plain submit-only forms,
 * and that libraries like React Hook Form are built on uncontrolled inputs
 * for exactly that reason.
 */
export function UncontrolledProfileForm({ onSubmit = () => {}, defaults = EMPTY }) {
  const nameRef = useRef(null);
  const [refValue, setRefValue] = useState(''); // only to display the ref read

  function handleSubmit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    onSubmit({
      name: data.get('name'),
      bio: data.get('bio'),
      country: data.get('country'),
      subscribe: data.get('subscribe') === 'on',
    });
  }

  return (
    <form aria-label="uncontrolled form" onSubmit={handleSubmit}>
      <label>
        Name <input ref={nameRef} name="name" defaultValue={defaults.name} />
      </label>
      <label>
        Bio <textarea name="bio" defaultValue={defaults.bio} />
      </label>
      <label>
        Country{' '}
        <select name="country" defaultValue={defaults.country}>
          {COUNTRIES.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" name="subscribe" defaultChecked={defaults.subscribe} /> Subscribe
      </label>
      <p>
        <button type="button" onClick={() => setNameOnFocusCheck(nameRef.current.value)}>
          Read name via ref
        </button>{' '}
        <span data-testid="ref-read">{nameOnFocusCheck}</span>
      </p>
      <button type="submit">Save (uncontrolled)</button> <button type="reset">Reset (uncontrolled)</button>
    </form>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "How do you make a controlled input read-only on purpose?" -> Use the
 *    `readOnly` attribute (silences the warning) or `disabled`.
 * 2. "Why does my input lose the cursor position / lag?" -> Usually the
 *    value is set asynchronously (after an await or in an effect) instead of
 *    synchronously in onChange, or the component remounts (unstable key).
 * 3. "Controlled input but `value={null}`?" -> React treats null like
 *    undefined (uncontrolled) and warns. Use `value={x ?? ''}`.
 * 4. "Can you make a file input controlled?" -> No; its value is read-only.
 *    Read `e.target.files` in onChange.
 * 5. "How do React 19 form actions relate?" -> `<form action={fn}>` calls
 *    fn(formData): naturally uncontrolled; see 08-react-19-features/01.
 * 6. "What's a controlled COMPONENT (not input)?" -> Same idea at the API
 *    level: `value` + `onChange` props vs `defaultValue` (see
 *    05-advanced-patterns/04).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `value` without `onChange` -> frozen input.
 * 2. Initial state `undefined` / API data not loaded -> switching warning.
 *    Initialise with '' / false, or `value={user?.name ?? ''}`.
 * 3. Using `value` on a checkbox instead of `checked` (value is the string
 *    sent with the form, not whether it's ticked).
 * 4. `<option selected>` / `<textarea>text</textarea>` instead of `value` /
 *    `defaultValue` on the <select>/<textarea> (React warns).
 * 5. Passing both `value` and `defaultValue` -> warning; pick one mode.
 * 6. Expecting a new `defaultValue` prop to update an uncontrolled input
 *    after mount (it doesn't; change the `key`).
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 07-controlled-vs-uncontrolled-inputs`.
export default function Demo() {
  const [saved, setSaved] = useState(null);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: naive</h3>
        <p>Try typing (read the console warnings):</p>
        <NaiveReadOnlyInput />
        <NaiveSwitchingInput />
      </section>
      <section>
        <h3>Approach 2: controlled</h3>
        <ControlledProfileForm onSubmit={(v) => setSaved({ from: 'controlled', ...v })} />
      </section>
      <section>
        <h3>Approach 3: uncontrolled</h3>
        <UncontrolledProfileForm onSubmit={(v) => setSaved({ from: 'uncontrolled', ...v })} />
      </section>
      <pre data-testid="saved" style={{ gridColumn: '1 / -1' }}>
        {saved ? JSON.stringify(saved) : 'Nothing saved yet'}
      </pre>
    </div>
  );
}
