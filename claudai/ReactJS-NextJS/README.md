# React & Next.js Interview Preparation

A structured path from React basics to advanced React, Next.js and machine-coding rounds, aimed at frontend developers with 3–5 years of experience. It continues the vanilla-JS repo in [`../claudai`](../claudai/README.md).

**4 questions** across **6 topics**: **3** runnable demos with tests and **1** theory notes.

Each **demo** question is a `.jsx`/`.tsx` file containing:

1. Problem statement, plus mentor notes on how to think about it
2. Approach 1: the naive or buggy version, with its problem visible in the demo
3. Approach 2: the correct or optimized version, and why it works
4. Approach 3: alternatives, and which to use in an interview
5. Follow-up questions
6. Common mistakes
7. A live demo and a sibling `.test.jsx` file

Each **theory** note (`.md`) has a 30-second answer, a deep explanation with code, trade-offs, follow-ups, common mistakes and practice tasks.

## How to use this repo

```bash
npm install          # first time only
npm run dev          # open the gallery: every question, demos running live
npm test             # run every test
npx vitest run src/03-hooks       # test one topic
npm run readme       # refresh this README (keeps your ticks)
```

**For each question:**

1. Read the problem statement and mentor notes. Close the file.
2. Build it yourself in a scratch component, or answer out loud for theory notes. Spend 15–25 minutes.
3. Open the demo in the gallery and compare Approach 1 with Approach 2. Make sure you can explain the bug.
4. Read the approaches, follow-ups and common mistakes.
5. Read the test file. Could you have written those tests?
6. Tick the box below. Rebuild it from scratch 3 days later.

Do the **Frequently Asked** questions in every topic first.

## Learning roadmap

### Phase 1 — React foundations (Weeks 1–2, 2 questions)

How React renders, what state really is, and why components re-render.

- [`01-react-fundamentals`](#01-react-fundamentals): JSX, components, props, events, lists and keys, forms (2)

### Phase 2 — Hooks (Weeks 3–4, 1 questions)

The most-asked area. Know every built-in hook and be able to write custom hooks live.

- [`04-custom-hooks`](#04-custom-hooks): The custom hooks interviewers ask you to write (1)

### Phase 3 — Patterns, performance and state (Weeks 5–6, 1 questions)

What separates a 4-year developer from a junior: reusable component APIs, profiling, choosing state tools.

- [`05-advanced-patterns`](#05-advanced-patterns): HOCs, render props, compound components, portals, error boundaries, Suspense (1)

### Phase 4 — Modern React and the ecosystem (Weeks 7–8, 0 questions)

React 19, routing, testing and TypeScript: the daily-work questions.

- [`08-react-19-features`](#08-react-19-features): Actions, useActionState, useOptimistic, use(), React Compiler (0)
- [`09-routing`](#09-routing): React Router essentials and a router built from scratch (0)
- [`10-testing`](#10-testing): React Testing Library, async tests, testing hooks, test strategy (0)

### Phase 5 — Machine coding (Weeks 9–10, 0 questions)

Build each one in 60–90 minutes before reading the solution.


### Phase 6 — Next.js (Week 11, 0 questions)

Rendering strategies, Server vs Client Components, caching. Asked whenever Next.js is on your CV.


### Phase 7 — Interview theory and revision (Week 12, 0 questions)

Rapid-fire revision, debugging scenarios and system design basics.


## Difficulty distribution

| Topic | Beginner | Intermediate | Advanced | Frequently Asked | Total |
|---|---:|---:|---:|---:|---:|
| 01-react-fundamentals | 2 | 0 | 0 | 2 | 2 |
| 04-custom-hooks | 0 | 1 | 0 | 1 | 1 |
| 05-advanced-patterns | 0 | 1 | 0 | 1 | 1 |
| 08-react-19-features | 0 | 0 | 0 | 0 | 0 |
| 09-routing | 0 | 0 | 0 | 0 | 0 |
| 10-testing | 0 | 0 | 0 | 0 | 0 |
| **Total** | **2** | **2** | **0** | **4** | **4** |

By interview importance: **4** Frequently Asked, **0** Moderately Asked, **0** Less Common.

## Progress tracker

**Completed: 0 / 4.** Tick a box when you can do the question from scratch. The count updates when you run `npm run readme`. A 📖 marks a theory note; everything else has a live demo.

### 01-react-fundamentals

JSX, components, props, events, lists and keys, forms. 0 / 2 done.

- [ ] [Q01: What is React? Virtual DOM and reconciliation](src/01-react-fundamentals/01-what-is-react-virtual-dom-and-reconciliation.md) 📖 · Beginner · Frequently Asked
- [ ] [Q02: JSX under the hood](src/01-react-fundamentals/02-jsx-under-the-hood.jsx) · Beginner · Frequently Asked

### 04-custom-hooks

The custom hooks interviewers ask you to write. 0 / 1 done.

- [ ] [Q03: useDebounce — debounce a fast-changing value](src/04-custom-hooks/03-use-debounce.jsx) · Intermediate · Frequently Asked

### 05-advanced-patterns

HOCs, render props, compound components, portals, error boundaries, Suspense. 0 / 1 done.

- [ ] [Q01: Higher-Order Components (withLoading, withAuth)](src/05-advanced-patterns/01-higher-order-components.jsx) · Intermediate · Frequently Asked

### 08-react-19-features

Actions, useActionState, useOptimistic, use(), React Compiler. 0 / 0 done.


### 09-routing

React Router essentials and a router built from scratch. 0 / 0 done.


### 10-testing

React Testing Library, async tests, testing hooks, test strategy. 0 / 0 done.


## Daily practice schedule

This plan takes about 2 hours on weekdays and covers the repo in about 12 weeks. You can run it alongside the JS repo: alternate days, or do 1 hour of each.

| Time | Activity |
|---|---|
| 15 min | **Revise.** Rebuild one demo from 3 days ago without looking, or answer one theory note out loud. |
| 60 min | **Learn.** Do 2 new questions using the 6-step method above. |
| 30 min | **Explain.** Explain one question as if to an interviewer, including the bug in Approach 1 and the follow-ups. |
| 15 min | **Track.** Tick the boxes and note weak spots. |

**Weekends (2–3 hours):**

- Saturday: one machine-coding problem, timed (60–90 min), then compare with the file.
- Sunday: a mock round with 10 rapid-fire questions from `14-interview-theory` plus one debugging scenario, then review the week.

**Short on time (2–3 weeks)?** Do only the **Frequently Asked** questions, in topic order, 4–5 a day.

## Interview readiness checklist

### React core

- [ ] I can explain the virtual DOM, reconciliation and why keys matter
- [ ] I can predict the result of batched and functional state updates
- [ ] I can list exactly what causes a component to re-render
- [ ] I avoid redundant state and derive values during render

### Hooks

- [ ] I can explain useEffect timing, cleanup, and why it runs twice in StrictMode
- [ ] I can fix stale closures and fetch race conditions in effects
- [ ] I know when useMemo, useCallback and React.memo help and when they are pointless
- [ ] I can write useFetch, useDebounce, useLocalStorage and useClickOutside from scratch
- [ ] I can explain the rules of hooks and how React stores hook state

### Architecture and performance

- [ ] I can build compound components and explain HOC vs render props vs hooks
- [ ] I can use error boundaries, Suspense and lazy loading correctly
- [ ] I can profile a slow screen and fix it (colocation, memo, context splitting, virtualization)
- [ ] I can choose between context, Redux Toolkit, Zustand and TanStack Query and justify it

### Next.js

- [ ] I can compare CSR, SSR, SSG, ISR and streaming, and pick one for a given page
- [ ] I can explain the Server vs Client Component boundary and what can cross it
- [ ] I can explain Next.js caching and revalidation for the version I use
- [ ] I can debug a hydration mismatch

### Machine coding

- [ ] I can build an autocomplete, modal, data table and infinite scroll in 60–90 minutes
- [ ] My components are accessible (labels, roles, keyboard support, focus management)
- [ ] I clarify requirements and sketch the component tree and state before coding

### Testing and TypeScript

- [ ] I can test components with React Testing Library using role-based queries
- [ ] I can type props, hooks, events and generic components without `any`
