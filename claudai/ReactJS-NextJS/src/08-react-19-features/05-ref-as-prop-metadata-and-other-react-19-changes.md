# React 19 Features | Q05: ref as a prop, <Context> as provider, document metadata and other React 19 changes

**Difficulty:** Intermediate
**Interview Importance:** Moderately Asked

## 1. The question
- "What changed in React 19 apart from Actions?"
- "Do we still need `forwardRef` in React 19?"
- "How do you set the page `<title>` in React 19 without react-helmet?"
- "What did React 19 remove? What breaks when upgrading from 18?"

## How to think about it (mentor notes)
Interviewers want to know if you have actually upgraded a codebase, not whether you memorised the changelog. Put the changes into buckets and lead with the ones that change everyday code:

1. **Less boilerplate:** `ref` is a normal prop, `<Context>` is the provider, ref callbacks can return a cleanup.
2. **Things React now does for you in the `<head>`:** `<title>`/`<meta>`/`<link>` hoisting, stylesheet ordering with `precedence`, async script de-duplication, preload APIs.
3. **Removals:** old APIs that were deprecated for years (`ReactDOM.render`, string refs, `propTypes`, legacy context, `findDOMNode`).

Actions / `useActionState` / `useOptimistic` / `use` are covered in Q01–Q04 of this folder; mention them in one line and move on.

## 2. The 30-second answer
"In React 19 function components receive `ref` as a regular prop, so `forwardRef` is no longer needed and will be deprecated. You can render `<ThemeContext value={...}>` directly instead of `<ThemeContext.Provider>`. Ref callbacks can return a cleanup function. You can render `<title>`, `<meta>` and `<link>` anywhere in the tree and React hoists them into `<head>`; stylesheets with a `precedence` prop are ordered, de-duplicated and block reveal until loaded, and async scripts are de-duplicated. On the removal side: `ReactDOM.render`/`hydrate` are gone (use `createRoot`/`hydrateRoot`), as are string refs, legacy context, `propTypes` and `defaultProps` on function components, and `findDOMNode`."

## 3. The deep explanation

### 3.1 `ref` as a prop (goodbye `forwardRef`)

Before (React 18):
```jsx
import { forwardRef } from 'react';

const TextInput = forwardRef(function TextInput(props, ref) {
  return <input ref={ref} {...props} />;
});
```

React 19:
```jsx
function TextInput({ ref, ...props }) {
  return <input ref={ref} {...props} />;
}

function Form() {
  const inputRef = useRef(null);
  return (
    <>
      <TextInput ref={inputRef} placeholder="Name" />
      <button onClick={() => inputRef.current.focus()}>Focus</button>
    </>
  );
}
```

Why it used to need `forwardRef`: `ref` (like `key`) was stripped from props by `createElement`, so the component never saw it. In React 19 `ref` is passed through for function components. Class components still do NOT get `ref` as a prop — for them `ref` still means "the class instance".

TypeScript: with `@types/react` 19, type it as a normal prop:
```tsx
type Props = React.ComponentProps<'input'>; // already includes ref
function TextInput({ ref, ...props }: Props) { return <input ref={ref} {...props} />; }
```

`forwardRef` still works and a codemod exists; it will be deprecated in a future version.

### 3.2 Ref callback cleanup
```jsx
<div
  ref={(node) => {
    const observer = new ResizeObserver(() => {/* ... */});
    observer.observe(node);
    return () => observer.disconnect(); // NEW: runs when the ref is detached
  }}
/>
```
Before 19, React called the callback again with `null` on detach. If the callback returns a function, React 19 calls that instead. Consequence: an arrow with an implicit return (`ref={n => (instance = n)}`) now looks like "returns a cleanup", so TypeScript rejects it — use a block body.

### 3.3 `<Context>` as a provider
```jsx
const ThemeContext = createContext('light');

function App({ children }) {
  return <ThemeContext value="dark">{children}</ThemeContext>; // React 19
  // React 18: <ThemeContext.Provider value="dark">
}
```
`Context.Provider` still works; it will be deprecated later. Consumers are unchanged (`useContext(ThemeContext)` or the new `use(ThemeContext)`, which can be called conditionally).

### 3.4 Document metadata
```jsx
function BlogPost({ post }) {
  return (
    <article>
      <title>{post.title}</title>
      <meta name="author" content={post.author} />
      <link rel="canonical" href={post.url} />
      <h1>{post.title}</h1>
    </article>
  );
}
```
React hoists `<title>`, `<meta>` and `<link>` rendered anywhere into `document.head`. It works with client rendering, streaming SSR and Server Components. Before this you needed `react-helmet` or `document.title = ...` in an effect.

Limits: it is a primitive, not a full metadata manager — no "the deepest route wins" merging. Frameworks still offer their own APIs (Next.js `export const metadata` / `generateMetadata`); prefer the framework API there.

### 3.5 Stylesheets with `precedence`
```jsx
function Dashboard() {
  return (
    <>
      <link rel="stylesheet" href="/base.css" precedence="default" />
      <link rel="stylesheet" href="/dashboard.css" precedence="high" />
      <Charts />
    </>
  );
}
```
With `precedence`, React:
- inserts the stylesheet into `<head>` ordered by precedence group,
- de-duplicates it if several components render the same `href`,
- **suspends** the boundary until the CSS has loaded (no flash of unstyled content); during SSR it's included before the content that needs it.

Without `precedence` a `<link rel="stylesheet">` is just a normal element.

### 3.6 Async scripts and preloading
```jsx
function Map() {
  return <script async src="https://maps.example.com/sdk.js" />; // rendered by 10 components → loaded once
}
```
```jsx
import { prefetchDNS, preconnect, preload, preinit } from 'react-dom';

function App() {
  preinit('https://cdn.example.com/analytics.js', { as: 'script' }); // load + execute now
  preload('https://cdn.example.com/font.woff2', { as: 'font' });     // download early
  preconnect('https://api.example.com');
  prefetchDNS('https://img.example.com');
  return null;
}
```
These tell the browser about resources early; React puts the tags in `<head>` (in SSR output too).

### 3.7 Smaller changes worth naming
| Change | What it means |
|---|---|
| `useDeferredValue(value, initialValue)` | Initial render uses `initialValue`, then re-renders with `value` in the background |
| Better hydration errors | One error with a diff of server vs client text instead of many warnings |
| Error reporting | Render errors are no longer re-thrown; `createRoot(el, { onCaughtError, onUncaughtError, onRecoverableError })` |
| Custom elements | Full support: props become properties when the element defines them |
| StrictMode double render | `useMemo`/`useCallback` reuse the first render's result during the second call |
| `act` | Import from `react`, not `react-dom/test-utils` |

### 3.8 Removed APIs (breaking changes)
| Removed | Use instead |
|---|---|
| `ReactDOM.render`, `ReactDOM.hydrate` | `createRoot(el).render(<App />)`, `hydrateRoot` |
| `unmountComponentAtNode` | `root.unmount()` |
| `ReactDOM.findDOMNode` | a `ref` on the DOM element |
| String refs (`ref="input"` + `this.refs`) | `useRef` / `createRef` / callback refs |
| Legacy context (`contextTypes`, `getChildContext`) | `createContext` |
| `propTypes` checks | TypeScript (propTypes are silently ignored) |
| `defaultProps` on **function** components | ES default parameters `({ size = 'md' })` (classes keep `defaultProps`) |
| `react-dom/test-utils` (except `act` → moved to `react`) | React Testing Library |
| `react-test-renderer/shallow` | RTL / install `react-shallow-renderer` |
| UMD builds | ESM CDN (e.g. esm.sh) |
| `React.createFactory`, module-pattern factories | JSX |

Also: the new JSX transform is required; `element.ref` access is deprecated (read `element.props.ref`); in TS `useRef()` needs an argument.

## 4. Alternatives and trade-offs

| Need | React 18 way | React 19 way | Inside Next.js App Router |
|---|---|---|---|
| Expose a DOM node | `forwardRef` | `ref` prop | `ref` prop |
| Provide context | `<Ctx.Provider>` | `<Ctx>` | `<Ctx>` (in a Client Component) |
| Page title / meta | react-helmet, effect | `<title>` in JSX | `metadata` / `generateMetadata` (preferred) |
| Load CSS per component | bundler CSS imports | `<link precedence>` | CSS imports / CSS Modules |
| Third-party script once | manual singleton loader | `<script async>` de-duped | `next/script` |

Choose the React 19 primitives in a plain React/Vite app or a library; inside a framework, use the framework's API (it builds on the same primitives and adds merging/streaming rules).

## 5. Interview follow-up questions
1. **Does `ref` as a prop work for class components?** No. For a class, `ref` still points to the instance and is not in `this.props`.
2. **Should I still use `useImperativeHandle`?** Yes, when you want to expose a custom API (`focus()`, `scrollToTop()`) instead of the raw DOM node — it now takes the `ref` prop instead of a forwarded ref.
3. **What happens if two components render `<title>`?** Both are hoisted; the browser uses the first `<title>` in `<head>`. React doesn't merge them — which is why frameworks keep their own metadata API.
4. **Why does a stylesheet with `precedence` suspend?** To avoid FOUC: React won't reveal the boundary until the CSS has loaded, the same way it waits for data with Suspense.
5. **How do you upgrade an app that uses `ReactDOM.render`?** Switch to `createRoot` (on 18 first, it exists there), run the official codemods (`npx codemod react/19/migration-recipe`), fix `defaultProps` on function components and string refs, then bump.
6. **Why did they remove `propTypes`?** Runtime prop checking cost bundle size and runtime work, and TypeScript covers it at build time.

## 6. Common mistakes and misconceptions
1. Thinking `forwardRef` is already removed — it still works, it's just unnecessary.
2. Destructuring `ref` and then forgetting to pass it on: `function Input({ ref, ...rest }) { return <input {...rest} /> }` — the parent's ref stays `null`. (Spreading all props without destructuring would have forwarded it.)
3. Ref callbacks with implicit returns: `ref={(n) => (this.el = n)}` — the returned value is now treated as a cleanup.
4. Expecting `<title>` hoisting to "replace" react-helmet's nested override logic.
5. Leaving `defaultProps` on function components — they're silently ignored in 19, so props become `undefined`.
6. Importing `act` from `react-dom/test-utils` after upgrading.

## 7. Practice
1. In `src/03-hooks` or a scratch file, write `function FancyInput({ ref, label })` and focus it from a parent button. Expected: works with no `forwardRef`.
2. Render `<title>{`Inbox (${count})`}</title>` inside a component with a counter. Expected: the browser tab title updates on every click.
3. Replace a `<Ctx.Provider value>` with `<Ctx value>` in any context demo in this repo. Expected: identical behaviour.
4. Write a ref callback that adds a `ResizeObserver` and returns `() => observer.disconnect()`; toggle the element. Expected: the cleanup logs on unmount.
