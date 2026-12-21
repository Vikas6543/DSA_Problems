/**
 * ==========================================================================
 * Design Patterns | Q01: Singleton Pattern
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Create a class/module that can only ever have ONE instance, and give
 *    everyone a global access point to it. Typical frontend examples: an
 *    API client, a logger, a config object, an analytics tracker, a socket
 *    connection, a toast manager.
 *
 *    Examples:
 *      const a = Logger.getInstance();
 *      const b = Logger.getInstance();
 *      a === b                          -> true
 *      a.log('x'); b.getLogs()          -> ['x']   (shared state)
 *      new Logger()  (in strict version) -> returns the same instance / throws
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "one instance, created lazily, shared".
 *      Ask: "Should `new` throw or return the existing instance?",
 *      "Lazy (created on first use) or eager?", "Do tests need a reset?"
 *    - Identifying the expected output: same reference every time
 *      (check with ===), shared state.
 *    - Thinking about a solution: a variable that holds the instance + a
 *      getter that creates it only if it's missing. Then: hide the variable
 *      (closure / #private static) so nobody can overwrite it.
 *    - JS-specific insight: ES MODULES ARE ALREADY SINGLETONS. A module is
 *      evaluated once and cached, so `export const api = createApi()` gives
 *      every importer the same object. In interviews, mention this first.
 *    - Edge cases: someone calls `new` directly, async initialization (two
 *      callers race during init), testing (need reset), SSR (in Next.js a
 *      module singleton on the SERVER is shared across ALL users' requests!).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (global variable)
// ==========================================================================
/*
 * Logic: put the instance in a global/outer variable; create it on first use.
 *
 * Problems:
 *   - `appLoggerInstance` is public: anyone can set it to null or replace it.
 *   - `new LoggerNaive()` still creates as many instances as you want.
 *   - Pollutes the global/module scope.
 *
 * Dry run:
 *   getLoggerNaive() -> instance null -> create L1 -> return L1
 *   getLoggerNaive() -> instance L1   -> return L1
 *   new LoggerNaive() -> L2 (!) — the "only one" rule is broken.
 *
 * Time: O(1) per call. Space: O(1) — one stored instance.
 */
class LoggerNaive {
  constructor() { this.logs = []; }
  log(msg) { this.logs.push(msg); }
}
let appLoggerInstance = null;
function getLoggerNaive() {
  if (!appLoggerInstance) appLoggerInstance = new LoggerNaive();
  return appLoggerInstance;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (class with private static instance)
// ==========================================================================
/*
 * Logic:
 *   - `static #instance` is a private static field: only the class can see it.
 *   - getInstance() creates lazily and caches it.
 *   - The constructor RETURNS the existing instance if one exists. In JS, if
 *     a constructor returns an object, `new` gives you THAT object instead of
 *     `this`. So `new Logger()` also respects the singleton.
 *   - A static `resetForTests()` helper keeps unit tests isolated.
 *
 * Dry run:
 *   | call                 | #instance before | result     |
 *   |----------------------|------------------|------------|
 *   | Logger.getInstance() | null             | create L1  |
 *   | Logger.getInstance() | L1               | L1         |
 *   | new Logger()         | L1               | L1 (constructor returns it) |
 *
 * Time: O(1) per access. Space: O(1).
 * WHY it is better: the instance cannot be replaced from outside, and both
 * ways of creating (getInstance and new) lead to the same object.
 */
class Logger {
  static #instance = null;

  constructor() {
    if (Logger.#instance) return Logger.#instance;
    this.logs = [];
    this.createdAt = Date.now();
    Logger.#instance = this;
  }

  static getInstance() {
    return Logger.#instance ?? new Logger();
  }

  static resetForTests() {
    Logger.#instance = null;
  }

  log(msg) { this.logs.push(msg); }
  getLogs() { return [...this.logs]; }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Closure / IIFE (module pattern, pre-ES6 classic).
 *     Pros: truly private. Cons: older style; no class syntax.
 */
const ConfigStore = (function () {
  let instance;
  function createInstance() {
    const settings = {};
    return {
      set(key, value) { settings[key] = value; },
      get(key) { return settings[key]; },
    };
  }
  return {
    getInstance() {
      if (!instance) instance = createInstance();
      return instance;
    },
  };
})();

/*
 * (b) ES module singleton (what you actually do in React/Next apps):
 *       // api.js
 *       export const api = createApiClient({ baseURL: '/api' });
 *     Every `import { api } from './api'` gets the same object because the
 *     module is evaluated once and cached. Simulated here with a frozen object.
 *     Pros: simplest, idiomatic. Cons: eager; hard to reset in tests (use
 *     jest.resetModules()).
 */
const analytics = Object.freeze({
  events: [],
  track(name) { this.events.push(name); }, // events array itself is mutable
});

/*
 * (c) Async singleton — cache the PROMISE, not the result, so concurrent
 *     callers during init share one initialization (no double connection).
 */
let dbPromise = null;
let connectCount = 0;
function getDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      connectCount++;
      setTimeout(() => resolve({ id: 'db-1' }), 10);
    });
  }
  return dbPromise;
}

/*
 * (d) Generic `singleton(fn)` wrapper (a "once" for factories).
 */
function singleton(factory) {
  let created = false;
  let value;
  return (...args) => {
    if (!created) { value = factory(...args); created = true; }
    return value;
  };
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Say "in JS, a module export is already a singleton", then write
 *   Approach 2 (class + static #instance + constructor guard) to show you
 *   understand the pattern. Mention the async version (cache the promise).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why is Singleton sometimes called an anti-pattern?
 *     A: Hidden global state, tight coupling, hard to test/mock, order-of-
 *        init issues. Prefer dependency injection / React Context when you can.
 * Q2. Singletons and SSR (Next.js)?
 *     A: A module-level store on the server is shared by ALL requests ->
 *        user data can leak between users. Create per-request instances
 *        (e.g. new QueryClient per request, Redux store per request).
 * Q3. How do you test code that uses a singleton?
 *     A: Provide a reset method, jest.resetModules(), or inject the instance.
 * Q4. How do you make a singleton with async setup?
 *     A: Cache the promise (getDb above), so parallel callers await the same init.
 * Q5. Real examples in frontend libraries?
 *     A: Redux store, QueryClient, i18next instance, Axios instance, Firebase app.
 * Q6. Is a singleton the same as a static class?
 *     A: No — a singleton is a real object (can implement interfaces, be
 *        passed around, be lazily created); static members are just functions
 *        on the constructor.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Storing the instance in a public property (Logger.instance = ...) ->
 *    anyone can overwrite it.
 * 2. Forgetting the constructor guard -> `new Logger()` creates a second one.
 * 3. Async init without caching the promise -> two connections created when
 *    two components call getDb() at the same time.
 * 4. Using module singletons for per-user data in SSR.
 * 5. Thinking Object.freeze makes the singleton immutable — nested arrays
 *    (analytics.events) are still mutable (freeze is shallow).
 * 6. Overusing it: not everything "global" needs to be a singleton; often
 *    a React Context or a plain module is clearer.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

async function main() {
  console.log('--- Approach 1: naive global ---');
  check('getLoggerNaive returns same', getLoggerNaive() === getLoggerNaive(), true);
  check('but new creates another (broken)', new LoggerNaive() === getLoggerNaive(), false);

  console.log('--- Approach 2: class with static #instance ---');
  const a = Logger.getInstance();
  const b = Logger.getInstance();
  check('getInstance same reference', a === b, true);
  check('new Logger() returns the same instance', new Logger() === a, true);
  a.log('from a');
  check('shared state', b.getLogs(), ['from a']);
  check('#instance not reachable from outside', Object.keys(Logger).includes('instance'), false);
  Logger.resetForTests();
  const c = Logger.getInstance();
  check('reset gives a fresh instance', c !== a && c.getLogs().length === 0, true);

  console.log('--- Approach 3: alternatives ---');
  ConfigStore.getInstance().set('theme', 'dark');
  check('IIFE singleton shares state', ConfigStore.getInstance().get('theme'), 'dark');
  analytics.track('page_view');
  check('module singleton', analytics.events, ['page_view']);
  const [db1, db2] = await Promise.all([getDb(), getDb()]);
  check('async singleton: same object', db1 === db2, true);
  check('async singleton: connected once', connectCount, 1);
  let calls = 0;
  const getClient = singleton((url) => { calls++; return { url }; });
  check('singleton(fn) wrapper', [getClient('/a') === getClient('/b'), getClient().url, calls], [true, '/a', 1]);
}

main();
