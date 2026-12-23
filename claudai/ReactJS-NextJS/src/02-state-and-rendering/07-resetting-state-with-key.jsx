/**
 * ==========================================================================
 * State and Rendering | Q07: Resetting state with key (state lives at a position in the tree)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A contacts screen shows a list of users on the left and an <EditForm>
 *    on the right for the selected user. The form keeps a local draft
 *    (`useState(user.email)`) so the user can type before pressing Save.
 *    Bug report: "I selected Alan, typed in the email field, then clicked
 *    Grace — the form still shows Alan's draft."
 *    Fix it so selecting a different user resets the form.
 *
 *    Example:
 *      select Ada -> email "ada@x.com" -> type "ada@new.com" (draft)
 *      select Alan -> form must show "alan@x.com", not "ada@new.com"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: React ties state to a component's
 *      POSITION in the UI tree (and its type), not to the props it got.
 *      `<EditForm user={ada} />` and `<EditForm user={alan} />` render at
 *      the same spot with the same type, so React treats it as the SAME
 *      component receiving new props — its state survives.
 *      `useState(initial)` uses `initial` only on the first mount.
 *    - The tool: `key`. A different key = a different component identity.
 *      React unmounts the old one (state thrown away) and mounts a fresh one.
 *      `<EditForm key={user.id} user={user} />`.
 *    - Ask the interviewer: should unsaved drafts be kept per user (then
 *      reset isn't the goal — store drafts by id in the parent)? Is the
 *      remount cost OK (heavy subtree, effects re-run)?
 *    - Expected output: switching users shows the new user's data; the
 *      naive version visibly keeps the old draft.
 *    - Edge cases: key on a component that also holds data you want to keep;
 *      two siblings with the same key; using Math.random() as key (remount
 *      every render).
 */
import { useEffect, useRef, useState } from 'react';

export const meta = {
  title: 'Resetting state with key (state lives at a position in the tree)',
  difficulty: 'Intermediate',
  importance: 'Moderately Asked',
};

const CONTACTS = [
  { id: 1, name: 'Ada', email: 'ada@x.com' },
  { id: 2, name: 'Alan', email: 'alan@x.com' },
  { id: 3, name: 'Grace', email: 'grace@x.com' },
];

// Gives each component INSTANCE an id, so the demo shows when React remounts.
// (Demo-only impurity: StrictMode may skip numbers; what matters is that the
// number changes on a remount and stays the same on a normal re-render.)
let nextInstanceId = 1;
function useMountCount() {
  const [id] = useState(() => nextInstanceId++);
  return id;
}

function ContactPicker({ selectedId, onSelect }) {
  return (
    <p>
      {CONTACTS.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.id === selectedId} onClick={() => onSelect(c.id)}>
          {c.name}
        </button>
      ))}
    </p>
  );
}

// ==========================================================================
// 2. APPROACH 1 — NAIVE: useState(prop) and hope it updates
// ==========================================================================
/*
 * Logic: initialise the draft from the prop: useState(user.email).
 *
 * Why it's wrong: the initial value is read ONCE, on mount. When `user`
 * changes, the same EditForm instance re-renders with new props, but
 * useState returns the existing state ("ada@new.com").
 *
 * Dry run:
 *   render 1: user=Ada  -> instance #1, draft = "ada@x.com"
 *   type -> draft = "ada@new.com"
 *   click Alan -> render 2: user=Alan, same position + type -> same instance
 *              -> useState ignores the new initial -> draft "ada@new.com" ❌
 *   Heading says "Editing Alan" but the input shows Ada's draft.
 *
 * Renders: 1 per change; mounts: 1 total (that's the problem).
 */
export function NaiveEditForm({ user, onSave = () => {} }) {
  const [email, setEmail] = useState(user.email); // ❌ initial value only
  const mount = useMountCount();
  return (
    <form
      aria-label="naive edit form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...user, email });
      }}
    >
      <p>
        Editing {user.name} <small>(instance #{mount})</small>
      </p>
      <label>
        Email <input aria-label="naive email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>{' '}
      <button type="submit">Save</button>
    </form>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: give the form a key = user.id
// ==========================================================================
/*
 * Why it's better: the parent writes <EditForm key={user.id} user={user} />.
 * When the id changes, React sees a different key at that position ->
 * unmounts the old EditForm (state, refs, effects cleaned up) and mounts a
 * new one, whose useState reads the new user's email. The form component
 * itself needs NO changes and no effect.
 *
 * Code explanation:
 *   - EditForm is identical to the naive one.
 *   - Only the parent changes: key={user.id}.
 *   - Reconciliation rule: same type + same key -> update; different key ->
 *     replace. Keys are not only for lists.
 *
 * Dry run:
 *   render 1: key=1 -> instance #1, draft "ada@x.com"
 *   type -> "ada@new.com"
 *   click Alan -> key=2 != 1 -> unmount #1, mount instance #2 -> draft "alan@x.com" ✅
 *   click Ada again -> key=1 -> a NEW instance (#3), draft "ada@x.com"
 *     (the old draft is gone — keys reset, they don't restore)
 *
 * Cost: one remount per selection (the whole subtree re-creates DOM and
 * re-runs effects). Cheap for a form; think twice for a heavy chart.
 */
export function KeyedEditForm({ user, onSave = () => {} }) {
  const [email, setEmail] = useState(user.email);
  const mount = useMountCount();
  return (
    <form
      aria-label="keyed edit form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...user, email });
      }}
    >
      <p>
        Editing {user.name} <small>(instance #{mount})</small>
      </p>
      <label>
        Email <input aria-label="keyed email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>{' '}
      <button type="submit">Save</button>
    </form>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Sync with an effect:
 *      useEffect(() => setEmail(user.email), [user.id]);
 *    - Renders TWICE per switch: first with the stale draft (it flashes on
 *      screen), then the effect fixes it. Extra code to remember for every
 *      piece of state. React docs call this "You might not need an effect".
 *    Implemented below as EffectSyncedEditForm so you can compare.
 *
 * B) Adjust state during render ("store previous prop"):
 *      const [prevId, setPrevId] = useState(user.id);
 *      if (user.id !== prevId) { setPrevId(user.id); setEmail(user.email); }
 *    + No flash, no remount (keeps other state).
 *    - Harder to read; only for when you must keep SOME state.
 *
 * C) Lift the drafts up: the parent stores `drafts[userId]`; the form is
 *    fully controlled. Use when drafts must survive switching back.
 *
 * D) Remove the state: if the form doesn't need a draft (saves on every
 *    change), make it controlled by the parent and there's nothing to reset.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: key={user.id} — one line, no effect,
 * and it shows you know state is tied to tree position. Mention the effect
 * version as the anti-pattern and (B)/(C) for partial resets / kept drafts.
 */
export function EffectSyncedEditForm({ user }) {
  const [email, setEmail] = useState(user.email);
  const renders = useRef(0);
  renders.current += 1;
  useEffect(() => {
    setEmail(user.email); // second render on every switch
  }, [user.id, user.email]);
  return (
    <div>
      <p>
        Editing {user.name} <small>(renders: {renders.current})</small>
      </p>
      <label>
        Email <input aria-label="effect email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why does state survive when props change?" -> React identifies a
 *    component by type + position (+ key). Same identity = same state.
 * 2. "When is state lost even though I didn't want it?" -> When the type at
 *    a position changes (`isAdmin ? <AdminForm/> : <UserForm/>` swaps
 *    types), when a parent wraps it in a different element (<div> vs
 *    <section>), or when a component is defined inside another component.
 * 3. "Two different components at the same spot in a ternary keep each
 *    other's state?" -> `cond ? <Counter/> : <Counter/>` — same type, same
 *    position -> state is SHARED. Add different keys to separate them.
 * 4. "Does key reset effects too?" -> Yes: cleanups run on unmount, effects
 *    run again on the new mount.
 * 5. "Can I use key on a DOM element?" -> Yes, e.g. <input key={id}
 *    defaultValue={...}/> resets an uncontrolled input; or <img key={src}>
 *    to restart an animation.
 * 6. "Is a random key OK?" -> No: a new key every render remounts every
 *    render (lost focus, lost state, slow).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Expecting useState(prop) to follow the prop.
 * 2. "Fixing" it with an effect that copies props into state (flash +
 *    double render).
 * 3. key={Math.random()} or key={Date.now()} -> remount every render.
 * 4. Putting the key on the wrong element (on an inner child instead of the
 *    component that owns the state).
 * 5. Using key to reset a huge subtree on every keystroke (expensive).
 * 6. Forgetting that the ternary `a ? <X/> : <X/>` shares state.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
export default function Demo() {
  const [selectedId, setSelectedId] = useState(1);
  const user = CONTACTS.find((c) => c.id === selectedId);
  return (
    <div>
      <p>Type in an email field, then pick another contact.</p>
      <ContactPicker selectedId={selectedId} onSelect={setSelectedId} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: useState(prop) — keeps old draft</h3>
          <NaiveEditForm user={user} />
        </section>
        <section>
          <h3>Approach 2: key={'{user.id}'} — resets</h3>
          <KeyedEditForm key={user.id} user={user} />
        </section>
        <section>
          <h3>Approach 3A: effect sync (extra render)</h3>
          <EffectSyncedEditForm user={user} />
        </section>
      </div>
    </div>
  );
}
