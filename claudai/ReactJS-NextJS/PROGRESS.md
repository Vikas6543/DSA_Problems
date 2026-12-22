# Build Progress Tracker

Started **2026-12-21**. **Status: paused on 2026-12-22, to resume the next day.** 120 questions are planned across 14 topics.

## Where we stopped (2026-12-22)

The app setup is done: Vite, the gallery, Vitest with happy-dom, the smoke test, and the README generator.

**Written: 47 question files.** 413 tests pass and 6 fail. The 6 failures are all in the 3 files under "Fix first".

**Rule from 2026-12-22 onwards: no new test files.** The user wants faster, cheaper batches. Each question is only its `.jsx`/`.tsx`/`.md` file. The only check is the smoke test (`npx vitest run src/_app`), which renders every demo and checks headers. Existing test files stay.

**Fix first (these were mid-fix when stopped):**
- 01-react-fundamentals/07-controlled-vs-uncontrolled-inputs.jsx: the Demo crashes (`nameOnFocusCheck is not defined`). Fix the crash only; no test file needed.
- 05-advanced-patterns/07-lazy-loading-suspense-and-code-splitting.test.jsx: 1 failing test (the startTransition test can't find "Home page").
- 08-react-19-features/03-use-api-with-promises-and-context.jsx: 4 failing tests (use(promise) never resolves in tests).

For the last two: if the component is wrong, fix it. If only the test is wrong, delete the failing test cases rather than spending time on them.

**Done and passing, by folder:**
- 01-react-fundamentals: 01–06
- 02-state-and-rendering: 01–06
- 03-hooks: 01–04
- 04-custom-hooks: 01–04
- 05-advanced-patterns: 01–06 (07 is in "Fix first")
- 08-react-19-features: 01–02
- 11-typescript-with-react: 01–04
- 12-machine-coding: 01–03, 11–13
- 13-nextjs: 01–06 (.md; 01–02 were reviewed)

**Still to write (73 files):** everything else in the list below.
- 01/08–10
- 02/07–08
- 03/05–12
- 04/05–12
- 05/08–09
- all of 06, 07, 09 and 10
- 08/04–06
- 11/05
- 12/04–10 and 12/14–20
- 13/07–16
- all of 14

- File format for every question: [_meta/WRITER_BRIEF.md](_meta/WRITER_BRIEF.md). It was recreated on 2026-12-22 after `_meta/` went missing. The reference question is `src/04-custom-hooks/03-use-debounce.jsx`.
- To check a folder: `npx vitest run src/_app -t "<folder>"` (the smoke test).
- When all folders are done: `npm test`, `npm run build`, `npm run readme`.

## Planned files

If work is paused, compare this list with what exists in `src/` and write only the missing files.

**01-react-fundamentals (10):**
- 01-what-is-react-virtual-dom-and-reconciliation.md
- 02-jsx-under-the-hood
- 03-components-and-props
- 04-conditional-rendering
- 05-lists-and-keys
- 06-handling-events
- 07-controlled-vs-uncontrolled-inputs
- 08-forms-with-validation
- 09-class-components-and-lifecycle
- 10-composition-and-children

**02-state-and-rendering (8):**
- 01-usestate-deep-dive
- 02-state-immutability-objects-and-arrays
- 03-lifting-state-up
- 04-when-does-a-component-rerender
- 05-derived-state-and-avoiding-redundant-state
- 06-batching-and-update-queue-output-questions
- 07-resetting-state-with-key
- 08-reconciliation-diffing-and-fiber.md

**03-hooks (12):**
- 01-useeffect-deep-dive
- 02-useeffect-pitfalls-and-race-conditions
- 03-useref-dom-access-and-mutable-values
- 04-usememo
- 05-usecallback-and-react-memo
- 06-usereducer
- 07-usecontext
- 08-uselayouteffect-vs-useeffect
- 09-useid-usetransition-usedeferredvalue
- 10-forwardref-ref-as-prop-and-useimperativehandle
- 11-usesyncexternalstore
- 12-rules-of-hooks-and-how-hooks-work-internally.md

**04-custom-hooks (12):**
- 01-use-toggle-and-use-counter
- 02-use-fetch
- 03-use-debounce (done)
- 04-use-throttle
- 05-use-local-storage
- 06-use-previous
- 07-use-window-size-and-media-query
- 08-use-click-outside
- 09-use-interval
- 10-use-intersection-observer
- 11-use-online-status
- 12-use-form

**05-advanced-patterns (9):**
- 01-higher-order-components
- 02-render-props
- 03-compound-components
- 04-controlled-vs-uncontrolled-component-api
- 05-portals-and-modals
- 06-error-boundaries
- 07-lazy-loading-suspense-and-code-splitting
- 08-context-plus-reducer-global-state
- 09-polymorphic-as-prop-component

**06-performance (5):**
- 01-identifying-unnecessary-rerenders
- 02-state-colocation-and-moving-state-down
- 03-splitting-context-for-performance
- 04-virtualized-long-list-from-scratch
- 05-performance-checklist-and-web-vitals.md

**07-state-management (4):**
- 01-choosing-state-management.md
- 02-redux-toolkit-with-async-thunk
- 03-build-a-mini-zustand-store
- 04-server-state-with-tanstack-query

**08-react-19-features (6):**
- 01-actions-and-useactionstate
- 02-useoptimistic
- 03-use-api-with-promises-and-context
- 04-form-actions-and-useformstatus
- 05-ref-as-prop-metadata-and-other-react-19-changes.md
- 06-react-compiler.md

**09-routing (4):**
- 01-react-router-basics-and-nested-routes
- 02-protected-routes-and-auth
- 03-url-params-search-params-and-navigation
- 04-build-a-mini-router-from-scratch

**10-testing (4, all .md under the no-tests rule; test code is shown in code blocks):**
- 01-react-testing-library-basics.md
- 02-testing-async-components-and-mocking-apis.md
- 03-testing-custom-hooks-and-context.md
- 04-testing-strategy-and-what-to-test.md

**11-typescript-with-react (5, .tsx):**
- 01-typing-props-and-children
- 02-typing-hooks-state-ref-reducer-context
- 03-typing-events-and-forms
- 04-generic-components
- 05-discriminated-unions-for-props-and-state

**12-machine-coding (20):**
- 01-counter-and-todo-app
- 02-accordion
- 03-tabs
- 04-star-rating
- 05-modal-dialog
- 06-autocomplete-search
- 07-pagination-with-api
- 08-infinite-scroll
- 09-otp-input
- 10-progress-bar
- 11-countdown-timer
- 12-nested-comments
- 13-file-explorer
- 14-multi-step-form
- 15-data-table-sort-filter-paginate
- 16-toast-notifications
- 17-drag-and-drop-list
- 18-image-carousel
- 19-theme-switcher-dark-mode
- 20-shopping-cart

**13-nextjs (16, all .md):**
- 01-why-nextjs-and-rendering-strategies
- 02-app-router-file-conventions-layouts-and-pages
- 03-server-components-vs-client-components
- 04-data-fetching-caching-and-revalidation
- 05-server-actions-and-mutations
- 06-route-handlers-and-api-routes
- 07-dynamic-routes-and-generatestaticparams
- 08-loading-error-not-found-and-streaming
- 09-middleware-proxy-and-authentication
- 10-metadata-and-seo
- 11-image-font-and-script-optimization
- 12-pages-router-vs-app-router
- 13-hydration-and-hydration-errors
- 14-parallel-and-intercepting-routes
- 15-environment-variables-config-and-deployment
- 16-nextjs-performance-and-best-practices

**14-interview-theory (5, all .md):**
- 01-rapid-fire-beginner
- 02-rapid-fire-intermediate
- 03-rapid-fire-advanced
- 04-scenario-and-debugging-questions
- 05-frontend-system-design-basics

Files with no extension listed are `.jsx` (`.tsx` in 11). Questions written before 2026-12-22 also have a sibling test file; newer ones don't.
