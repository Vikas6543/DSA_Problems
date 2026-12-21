/**
 * ==========================================================================
 * React Fundamentals | Q02: JSX under the hood
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Explain what JSX compiles to and use that knowledge to fix a classic bug:
 *    an "unread messages" badge that shows a stray "0" when there are no
 *    messages. Then write the same component WITHOUT JSX (React.createElement)
 *    to prove you understand that JSX is only syntax.
 *
 *    Example:
 *      <UnreadBadge count={3} />  ->  "You have 3 new messages"
 *      <UnreadBadge count={0} />  ->  (nothing)        // the buggy version shows "0"
 *
 *      <h1 className="title">Hi {name}</h1>
 *        compiles to (React 17+ automatic runtime):
 *      jsx('h1', { className: 'title', children: ['Hi ', name] })
 *        which returns a plain object:
 *      { type: 'h1', key: null, props: { className: 'title', children: [...] } }
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: JSX is NOT HTML and NOT a template language.
 *      It is sugar for function calls. Every rule of JSX follows from that:
 *        * `{...}` must be an EXPRESSION (a value), because it becomes a function
 *          argument. `if`, `for`, `switch` are statements -> not allowed inside.
 *        * You can return only ONE root, because a function returns one value.
 *          Fragments (<>...</>) give you one root without an extra DOM node.
 *        * Attribute names are JS property names: `className` (class is a reserved
 *          word in JS and the DOM property is `element.className`), `htmlFor`,
 *          camelCase events (`onClick`), `style` is an object.
 *    - Ask the interviewer: classic runtime (React.createElement, needs `import
 *      React`) or the automatic runtime (`react/jsx-runtime`, React 17+)? Both
 *      produce the same element objects.
 *    - Expected output: the badge renders nothing for 0, and the createElement
 *      version renders identical HTML to the JSX version.
 *    - Solution path: know what React renders for each value type:
 *        string/number -> text (so 0 and NaN SHOW UP)
 *        null, undefined, true, false -> nothing
 *        arrays -> each item (needs keys)
 *        objects -> throws "Objects are not valid as a React child"
 *    - Edge cases: count = 0, NaN, '' (empty string renders nothing visible but
 *      is a text node), undefined.
 */
import { createElement, useState } from 'react';

export const meta = {
  title: 'JSX under the hood',
  difficulty: 'Beginner',
  importance: 'Frequently Asked',
};

// ==========================================================================
// 2. APPROACH 1 — NAIVE (treat JSX like HTML, rely on `&&` truthiness)
// ==========================================================================
/*
 * Logic: "if count is truthy show the message" -> `{count && <span>...</span>}`.
 *
 * Why it's wrong: `a && b` returns `a` when `a` is falsy. For count = 0 the
 * expression evaluates to the NUMBER 0, and React renders numbers as text.
 * So the UI shows a lonely "0". (false/null/undefined render nothing; 0 and NaN
 * do not get that treatment.)
 *
 * Code explanation:
 *   {count && <span>...</span>}   -> children: [0]   -> text node "0"
 *
 * Dry run:
 *   render 1: count=3 -> 3 && <span> -> <span> -> "You have 3 new messages"
 *   click "read all"
 *   render 2: count=0 -> 0 && <span> -> 0      -> "0"   <-- bug
 *
 * Renders: 1 per state change. Complexity: O(1).
 */
export function NaiveUnreadBadge({ count }) {
  return (
    <div data-testid="naive-badge">
      {count && <span>You have {count} new messages</span>}
    </div>
  );
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT: make the condition a real boolean
// ==========================================================================
/*
 * Why approach 1 can be improved: JSX children are values. Make sure the left
 * side of `&&` is a boolean so the falsy branch is `false`, which React skips.
 *
 * Logic: `count > 0 && <span>...</span>`  (or `!!count`, or a ternary with null).
 *
 * Code explanation:
 *   const hasUnread = count > 0;  -> always true/false, never 0 or NaN
 *   <>...</>                      -> a Fragment: one root for the function's
 *                                    return value, no extra <div> in the DOM
 *   className                     -> JS property name, not the HTML attribute
 *
 * Dry run:
 *   render 1: count=3 -> hasUnread=true  -> <span>
 *   render 2: count=0 -> hasUnread=false -> false -> nothing rendered
 *
 * WHY it is better: it is explicit about intent, and it also handles NaN and
 * negative numbers (no "NaN" in the UI).
 */
export function UnreadBadge({ count }) {
  const hasUnread = count > 0;
  return (
    <>
      <div data-testid="badge">
        {hasUnread && <span className="badge">You have {count} new messages</span>}
      </div>
      {/* a sibling of the div: the Fragment lets us return two roots */}
      <small>{hasUnread ? 'unread' : 'all caught up'}</small>
    </>
  );
}

// What JSX really is: the two components below produce the SAME element tree.
export function JsxGreeting({ name }) {
  return (
    <h1 className="title">
      Hi {name}
    </h1>
  );
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) No JSX at all: React.createElement(type, props, ...children).
 *    This is what the CLASSIC runtime compiles JSX to (and why old files needed
 *    `import React from 'react'`). The AUTOMATIC runtime (React 17+, what Vite
 *    uses) compiles to `jsx(type, { ...props, children })` imported from
 *    'react/jsx-runtime' — key is passed as a separate argument.
 *    + Shows you know JSX is just functions; useful in plain .js files.
 *    - Verbose and hard to read for nested trees.
 *
 * B) Ternary with null: `{count > 0 ? <span/> : null}`.
 *    + Very explicit; easy to add an "else" branch later.
 *    - Slightly longer than &&.
 *
 * C) Early return / variable before the JSX (statements live OUTSIDE the JSX):
 *      let content = null;
 *      if (count > 0) content = <span/>;
 *      return <div>{content}</div>;
 *    + Works when the logic is too big for an expression.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: write `count > 0 && ...` and say out loud
 * "I compare to 0 so the left side is a boolean; `0 && x` would render 0".
 * Then show createElement to prove JSX is only sugar.
 */
export function CreateElementGreeting({ name }) {
  return createElement('h1', { className: 'title' }, 'Hi ', name);
}

// A small "inspector" that shows the plain object JSX produces.
export function describeElement(element) {
  const { children, ...rest } = element.props;
  return {
    type: typeof element.type === 'string' ? element.type : element.type.name || 'Fragment',
    key: element.key,
    props: rest,
    children,
  };
}

// What does React render for each kind of child value?
export const CHILD_VALUES = [
  ['"hello"', 'hello'],
  ['42', 42],
  ['0', 0],
  ['NaN', NaN],
  ['""', ''],
  ['null', null],
  ['undefined', undefined],
  ['true', true],
  ['false', false],
  ["['a','b']", ['a', 'b']],
];

export function ChildValuesTable() {
  return (
    <table>
      <thead>
        <tr>
          <th>{'{value}'}</th>
          <th>Renders as</th>
        </tr>
      </thead>
      <tbody>
        {CHILD_VALUES.map(([label, value]) => (
          <tr key={label}>
            <td>
              <code>{label}</code>
            </td>
            <td data-testid={`rendered-${label}`} style={{ border: '1px dashed #999', minWidth: 60 }}>
              {value}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why can't I write `if` inside JSX?" -> `{}` is a function argument, so
 *    it must be an expression. Use a ternary, &&, or compute a variable above.
 * 2. "Why className and not class?" -> JSX props map to DOM PROPERTIES
 *    (element.className), and `class` is a reserved word in JS. Same for htmlFor.
 * 3. "Why must a component return one root?" -> A function returns one value.
 *    Use a Fragment (<>...</> or <Fragment key=...> when you need a key in a list).
 * 4. "Do I still need `import React from 'react'`?" -> Not with the automatic
 *    runtime (React 17+ + modern Babel/TS/Vite). You still import hooks.
 * 5. "Is JSX safe from XSS?" -> Strings in `{}` are escaped as text. The escape
 *    hatch `dangerouslySetInnerHTML` is not; sanitize first. `href="javascript:..."`
 *    is also a risk — React 19 blocks javascript: URLs in many places but
 *    validate URLs yourself.
 * 6. "What does `<MyComp />` vs `MyComp()` do?" -> `<MyComp />` creates an
 *    element; React calls the function and gives it its own state/fiber.
 *    Calling `MyComp()` directly runs it as part of the parent, so its hooks
 *    belong to the PARENT — breaks the rules of hooks if called conditionally.
 * 7. "Why must component names be Capitalised?" -> Lowercase tags compile to
 *    strings ('div'), Capitalised ones to variables (MyComp).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `{items.length && <List/>}` -> shows "0" for an empty list. Use `items.length > 0`.
 * 2. Rendering an object: `{user}` -> "Objects are not valid as a React child".
 *    Render `{user.name}` or `JSON.stringify(user)`.
 * 3. `style="color: red"` -> style must be an object: `style={{ color: 'red' }}`.
 * 4. Lowercase component: `<myButton />` -> React treats it as an unknown HTML tag.
 * 5. Adjacent roots without a wrapper:
 *      return <h1/><p/>;            // syntax error
 *      return <><h1/><p/></>;       // ok
 * 6. Comments in JSX: `{/* comment *\/}` — `//` inside JSX prints as text.
 * 7. Forgetting `key` when the Fragment is the list item: `<>` can't take a key;
 *    use `<Fragment key={id}>`.
 */

// ==========================================================================
// 7. RUN & TEST
// ==========================================================================
// Demo: `npm run dev`, then open this question in the gallery.
// Tests: `npm test -- 02-jsx-under-the-hood` (see 02-jsx-under-the-hood.test.jsx).
export default function Demo() {
  const [count, setCount] = useState(3);
  const element = <h1 className="title">Hi {'Ada'}</h1>;

  return (
    <div>
      <p>
        Unread: {count}{' '}
        <button onClick={() => setCount((c) => c + 1)}>new message</button>{' '}
        <button onClick={() => setCount(0)}>read all</button>
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <section>
          <h3>Approach 1: {'{count && ...}'} (shows "0")</h3>
          <NaiveUnreadBadge count={count} />
        </section>
        <section>
          <h3>Approach 2: {'{count > 0 && ...}'}</h3>
          <UnreadBadge count={count} />
        </section>
      </div>

      <h3>Approach 3: JSX vs createElement (same output)</h3>
      <JsxGreeting name="Ada" />
      <CreateElementGreeting name="Ada" />

      <h3>The plain object JSX creates</h3>
      <pre>{JSON.stringify(describeElement(element), null, 2)}</pre>

      <h3>What each child value renders as</h3>
      <ChildValuesTable />
    </div>
  );
}
