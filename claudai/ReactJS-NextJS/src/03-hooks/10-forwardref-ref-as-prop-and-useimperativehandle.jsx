/**
 * ==========================================================================
 * Hooks | Q10: forwardRef, ref as a prop (React 19) & useImperativeHandle
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    A form has a custom <TextInput> component. On submit with an empty field,
 *    the parent must focus that input. Later, a <ChatLog> component must let
 *    the parent call `scrollToBottom()` — but NOT give the parent the raw DOM
 *    node. Implement:
 *      1) passing a ref through a custom component (React 19 + legacy way)
 *      2) exposing a small imperative API with useImperativeHandle.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `ref` lets a parent reach a child's DOM node
 *      (or an object the child chooses). Before React 19, function components
 *      couldn't receive `ref` as a prop — React stripped it — so you needed
 *      forwardRef. In React 19, `ref` is a normal prop for function components;
 *      forwardRef still works but is no longer needed (and will be deprecated).
 *    - Ask the interviewer: which React version? Should the parent get the
 *      whole DOM node or a limited API?
 *    - Expected output: a "submit" that focuses the empty input; a "scroll to
 *      bottom" button that calls a method on the child.
 *    - Solution path: declarative first (props/state); refs only for
 *      focus/scroll/selection/media/measure — things that are not state.
 *    - Edge cases: ref.current is null before mount and after unmount;
 *      conditional rendering of the child; ref on a component that doesn't
 *      forward it (pre-19: warning + null).
 */
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';

export const meta = {
  title: 'forwardRef, ref as a prop (React 19) & useImperativeHandle',
  difficulty: 'Advanced',
  importance: 'Less Common',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE: pass the ref under a custom prop name / query the DOM
// ==========================================================================
/*
 * Logic: since (pre-19) `ref` didn't reach function components, people passed
 * it as `inputRef` or used document.querySelector to find the input.
 *
 * What's wrong:
 *   - querySelector: breaks with two forms on the page, couples the parent to
 *     the child's markup, bypasses React.
 *   - `inputRef` prop works, but every component picks its own name
 *     (inputRef / innerRef / elRef) and it doesn't compose with libraries
 *     that expect the standard `ref`.
 *
 * Dry run: submit empty → document.querySelector('#naive-name') → focus().
 *   With two instances on the page the FIRST match is focused, even if the
 *   user submitted the second form.
 */
function NaiveTextInput({ label, value, onChange }) {
  return (
    <label>
      {label} <input id="naive-name" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function NaiveForm() {
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) {
          document.querySelector('#naive-name')?.focus(); // fragile global lookup
          setMsg('Name is required');
        } else setMsg(`Saved ${name}`);
      }}
    >
      <NaiveTextInput label="Name" value={name} onChange={setName} />
      <button type="submit">submit</button>
      <p>{msg}</p>
    </form>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: ref as a prop (React 19) + useImperativeHandle
// ==========================================================================
/*
 * Part 1 — ref as a prop:
 *   function TextInput({ label, ref, ...rest }) { return <input ref={ref} .../> }
 *   The parent does `<TextInput ref={nameRef} />`; after commit,
 *   nameRef.current is the <input> DOM node.
 *
 * Part 2 — useImperativeHandle(ref, createHandle, deps):
 *   Instead of the DOM node, the parent's ref receives the object we return:
 *   { scrollToBottom, scrollToTop }. The parent can't change styles or read
 *   innerHTML — a smaller, safer contract. The child keeps its own internal
 *   ref to the real DOM node.
 *
 * Dry run:
 *   render 1 → commit: nameRef.current = <input>, chatRef.current = { scrollToBottom, ... }
 *   click submit with empty name → nameRef.current.focus() → focus moves
 *   click "add message" → state update → new <li>; click "scroll to bottom"
 *   → chatRef.current.scrollToBottom() → listRef.current.scrollTop = scrollHeight
 *
 * Renders: refs never cause renders — setting ref.current is silent.
 */
export function TextInput({ label, ref, ...rest }) {
  return (
    <label>
      {label} <input ref={ref} {...rest} />
    </label>
  );
}

export function ChatLog({ messages, ref }) {
  const listRef = useRef(null);

  useImperativeHandle(
    ref,
    () => ({
      scrollToBottom() {
        const el = listRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      },
      scrollToTop() {
        if (listRef.current) listRef.current.scrollTop = 0;
      },
    }),
    [],
  );

  return (
    <ul ref={listRef} style={{ height: 100, overflow: 'auto', border: '1px solid #ccc', margin: '8px 0' }}>
      {messages.map((m, i) => (
        <li key={i}>{m}</li>
      ))}
    </ul>
  );
}

export function RefForm() {
  const nameRef = useRef(null);
  const chatRef = useRef(null);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [messages, setMessages] = useState(() => Array.from({ length: 8 }, (_, i) => `message ${i + 1}`));

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) {
            nameRef.current?.focus();
            setMsg('Name is required');
          } else setMsg(`Saved ${name}`);
        }}
      >
        <TextInput label="Name" ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit">submit</button>
        <p>{msg}</p>
      </form>
      <ChatLog ref={chatRef} messages={messages} />
      <button onClick={() => setMessages((m) => [...m, `message ${m.length + 1}`])}>add message</button>{' '}
      <button onClick={() => chatRef.current?.scrollToBottom()}>scroll to bottom</button>{' '}
      <button onClick={() => chatRef.current?.scrollToTop()}>scroll to top</button>
    </div>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) forwardRef (React ≤ 18, still works in 19): wrap the component; ref
 *    arrives as the SECOND argument, not in props.
 *      const LegacyInput = forwardRef(function LegacyInput(props, ref) {...})
 *    You'll see this in most existing codebases and libraries.
 *
 * B) Declarative alternative: `<TextInput autoFocus />` or a `focusKey` prop
 *    with an effect inside the child. Avoids refs, but awkward for one-off
 *    commands like "scroll now".
 *
 * C) Ref callback: `ref={(node) => { ... }}` runs with the node on attach
 *    (and null on detach, or a returned cleanup in React 19). Good for
 *    measuring or attaching observers to dynamic lists.
 *
 * D) Merging refs: when a child needs its own ref AND must forward the
 *    parent's, use a ref callback that sets both:
 *      ref={(node) => { localRef.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node; }}
 *
 * WHICH ONE TO USE IN AN INTERVIEW: show ref-as-prop and say "in React 18 I'd
 * wrap it in forwardRef". Use useImperativeHandle only when you want to hide
 * the DOM node behind a small API — and say imperative APIs are an escape
 * hatch: prefer props for anything that can be expressed as state.
 */
export const LegacyInput = forwardRef(function LegacyInput(props, ref) {
  return <input ref={ref} {...props} />;
});

function LegacyDemo() {
  const ref = useRef(null);
  return (
    <div>
      <LegacyInput ref={ref} aria-label="legacy forwardRef input" placeholder="forwardRef input" />
      <button onClick={() => ref.current?.focus()}>focus (forwardRef)</button>
    </div>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "When is ref.current set?" → During commit, before layout effects. It's
 *    null during the first render. Never read refs during render.
 * 2. "Why doesn't changing ref.current re-render?" → Refs are mutable boxes
 *    React doesn't track. Use state if the UI depends on it.
 * 3. "What does useImperativeHandle's deps array do?" → Re-creates the handle
 *    object when deps change (e.g. if a method closes over a prop).
 * 4. "Can you put a ref on a class component?" → Yes, you get the instance.
 *    On a function component you get whatever it forwards (or nothing).
 * 5. "How do you forward refs in a HOC?" → Pre-19: forwardRef in the HOC and
 *    pass it through. 19: just pass `ref` along with the other props.
 * 6. "What changed about ref callbacks in React 19?" → They can return a
 *    cleanup function, called on detach instead of calling with null.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Reading `ref.current` in render to decide what to show.
 * 2. Using refs to "control" children instead of props/state
 *    (ref.current.setOpen(true) instead of <Modal open={open}/>).
 * 3. Exposing the whole DOM node when a 2-method handle would do.
 * 4. Forgetting `?.` — calling ref.current.focus() when the child is
 *    conditionally unmounted throws.
 * 5. In React ≤ 18: `function Input({ ref })` — ref is undefined there; you
 *    needed forwardRef.
 */

// ==========================================================================
// 7. RUN IT
// ==========================================================================
// `npm run dev`, then open this question in the gallery.
export default function Demo() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
      <section>
        <h3>Approach 1: querySelector</h3>
        <NaiveForm />
      </section>
      <section>
        <h3>Approach 2: ref as prop + useImperativeHandle</h3>
        <RefForm />
      </section>
      <section>
        <h3>Approach 3A: forwardRef (legacy)</h3>
        <LegacyDemo />
      </section>
    </div>
  );
}
