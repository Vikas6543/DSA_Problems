/**
 * ==========================================================================
 * Async JavaScript | Q04: async/await and Error Handling
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write `getUserDashboard(id)` that loads a user, then their posts, and
 *    returns `{ name, postCount }`. Requirements:
 *      - Use async/await.
 *      - If the user request fails -> throw a clear error.
 *      - If the posts request fails -> still return the user with postCount 0
 *        (partial failure is OK).
 *    Also: load dashboards for a LIST of ids and collect results, and explain
 *    the classic bugs: forgetting `await`, `await` inside forEach, and
 *    `return` vs `return await` inside try/catch.
 *
 *    Examples:
 *      getUserDashboard(1)  -> { name: 'Asha', postCount: 2 }
 *      getUserDashboard(3)  -> { name: 'Kiran', postCount: 0 }  (posts API fails)
 *      getUserDashboard(99) -> throws Error('Failed to load user 99: not found')
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: `async` makes a function ALWAYS return a
 *      Promise. `await p` pauses that function until p settles: fulfilled ->
 *      gives the value; rejected -> THROWS the reason at that line. So errors
 *      from awaited promises can be caught with an ordinary try/catch.
 *      Ask: "Which failures are fatal, which can be ignored? Should items in a
 *      list run in parallel or one by one?"
 *    - Identifying the expected output: a Promise of an object, or a rejection.
 *    - Thinking about a solution: one big try/catch is the simplest; better is a
 *      try/catch around EACH step that has a different recovery strategy.
 *    - Edge cases: missing `await` (error escapes the try/catch!), await in
 *      forEach (does not wait), non-Error values thrown, errors after a return.
 */

// --------------------------------------------------------------------------
// Fake APIs (short timers)
// --------------------------------------------------------------------------
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const USERS = { 1: 'Asha', 2: 'Ravi', 3: 'Kiran' };
const POSTS = { 1: ['p1', 'p2'], 2: ['p3'] };

async function fetchUser(id) {
  await delay(5);
  if (!USERS[id]) throw new Error('not found');
  return { id, name: USERS[id] };
}
async function fetchPosts(userId) {
  await delay(5);
  if (!POSTS[userId]) throw new Error('posts service down');
  return POSTS[userId];
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (one big try/catch)
// ==========================================================================
/*
 * Logic: wrap everything in one try/catch. Any failure -> rethrow.
 * Limitation: a posts failure kills the whole dashboard even though we could
 * show the user. The catch cannot tell WHICH step failed without inspecting
 * the error.
 *
 * Dry run (id 3):
 *   await fetchUser(3)  -> { name: 'Kiran' }
 *   await fetchPosts(3) -> throws 'posts service down'
 *   catch -> rethrow -> caller gets a rejection (we wanted postCount 0!)
 *
 * Time: O(1) requests (2 sequential). Space: O(1).
 */
async function getUserDashboardBrute(id) {
  try {
    const user = await fetchUser(id);
    const posts = await fetchPosts(id);
    return { name: user.name, postCount: posts.length };
  } catch (err) {
    throw new Error(`Dashboard failed: ${err.message}`);
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (targeted try/catch per step)
// ==========================================================================
/*
 * Logic:
 *   - Step 1 (user) is required: catch, wrap with context, rethrow. Using
 *     `{ cause }` keeps the original error for debugging (ES2022).
 *   - Step 2 (posts) is optional: catch and fall back to [].
 *
 * Dry run:
 *   | id | fetchUser      | fetchPosts          | result                 |
 *   |----|----------------|---------------------|------------------------|
 *   | 1  | Asha           | ['p1','p2']         | {Asha, 2}              |
 *   | 3  | Kiran          | throws -> fallback  | {Kiran, 0}             |
 *   | 99 | throws         | (never called)      | rejects with context   |
 *
 * Time: 2 sequential requests. Space: O(1).
 * WHY it is better: each failure gets the right recovery, and error messages
 * say what failed.
 */
async function getUserDashboard(id) {
  let user;
  try {
    user = await fetchUser(id);
  } catch (err) {
    throw new Error(`Failed to load user ${id}: ${err.message}`, { cause: err });
  }

  let posts = [];
  try {
    posts = await fetchPosts(id);
  } catch {
    posts = []; // optional data -> degrade gracefully
  }
  return { name: user.name, postCount: posts.length };
}

// Many ids: one failure should not lose the other results -> allSettled
async function getManyDashboards(ids) {
  const results = await Promise.allSettled(ids.map(getUserDashboard)); // parallel
  return results.map((r) => (r.status === 'fulfilled' ? r.value : { error: r.reason.message }));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Go-style tuple helper: `const [err, data] = await to(promise)`.
 *     Pros: no nesting, explicit. Cons: easy to ignore err; not idiomatic for all teams.
 *
 * (b) .catch() on the awaited promise: `await fetchPosts(id).catch(() => [])`.
 *     Pros: one-liner fallback. Cons: mixing styles.
 *
 * (c) Sequential loop with for...of (when order/rate matters).
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (targeted try/catch) and mention
 * `await p.catch(fallback)` as a concise variant. Use allSettled for lists.
 */
const to = (promise) => promise.then((data) => [null, data], (err) => [err, undefined]);

async function getUserDashboardTuple(id) {
  const [userErr, user] = await to(fetchUser(id));
  if (userErr) throw new Error(`Failed to load user ${id}: ${userErr.message}`);
  const posts = await fetchPosts(id).catch(() => []);
  return { name: user.name, postCount: posts.length };
}

async function getManySequential(ids) {
  const out = [];
  for (const id of ids) {
    // for...of RESPECTS await (unlike forEach)
    try {
      out.push(await getUserDashboard(id));
    } catch (e) {
      out.push({ error: e.message });
    }
  }
  return out;
}

// ---- The classic bugs, as runnable functions ----

// BUG 1: forgetting await -> try/catch does NOT catch the rejection
async function forgotAwait() {
  try {
    const p = fetchUser(99); // no await -> p is a pending Promise, no throw here
    p.catch(() => {}); // (silence it so Node does not crash with unhandledRejection)
    return 'try finished without error';
  } catch {
    return 'caught';
  }
}

// BUG 2: await inside forEach -> forEach ignores the returned promises
async function awaitInForEach(ids) {
  const names = [];
  ids.forEach(async (id) => {
    const u = await fetchUser(id);
    names.push(u.name);
  });
  return names; // returns BEFORE any push happened -> []
}

// BUG 3: `return promise` inside try -> rejection is NOT caught here
async function returnWithoutAwait() {
  try {
    return fetchUser(99); // promise is returned, it rejects later, outside try
  } catch {
    return 'caught';
  }
}
async function returnWithAwait() {
  try {
    return await fetchUser(99); // await -> rejection thrown HERE -> caught
  } catch {
    return 'caught';
  }
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q: What does an async function return if it throws?  A: A rejected promise.
 *    It never throws synchronously to the caller.
 * Q: How to run the two requests in parallel?  A: Start both, then await:
 *    `const [u, p] = await Promise.all([fetchUser(id), fetchPosts(id)])`.
 * Q: Can you use await at the top level?  A: Yes in ES modules (top-level await),
 *    not in classic scripts / CommonJS.
 * Q: How do you handle errors from many awaits without try/catch everywhere?
 *    A: Let them bubble to one boundary (route handler, React error boundary,
 *    a wrapper like `to()`), handle there.
 * Q: Promise.all vs allSettled?  A: all rejects on the first failure;
 *    allSettled always fulfills with each result's status.
 * Q: Does `finally` run if you return inside try?  A: Yes, always.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting `await` -> you get a Promise, and its error escapes try/catch.
 * 2. `arr.forEach(async x => await ...)` -> nothing waits. Use for...of or
 *    Promise.all(arr.map(...)).
 * 3. `return promise` inside try without await (BUG 3).
 * 4. Sequential awaits for independent requests -> slow. Parallelize.
 * 5. Empty catch blocks that hide real bugs (at least log them).
 * 6. Throwing strings (`throw 'bad'`) -> no stack trace; throw Error objects.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)}`}`);
}
const settle = (p) => p.then((v) => v, (e) => ({ error: e.message }));

(async () => {
  check('brute id 1', await settle(getUserDashboardBrute(1)), { name: 'Asha', postCount: 2 });
  check('brute id 3 fails entirely', await settle(getUserDashboardBrute(3)), {
    error: 'Dashboard failed: posts service down',
  });

  check('optimized id 1', await settle(getUserDashboard(1)), { name: 'Asha', postCount: 2 });
  check('optimized id 3 partial', await settle(getUserDashboard(3)), { name: 'Kiran', postCount: 0 });
  check('optimized id 99', await settle(getUserDashboard(99)), {
    error: 'Failed to load user 99: not found',
  });
  const err = await getUserDashboard(99).catch((e) => e);
  check('error keeps cause', err.cause.message, 'not found');

  check('tuple id 3', await settle(getUserDashboardTuple(3)), { name: 'Kiran', postCount: 0 });
  check('tuple id 99', await settle(getUserDashboardTuple(99)), {
    error: 'Failed to load user 99: not found',
  });

  const expectedMany = [
    { name: 'Asha', postCount: 2 },
    { error: 'Failed to load user 99: not found' },
    { name: 'Ravi', postCount: 1 },
  ];
  check('many (allSettled, parallel)', await getManyDashboards([1, 99, 2]), expectedMany);
  check('many (sequential for...of)', await getManySequential([1, 99, 2]), expectedMany);
  check('empty list', await getManyDashboards([]), []);

  check('BUG forgot await', await forgotAwait(), 'try finished without error');
  check('BUG await in forEach returns []', await awaitInForEach([1, 2]), []);
  check('BUG return without await not caught', await settle(returnWithoutAwait()), {
    error: 'not found',
  });
  check('FIX return await is caught', await returnWithAwait(), 'caught');
})();
