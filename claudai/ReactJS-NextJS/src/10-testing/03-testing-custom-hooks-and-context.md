# Testing | Q03: Testing custom hooks and context — renderHook, wrapper providers and act

**Difficulty:** Intermediate
**Interview Importance:** Moderately Asked

## 1. The question
- "How do you test a custom hook?"
- "What is `renderHook` and when do you need `act`?"
- "How do you test a component that uses context / a provider?"
- "Should you test the hook directly or through a component?"

## How to think about it (mentor notes)
Hooks can only run inside a component, so testing them means rendering a tiny host component — `renderHook` does that for you. Key points to hit:

1. `renderHook(() => useMyHook(args))` → `result.current` is the latest return value.
2. State updates from your test code must be wrapped in `act()`; async results are awaited with `waitFor`.
3. Hooks that need context get a `wrapper` component with the provider.
4. Judgment: test a reusable hook directly (it's a public API); test a component-specific hook through the component.

`renderHook` lives in `@testing-library/react` (the old `@testing-library/react-hooks` package is deprecated). `act` is imported from `react` in React 19 (RTL also re-exports it).

## 2. The 30-second answer
"I use `renderHook` from React Testing Library. It renders the hook in a hidden component and gives me `result.current`. When I call something that sets state — like `result.current.increment()` — I wrap it in `act` so React flushes the update before I assert. For async hooks I `await waitFor(() => expect(result.current.status).toBe('success'))`. For hooks or components that need context I pass a `wrapper` that renders the provider, often with test-specific values. I prefer testing through a component when the hook is an internal detail, and test it directly when it's a reusable hook like `useDebounce` or `useLocalStorage`."

## 3. The deep explanation

### 3.1 A synchronous hook
```jsx
// useCounter.js
import { useCallback, useState } from 'react';

export function useCounter(initial = 0, { min = -Infinity, max = Infinity } = {}) {
  const [count, setCount] = useState(initial);
  const increment = useCallback(() => setCount((c) => Math.min(c + 1, max)), [max]);
  const decrement = useCallback(() => setCount((c) => Math.max(c - 1, min)), [min]);
  const reset = useCallback(() => setCount(initial), [initial]);
  return { count, increment, decrement, reset };
}
```
```jsx
// useCounter.test.js
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useCounter } from './useCounter';

describe('useCounter', () => {
  it('starts at the initial value', () => {
    const { result } = renderHook(() => useCounter(5));
    expect(result.current.count).toBe(5);
  });

  it('increments and respects max', () => {
    const { result } = renderHook(() => useCounter(0, { max: 1 }));
    act(() => result.current.increment());
    act(() => result.current.increment());
    expect(result.current.count).toBe(1);
  });

  it('reset uses the latest initial prop', () => {
    const { result, rerender } = renderHook(({ start }) => useCounter(start), {
      initialProps: { start: 1 },
    });
    act(() => result.current.increment()); // 2
    rerender({ start: 10 });
    act(() => result.current.reset());
    expect(result.current.count).toBe(10);
  });
});
```
Why `result.current` and not destructuring once: every render produces a new return value. `const { count } = result.current` captured before `act` is a **stale snapshot** — the same closure trap as in components.

### 3.2 An async hook + fake API
```jsx
// useUser.js
import { useEffect, useState } from 'react';

export function useUser(id, fetchUser) {
  const [state, setState] = useState({ status: 'loading', user: null });
  useEffect(() => {
    let ignore = false;
    setState({ status: 'loading', user: null });
    fetchUser(id)
      .then((user) => !ignore && setState({ status: 'success', user }))
      .catch(() => !ignore && setState({ status: 'error', user: null }));
    return () => { ignore = true; };
  }, [id, fetchUser]);
  return state;
}
```
```jsx
// useUser.test.js
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useUser } from './useUser';

it('loads the user', async () => {
  const fetchUser = vi.fn().mockResolvedValue({ id: 1, name: 'Ada' });
  const { result } = renderHook(() => useUser(1, fetchUser));

  expect(result.current.status).toBe('loading');
  await waitFor(() => expect(result.current.status).toBe('success'));
  expect(result.current.user.name).toBe('Ada');
  expect(fetchUser).toHaveBeenCalledWith(1);
});

it('ignores a stale response after the id changes', async () => {
  let resolveFirst;
  const fetchUser = vi
    .fn()
    .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r; }))
    .mockResolvedValueOnce({ id: 2, name: 'Linus' });

  const { result, rerender } = renderHook(({ id }) => useUser(id, fetchUser), { initialProps: { id: 1 } });
  rerender({ id: 2 });
  await waitFor(() => expect(result.current.user?.name).toBe('Linus'));

  await act(async () => resolveFirst({ id: 1, name: 'Ada' })); // late response for id 1
  expect(result.current.user.name).toBe('Linus'); // still Linus
});
```
Note: `fetchUser` is passed in as a dependency so it's trivial to fake (dependency injection). The `vi.fn` must be created **outside** the render callback, or every render gets a new function and the effect loops.

### 3.3 Timers: `useDebounce` with fake timers
```jsx
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useDebounce } from './useDebounce';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('updates only after the delay', () => {
  const { result, rerender } = renderHook(({ v }) => useDebounce(v, 500), { initialProps: { v: 'a' } });
  rerender({ v: 'ab' });
  act(() => vi.advanceTimersByTime(499));
  expect(result.current).toBe('a');
  act(() => vi.advanceTimersByTime(1));
  expect(result.current).toBe('ab');
});
```
`act` is needed because advancing timers fires a callback that sets state.

### 3.4 Hooks and components that need context
```jsx
// theme.jsx
import { createContext, useContext, useState } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ initial = 'light', children }) {
  const [theme, setTheme] = useState(initial);
  const toggle = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  return <ThemeContext value={{ theme, toggle }}>{children}</ThemeContext>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return <button onClick={toggle}>Theme: {theme}</button>;
}
```
```jsx
// theme.test.jsx
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { ThemeProvider, ThemeToggle, useTheme } from './theme';

it('hook: toggles theme inside the provider', () => {
  const wrapper = ({ children }) => <ThemeProvider initial="dark">{children}</ThemeProvider>;
  const { result } = renderHook(() => useTheme(), { wrapper });
  expect(result.current.theme).toBe('dark');
  act(() => result.current.toggle());
  expect(result.current.theme).toBe('light');
});

it('hook: throws a helpful error without a provider', () => {
  expect(() => renderHook(() => useTheme())).toThrow(/within ThemeProvider/);
  // React logs the error too; silence with vi.spyOn(console, 'error').mockImplementation(() => {})
});

it('component: works through the real provider', async () => {
  const user = userEvent.setup();
  render(<ThemeToggle />, { wrapper: ThemeProvider });
  await user.click(screen.getByRole('button', { name: 'Theme: light' }));
  expect(screen.getByRole('button')).toHaveTextContent('Theme: dark');
});
```

### 3.5 A reusable `renderWithProviders`
Real apps need router + store + query client in many tests. Make one helper:
```jsx
// test-utils.jsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

export function renderWithProviders(ui, { route = '/', theme = 'light' } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }); // fresh per test
  function Wrapper({ children }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ThemeProvider initial={theme}>
          <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
        </ThemeProvider>
      </QueryClientProvider>
    );
  }
  return { queryClient, ...render(ui, { wrapper: Wrapper }) };
}
```
For Redux: create a fresh store per test with `configureStore({ reducer, preloadedState })` inside the helper — never share a store between tests.

### 3.6 When you need `act` (and when you don't)
| Situation | act needed? |
|---|---|
| `render`, `rerender`, `renderHook`, `user-event` calls, `fireEvent` | No — already wrapped |
| Calling a hook's function yourself: `result.current.increment()` | **Yes** |
| Advancing fake timers that set state | **Yes** |
| Waiting for a promise to update state | Use `await waitFor` / `findBy` (they wrap in act) |
| Async act: `await act(async () => { await result.current.save(); })` | When the function you call is async and you want all updates flushed |

## 4. Alternatives and trade-offs
| Approach | Pros | Cons |
|---|---|---|
| `renderHook` directly | precise, fast, good for reusable hooks | can drift into testing implementation details |
| Test through a small test component | tests the hook as users use it | more setup |
| Test through the real component | most realistic | hook edge cases are harder to reach |
| Mock the context value (`<Ctx value={fake}>`) | isolates the component | can hide bugs in the real provider; prefer the real provider with initial props |

## 5. Interview follow-up questions
1. **Why does `result.current` change?** `renderHook` updates the `result` object on every render; `current` always points to the latest return value.
2. **Why do I get "not wrapped in act" warnings with hooks?** You called a state setter outside act or an async update finished after the test. Wrap calls in `act`, await async results.
3. **How do you pass new props to the hook?** `renderHook(cb, { initialProps })` then `rerender(newProps)`.
4. **How do you test unmount cleanup?** `const { unmount } = renderHook(...)`; `unmount()`; assert the cleanup (e.g. `removeEventListener` spy was called, timer cleared).
5. **Should you mock `useContext`?** No — wrap in the real provider (or the provider with test props). Mocking React itself is brittle.
6. **How do you test a hook that uses `localStorage`?** happy-dom/jsdom provide it; call `localStorage.clear()` in `beforeEach`; for "unavailable" cases `vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error() })`.

## 6. Common mistakes and misconceptions
1. Destructuring `result.current` once and asserting on the stale value after `act`.
2. Calling hook functions without `act` → warnings and stale assertions.
3. Creating `vi.fn()` inside the `renderHook` callback when it's an effect dependency → infinite effect loop.
4. Sharing a QueryClient/Redux store across tests → cached data leaks between tests.
5. Testing a hook's internal `useState` calls instead of its returned API.
6. Using the deprecated `@testing-library/react-hooks` with React 18/19.

## 7. Practice
1. Test `useDebounce` from `src/04-custom-hooks/03-use-debounce.jsx` with `renderHook` + fake timers (scratch file). Expected: value changes only after 500ms, and cleanup clears the timer on unmount.
2. Write `renderWithProviders` for a component that uses React Router + a context, and test that it renders the right page for `route: '/settings'`.
3. Test that a hook adding a `resize` listener removes it on unmount: `vi.spyOn(window, 'removeEventListener')` then `unmount()`.
4. Rewrite one `renderHook` test as a component test and compare which one better survives a refactor.
