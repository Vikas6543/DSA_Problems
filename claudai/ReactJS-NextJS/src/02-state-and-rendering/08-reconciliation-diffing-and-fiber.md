# State and Rendering | Q08: Reconciliation, diffing and Fiber

**Difficulty:** Advanced
**Interview Importance:** Frequently Asked

## 1. The question
How interviewers phrase it:
- "Explain React's reconciliation algorithm. How does React decide what to update?"
- "Why are keys important? What happens if you use the index as a key?"
- "What is React Fiber and what problem did it solve?"
- "What's the difference between the render phase and the commit phase? Which one can be interrupted?"

## How to think about it (mentor notes)
- **What they're really testing:** can you predict React's behaviour (when state is kept or lost, why a list re-orders badly, why render must be pure) from how the algorithm works? Not trivia about internal field names.
- **Structure the answer in layers:**
  1. *Reconciliation* = comparing the new element tree with the previous one to find the minimal changes.
  2. *Two heuristics* make that O(n) instead of O(n³): different type → replace the subtree; `key` identifies children in a list.
  3. *Fiber* = the data structure + scheduler that makes rendering **interruptible** and **prioritised**.
  4. *Two phases*: render (pure, can be paused/restarted/thrown away) and commit (synchronous, touches the DOM, runs effects).
- **Mention first:** "UI = f(state); React re-renders, diffs, then commits." Then the two heuristics, then Fiber and phases. Mention lanes/priorities at a high level only — exact internals change between versions.
- Link to practice: state reset by key (`02-state-and-rendering/07`), keys in lists (`01-react-fundamentals/05`), the virtual DOM intro (`01-react-fundamentals/01`).

## 2. The 30-second answer
> When state changes, React calls the affected components again to get a new tree of elements, then **reconciles** it with the previous tree. A general tree diff is O(n³), so React uses two heuristics to make it O(n): if an element's **type** changes (`div` → `span`, `A` → `B`), React throws away the old subtree — DOM and state — and builds a new one; and for lists it matches children by **key**, so it can move, insert and remove items instead of rewriting them. Since React 16 this work runs on **Fiber**: each component instance is a fiber node, a unit of work React can pause, resume, prioritise or abandon. That splits an update into a **render phase** — pure, interruptible, may run more than once — and a **commit phase** — synchronous, where React applies DOM changes and runs layout effects and then effects. Priorities (called **lanes**) let urgent updates like typing interrupt less urgent ones like a transition.

## 3. The deep explanation

### 3.1 What gets compared
JSX creates plain objects ("elements"):

```jsx
<button className="primary" onClick={save}>Save</button>
// ≈ { type: 'button', key: null, props: { className: 'primary', onClick: save, children: 'Save' } }
```

Each render produces a new element tree. React compares it to the **fiber tree** from the last commit (the "current" tree), not to the real DOM.

### 3.2 Heuristic 1 — element type
| Old | New | What React does |
|---|---|---|
| `<div className="a">` | `<div className="b">` | Same type → keep the DOM node, update only `className`. |
| `<Counter count={1}/>` | `<Counter count={2}/>` | Same component type → keep the instance and its **state**, re-render with new props. |
| `<div><Counter/></div>` | `<section><Counter/></section>` | Parent type changed → unmount the whole subtree (Counter's state is lost), mount new. |
| `<A/>` | `<B/>` | Different component → unmount A (cleanups run), mount B. |

Consequences you can predict:

```jsx
// State is SHARED: same type, same position.
{isAdmin ? <Form role="admin" /> : <Form role="user" />}

// Component defined inside a component: a new type every render → remount every render.
function Page() {
  const Row = () => <input />; // ❌ typing loses focus
  return <Row />;
}
```

### 3.3 Heuristic 2 — keys for children
Without keys React compares children by **index**. Inserting at the top shifts everything:

```
old: [li Ada] [li Alan]
new: [li Zoe] [li Ada] [li Alan]

by index:  0: Ada→Zoe (update)  1: Alan→Ada (update)  2: insert Alan   → 2 updates + 1 insert
by key:    zoe: insert          ada: keep             alan: keep        → 1 insert
```

With `key={index}`, an item's state (an input's text, a checkbox, an open accordion) stays at the *index*, so after inserting/deleting/sorting it appears next to the wrong item. Keys must be **stable, unique among siblings, and derived from the data** (an id). Keys only need to be unique among siblings, not globally.

A key also works outside lists: a different key at the same position means "a different component" → remount. That's how `<EditForm key={user.id} />` resets a form.

### 3.4 Why Fiber exists
Before React 16, the "stack reconciler" walked the tree recursively and couldn't stop until done. A big update could block the main thread for 100ms+ → dropped frames, laggy typing.

Fiber rewrote reconciliation around a linked tree of **fiber nodes**, one per component/element, each roughly:

```js
{
  type, key,            // what it is
  stateNode,            // DOM node or class instance
  child, sibling, return, // tree links (parent = "return")
  pendingProps, memoizedProps, memoizedState, // props and hooks list
  flags,                // "needs placement / update / deletion"
  lanes,                // what priority work is pending here
  alternate,            // the other version of this fiber (double buffering)
}
```

Because the tree is a linked list, React can process one fiber, check "do I need to yield to the browser?", and continue later — a **work loop** instead of recursion.

**Double buffering:** React keeps the `current` tree (on screen) and builds a `workInProgress` tree. When the work-in-progress tree is complete, the commit swaps them. If a render is interrupted or thrown away, the screen was never touched.

### 3.5 Render phase vs commit phase
| | Render phase | Commit phase |
|---|---|---|
| What happens | Call components, diff, compute effects list (flags) | Apply DOM mutations, attach refs, run effects |
| Can be interrupted? | Yes (concurrent features) — may be paused, restarted, discarded | No — synchronous, all at once |
| Side effects allowed? | **No** — must be pure | Yes |
| Your code that runs | Component bodies, `useState` initialisers, `useMemo`, reducers | `useInsertionEffect` → DOM mutation → `useLayoutEffect` / `componentDidMount`/`DidUpdate` (before paint) → browser paints → `useEffect` (after paint, usually) |

Why render must be pure: it can run twice (StrictMode in dev does this on purpose to find impurity), or be thrown away mid-way. A `fetch()` or `array.push()` in the body could happen twice or for a UI that never appears.

```
setState ─► schedule update (lane) ─► RENDER: beginWork/completeWork per fiber (pausable)
                                           │
                                           ▼
                           COMMIT: mutate DOM ─► layout effects ─► paint ─► passive effects
```

### 3.6 Priorities and lanes (high level)
Every update gets a priority, represented as a **lane** (a bit in a bitmask, so React can batch and compare quickly).

| Update source | Rough priority |
|---|---|
| Discrete input (click, keypress) | Highest — sync |
| Continuous input (mousemove, scroll) | High |
| Default (setState in a timeout, data arrival) | Normal |
| `startTransition` / `useDeferredValue` | Transition — can be interrupted |
| Offscreen / idle work | Lowest |

If you type while a transition render is in progress, React pauses the transition, renders and commits the keystroke, then restarts the transition with the latest state. That's what makes `useTransition` keep input responsive. The **scheduler** yields to the browser every ~5ms during concurrent rendering. (Exact lane names and timings are internals that change between versions — describe the idea, not the constants.)

### 3.7 Bailouts — when React skips work
- `setState` with a value that is `Object.is`-equal to the current one → React may bail out without re-rendering children.
- `React.memo`, `PureComponent`, `shouldComponentUpdate` → skip if props are shallow-equal.
- Same element object as last time (e.g. `children` passed from a parent that didn't re-render) → React skips that subtree.
- The React Compiler (React 19 era) memoises automatically so more bailouts happen without manual `useMemo`.

## 4. Alternatives and trade-offs
| Approach | How updates find the DOM | Pros | Cons |
|---|---|---|---|
| React (VDOM + reconciliation) | Re-render components, diff trees | Simple mental model, interruptible rendering, huge ecosystem | Diff cost; needs memo/keys discipline |
| Fine-grained signals (Solid, Preact signals, Svelte 5 runes, Vue's reactivity) | Track which DOM nodes read which signal; update only those | No diffing, very fast updates | Different mental model; less "just re-run the function" |
| Compile-time (Svelte) | Compiler generates direct DOM updates | Tiny runtime | Less dynamic at runtime |
| Manual DOM | You write each mutation | Fastest possible | Unmaintainable at scale |

Which to say in an interview: React trades some CPU for predictability, and Fiber lets it schedule that CPU work so the UI stays responsive.

## 5. Interview follow-up questions
1. **"Is the virtual DOM faster than the real DOM?"** — No. It's a way to compute *minimal* DOM work from a "re-render everything" model. Hand-written updates are at least as fast.
2. **"Why not use the index as key?"** — On insert/delete/sort, state and DOM stay with the index, so they attach to the wrong item; also more DOM updates. Index is OK only for static lists that never reorder.
3. **"What does StrictMode's double render tell you about the phases?"** — Render must be pure because React may call it more than once; StrictMode exposes impure render code in development.
4. **"Can React interrupt the commit phase?"** — No. Only the render phase is interruptible; committing a half-updated DOM would show an inconsistent UI.
5. **"useEffect vs useLayoutEffect in terms of phases?"** — Both run in the commit phase; layout effects run synchronously before paint (for measuring DOM), passive effects after paint.
6. **"What is the `alternate` / double buffering?"** — Each fiber has a pair: current (on screen) and work-in-progress. React builds the new tree off-screen and swaps on commit.
7. **"What happens to state if a component moves to a different parent element?"** — Its position in the tree changed, so React unmounts and remounts it; state is lost.
8. **"How does startTransition relate to Fiber?"** — It marks updates with a lower-priority lane; Fiber's interruptible render lets urgent updates jump ahead.

## 6. Common mistakes and misconceptions
1. "React compares with the real DOM." — It compares the new elements with the previous fiber tree.
2. "Re-render means the DOM is updated." — Re-rendering calls your function; the DOM changes only if the diff finds differences.
3. "Keys must be globally unique." — Only unique among siblings.
4. "Fiber made React faster." — It made React *interruptible and schedulable*; raw throughput is similar.
5. Doing side effects in the render body (fetch, subscriptions, mutating refs/globals) — can run twice or for discarded renders.
6. Generating keys with `Math.random()` — a new identity every render → remount everything.
7. Defining components inside components — new type each render → remount and state loss.
8. Thinking `useEffect` runs during render — it runs after commit.

## 7. Practice
1. Open `01-react-fundamentals/05-lists-and-keys` in the gallery. Type in an input in the index-keyed list, then insert an item at the top. **Expected:** the typed text stays at position 0 and now sits next to the wrong item; the id-keyed list keeps it with the right item.
2. In `02-state-and-rendering/07-resetting-state-with-key`, remove `key={user.id}`. **Expected:** the draft no longer resets when you pick another contact; the instance number stops changing.
3. In a scratch component render `{flag ? <div><Counter/></div> : <section><Counter/></section>}` and toggle `flag`. **Expected:** Counter resets to 0 each toggle (parent type changed). Change both to `<div>` → the count survives.
4. Add `console.log('render')` to a component body and an effect, run in StrictMode. **Expected:** render logs twice per update in dev; effect runs, cleans up and runs again on mount only.
