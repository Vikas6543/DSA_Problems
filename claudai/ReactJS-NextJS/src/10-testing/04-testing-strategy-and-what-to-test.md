# Testing | Q04: Testing strategy — the pyramid/trophy, unit vs integration vs e2e, mocking boundaries and coverage

**Difficulty:** Intermediate
**Interview Importance:** Moderately Asked

## 1. The question
- "What's your testing strategy for a React app?"
- "Unit vs integration vs end-to-end — how much of each?"
- "What do you mock and what do you keep real?"
- "Is 100% code coverage a good goal?"

## How to think about it (mentor notes)
This is a judgment question for 3–5 YOE roles. There's no single right answer; they want a **reasoned** one with trade-offs and examples from real work. Structure:

1. Goal: confidence to ship and refactor, at low cost (speed, flakiness, maintenance).
2. Layers: static checks → unit → integration → e2e, with what goes in each.
3. Mocking boundaries: mock what you don't own / what's slow or non-deterministic (network, time, randomness), keep your own components real.
4. Coverage as a signal, not a target. Prioritise critical user flows.
5. Process: tests in CI on every PR, e2e smoke on deploy, fix flaky tests immediately.

## 2. The 30-second answer
"I aim for confidence per unit of cost. TypeScript and ESLint catch a whole class of bugs for free. Most of my tests are integration-style component tests with React Testing Library — render a feature with its real child components, mock only the network with MSW, and assert what the user sees. Pure logic like reducers, formatters and custom hooks gets fast unit tests. A small number of Playwright end-to-end tests cover the critical flows — sign-up, checkout — against a real build. I mock at boundaries I don't own: network, time, randomness, browser APIs. I track coverage to find untested areas but don't chase 100%; I care that critical paths and bug fixes have tests."

## 3. The deep explanation

### 3.1 Pyramid vs trophy
```
   Testing pyramid (classic)          Testing trophy (Kent C. Dodds)

          /\    e2e (few)                    _____
         /  \                               | e2e |
        /----\  integration                /       \
       /      \                           |integration|   <- most value
      /--------\ unit (many)               \_________/
                                             | unit |
                                            [ static ]   <- TS, ESLint
```
The trophy argues that for UI, **integration tests** (a feature rendered with real children, fake network) give the best confidence-to-cost ratio, and that static analysis is the cheap base layer.

### 3.2 The layers with examples
| Layer | Tool | Example | Speed | Confidence |
|---|---|---|---|---|
| Static | TypeScript, ESLint (`react-hooks` rules), Prettier | prop type mismatch, missing effect deps | instant | catches typos/contracts |
| Unit | Vitest/Jest | `cartReducer`, `formatPrice`, `useDebounce` | ms | logic correctness |
| Integration (component) | Vitest + RTL + MSW | `<CheckoutPage>`: fill form, submit, see confirmation; API errors shown | ~100ms | feature works for a user |
| End-to-end | Playwright / Cypress | real browser + real build: sign in → add to cart → pay (test card) | seconds | whole system works |
| Visual regression | Playwright screenshots, Chromatic | button styles didn't change | seconds | CSS/layout |
| Accessibility | `axe` (jest-axe, @axe-core/playwright) | no missing labels | fast | a11y basics |

A unit test of a reducer:
```js
import { expect, it } from 'vitest';
import { cartReducer } from './cartReducer';

it('adds an item and increases quantity on repeat', () => {
  let state = cartReducer({ items: [] }, { type: 'add', item: { id: 1, price: 10 } });
  state = cartReducer(state, { type: 'add', item: { id: 1, price: 10 } });
  expect(state.items).toEqual([{ id: 1, price: 10, qty: 2 }]);
});
```

An integration test of a feature (real children, fake network):
```jsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { SearchPage } from './SearchPage';

it('searches and shows results', async () => {
  server.use(http.get('/api/search', ({ request }) => {
    const q = new URL(request.url).searchParams.get('q');
    return HttpResponse.json([{ id: 1, title: `Result for ${q}` }]);
  }));
  const user = userEvent.setup();
  render(<SearchPage />);

  await user.type(screen.getByRole('searchbox', { name: /search/i }), 'react');
  await user.click(screen.getByRole('button', { name: /search/i }));

  expect(await screen.findByText('Result for react')).toBeInTheDocument();
});
```

An end-to-end test (Playwright):
```ts
// e2e/checkout.spec.ts
import { test, expect } from '@playwright/test';

test('user can check out', async ({ page }) => {
  await page.goto('/products');
  await page.getByRole('button', { name: 'Add Mechanical keyboard to cart' }).click();
  await page.getByRole('link', { name: /cart/i }).click();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await page.getByLabel('Card number').fill('4242 4242 4242 4242');
  await page.getByRole('button', { name: 'Pay' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you!' })).toBeVisible();
});
```
Note the same role-based locators as RTL — the skills transfer.

### 3.3 Playwright vs Cypress
| | Playwright | Cypress |
|---|---|---|
| Browsers | Chromium, Firefox, WebKit | Chromium family, Firefox (WebKit experimental) |
| Model | runs outside the browser, async/await | runs inside the browser, chained commands |
| Parallelism | built in, free | paid dashboard for smart parallelisation (or DIY) |
| Multi-tab / multi-origin | yes | limited |
| DX | codegen, trace viewer, auto-waiting | great time-travel UI, auto-waiting |
Either is fine; Playwright is the more common default for new projects today.

### 3.4 Mocking boundaries — what to fake, what to keep real
| Keep REAL | Fake / control |
|---|---|
| Your components and their children | Network (MSW or a mocked API module) |
| Your hooks, context providers, router (MemoryRouter), store (fresh per test) | Time (`vi.useFakeTimers`, `vi.setSystemTime`) |
| Browser DOM (jsdom/happy-dom) | Randomness / IDs (`vi.spyOn(Math, 'random')`) |
| Libraries like React Query (with retry off) | Browser APIs missing in jsdom: `IntersectionObserver`, `matchMedia`, `ResizeObserver` |
| | Third-party SDKs (payments, analytics, maps) |

Rule of thumb: the more you mock, the less your test proves. Mock at the edge of your system, not between your own components (shallow rendering / mocking child components hides integration bugs).

### 3.5 Coverage
- Measure with `vitest run --coverage` (v8 or istanbul provider). Line/branch/function/statement percentages.
- **Use it to find gaps** (e.g. the error branch of a form is never executed), not as a target. 100% coverage can still miss bugs: a line can run without its result being asserted.
- Reasonable approach: a threshold in CI (e.g. 70–80% for business logic folders) to prevent big regressions, plus "every bug fix comes with a regression test".
- Higher bar for: money, auth, permissions, data loss paths. Lower for: static marketing pages, prototype code.

### 3.6 What to test first (prioritisation)
1. Critical user journeys (sign in, checkout, core CRUD) — integration + one e2e each.
2. Complex logic (reducers, pricing, date handling, permissions) — unit tests with edge cases.
3. Bug-prone or bug-fixed areas — regression tests.
4. Shared components used everywhere (Button, Modal, Form fields) — behaviour + a11y.
5. Skip: trivial presentational components, framework/library behaviour, implementation details.

### 3.7 Making tests reliable in CI
- Run unit/integration tests on every PR; e2e on PR against a preview deploy or nightly.
- No real network, no shared state, no order dependence (`restoreAllMocks`, fresh stores, `localStorage.clear()`).
- Prefer auto-waiting (`findBy`, Playwright locators) over sleeps.
- Quarantine and fix flaky tests fast — a flaky suite trains the team to ignore red builds.

## 4. Alternatives and trade-offs
| Strategy | Pros | Cons | Good for |
|---|---|---|---|
| Mostly unit tests (pyramid) | fast, precise failures | can pass while the feature is broken | logic-heavy libraries |
| Mostly integration (trophy) | high confidence, refactor-safe | slower than unit, failures less pinpointed | typical React apps |
| Mostly e2e | tests the real thing | slow, flaky, expensive to debug | small apps, critical flows only |
| Snapshot-heavy | cheap to write | brittle, rubber-stamped | rarely; tiny stable outputs |
| Contract tests (Pact) / typed API clients | catch FE/BE mismatches | setup cost | many teams sharing APIs |

## 5. Interview follow-up questions
1. **How do you decide unit vs integration for a component?** If the logic can be pulled into a pure function/hook, unit-test that; test the component as a user flow with its real children.
2. **What do you do when a test is flaky?** Reproduce (run in a loop), find the race (missing await, timer, shared state, animation), fix it; quarantine only temporarily.
3. **Shallow rendering — why not?** It mocks children, so you test markup structure instead of behaviour; integration bugs between parent and child slip through.
4. **How do you test something that depends on the current date?** `vi.useFakeTimers(); vi.setSystemTime(new Date('2026-01-01'))`.
5. **How do you test Next.js Server Components?** Async Server Components aren't well supported by RTL yet; test their pure logic and data functions separately, and cover the page with Playwright e2e.
6. **What's your coverage target?** No magic number; a CI threshold to prevent regressions, plus high coverage on critical logic. Coverage shows what's NOT tested, not that something is tested well.
7. **Where do accessibility checks fit?** Role-based queries catch a lot; add `jest-axe`/`@axe-core/playwright` for automated checks, and manual keyboard/screen-reader passes for key flows.

## 6. Common mistakes and misconceptions
1. Chasing 100% coverage with assertion-less tests.
2. Mocking your own child components or hooks "to isolate" — the test no longer proves the feature works.
3. Writing e2e tests for every edge case → slow, flaky suite. Push edge cases down to unit/integration.
4. Real network calls in unit tests.
5. Tests that depend on run order or leaked state.
6. Asserting on implementation details (state, class names), so refactors break tests without bugs.
7. No tests for error and loading states.

## 7. Practice
1. Pick one feature in this repo (e.g. `src/09-routing/02-protected-routes-and-auth.jsx`) and write a test plan: which cases are unit, integration, e2e. Expected: ~1 e2e (sign in and land on the original page), 3–4 integration (redirect, back after login, sign-out, error), 0–1 unit.
2. Run `npx vitest run --coverage` on a scratch project and find one uncovered branch; write the test that covers it AND asserts behaviour.
3. Write a Playwright test (scratch project, `npm init playwright@latest`) for a login → dashboard flow using only `getByRole`/`getByLabel` locators.
4. Explain in 60 seconds, out loud, why you'd mock `fetch` but not `<ProductCard>` when testing `<ProductList>`.
