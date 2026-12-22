/**
 * ==========================================================================
 * Advanced Patterns | Q04: Controlled vs Uncontrolled Component API (Toggle and Accordion)
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a reusable <Toggle> that works in BOTH modes, like a native <input>:
 *
 *      <Toggle defaultOn />                          // uncontrolled: owns its state
 *      <Toggle on={isOn} onChange={setIsOn} />       // controlled: parent owns it
 *
 *    Then build an <Accordion> with the same API: `openIndex` + `onChange`
 *    (controlled) or `defaultOpenIndex` (uncontrolled).
 *
 *    Example:
 *      <Toggle defaultOn={false} onChange={log} />  click -> shows ON, log(true)
 *      <Toggle on={false} onChange={log} />         click -> still OFF, log(true)
 *                                                   (the parent decides; it didn't update)
 *
 *    Constraints: `onChange` must fire in both modes; a component must not
 *    silently switch between modes; the logic should be reusable (a hook).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "controlled" = the value comes from props
 *      and the component only REPORTS changes. "Uncontrolled" = the component
 *      keeps the value in its own state; the parent can only set the initial
 *      value. Library components (Radix, MUI, Headless UI) support both.
 *    - Ask the interviewer: which prop names (`value`/`defaultValue` or
 *      `on`/`defaultOn`)? Should we warn when switching modes? Is `null` a
 *      valid controlled value (yes — only `undefined` means "uncontrolled")?
 *    - Expected output: a `useControllableState` hook returning
 *      `[value, setValue]`, and Toggle/Accordion built on it.
 *    - Solution path: `isControlled = prop !== undefined`. Read from the prop
 *      when controlled, from internal state otherwise. setValue: update the
 *      internal state only when uncontrolled, ALWAYS call onChange.
 *    - Edge cases: controlled with no onChange (read-only), switching from
 *      controlled to uncontrolled mid-life, functional updates
 *      (`setValue(v => !v)`), the "copy props into state" bug.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'Controlled vs Uncontrolled Component API (Toggle and Accordion)',
  difficulty: 'Advanced',
  importance: 'Less Common',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE: copy the prop into state
// ==========================================================================
/*
 * Logic: "the parent passes `on`, so I'll useState(on) and toggle that".
 *
 * Why it's wrong: useState uses its argument ONLY on the first render. After
 * that the component ignores the prop. It is neither controlled nor
 * uncontrolled: the parent thinks it is in charge but isn't.
 *
 * Dry run (parent has a "Reset to OFF" button):
 *   render 1: prop on=true  -> state on=true            UI: ON
 *   user clicks toggle      -> state on=false            UI: OFF, parent still true
 *   parent: reset to false  -> prop on=false, state false (looks fine by luck)
 *   parent: set true        -> prop on=true, state STILL false  UI: OFF  <- out of sync
 *
 * Complexity: O(1) per toggle. The cost is a correctness bug: two sources of truth.
 */
export function NaiveToggle({ on: onProp = false, onChange = () => {} }) {
  const [on, setOn] = useState(onProp); // only reads the prop once!
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="naive toggle"
      onClick={() => {
        setOn(!on);
        onChange(!on);
      }}
    >
      {on ? 'ON' : 'OFF'}
    </button>
  );
}

// ==========================================================================
// 3. APPROACH 2 — useControllableState (supports both modes)
// ==========================================================================
/*
 * Why it's better: there is exactly ONE source of truth at a time — the prop
 * when it is defined, the internal state otherwise.
 *
 * Code explanation:
 *   isControlled = valueProp !== undefined
 *                      -> undefined is "not provided"; null/false are real values.
 *   const [internal, setInternal] = useState(defaultValue)
 *   value = isControlled ? valueProp : internal
 *   setValue(next):
 *     - resolve functional updates: next(value)
 *     - if !isControlled -> setInternal(resolved)
 *     - onChange?.(resolved)  -> in BOTH modes
 *   A dev-only warning (ref remembers the first mode) mirrors React's own
 *   "A component is changing an uncontrolled input to be controlled" warning.
 *
 * Dry run (controlled, parent ignores onChange):
 *   render: valueProp=false -> value=false   UI: OFF
 *   click -> setValue(true) -> controlled, so internal untouched; onChange(true)
 *   parent doesn't update -> UI stays OFF (correct! parent is in charge)
 *
 * Dry run (uncontrolled):
 *   render: valueProp=undefined, default=false -> value=internal=false
 *   click -> setInternal(true), onChange(true) -> re-render -> UI: ON
 *
 * Complexity: O(1) per update, O(1) extra memory.
 */
export function useControllableState({ value: valueProp, defaultValue, onChange, name = 'component' }) {
  const isControlled = valueProp !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const value = isControlled ? valueProp : internal;

  // Warn once if the component switches mode during its lifetime.
  const wasControlled = useRef(isControlled);
  useEffect(() => {
    if (wasControlled.current !== isControlled) {
      console.warn(
        `${name} is changing from ${wasControlled.current ? 'controlled' : 'uncontrolled'} to ` +
          `${isControlled ? 'controlled' : 'uncontrolled'}. Pick one mode for its lifetime.`,
      );
      wasControlled.current = isControlled;
    }
  }, [isControlled, name]);

  // Keep the latest value/onChange in refs so setValue can be stable.
  const latest = useRef({ value, isControlled, onChange });
  latest.current = { value, isControlled, onChange };

  const setValue = useCallback((next) => {
    const { value: current, isControlled: controlled, onChange: cb } = latest.current;
    const resolved = typeof next === 'function' ? next(current) : next;
    if (!controlled) setInternal(resolved);
    if (!Object.is(resolved, current)) cb?.(resolved);
  }, []);

  return [value, setValue];
}

export function Toggle({ on, defaultOn = false, onChange, label = 'toggle' }) {
  const [isOn, setIsOn] = useControllableState({
    value: on,
    defaultValue: defaultOn,
    onChange,
    name: 'Toggle',
  });
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={label}
      onClick={() => setIsOn((v) => !v)}
    >
      {isOn ? 'ON' : 'OFF'}
    </button>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Same hook, different component: an Accordion where `openIndex` (number
 *    or null) is controlled, `defaultOpenIndex` is uncontrolled. Shows that
 *    the hook is generic and that `null` is a valid controlled value
 *    ("everything closed") — that's why we test `!== undefined`.
 *
 * B) State reducer pattern (Kent C. Dodds, used by Downshift):
 *      <Toggle stateReducer={(state, action) => ...} />
 *    The component keeps its state but lets the parent override each
 *    transition (e.g. "don't allow more than 4 toggles").
 *    + Parent can tweak behaviour without owning all the state.
 *    - More complex API; rarely needed.
 *
 * C) Uncontrolled + `key` to reset: <Toggle key={resetCount} defaultOn />.
 *    + Zero extra code; changing key remounts with the default.
 *    - Loses all internal state; can't sync to arbitrary values.
 *
 * D) Uncontrolled + imperative ref (useImperativeHandle exposing reset()).
 *    + Works for focus/scroll-like APIs.
 *    - Imperative; avoid for plain values.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write useControllableState (Approach 2),
 * then show it reused in the Accordion. Mention the "useState(prop)" bug as
 * the thing you are avoiding and the state reducer pattern as an extension.
 */
export function Accordion({ items, openIndex, defaultOpenIndex = null, onChange }) {
  const [open, setOpen] = useControllableState({
    value: openIndex,
    defaultValue: defaultOpenIndex,
    onChange,
    name: 'Accordion',
  });
  return (
    <div>
      {items.map((item, i) => (
        <div key={item.title}>
          <button
            type="button"
            aria-expanded={open === i}
            onClick={() => setOpen((cur) => (cur === i ? null : i))}
          >
            {item.title}
          </button>
          {open === i && <div role="region">{item.body}</div>}
        </div>
      ))}
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why `!== undefined` and not a truthiness check?" -> `false`, `0`, `''`
 *    and `null` are valid controlled values. Only undefined means "not passed".
 * 2. "Controlled toggle, parent forgot onChange — what happens?" -> It is
 *    read-only; clicks do nothing. React warns for <input value> without
 *    onChange for the same reason; you could warn too.
 * 3. "Why call onChange in uncontrolled mode?" -> The parent may want to
 *    react (analytics, saving) without owning the state.
 * 4. "Why must setValue be stable?" -> Consumers put it in effect deps or pass
 *    it to memoised children; the ref keeps the latest value without
 *    re-creating the function.
 * 5. "How do you reset an uncontrolled component from outside?" -> Change its
 *    `key`, or expose a ref method.
 * 6. "Which mode would you pick for a form library?" -> Uncontrolled inputs
 *    (refs, react-hook-form) for performance on big forms; controlled when
 *    you need live validation or derived UI on every keystroke.
 * 7. "How is this like <input value> vs <input defaultValue>?" -> Exactly the
 *    same contract; this hook re-implements it for custom components.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `useState(props.value)` and expecting it to follow the prop (Approach 1).
 * 2. Syncing the prop into state with an effect:
 *      useEffect(() => setOn(props.on), [props.on]);
 *    -> an extra render with the stale value, and two sources of truth.
 * 3. Updating internal state in controlled mode -> the UI shows a value the
 *    parent never approved, then snaps back.
 * 4. Using `if (value)` to detect controlled mode -> `false`/`0` break it.
 * 5. Not calling onChange in one of the modes.
 * 6. Switching modes (`value={maybeUndefined}`) -> pass `?? null` / `?? ''`
 *    to stay controlled, exactly like with native inputs.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 04-controlled-vs-uncontrolled`.
const FAQ = [
  { title: 'What is controlled?', body: 'The parent owns the value.' },
  { title: 'What is uncontrolled?', body: 'The component owns the value.' },
];

export default function Demo() {
  const [parentOn, setParentOn] = useState(true);
  const [open, setOpen] = useState(null);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: useState(prop)</h3>
        <NaiveToggle on={parentOn} />
        <p>Parent value: {String(parentOn)}</p>
        <button type="button" onClick={() => setParentOn((v) => !v)}>
          Flip parent value
        </button>
        <p>The naive toggle ignores the parent after the first render.</p>
      </section>
      <section>
        <h3>Approach 2: Toggle in both modes</h3>
        <p>
          Uncontrolled: <Toggle label="uncontrolled toggle" defaultOn={false} />
        </p>
        <p>
          Controlled: <Toggle label="controlled toggle" on={parentOn} onChange={setParentOn} />
        </p>
      </section>
      <section>
        <h3>Approach 3: Accordion</h3>
        <p>Controlled (open: {open === null ? 'none' : open})</p>
        <Accordion items={FAQ} openIndex={open} onChange={setOpen} />
        <button type="button" onClick={() => setOpen(null)}>
          Close all from parent
        </button>
      </section>
    </div>
  );
}
