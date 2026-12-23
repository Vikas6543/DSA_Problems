# Hooks | Q12: Rules of Hooks and how hooks work internally

**Difficulty:** Advanced
**Interview Importance:** Frequently Asked

## 1. The question
- "What are the Rules of Hooks, and *why* do they exist?"
- "Why can't I call `useState` inside an `if`?"
- "How does React know which `useState` call belongs to which state?"
- "Implement a tiny `useState` / `useEffect` yourself."

## How to think about it (mentor notes)
They are testing whether you see hooks as **ordered slots attached to a component instance**, not magic. Structure your answer:
1. State the two rules.
2. Explain *why*: React identifies each hook only by its **call order** — no names, no keys.
3. Prove it with a tiny implementation (array + index), then show what breaks with a conditional hook.
4. Mention the real implementation: a **linked list of hook objects on the fiber** (`memoizedState`), plus update queues.

Lead with "call order is the identity of a hook" — that one sentence answers most follow-ups.

## 2. The 30-second answer
> There are two rules: call hooks only at the top level of a function component or custom hook (not inside conditions, loops, nested functions, or after an early return), and only call them from React functions (components or custom hooks), not regular JS functions. The reason is that React doesn't know hooks by name. Each component instance (a fiber) keeps a list of hook slots, and on every render React walks that list in order: the first hook call gets slot 0, the second gets slot 1, and so on. If a condition skips a call, every later hook reads the wrong slot, so state gets mixed up or React throws "Rendered fewer hooks than expected". The ESLint plugin `eslint-plugin-react-hooks` enforces these rules.

## 3. The deep explanation

### 3.1 The rules
| Rule | Allowed | Not allowed |
|---|---|---|
| Top level only | `const [a, setA] = useState(0)` at the top of the body | inside `if`, `for`, `&&`, `try/catch`-dependent paths, after `return`, inside event handlers, inside `useEffect`/`useMemo` callbacks |
| React functions only | components, custom hooks (`useXxx`) | plain utilities, class components |

Exception: React 19's `use()` **can** be called conditionally (it reads a promise/context, not a slot that must line up the same way).

### 3.2 A mini `useState` with an array + index
```js
// One "component instance" worth of hook storage
let hooks = [];      // the slots
let index = 0;       // which slot the next hook call uses
let rerender;        // pretend scheduler

function useState(initial) {
  const i = index;                       // capture THIS hook's slot
  if (hooks[i] === undefined) {
    hooks[i] = typeof initial === 'function' ? initial() : initial;
  }
  const setState = (action) => {
    const next = typeof action === 'function' ? action(hooks[i]) : action;
    if (Object.is(next, hooks[i])) return; // bail out
    hooks[i] = next;
    rerender();
  };
  index++;
  return [hooks[i], setState];
}

function render(Component) {
  rerender = () => render(Component);
  index = 0;                               // reset before every render!
  const out = Component();
  runEffects();
  return out;
}
```

### 3.3 A mini `useEffect` in the same array
```js
let pendingEffects = [];

function useEffect(callback, deps) {
  const i = index;
  const prev = hooks[i];                   // { deps, cleanup } from last render
  const changed =
    !prev || !deps || deps.some((d, k) => !Object.is(d, prev.deps[k]));

  if (changed) {
    pendingEffects.push(() => {
      if (prev && prev.cleanup) prev.cleanup();     // cleanup before re-run
      const cleanup = callback();
      hooks[i] = { deps, cleanup };
    });
  } else {
    hooks[i] = prev;
  }
  index++;
}

function runEffects() {
  // React runs these after commit/paint; we just run them after "render"
  pendingEffects.forEach((fn) => fn());
  pendingEffects = [];
}
```

### 3.4 Why order matters — break it
```jsx
function Form({ showAge }) {
  const [name, setName] = useState('Asha');     // slot 0
  if (showAge) {
    const [age, setAge] = useState(30);         // slot 1 (only sometimes!)
  }
  const [email, setEmail] = useState('a@x.io'); // slot 1 or 2
}
```
| Render | showAge | slot 0 | slot 1 | slot 2 |
|---|---|---|---|---|
| 1 | true | name='Asha' | age=30 | email='a@x.io' |
| 2 | false | name='Asha' | **email reads age's slot → 30** | (unused) |

React detects the length mismatch in dev and throws "Rendered fewer hooks than expected" / warns "React has detected a change in the order of Hooks". The fix: call the hook unconditionally and branch on its value, or move it into a child component that is conditionally rendered.

```jsx
const [age, setAge] = useState(30);   // always called
return showAge ? <AgeField age={age} onChange={setAge} /> : null;
```

### 3.5 What React really does: a linked list on the fiber
- Each component instance is a **fiber** object. `fiber.memoizedState` points to the **first hook**.
- Each hook object looks roughly like `{ memoizedState, baseState, queue, next }`. `next` links to the following hook → a **singly linked list**, walked in call order.

```text
fiber (Form)
  memoizedState ──► [hook0: useState  'Asha']
                       next ──► [hook1: useEffect {deps, destroy}]
                                   next ──► [hook2: useMemo [value, deps]]
                                               next ──► null
```

- **Mount vs update dispatchers:** on the first render React uses a "mount" dispatcher (`mountState` creates a new hook object and appends it); on re-renders an "update" dispatcher (`updateState` takes the *next* hook from the current list). That's why `useState(initial)` ignores `initial` after mount.
- **The work-in-progress copy:** during a render React builds a new hook list for the work-in-progress fiber by cloning the current one hook by hook. If you call fewer/more hooks, the walk falls out of sync.
- **Update queue:** `setState` doesn't change the value immediately. It pushes an update `{ action, lane, next }` into the hook's circular queue and schedules a render. On the next render, `updateState` processes the queue (`action(prev)` for functional updates). That's why state is a **snapshot** during a render, and why multiple `setCount(c => c + 1)` calls all apply.
- **Effects** are stored as hook objects AND in a separate effect list on the fiber with flags (passive vs layout), which the commit phase walks to run cleanups and setups.
- **Calling a hook outside a component** fails because the dispatcher is only set while React is rendering a component; otherwise it's a "throwing" dispatcher → "Invalid hook call".

### 3.6 Why custom hooks are fine
A custom hook is just a function that calls hooks. Its hooks take the next slots in the *calling component's* list, so each component using `useDebounce` gets its own slots — custom hooks share **logic**, not **state**.

## 4. Alternatives and trade-offs
| Design | How identity works | Why React didn't pick it |
|---|---|---|
| Call order (React) | position in list | — chosen: no names, no keys, cheap, composes into custom hooks |
| Named keys `useState('name', '')` | string key | name collisions between custom hooks; two uses of the same custom hook clash |
| Symbol per call site | compiler-generated ids | needs build tooling; loops still ambiguous |
| Class components | `this.state` object | no logic reuse without HOCs/render props; `this` confusion |

Signals (Solid, Preact signals, Vue refs) avoid this by not re-running the component function; React re-runs it and uses order to re-attach state.

## 5. Interview follow-up questions
1. **"Why does `useState(expensive())` still run `expensive` every render?"** — The argument is evaluated by JS before React ignores it. Use the lazy form `useState(() => expensive())`.
2. **"Can I call a hook in a loop with a fixed length?"** — It technically works if the length never changes, but it breaks the rule and the linter. Render a child component per item instead.
3. **"Why does setState not update the variable immediately?"** — It enqueues an update on the hook's queue; the new value is computed on the next render. The current render's variable is a constant (closure).
4. **"Where is state stored when a component unmounts?"** — It's discarded with the fiber. Remount = fresh hook list. Same with a different `key`.
5. **"How does React know a hook belongs to *this* component?"** — A module-level "currently rendering fiber" pointer is set before calling your component; hooks read and write that fiber's list.
6. **"What does the ESLint rule `exhaustive-deps` have to do with this?"** — Different rule: it checks dependency arrays so effects/memos don't close over stale values.
7. **"Why can `use()` be conditional?"** — It doesn't need a stable slot to keep state between renders in the same way; it reads a context or a promise result each time.

## 6. Common mistakes and misconceptions
1. "Hooks are stored by variable name" — no, only by call order.
2. Early return before a hook: `if (!user) return null; const [x] = useState()` — conditional hook in disguise.
3. Calling hooks inside event handlers or inside `useEffect` callbacks.
4. Thinking custom hooks share state between components — each call gets its own slots.
5. Thinking `useState`'s initial value is re-applied on re-render (it's only used on mount).
6. Wrapping a hook in `try/catch` is fine as long as the call always happens; skipping it conditionally is not.

## 7. Practice
1. Copy the mini `useState` + `useEffect` into a Node REPL, write a `Counter` "component" that returns a string, call `render`, then call its setter — expected: the output updates and the effect re-runs only when deps change.
2. In any `.jsx` file in this repo, add a conditional `useState` behind a toggle prop and flip it in the browser — expected: React's "change in the order of Hooks" warning/error in the console.
3. Fix exercise 2 by moving the conditional state into a child component rendered with `{show && <Child/>}` — expected: no warning; the child's state resets every time it unmounts.
4. Open React DevTools → Components, select a component in `src/03-hooks/06-usereducer.jsx`, and look at the "hooks" panel — expected: hooks listed in call order (State, Reducer, ...), matching the linked-list idea.
