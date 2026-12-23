# Testing | Q02: Testing async components and mocking APIs — findBy, waitFor, vi.fn and vi.spyOn

**Difficulty:** Intermediate
**Interview Importance:** Frequently Asked

## 1. The question
- "How do you test a component that fetches data on mount?"
- "How do you mock `fetch` / axios in Vitest or Jest?"
- "`findBy` vs `waitFor` — when do you use which?"
- "How do you test the loading, success and error states?"

## How to think about it (mentor notes)
They want three things:

1. **Control the network.** Tests must never hit a real API — mock at a boundary (`fetch`, an API module, or the network layer with MSW) and decide per test what it returns.
2. **Wait correctly.** The UI updates after a promise resolves, so use async queries (`findBy…`) or `waitFor` — never `setTimeout` sleeps.
3. **Cover all states.** Loading → data, loading → error, and (bonus) empty state and request arguments.

Say which boundary you'd mock and why (MSW is the most realistic; `vi.spyOn(globalThis, 'fetch')` is the quickest).

## 2. The 30-second answer
"I mock the network boundary so each test controls the response — usually `vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(...)` for small cases or MSW for realistic handlers. Then I render, assert the loading indicator with `getBy`, and wait for the result with `await screen.findByText(...)`, which retries until the element appears or times out. For the error path I make the mock reject or return `ok: false` and `findByRole('alert')`. I use `waitFor` for assertions that aren't 'an element appears', like `expect(fetch).toHaveBeenCalledWith(...)`, and `waitForElementToBeRemoved` for the spinner. I restore mocks after each test."

## 3. The deep explanation

### 3.1 The component under test
```jsx
// UserList.jsx
import { useEffect, useState } from 'react';

export function UserList({ team }) {
  const [state, setState] = useState({ status: 'loading', users: [], error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', users: [], error: null });

    fetch(`/api/teams/${team}/users`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then((users) => setState({ status: 'success', users, error: null }))
      .catch((err) => {
        if (err.name !== 'AbortError') setState({ status: 'error', users: [], error: err.message });
      });

    return () => controller.abort();
  }, [team]);

  if (state.status === 'loading') return <p>Loading users…</p>;
  if (state.status === 'error') return <p role="alert">{state.error}</p>;
  if (state.users.length === 0) return <p>No users in this team</p>;
  return (
    <ul aria-label="users">
      {state.users.map((u) => <li key={u.id}>{u.name}</li>)}
    </ul>
  );
}
```

### 3.2 Tests with `vi.spyOn(globalThis, 'fetch')`
```jsx
// UserList.test.jsx
import { render, screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UserList } from './UserList';

// Build a minimal Response-like object
const jsonResponse = (data, { ok = true, status = 200 } = {}) =>
  Promise.resolve({ ok, status, json: () => Promise.resolve(data) });

afterEach(() => {
  vi.restoreAllMocks(); // undo spyOn so tests don't leak into each other
});

describe('UserList', () => {
  it('shows loading, then the users', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([{ id: 1, name: 'Ada' }, { id: 2, name: 'Linus' }]));

    render(<UserList team="core" />);

    expect(screen.getByText(/loading users/i)).toBeInTheDocument(); // sync: first render

    const list = await screen.findByRole('list', { name: 'users' }); // waits (default 1000ms)
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByText(/loading/i)).not.toBeInTheDocument();

    expect(fetchSpy).toHaveBeenCalledWith('/api/teams/core/users', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('shows an error when the server returns 500', async () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse(null, { ok: false, status: 500 }));

    render(<UserList team="core" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed: 500');
  });

  it('shows an error when the network fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    render(<UserList team="core" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to fetch');
  });

  it('shows the empty state', async () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(jsonResponse([]));
    render(<UserList team="empty" />);
    await waitForElementToBeRemoved(() => screen.queryByText(/loading/i));
    expect(screen.getByText(/no users/i)).toBeInTheDocument();
  });

  it('refetches when the team prop changes', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockReturnValueOnce(jsonResponse([{ id: 1, name: 'Ada' }]))
      .mockReturnValueOnce(jsonResponse([{ id: 9, name: 'Grace' }]));

    const { rerender } = render(<UserList team="core" />);
    await screen.findByText('Ada');

    rerender(<UserList team="infra" />);
    await screen.findByText('Grace');

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(fetchSpy).toHaveBeenLastCalledWith('/api/teams/infra/users', expect.anything());
  });
});
```

### 3.3 Mocking an API module instead of `fetch` (`vi.mock`)
If components call `api.getUsers(team)` from `./api`, mock the module — tests don't care whether it uses fetch or axios:
```jsx
import { vi } from 'vitest';
import * as api from './api';

vi.mock('./api'); // hoisted above imports; every export becomes vi.fn()

it('renders users from the api module', async () => {
  vi.mocked(api.getUsers).mockResolvedValueOnce([{ id: 1, name: 'Ada' }]);
  render(<UserListWithApi team="core" />);
  expect(await screen.findByText('Ada')).toBeInTheDocument();
  expect(api.getUsers).toHaveBeenCalledWith('core');
});
```

### 3.4 Mocking the network with MSW (most realistic)
```js
// mocks/server.js
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

export const server = setupServer(
  http.get('/api/teams/:team/users', ({ params }) =>
    HttpResponse.json([{ id: 1, name: `Ada (${params.team})` }]),
  ),
);

// test-setup.js
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// in a test: override for the error case
server.use(http.get('/api/teams/:team/users', () => new HttpResponse(null, { status: 500 })));
```
The component's real `fetch` code runs; only the network is fake. Works the same for fetch, axios and React Query.

### 3.5 `vi.fn` vs `vi.spyOn` vs `vi.mock`
| API | What it does | Typical use |
|---|---|---|
| `vi.fn(impl?)` | creates a standalone mock function | callback props: `onSubmit={vi.fn()}` |
| `vi.spyOn(obj, 'method')` | wraps an existing method, can override, restorable | `globalThis.fetch`, `console.error`, `Date.now` |
| `vi.mock('./module')` | replaces a whole module (hoisted) | API client modules, heavy libs |
| `vi.stubGlobal('fetch', vi.fn())` | replaces a global, undo with `vi.unstubAllGlobals()` | when the global doesn't exist in the env |

Mock return helpers: `mockReturnValue(Once)`, `mockResolvedValue(Once)`, `mockRejectedValue(Once)`, `mockImplementation(fn)`.

### 3.6 `findBy` vs `waitFor` vs fake timers
| Tool | Use when |
|---|---|
| `await screen.findByX()` | waiting for an element to **appear** (it's `waitFor` + `getBy`) |
| `await waitFor(() => expect(...))` | waiting for any other assertion (mock calls, attribute changes). Keep ONE assertion inside, no side effects |
| `await waitForElementToBeRemoved(() => queryBy...)` | waiting for a spinner to disappear |
| `vi.useFakeTimers()` + `vi.advanceTimersByTime(ms)` | debounce/polling/timeouts. With user-event: `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })` |

## 4. Alternatives and trade-offs
| Mocking boundary | Pros | Cons |
|---|---|---|
| `vi.spyOn(globalThis, 'fetch')` | zero deps, fast to write | you hand-build Response objects; ties tests to fetch |
| `vi.mock('./api')` | simple, tests UI only | the API module's own code (URLs, parsing) is untested here |
| MSW | realistic, client-agnostic, reusable in Storybook/dev | setup cost; another dependency |
| Real backend (e2e) | highest confidence | slow, flaky, needs data setup — use Playwright for a few flows |

Choose: MSW for an app's integration tests; `spyOn(fetch)` for a quick interview answer; `vi.mock` when the API layer is already a clean module.

## 5. Interview follow-up questions
1. **Why not `await new Promise(r => setTimeout(r, 500))`?** Slow and flaky; `findBy` resolves as soon as the UI is ready.
2. **What's the default `findBy` timeout?** 1000ms, polling every 50ms (configurable: `findByText('x', {}, { timeout: 3000 })`).
3. **What causes "An update to X inside a test was not wrapped in act(...)"?** The fetch resolved after your last await. Await the final UI state (`findBy…`).
4. **How do you test React Query components?** Create a fresh `QueryClient` per test with `retry: false`, wrap in `QueryClientProvider`, mock the network (MSW).
5. **How do you test request cancellation?** Rerender with a new prop / unmount, then assert the first request's `signal.aborted === true` (grab it from `fetchSpy.mock.calls[0][1].signal`).
6. **Why `restoreAllMocks` in afterEach?** Spies persist across tests in the same file otherwise; a `mockReturnValueOnce` left unused leaks into the next test.

## 6. Common mistakes and misconceptions
1. Forgetting `await` before `findBy` → you assert on a Promise.
2. Putting several assertions or side effects (clicks) inside `waitFor` → slow retries, double clicks.
3. Not returning `{ ok, json() }` from the fetch mock → `res.json is not a function`.
4. Leaving the real `fetch` unmocked → network errors or hanging tests.
5. Asserting only the success path — the loading and error UI are where bugs hide.
6. Using `getBy` right after render for data that arrives later → fails immediately.

## 7. Practice
1. Write the five tests above for `UserList` in a scratch project. Expected: all pass with zero real network calls.
2. Add a "Retry" button to the error state and test: first call rejects, click Retry, second call resolves → list shows.
3. Convert the `spyOn(fetch)` tests to MSW handlers. Expected: the test bodies get shorter; only `server.use` in the error test.
4. Look at `src/04-custom-hooks` fetch demos in this repo and list which states (loading/error/empty/abort) you'd test for each.
