# React Fundamentals | Q01: What is React? Virtual DOM and reconciliation

**Difficulty:** Beginner
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "What is React and why would you use it over plain JavaScript or jQuery?"
- "What is the virtual DOM? Is it faster than the real DOM?"
- "What happens when you call `setState`? How does React decide what to update in the DOM?"
- "What does 'declarative' mean in React?"

## How to think about it (mentor notes)
- **What they are really testing:** whether you understand React's *mental model* (UI = f(state)), not whether you can recite "virtual DOM is fast". A 4-YOE candidate is expected to say *why* the virtual DOM exists and to correct the myth that it is "faster than the DOM".
- **Structure your answer in three layers:**
  1. *What React is* — a library for building UIs from components; you describe what the UI should look like for a given state, React makes the DOM match.
  2. *How it does that* — render produces a tree of plain objects (React elements, the "virtual DOM"); React compares the new tree with the previous one (reconciliation / diffing); it then applies the minimum set of DOM changes (commit).
  3. *The trade-off* — diffing costs CPU; React wins on *developer predictability* and *batching*, not raw speed. Hand-written targeted DOM updates are always at least as fast.
- **Mention first:** "declarative", "UI is a function of state", "render phase vs commit phase". Then mention the two diffing heuristics (different type → replace subtree; keys for lists). Leave Fiber internals (lanes, work loop, time slicing) for a follow-up — they are covered in the React internals folder.

## 2. The 30-second answer
> React is a JavaScript library for building user interfaces out of components. It is **declarative**: I describe what the UI should look like for the current state, and React figures out how to update the DOM. When state changes, React re-runs my component functions, which return a tree of lightweight JavaScript objects — often called the **virtual DOM**. React compares this new tree with the previous one (**reconciliation**) using two heuristics — elements of a different type produce a different subtree, and `key`s identify list items — and then **commits** only the necessary changes to the real DOM. The virtual DOM is not magically faster than the DOM; its value is that I get a simple "re-render everything" programming model while React batches and minimises the actual DOM work.

## 3. The deep explanation

### 3.1 Imperative vs declarative
Imperative (plain DOM) — you write *the steps* to go from the old UI to the new UI:

```js
// Every possible transition must be coded by hand.
const btn = document.querySelector('#like');
const label = document.querySelector('#count');
let likes = 0;
btn.addEventListener('click', () => {
  likes++;
  label.textContent = likes;
  if (likes === 1) btn.classList.add('liked');   // forget this branch → bug
});
```

Declarative (React) — you write *what the UI is* for any state:

```jsx
function LikeButton() {
  const [likes, setLikes] = useState(0);
  return (
    <button className={likes > 0 ? 'liked' : ''} onClick={() => setLikes(likes + 1)}>
      Likes: {likes}
    </button>
  );
}
```

With N pieces of state, the imperative version needs code for every transition between states; the declarative version needs one description per state. That is the real reason React scales to big UIs.

### 3.2 What the "virtual DOM" actually is
JSX compiles to function calls that return **plain objects** (React elements):

```js
// <h1 className="title">Hi</h1>  becomes (roughly)
{ type: 'h1', key: null, props: { className: 'title', children: 'Hi' } }
```

A component returning JSX returns a tree of these objects. They are cheap to create and throw away (no layout, no style calculation, no browser APIs). "Virtual DOM" is just the name for this tree. Internally, React keeps a longer-lived tree of **Fiber** nodes that hold state, effects and a pointer to the real DOM node — the elements are the *description*, fibers are the *bookkeeping*.

The companion repo builds a tiny version of this idea: `../claudai/12-dom-and-browser/05-render-json-to-dom-virtual-dom.js`.

### 3.3 One update, step by step

```
setState(...)               → schedule an update (batched with other updates in the same event)
        │
        ▼
RENDER PHASE (pure, can be paused/restarted/run twice in StrictMode)
  call component functions → new element tree
  reconcile: compare new elements with current fibers → list of changes
        │
        ▼
COMMIT PHASE (synchronous, cannot be interrupted)
  apply DOM mutations → run useLayoutEffect → browser paints → run useEffect
```

Key points interviewers like:
- **Render ≠ DOM update.** A component can render and produce exactly the same output; then React commits *nothing* to the DOM.
- **Render must be pure.** Because React may call your function more than once (StrictMode does this on purpose in development), side effects belong in event handlers or effects, never in the function body.
- **Batching.** Since React 18, all `setState` calls inside the same tick (events, timeouts, promises) are batched into one render.

### 3.4 Reconciliation: the diffing heuristics
A general tree diff is O(n³). React makes it O(n) by assuming two things:

| Rule | What React does | Consequence |
|---|---|---|
| **Different type** at the same position (`<div>` → `<span>`, `<A/>` → `<B/>`) | Tear down the old subtree (unmount, destroy DOM and state), build the new one | State inside is lost. Never define a component inside another component — it's a "new type" every render. |
| **Same type** at the same position | Keep the DOM node / component instance, update changed props only | State is preserved. |
| **Lists** | Match children by `key` (fallback: by index) | Stable keys let React move items instead of re-creating them. Index keys break state on reorder (see Q05). |

```jsx
// Same type, same position → the <input> keeps its typed text, only className changes.
{isError ? <input className="error" /> : <input className="ok" />}

// Different type → the input is destroyed and recreated; typed text is lost.
{isError ? <div><input /></div> : <input />}
```

### 3.5 So is the virtual DOM fast?
- It is **an overhead** on top of the DOM work: create objects + diff + then touch the DOM.
- It is **fast enough** for almost all UIs and it **prevents accidental slowness** (layout thrashing, redundant writes) because writes are batched in the commit phase.
- Frameworks like Svelte and Solid skip the virtual DOM entirely (compile-time or fine-grained reactivity). React's own answer to "too many renders" is the **React Compiler** (auto-memoisation) plus `memo`/`useMemo`, not dropping the virtual DOM.

## 4. Alternatives and trade-offs

| Approach | How updates happen | Pros | Cons |
|---|---|---|---|
| Plain DOM / jQuery | You mutate the DOM by hand | Zero overhead, total control | Every state transition is manual; bugs grow with app size |
| Templating (re-set `innerHTML`) | Re-create whole HTML string | Simple | Destroys focus, input values, listeners; slow |
| **React (virtual DOM + reconciliation)** | Re-render components, diff, minimal commit | Declarative, predictable, huge ecosystem, concurrent features | Diff overhead, need to understand re-renders/memoisation |
| Svelte (compiler) | Compiler generates targeted DOM updates | Small output, no diff | Different mental model, smaller ecosystem |
| Solid / signals | Fine-grained subscriptions update exact DOM nodes | Very fast, components run once | Components don't re-run; destructuring props breaks reactivity |

**Which to choose:** for an interview answer, explain that React trades a bit of CPU for a simpler programming model, and that the virtual DOM is an implementation detail of that model, not the selling point.

## 5. Interview follow-up questions
1. **"Is React a framework or a library?"** — A library for the view layer. Routing, data fetching and building come from other libraries or from a framework built on React (Next.js, React Router framework mode).
2. **"What is the difference between a React element and a component?"** — A component is a function (or class) that *returns* elements. An element is the plain object describing one node (`{ type, props, key }`). `<App />` creates an element whose `type` is the `App` function.
3. **"What triggers a re-render?"** — A state update in that component, a parent re-render (by default children re-render too), or a context value change it consumes. Props changing is a *consequence* of the parent re-rendering.
4. **"What is the shadow DOM vs the virtual DOM?"** — Shadow DOM is a browser feature for encapsulating DOM and styles in Web Components. The virtual DOM is a JS-side description used by libraries. Unrelated.
5. **"What is Fiber?"** — React's reconciler (since 16). Each component instance is a fiber node; work is split into units so rendering can be paused, prioritised and resumed (concurrent rendering). Details in the internals folder.
6. **"What are render and commit phases?"** — Render: call components, compute the diff; pure, interruptible. Commit: apply DOM changes and run effects; synchronous.
7. **"Why must keys be stable?"** — Keys are how reconciliation matches list items across renders. Unstable keys (index on reorder, `Math.random()`) cause wrong state reuse or full re-mounts.
8. **"Does setState update the DOM immediately?"** — No. It schedules a re-render; the new value is visible on the next render, and updates in the same event are batched.

## 6. Common mistakes and misconceptions
1. **"The virtual DOM makes React faster than the DOM."** — Nothing is faster than the minimal direct DOM mutation; the virtual DOM adds work. It makes React *fast enough* while keeping code declarative.
2. **"Re-render means the DOM is repainted."** — A render may produce no DOM changes at all.
3. **Side effects in the render body** (fetching, subscribing, mutating variables outside) — render can run multiple times (StrictMode, concurrent rendering).
4. **Defining components inside components** — the inner component is a new type every render, so React unmounts and remounts it and its state is lost.
   ```jsx
   function Parent() {
     const Child = () => <input />; // ❌ new type each render → input loses its text
     return <Child />;
   }
   ```
5. **Thinking React compares the real DOM.** React compares the new element tree with its fiber tree, never reads the DOM to diff.
6. **Mutating state directly** (`state.items.push(x)`) — React decides whether to bail out by reference (`Object.is`), so the mutation may not re-render.

## 7. Practice
1. In any question in this repo, add `console.log('render')` at the top of a component and a `useEffect(() => console.log('commit'))`. Click around. **Expected:** "render" can print without visible DOM changes; in StrictMode you see doubled render logs in development.
2. Build a component that toggles between `<input />` and `<div><input /></div>` on a button click. Type text, then toggle. **Expected:** text is lost because the type at that position changed.
3. Toggle `<input className={a ? 'x' : 'y'} />` instead. **Expected:** text is kept — same type, same position, only the prop changes.
4. Open React DevTools → Profiler → "Highlight updates when components render" and type in a form. **Expected:** you can see which components render on each keystroke, which motivates later questions on memoisation.
