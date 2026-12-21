/**
 * ==========================================================================
 * React Fundamentals | Q03: Components and props
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a `TagList` component that receives `tags` (array of strings) from
 *    its parent, shows them alphabetically, lets the user remove a tag, and has
 *    a default title of "Tags". The parent owns the data and also shows the
 *    tags in the order they were added.
 *
 *    Example:
 *      parent state:    ['react', 'css', 'javascript']
 *      parent shows:    "Added order: react, css, javascript"
 *      <TagList tags={tags} />  shows:  css, javascript, react   (title "Tags")
 *      click "remove css"  -> parent state becomes ['react', 'javascript']
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a component is a function `props -> UI`.
 *      Props are the function's INPUT, owned by the parent. Treat them as
 *      read-only: never reassign or mutate them (React freezes the props object
 *      itself in development, but NOT nested arrays/objects — mutating those
 *      silently corrupts the parent's state).
 *    - Data flows DOWN via props; events flow UP via callback props
 *      (`onRemove`). The child asks, the parent decides.
 *    - Ask the interviewer: who owns the tags? Should sorting be case-insensitive?
 *      Can tags repeat (affects keys)?
 *    - Expected output: sorted list in the child, unchanged order in the parent,
 *      remove works through a callback.
 *    - Solution path: destructure props with defaults; derive the sorted list
 *      with a COPY (`[...tags].sort()` or `tags.toSorted()`); call `onRemove(tag)`.
 *    - Edge cases: `tags` undefined (default to []), empty list, missing
 *      callback (default to a no-op).
 */
import { useReducer, useState } from 'react';

export const meta = {
  title: 'Components and props',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE (mutate a prop to "prepare" it)
// ==========================================================================
/*
 * Logic: "I need it sorted, so I'll sort it": `props.tags.sort()`.
 *
 * Why it's wrong: Array.prototype.sort sorts IN PLACE and returns the same
 * array. The child just re-ordered the PARENT's state array behind React's
 * back. React didn't see a setState, so the parent still shows the old text
 * until something else re-renders it — then its "added order" is suddenly
 * alphabetical. Bugs like this appear "randomly" and are hard to trace.
 * (Also: no default title, no default for tags -> crashes on undefined.)
 *
 * Dry run:
 *   render 1: parent tags = ['react','css','javascript'] -> parent text "react, css, javascript"
 *             child calls tags.sort() -> parent's array is now ['css','javascript','react']
 *   click "re-render parent" (unrelated state)
 *   render 2: parent text "css, javascript, react"   <-- parent data was corrupted
 *
 * Complexity: O(n log n) sort per render; renders = parent renders.
 */
export function NaiveTagList(props) {
  const sorted = props.tags.sort(); // ❌ mutates the parent's array
  return (
    <div>
      <h4>{props.title}</h4>
      <ul aria-label="naive tags">
        {sorted.map((tag) => (
          <li key={tag}>{tag}</li>
        ))}
      </ul>
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: read-only props, defaults, callback props
// ==========================================================================
/*
 * Why approach 1 can be improved: derive new data from props instead of
 * changing them. Copy first, then sort.
 *
 * Logic:
 *   - Destructure props in the signature with DEFAULT VALUES
 *     (`title = 'Tags'`, `tags = []`, `onRemove = () => {}`).
 *     Note: React 19 removed `defaultProps` for function components —
 *     destructuring defaults are THE way now (class components still have it).
 *   - `const sorted = [...tags].sort()` (or ES2023 `tags.toSorted()`).
 *   - Each "remove" button calls `onRemove(tag)`; the parent updates its state.
 *   - `...rest` forwards any other props (aria-*, data-*, className) to the root.
 *
 * Dry run:
 *   render 1: parent tags ['react','css','javascript'] -> child shows css, javascript, react
 *             parent array untouched
 *   click "remove css" -> child calls onRemove('css')
 *             -> parent setTags(t => t.filter(x => x !== 'css'))
 *   render 2: parent ['react','javascript'] -> child shows javascript, react
 *
 * WHY it is better: one-way data flow is preserved: only the owner changes
 * its state, through setState, so React knows to re-render.
 *
 * Complexity: O(n log n) per render for the sort (memoise with useMemo only if
 * the list is huge). One parent render + one child render per removal.
 */
export function TagList({ tags = [], title = 'Tags', onRemove = () => {}, ...rest }) {
  const sorted = [...tags].sort();
  return (
    <div {...rest}>
      <h4>{title}</h4>
      {sorted.length === 0 ? (
        <p>No tags</p>
      ) : (
        <ul aria-label="sorted tags">
          {sorted.map((tag) => (
            <li key={tag}>
              {tag} <button onClick={() => onRemove(tag)}>remove {tag}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (and an intro to prop drilling)
// ==========================================================================
/*
 * A) `tags.toSorted()` (ES2023) — returns a new array, intent is clearer than
 *    the spread-then-sort trick. Same result.
 *
 * B) Sort in the PARENT and pass the sorted array down.
 *    + Child becomes "dumb"; useful if several children need the same order.
 *    - Parent now knows about a display concern.
 *
 * C) Prop drilling — passing a prop through components that don't use it,
 *    only to reach a deep child:
 *       App(user) -> Layout(user) -> Sidebar(user) -> Avatar(user)
 *    + Explicit, easy to trace, fine for 2–3 levels.
 *    - Middle components are coupled to data they don't care about; every new
 *      prop touches every layer.
 *    Fixes (covered in later questions): component composition — pass
 *    `<Avatar user={user} />` as children/slot (Q10), or Context for truly
 *    global data (theme, auth, locale).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2. Say "props are read-only,
 * I copy before sorting, data down / callbacks up", and mention prop drilling
 * + composition/context when the interviewer adds a deeply nested consumer.
 */
function Avatar({ user }) {
  return <strong aria-label="avatar">{user.name[0]}</strong>;
}
function Sidebar({ user }) {
  // Sidebar doesn't use `user`; it only passes it on — that's prop drilling.
  return (
    <aside>
      Sidebar → <Avatar user={user} />
    </aside>
  );
}
function Layout({ user }) {
  return (
    <div>
      Layout → <Sidebar user={user} />
    </div>
  );
}
export function PropDrillingExample({ user = { name: 'Ada' } }) {
  return <Layout user={user} />;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Can a child change its props?" -> No. Props are owned by the parent.
 *    The child calls a callback prop; the parent updates state; new props flow down.
 * 2. "Props vs state?" -> Props: inputs from the parent, read-only. State:
 *    memory owned by the component, changed with its setter. A parent's state
 *    often becomes a child's props.
 * 3. "How do you set default props in React 19?" -> Destructuring defaults.
 *    `Component.defaultProps` is removed for function components (still works
 *    for classes). Careful: the default applies only for `undefined`, not `null`.
 * 4. "What is `props.children`?" -> Whatever you put between the tags. See Q10.
 * 5. "Why might a default object/array cause re-renders?" -> `items = []` in
 *    the signature creates a NEW array each render; if it is passed to a
 *    memoised child or used in an effect's deps it changes every time. Hoist a
 *    constant: `const EMPTY = []`.
 * 6. "What's `key` / `ref` in props?" -> `key` is never passed to the component.
 *    In React 19, `ref` IS a normal prop for function components (no forwardRef needed).
 * 7. "Is passing a function as a prop bad for performance?" -> Not by itself.
 *    It only matters when the child is memoised (React.memo) — then use useCallback.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating props: `props.items.push(x)`, `props.tags.sort()`, `props.user.name = ...`.
 * 2. Copying props into state "to edit them":
 *      const [name, setName] = useState(props.name); // ignores later prop changes
 *    Only do this when it is intentionally an INITIAL value (name it initialName).
 * 3. Calling the callback during render: `onClick={onRemove(tag)}` runs on
 *    every render. Pass a function: `onClick={() => onRemove(tag)}`.
 * 4. Lowercase component names: `<tagList />` renders an unknown HTML tag.
 * 5. Spreading everything onto a DOM node: `<div {...props}>` passes `onRemove`,
 *    `tags`... to the DOM -> "Unknown prop" warnings. Destructure what you use, spread `rest`.
 * 6. `defaultProps` on a function component in React 19 — silently ignored.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 03-components-and-props` (see 03-components-and-props.test.jsx).
const INITIAL = ['react', 'css', 'javascript'];

export default function Demo() {
  const [naiveTags] = useState(() => [...INITIAL]);
  const [, forceRender] = useReducer((n) => n + 1, 0);
  const [tags, setTags] = useState(() => [...INITIAL]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <section>
        <h3>Approach 1: child mutates props</h3>
        <p data-testid="naive-parent-order">Parent's added order: {naiveTags.join(', ')}</p>
        <button onClick={forceRender}>re-render parent</button>
        <NaiveTagList tags={naiveTags} title="Tags" />
      </section>
      <section>
        <h3>Approach 2: read-only props + callback</h3>
        <p data-testid="parent-order">Parent's added order: {tags.join(', ')}</p>
        <TagList tags={tags} onRemove={(tag) => setTags((t) => t.filter((x) => x !== tag))} />
      </section>
      <section>
        <h3>Approach 3C: prop drilling</h3>
        <PropDrillingExample user={{ name: 'Ada' }} />
      </section>
    </div>
  );
}
