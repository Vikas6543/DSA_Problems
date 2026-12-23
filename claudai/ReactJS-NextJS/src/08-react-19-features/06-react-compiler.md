# React 19 Features | Q06: React Compiler — automatic memoization and what it means for useMemo/useCallback

**Difficulty:** Advanced
**Interview Importance:** Less Common

## 1. The question
- "What is the React Compiler and what problem does it solve?"
- "With the compiler, do we still need `useMemo`, `useCallback` and `React.memo`?"
- "What does your code need to look like for the compiler to optimise it?"
- "How would you roll it out in an existing codebase?"

## How to think about it (mentor notes)
The interviewer is checking that you understand **why** manual memoization exists (referential equality + re-render cascades) and that you know the compiler is not magic: it relies on the **Rules of React** and silently skips code that breaks them. Structure:

1. The problem: a parent re-render re-renders all children; new objects/functions each render break `React.memo` and effect deps → people sprinkle `useMemo`/`useCallback`.
2. What the compiler does: build-time transform that memoizes values, callbacks and JSX automatically, at a finer grain than humans do.
3. What it needs: pure components, immutable props/state, the Rules of Hooks.
4. Practical impact: new code mostly doesn't need manual memo; keep existing memo; adopt incrementally with the ESLint rules.

Related: re-render basics are in `src/02-state-and-rendering`, `useMemo`/`useCallback` in `src/03-hooks`.

## 2. The 30-second answer
"React Compiler is a build-time Babel plugin (stable 1.0 since late 2025) that analyses components and hooks and inserts memoization automatically — it caches computed values, callbacks and JSX elements and only recomputes them when their inputs change. That gives you the effect of `useMemo`, `useCallback` and `React.memo` without writing them. It assumes your code follows the Rules of React: components are pure, props and state aren't mutated, hooks are called unconditionally, refs aren't read during render. If a component breaks those rules the compiler skips it rather than miscompiling it. In new code you mostly stop writing manual memoization; in existing code you leave it in place and adopt gradually, guided by the `eslint-plugin-react-hooks` compiler rules."

## 3. The deep explanation

### 3.1 The problem it solves
```jsx
function ProductPage({ products, theme }) {
  const visible = products.filter((p) => p.inStock);         // recomputed every render
  const onBuy = (id) => addToCart(id);                       // new function every render
  return <ProductList items={visible} onBuy={onBuy} />;      // memo(ProductList) useless: props always "new"
}
```
Every render creates a new array and a new function, so `memo(ProductList)` compares `prev.items !== next.items` → re-renders anyway. The manual fix is `useMemo` + `useCallback` + `memo` — noisy, easy to get wrong (missing deps), and easy to forget.

### 3.2 What the compiler outputs (simplified)
Input:
```jsx
function Greeting({ name }) {
  return <h1>Hello {name}</h1>;
}
```
Output (roughly):
```js
import { c as _c } from 'react/compiler-runtime';

function Greeting(t0) {
  const $ = _c(2);               // a per-component cache with 2 slots (useMemoCache)
  const { name } = t0;
  let t1;
  if ($[0] !== name) {           // input changed?
    t1 = <h1>Hello {name}</h1>;
    $[0] = name;
    $[1] = t1;
  } else {
    t1 = $[1];                    // reuse the SAME element object
  }
  return t1;
}
```
Key insight: when the JSX element object is identical to last time, React's reconciler bails out of re-rendering that subtree. So memoizing JSX gives you `React.memo`-like behaviour for children **without** wrapping them in `memo`.

### 3.3 What it auto-memoizes
| Thing | Manual equivalent | Compiler |
|---|---|---|
| Derived values (`filter`, `map`, object literals) | `useMemo` | yes, keyed by the values they read |
| Inline callbacks | `useCallback` | yes |
| JSX elements / subtrees | `React.memo` on the child | yes (element identity reuse) |
| Values inside custom hooks | `useMemo` inside the hook | yes, hooks are compiled too |
| Memoization **after** an early return / in branches | impossible with hooks | yes — it's not limited by the Rules of Hooks |

What it does **not** do:
- It doesn't cache across different inputs (it remembers only the last value per slot, like `useMemo`). For a cache keyed by arguments, use your own `Map`.
- It doesn't stop a component from re-rendering when its **own** state or a **context it reads** changes.
- It doesn't make a slow computation fast on the first render or when inputs really change.
- It doesn't optimise code outside components/hooks (plain utility modules, class components).

### 3.4 The rules it needs (Rules of React)
1. **Components and hooks are pure during render.** Same props/state → same JSX; no side effects in the render body.
   ```jsx
   // BAD: side effect in render
   function Counter() { analytics.track('render'); /* ... */ }
   ```
2. **Props and state are immutable.** Don't mutate them; don't mutate a value after it has been passed to JSX or a hook.
   ```jsx
   // BAD: the compiler may reuse a cached `items` and miss this mutation
   items.push(newItem); setItems(items);
   // GOOD
   setItems([...items, newItem]);
   ```
3. **Rules of Hooks.** Top level only, only in components/hooks, no dynamic hook calls.
4. **Don't read or write `ref.current` during render** (fine in effects and handlers).
5. **Return values and arguments of hooks are immutable** once passed.

If the compiler detects a violation, it **bails out** for that component (leaves it un-optimised) instead of producing wrong code. Code that breaks the rules in ways it can't detect (e.g. mutating a prop through a helper) may behave differently — that's why you enable the lint rules first.

### 3.5 Setup (version-sensitive, check the docs for your stack)
```js
// vite.config.js — @vitejs/plugin-react with Babel
import react from '@vitejs/plugin-react';
export default {
  plugins: [react({ babel: { plugins: ['babel-plugin-react-compiler'] } })],
};
```
```js
// next.config.js — Next.js has a built-in option (stable in Next 16; experimental in 15)
module.exports = { reactCompiler: true };
```
- Works best on React 19; React 17/18 need the `react-compiler-runtime` package and a `target` option.
- Lint: `eslint-plugin-react-hooks` (v6+) ships the compiler-powered rules in its recommended config.
- Opt-out for one component/file: the `"use no memo"` directive. Opt-in mode: `compilationMode: 'annotation'` + `"use memo"` per component — useful for gradual rollout.

### 3.6 Impact on `useMemo` / `useCallback` advice
| Situation | Advice with the compiler |
|---|---|
| New component | Don't add `useMemo`/`useCallback`/`memo` by default. Write plain code. |
| Existing manual memo | Leave it. The compiler respects it; removing it can change memoization output — remove only with tests. |
| Value used as an effect dependency where you need exact control | `useMemo`/`useCallback` remains a valid escape hatch. |
| Expensive calculation | The compiler memoizes it; measure with the Profiler if it's still slow. |
| Interviews / codebases without the compiler | You must still know manual memoization — most code in the wild isn't compiled yet. |

## 4. Alternatives and trade-offs

| Approach | Pros | Cons |
|---|---|---|
| No memoization | Simplest code | Re-render cascades in big trees |
| Manual `useMemo`/`useCallback`/`memo` | Explicit, works everywhere | Noisy, dep-array bugs, easy to miss one prop and break the whole chain |
| React Compiler | Automatic, fine-grained, memoizes after early returns | Build step, relies on Rules of React, harder to reason about the output, debugging compiled code |
| Restructure state (move state down, pass children) | Fixes the root cause, no memo needed | Not always possible |

Which to choose: on a new React 19 project, enable the compiler + lint rules and write plain code; still apply "move state down / lift content up" for clarity. On an existing app, fix lint violations first, roll out per directory (annotation mode), and verify with the React DevTools "Memo ✨" badge and the Profiler.

## 5. Interview follow-up questions
1. **Is the compiler a runtime library?** No — it's a build-time transform. At runtime it uses a tiny cache hook (`useMemoCache`) from `react/compiler-runtime`.
2. **Can it memoize after a conditional `return`?** Yes. It isn't bound by the Rules of Hooks because it emits cache reads, not hook calls per value.
3. **What happens to a component that mutates props?** If detected, it's skipped (not compiled). If undetected, you may see stale UI — hence the lint rules.
4. **Does it replace `React.memo`?** Mostly: memoized JSX means the child element is identical, so React skips it. But the child still re-renders on its own state or context changes.
5. **How do you know a component was compiled?** React DevTools shows a "Memo ✨" badge; the build output imports `react/compiler-runtime`.
6. **Does it fix context re-renders?** Not fully: every consumer of a context re-renders when its value changes. Splitting contexts or selectors still matter.
7. **How would you roll it out?** Lint first → fix violations → enable for one folder → run tests/e2e → expand; use `"use no memo"` for components that misbehave and file a fix.

## 6. Common mistakes and misconceptions
1. "The compiler makes every component fast" — it removes unnecessary re-renders, not slow logic.
2. "Delete all `useMemo` after enabling it" — risky; the compiler keeps them and removing them can change behaviour of effects.
3. Mutating state/props and expecting updates: `user.name = 'x'; setUser(user)` — cached values won't see it.
4. Reading `ref.current` in render to decide output — breaks purity, may cause a bail-out.
5. Assuming it's the same as `React.memo` with deep compare — it uses `Object.is` per input, like everything else in React.
6. Forgetting that StrictMode double rendering is still useful: it surfaces impure renders the compiler would otherwise rely on.

## 7. Practice
1. Paste a small component into the React Compiler Playground (playground.react.dev). Expected: you see `_c(n)` and `if ($[i] !== x)` cache checks around derived values and JSX.
2. Write a component that does `props.items.push(x)` and run it through the playground or lint. Expected: a diagnostic / the component isn't optimised.
3. Take a demo from `src/03-hooks` that uses `useCallback` + `memo`, rewrite it without them, and reason (or verify with the compiler enabled in a scratch Vite app) that the child no longer re-renders. Expected: same render count as the manual version.
4. Explain out loud, in 60 seconds, why `useMemo` advice changes with the compiler and when you'd still reach for it.
