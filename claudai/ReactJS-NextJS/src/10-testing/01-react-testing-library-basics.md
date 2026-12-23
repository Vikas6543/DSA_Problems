# Testing | Q01: React Testing Library basics — queries, user-event and what not to test

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question
- "How do you test a React component?"
- "What's the difference between `getBy`, `queryBy` and `findBy`? Which query do you reach for first?"
- "Why React Testing Library instead of Enzyme / testing implementation details?"
- "`fireEvent` vs `user-event`?"

## How to think about it (mentor notes)
They want to hear the **guiding principle**: *"The more your tests resemble the way your software is used, the more confidence they give you."* So:

1. Render the component, interact like a user (`user-event`), assert what the user sees (roles, text, labels).
2. Query priority: accessible queries first (`getByRole`), `getByTestId` last.
3. Don't test implementation details (state values, internal methods, which hook was called, CSS classes) — those tests break on refactors without catching bugs.

Then show a real test. Setup in this repo: Vitest + happy-dom + `@testing-library/react` + `@testing-library/jest-dom` matchers + `@testing-library/user-event`.

## 2. The 30-second answer
"I use React Testing Library with Vitest or Jest. I render the component, find elements the way a user or screen reader would — `getByRole` with an accessible name first, then `getByLabelText`, `getByText`, and `getByTestId` only as a last resort — interact with `userEvent.setup()` because it simulates real event sequences, and assert on visible output with jest-dom matchers like `toBeInTheDocument` or `toBeDisabled`. `getBy` throws if missing, `queryBy` returns null for asserting absence, and `findBy` is async for things that appear later. I avoid testing internal state or implementation details, so refactors don't break tests."

## 3. The deep explanation

### 3.1 The component under test
```jsx
// LoginForm.jsx
import { useState } from 'react';

export function LoginForm({ onSubmit }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    if (!email.includes('@')) {
      setError('Enter a valid email');
      return;
    }
    setError('');
    onSubmit({ email, password });
  }

  return (
    <form onSubmit={handleSubmit} aria-label="login" noValidate>
      <label>
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <label>
        <input type="checkbox" /> Remember me
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={!password}>Sign in</button>
    </form>
  );
}
```

### 3.2 The tests
```jsx
// LoginForm.test.jsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LoginForm } from './LoginForm';

describe('LoginForm', () => {
  it('submits email and password', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<LoginForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/password/i), 'secret');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'secret' });
  });

  it('shows an error for an invalid email and does not submit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<LoginForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/email/i), 'not-an-email');
    await user.type(screen.getByLabelText(/password/i), 'x');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables the button until a password is typed', async () => {
    const user = userEvent.setup();
    render(<LoginForm onSubmit={() => {}} />);

    const button = screen.getByRole('button', { name: /sign in/i });
    expect(button).toBeDisabled();
    await user.type(screen.getByLabelText(/password/i), 'x');
    expect(button).toBeEnabled();
  });

  it('has no error message initially', () => {
    render(<LoginForm onSubmit={() => {}} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(); // queryBy for absence
  });

  it('toggles the checkbox', async () => {
    const user = userEvent.setup();
    render(<LoginForm onSubmit={() => {}} />);
    const box = screen.getByRole('checkbox', { name: /remember me/i });
    await user.click(box);
    expect(box).toBeChecked();
  });
});
```

### 3.3 Query variants
| Variant | No match | 1 match | >1 match | Async? | Use for |
|---|---|---|---|---|---|
| `getBy…` | throws | element | throws | no | element should be there now |
| `queryBy…` | `null` | element | throws | no | asserting something is **absent** |
| `findBy…` | rejects (after ~1000ms) | element | rejects | yes (Promise) | element appears later (after fetch, timer) |
| `getAllBy…` / `queryAllBy…` / `findAllBy…` | same rules, return arrays | | | | lists |

### 3.4 Query priority (from the RTL docs)
1. **Accessible to everyone:** `getByRole` (with `{ name }`), `getByLabelText`, `getByPlaceholderText`, `getByText`, `getByDisplayValue`.
2. **Semantic:** `getByAltText`, `getByTitle`.
3. **Test IDs:** `getByTestId` — when nothing else is possible (e.g. a canvas wrapper).

Why `getByRole` first: it fails if your markup isn't accessible (a `<div onClick>` has no `button` role), so tests push you to better a11y. Use `screen.logTestingPlaygroundURL()` or `screen.debug()` when you can't find the right query.

Common roles: `button`, `link`, `textbox` (input type text/email), `checkbox`, `radio`, `combobox` (select), `heading` (`{ level: 2 }`), `list`/`listitem`, `alert`, `dialog`, `img`, `navigation`, `form` (needs an accessible name).

### 3.5 `user-event` vs `fireEvent`
| | `fireEvent.click(el)` | `await user.click(el)` |
|---|---|---|
| What it does | dispatches ONE DOM event | the full sequence: pointerdown, mousedown, focus, pointerup, mouseup, click |
| Typing | `fireEvent.change(input, { target: { value: 'abc' } })` sets value at once | `user.type` types char by char (keydown/keypress/input/keyup), respects `maxLength`, disabled, etc. |
| Disabled elements | still fires | does nothing (like a real user) |
| Async | sync | returns a Promise — always `await` |

Use `user-event` (v14: create with `userEvent.setup()` at the start of each test). Use `fireEvent` only for events user-event doesn't model (e.g. `scroll`, custom events).

### 3.6 What NOT to test
| Don't test | Why | Test instead |
|---|---|---|
| `useState` values / component instance | implementation detail; refactoring to useReducer breaks the test | the rendered output |
| That `useEffect` was called | internal | its visible result |
| CSS class names (`.btn--active`) | styling detail | `aria-pressed`, `aria-current`, visible text |
| Third-party libraries (React Router, MUI internals) | they have their own tests | your integration with them |
| Snapshot of a whole page | huge, rubber-stamped on update | targeted assertions |
| Every prop combination | low value | the behaviours users rely on |

### 3.7 Setup you'll be asked about
```js
// vitest.config / vite.config.js
test: { environment: 'jsdom' /* or 'happy-dom' */, globals: true, setupFiles: './src/test-setup.js' }

// test-setup.js
import '@testing-library/jest-dom/vitest'; // toBeInTheDocument, toBeDisabled, ...
```
RTL auto-runs `cleanup()` (unmount) after each test when the test runner exposes `afterEach` globally (`globals: true`); otherwise call it in `afterEach`.

## 4. Alternatives and trade-offs
| Tool | Style | Status / when |
|---|---|---|
| React Testing Library | render to DOM, query like a user | the default today |
| Enzyme | shallow render, inspect state/props | unmaintained, no React 18/19 adapter — legacy only |
| `react-test-renderer` | render to a JS object tree | deprecated in React 19 |
| Playwright / Cypress component testing | real browser | when you need real layout, CSS, browser APIs |
| Storybook interaction tests | stories + play functions | design-system components |

## 5. Interview follow-up questions
1. **Why is `getByTestId` last?** Users can't see test ids; a test that uses them can pass while the element is unlabeled or invisible to screen readers.
2. **How do you assert something is NOT rendered?** `expect(screen.queryByText('Error')).not.toBeInTheDocument()` — `getBy` would throw.
3. **Why `screen` instead of destructuring from `render`?** Always available, less refactoring, and the RTL ESLint plugin recommends it.
4. **How do you query inside one part of the page?** `within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' })`.
5. **What does "not wrapped in act(...)" mean?** A state update happened after the test stopped waiting (e.g. a resolved promise). Fix by awaiting the result with `findBy`/`waitFor` — not by sprinkling `act`.
6. **Do you use snapshot tests?** Small, stable output only (e.g. a formatter's output); never as the main test for a component.
7. **How do you test an accessible name on an icon button?** `getByRole('button', { name: 'Delete' })` — it passes only if `aria-label="Delete"` (or visible text) exists.

## 6. Common mistakes and misconceptions
1. Forgetting `await` on `user.click`/`user.type` → assertions run before the update.
2. Using `getBy` to assert absence → throws instead of failing nicely.
3. `container.querySelector('.submit-btn')` — bypasses all accessibility benefits.
4. Wrapping every interaction in `act()` — RTL and user-event already do it.
5. Testing internal state with spies on `useState`.
6. Huge snapshots that nobody reviews.
7. `findBy` for elements already there — unnecessary async; use `getBy`.

## 7. Practice
1. Write a test file (in a scratch folder — this repo skips test files) for `src/02-state-and-rendering` counter demo: click "+" twice, expect "2". Expected: one `getByRole('button', { name: '+' })`, two `await user.click`.
2. Rewrite a test that uses `getByTestId('submit')` to use `getByRole('button', { name: /submit/i })`. Expected: it fails if the button has no text/label.
3. Add a test asserting the error message disappears after a valid submit, using `queryByRole('alert')`.
4. Use `screen.logTestingPlaygroundURL()` on any demo and see which query it suggests.
