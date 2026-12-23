# Interview Theory | Q01: Rapid-fire React questions — Beginner

**Difficulty:** Beginner
**Interview Importance:** Frequently Asked

## 1. The question
- "Let's do some quick React basics before the coding round."
- "What is JSX / the virtual DOM / a key / props vs state?"
- "Explain the difference between X and Y in one or two sentences."

## How to think about it (mentor notes)
Rapid-fire rounds check fluency, not depth. Interviewers want a **crisp one-liner, then one supporting detail or example**. Don't ramble — if they want more, they'll ask. With ~4 years of experience, a beginner question answered sloppily hurts more than an advanced one you don't know, so make these automatic. Pattern: *definition → why it exists → one gotcha*.

## 2. The 30-second answer
> React is a library for building UIs from components: functions that take props and return a description of the UI (JSX). React keeps the DOM in sync with that description. When state changes, it re-renders the component, compares the new output with the previous one (reconciliation), and applies only the needed DOM changes. Data flows down through props, events flow up through callbacks.

## 3. The deep explanation

**1. What is React?**
A JavaScript library for building user interfaces from reusable components. It's declarative: you describe *what* the UI should look like for a given state; React figures out *how* to update the DOM.

**2. What is JSX?**
Syntax sugar for creating React elements. `<h1 className="t">Hi</h1>` compiles to `jsx('h1', { className: 't', children: 'Hi' })` (the automatic runtime; older: `React.createElement`). It's an expression, so you can store it, return it, and map over arrays.

**3. Why `className` and not `class`?**
JSX maps to DOM properties, and `class` is a reserved word in JS. Same for `htmlFor` instead of `for`.

**4. What is a component?**
A function (or class) that returns React elements. Names must start with a capital letter so JSX treats `<Button/>` as a component and `<button/>` as a DOM tag.

**5. Props vs state?**
Props are inputs passed by the parent (read-only for the child). State is data owned by the component that changes over time; changing it (with the setter) triggers a re-render.

**6. Can a child modify its props?**
No. Props are read-only. To change them, the child calls a callback prop so the parent updates its own state.

**7. What is the virtual DOM?**
A lightweight JS object tree describing the UI. On each render React creates a new tree, diffs it against the previous one, and applies the minimal DOM updates. It's not "faster than the DOM" — it makes declarative updates practical.

**8. What is reconciliation?**
The diffing process. Rules: different element type → destroy and rebuild the subtree; same type → update props and recurse; lists are matched by `key`.

**9. Why do lists need keys?**
Keys tell React which item is which between renders so it can reuse, move, or remove the right DOM nodes and keep each item's state.
```jsx
{todos.map((t) => <TodoItem key={t.id} todo={t} />)}
```

**10. Why is using the index as a key a problem?**
If items are inserted, removed, or reordered, indexes shift, so React attaches the wrong state/DOM to the wrong item (e.g., input text jumps rows). Index is fine only for static lists that never reorder.

**11. What is `useState`?**
A hook that adds state to a function component: `const [count, setCount] = useState(0)`. Calling `setCount` schedules a re-render with the new value.

**12. Why doesn't `console.log(count)` show the new value right after `setCount`?**
State is a snapshot for the current render. The setter schedules an update; the new value appears on the next render.

**13. Functional update — when?**
When the next state depends on the previous one: `setCount((c) => c + 1)`. Safe when called several times in a row or from stale closures.

**14. How do you handle events?**
Pass a function: `onClick={handleClick}` — not `onClick={handleClick()}` (that calls it during render). React uses camelCase event names and a synthetic event wrapper.

**15. Controlled vs uncontrolled input?**
Controlled: React state is the source of truth (`value` + `onChange`). Uncontrolled: the DOM holds the value; you read it with a ref or `FormData` (`defaultValue`).

**16. Conditional rendering patterns?**
`if` with early return, ternary `cond ? <A/> : <B/>`, and `cond && <A/>`. Gotcha: `{count && <p/>}` renders `0` when count is 0 — use `count > 0 &&`.

**17. What is a fragment?**
`<>...</>` or `<Fragment key=...>` groups children without adding a DOM node. Use the long form when you need a `key`.

**18. What is `children`?**
A special prop containing whatever is between a component's tags. Enables composition: `<Card><Title/></Card>`.

**19. What is "lifting state up"?**
Moving state to the closest common parent so siblings can share it; the parent passes values and callbacks down.

**20. What is prop drilling?**
Passing props through layers that don't use them. Fix with composition (passing elements as children) or context for widely shared data.

**21. What is `useEffect` for?**
Synchronizing with things outside React: subscriptions, timers, manual DOM, network. It runs after the commit. Not for deriving data from props/state — do that during render.

**22. What does the dependency array do?**
`[]` → run once after mount (twice in dev StrictMode). `[a, b]` → run when `a` or `b` changed. No array → after every render.

**23. What is the cleanup function?**
The function returned from an effect. React calls it before the effect runs again and on unmount — e.g., clear a timer or remove a listener.

**24. Why does my effect run twice in development?**
StrictMode intentionally mounts → unmounts → remounts components in dev to reveal missing cleanups. Production runs it once.

**25. What is `useRef`?**
A mutable box `{ current }` that persists across renders without causing re-renders. Used for DOM nodes and for values like timer ids.

**26. What is StrictMode?**
A dev-only wrapper that double-invokes renders/effects and warns about unsafe patterns. No production effect.

**27. Class vs function components?**
Function components with hooks are the modern standard. Classes still work (and are needed for error boundaries), but have `this` binding issues and no hooks.

**28. What is a pure component / pure render?**
Rendering should be pure: same props/state → same JSX, no side effects (no mutations of outside variables, no fetching). React may render more than once.

**29. How do you style components?**
Inline `style={{ color: 'red' }}` (object, camelCase), CSS files/modules, utility CSS (Tailwind), or CSS-in-JS. Choice depends on the team.

**30. How do you pass data from child to parent?**
The parent passes a callback prop; the child calls it with data.
```jsx
<Search onSearch={(q) => setQuery(q)} />
```

**31. What is one-way data flow?**
Data goes down via props; changes go up via callbacks. Makes it easy to trace where a value came from.

**32. What happens when a parent re-renders?**
All its children re-render by default (their functions run again), even if their props didn't change. React then commits only DOM differences. `React.memo` can skip children with unchanged props.

**33. What is a React element vs a component?**
A component is the function. An element is the plain object it returns (`{ type, props, key }`) describing what to render.

**34. How do you render HTML strings?**
`dangerouslySetInnerHTML={{ __html: html }}` — only with sanitized content (XSS risk).

**35. What tools do you use to create a React app today?**
Vite for SPAs, or a framework like Next.js / React Router (framework mode) for routing + SSR. Create React App is deprecated.

## 4. Alternatives and trade-offs
| Concept pair | Use the first when | Use the second when |
|---|---|---|
| Controlled vs uncontrolled input | you validate/format on each keystroke | simple forms, file inputs, performance-sensitive large forms |
| State vs ref | the UI shows the value | value is used only in handlers/effects |
| Props vs context | 1–3 levels, explicit data flow | many distant components need the same rarely-changing value |
| Derived value vs state | computed from props/state (compute in render) | it's an independent source of truth |

## 5. Interview follow-up questions
1. **"Is React a framework?"** — A UI library; frameworks like Next.js add routing, data loading, and bundling around it.
2. **"Does every re-render touch the DOM?"** — No. Render = calling components; commit = DOM changes, only for differences.
3. **"Can `key` be accessed as a prop?"** — No, React consumes it. Pass the id separately if the child needs it.
4. **"Why must hook names start with `use`?"** — Convention that lets the linter enforce the Rules of Hooks.
5. **"What's the difference between `defaultValue` and `value`?"** — `defaultValue` sets the initial uncontrolled value; `value` makes it controlled.

## 6. Common mistakes and misconceptions
1. `onClick={fn()}` calling the handler during render.
2. Mutating state: `items.push(x); setItems(items)` — same reference, no re-render.
3. `{list.length && <List/>}` rendering `0`.
4. Using index keys for reorderable lists.
5. Copying props into state and wondering why it doesn't update.
6. Thinking the virtual DOM makes React "always faster".

## 7. Practice
1. Answer all 35 out loud in under 20 seconds each; record yourself and cut filler.
2. Build a todo list with add/delete/reorder in a scratch file, using index keys first, typing in each row — expected: input text jumps rows after reorder; switch to ids to fix.
3. Write `{count && <p>items</p>}` with `count = 0` — expected: a stray `0` in the UI.
4. Open `src/03-hooks/01-useeffect-deep-dive.jsx` in the gallery and observe the StrictMode double effect run.
