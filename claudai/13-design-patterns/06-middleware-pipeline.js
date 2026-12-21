/**
 * ==========================================================================
 * Design Patterns | Q06: Middleware Pipeline (Express/Koa-style use(fn) + next())
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a small middleware runner:
 *      const app = createPipeline();
 *      app.use(async (ctx, next) => { ...before...; await next(); ...after... });
 *      await app.run(ctx);
 *
 *    Rules:
 *      - Middlewares run in the order they were added.
 *      - Each one decides whether to continue by calling next().
 *        Not calling next() STOPS the chain (e.g. auth failed).
 *      - Code after `await next()` runs on the way BACK ("onion" model),
 *        so a logger can measure total time.
 *      - Async middleware must be awaited properly.
 *      - An error anywhere rejects run() (or goes to an error handler).
 *      - Calling next() twice in one middleware is an error.
 *
 *    Example (onion order):
 *      use(A: push 'A1'; await next(); push 'A2')
 *      use(B: push 'B1'; await next(); push 'B2')
 *      run -> ['A1', 'B1', 'B2', 'A2']
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it's "call the i-th function and give it a
 *      next() that calls the (i+1)-th". Ask: "Express style (req, res, next)
 *      or Koa style (ctx, next) with await?", "Is there a final handler?",
 *      "How should errors be handled?"
 *    - Identifying the expected output: run() returns a Promise that resolves
 *      after the whole chain (including the 'after' parts) is done.
 *    - Thinking about a solution: a simple for-loop can't do it (it can't
 *      stop early or run code "after" the rest). Use recursion: dispatch(i)
 *      calls middleware[i](ctx, () => dispatch(i + 1)).
 *    - Frontend link: Redux middleware (store => next => action), Axios
 *      interceptors, Next.js middleware, fetch wrappers (auth header ->
 *      retry -> logging).
 *    - Edge cases: empty pipeline, middleware that doesn't call next,
 *      next() called twice, sync middleware throwing, async rejection,
 *      final handler, non-function passed to use().
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (for-loop with a "continue" flag)
// ==========================================================================
/*
 * Logic: loop over middlewares; each receives a next() that just sets a
 * flag "go on". If the flag isn't set, break.
 *
 * Problems:
 *   - No "after" phase: code after next() runs BEFORE the next middleware
 *     (next() only flips a flag), so the onion order is wrong.
 *   - Async middleware isn't awaited by the next middleware's caller.
 *   - Errors in the "after" part can't be caught by earlier middleware.
 *
 * Dry run with A and B (from the example):
 *   i=0: A pushes A1, next() sets flag, pushes A2  -> ['A1','A2']
 *   i=1: B pushes B1, next(), B2                   -> ['A1','A2','B1','B2']
 *   Expected onion: ['A1','B1','B2','A2'] -> WRONG.
 *
 * Time: O(n). Space: O(1).
 */
function runPipelineLoop(middlewares, ctx) {
  for (const mw of middlewares) {
    let proceed = false;
    mw(ctx, () => { proceed = true; });
    if (!proceed) break;
  }
  return ctx;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (recursive dispatch, Koa-style compose)
// ==========================================================================
/*
 * Logic:
 *   dispatch(i):
 *     - if i <= lastIndex -> next() was called twice in the same middleware
 *       -> reject.
 *     - lastIndex = i
 *     - fn = middlewares[i] (or the final handler when i === length)
 *     - if no fn -> resolve (end of chain)
 *     - return Promise.resolve(fn(ctx, () => dispatch(i + 1)))
 *     - wrap in try/catch so a SYNC throw becomes a rejected promise.
 *   run(ctx) = dispatch(0).
 *
 *   Because next() RETURNS the promise of the rest of the chain, a
 *   middleware can `await next()` and then do its "after" work — that's the
 *   onion: A-before, B-before, handler, B-after, A-after.
 *
 * Dry run: [A, B], ctx.log = []
 *   | call        | action                    | log                    |
 *   |-------------|---------------------------|------------------------|
 *   | dispatch(0) | A: push A1, await next()  | [A1]                   |
 *   | dispatch(1) | B: push B1, await next()  | [A1, B1]               |
 *   | dispatch(2) | no fn -> resolve          |                        |
 *   | back in B   | push B2                   | [A1, B1, B2]           |
 *   | back in A   | push A2                   | [A1, B1, B2, A2]       |
 *
 * Time: O(n) — each middleware is called once. Space: O(n) — the chain of
 *   pending calls/promises is n deep at its deepest point.
 * WHY it works: the "rest of the chain" is a function (next) handed to each
 * middleware, so the middleware controls IF and WHEN it runs, and can wait
 * for it to finish.
 */
function compose(middlewares) {
  if (!Array.isArray(middlewares)) throw new TypeError('Middleware stack must be an array');
  for (const fn of middlewares) if (typeof fn !== 'function') throw new TypeError('Middleware must be a function');

  return function composed(ctx, finalHandler) {
    let lastIndex = -1;
    function dispatch(i) {
      if (i <= lastIndex) return Promise.reject(new Error('next() called multiple times'));
      lastIndex = i;
      const fn = i === middlewares.length ? finalHandler : middlewares[i];
      if (!fn) return Promise.resolve();
      try {
        return Promise.resolve(fn(ctx, () => dispatch(i + 1)));
      } catch (err) {
        return Promise.reject(err);
      }
    }
    return dispatch(0);
  };
}

function createPipeline() {
  const stack = [];
  return {
    use(fn) {
      if (typeof fn !== 'function') throw new TypeError('use() expects a function');
      stack.push(fn);
      return this; // chainable: app.use(a).use(b)
    },
    async run(ctx = {}, finalHandler) {
      await compose([...stack])(ctx, finalHandler); // snapshot: use() during run won't affect it
      return ctx;
    },
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Express-style callback pipeline with error middleware:
 *     next(err) skips to the next 4-argument (err, req, res, next) handler.
 *     Pros: matches Express. Cons: no await-based "after" phase; callbacks.
 */
function createExpressLike() {
  const stack = [];
  return {
    use(fn) { stack.push(fn); return this; },
    handle(req, res, done = () => {}) {
      let i = 0;
      function next(err) {
        const fn = stack[i++];
        if (!fn) return done(err);
        const isErrorHandler = fn.length === 4;
        try {
          if (err) return isErrorHandler ? fn(err, req, res, next) : next(err);
          return isErrorHandler ? next() : fn(req, res, next);
        } catch (e) {
          return next(e);
        }
      }
      next();
    },
  };
}

/*
 * (b) Redux-style middleware (store => next => action) composed with
 *     reduceRight: each middleware wraps the next `dispatch`.
 *     (Full version with a store is in 07-build-a-mini-redux-store.js.)
 *     Pros: synchronous, tiny. Cons: curried signature is confusing at first.
 */
function composeReduxStyle(middlewares, baseDispatch, api) {
  return middlewares.map((mw) => mw(api)).reduceRight((next, mw) => mw(next), baseDispatch);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (recursive dispatch). Explain the onion with the
 *   ['A1','B1','B2','A2'] example, guard next() being called twice, and
 *   turn sync throws into rejections. Mention Express error middleware and
 *   Redux middleware as variations.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why can't a simple for-loop implement the onion model?
 *     A: The loop can't pause middleware A until B..N finish; only passing
 *        "the rest" as a callable next() allows code after it.
 * Q2. How would you add a timeout middleware?
 *     A: await Promise.race([next(), timeoutPromise]) and set ctx.status = 504.
 * Q3. How do you handle errors centrally?
 *     A: Put a try { await next() } catch (e) { ctx.error = e } middleware
 *        FIRST; it catches everything downstream.
 * Q4. What if a middleware forgets `await` before next()?
 *     A: Its "after" code runs before downstream finishes, and errors from
 *        downstream become unhandled rejections. Always `await next()` or
 *        `return next()`.
 * Q5. How is this similar to Axios interceptors?
 *     A: Request interceptors run in order before the request, response
 *        interceptors after — a pipeline around the actual fetch.
 * Q6. Recursion depth with 10k middlewares?
 *     A: Each level awaits, so stack depth stays small for async ones; for
 *        huge sync chains you'd hit the stack limit — rare in practice.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not returning/awaiting next() -> broken order and lost errors.
 * 2. Calling next() twice -> handlers run twice (double response).
 * 3. Using a plain loop and calling it "middleware".
 * 4. A sync throw escaping as an exception instead of a rejected promise.
 * 5. Mutating the middleware array while running (use() during run) —
 *    compose a snapshot.
 * 6. Swallowing errors in an error middleware without logging/setting status.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const A = async (ctx, next) => { ctx.log.push('A1'); await next(); ctx.log.push('A2'); };
  const B = async (ctx, next) => { ctx.log.push('B1'); await sleep(5); await next(); ctx.log.push('B2'); };

  console.log('--- Approach 1: loop (wrong order) ---');
  const syncA = (ctx, next) => { ctx.log.push('A1'); next(); ctx.log.push('A2'); };
  const syncB = (ctx, next) => { ctx.log.push('B1'); next(); ctx.log.push('B2'); };
  check('loop gives non-onion order', runPipelineLoop([syncA, syncB], { log: [] }).log, ['A1', 'A2', 'B1', 'B2']);
  check('loop can stop early', runPipelineLoop([(c) => c.log.push('stop'), syncB], { log: [] }).log, ['stop']);

  console.log('--- Approach 2: compose / createPipeline ---');
  const app = createPipeline().use(A).use(B);
  check('onion order with async', (await app.run({ log: [] })).log, ['A1', 'B1', 'B2', 'A2']);
  const withHandler = await app.run({ log: [] }, (ctx) => { ctx.log.push('handler'); });
  check('final handler runs in the middle', withHandler.log, ['A1', 'B1', 'handler', 'B2', 'A2']);

  const auth = createPipeline()
    .use(async (ctx, next) => { if (!ctx.token) { ctx.status = 401; return; } await next(); })
    .use(async (ctx) => { ctx.status = 200; ctx.body = 'secret'; });
  check('no next() stops the chain', await auth.run({}), { status: 401 });
  check('auth passes', await auth.run({ token: 't' }), { token: 't', status: 200, body: 'secret' });

  const timing = createPipeline()
    .use(async (ctx, next) => { const s = Date.now(); await next(); ctx.ms = Date.now() - s; })
    .use(async () => sleep(20));
  check('logger measures downstream time', (await timing.run({})).ms >= 15, true);

  const errorBoundary = createPipeline()
    .use(async (ctx, next) => { try { await next(); } catch (e) { ctx.error = e.message; } })
    .use(() => { throw new Error('sync boom'); });
  check('sync throw caught by upstream middleware', await errorBoundary.run({}), { error: 'sync boom' });

  const rejecting = createPipeline().use(async () => { await sleep(1); throw new Error('async boom'); });
  check('async error rejects run()', await rejecting.run({}).then(() => 'ok', (e) => e.message), 'async boom');

  const twice = createPipeline().use(async (ctx, next) => { await next(); await next(); });
  check('next() twice rejects', await twice.run({}).then(() => 'ok', (e) => e.message), 'next() called multiple times');
  check('empty pipeline resolves', await createPipeline().run({ a: 1 }), { a: 1 });
  let typeErr = null;
  try { createPipeline().use('nope'); } catch (e) { typeErr = e.message; }
  check('use() validates input', typeErr, 'use() expects a function');

  console.log('--- Approach 3: alternatives ---');
  const exp = createExpressLike();
  const out = [];
  exp
    .use((req, res, next) => { out.push('parse'); next(); })
    .use((req, res, next) => { if (!req.user) return next(new Error('no user')); next(); })
    .use((req, res, next) => { out.push('should skip'); next(); })
    .use((err, req, res, next) => { res.status = 401; out.push(`error: ${err.message}`); next(); });
  const res = {};
  exp.handle({}, res);
  check('express-like error skips to error handler', [out, res.status], [['parse', 'error: no user'], 401]);

  const reduxLog = [];
  const logger = () => (next) => (action) => { reduxLog.push(`before ${action.type}`); const r = next(action); reduxLog.push(`after ${action.type}`); return r; };
  const tag = () => (next) => (action) => next({ ...action, tagged: true });
  const dispatch = composeReduxStyle([logger, tag], (action) => { reduxLog.push(`reduce ${action.type}:${action.tagged}`); return action; }, {});
  dispatch({ type: 'INC' });
  check('redux-style middleware order', reduxLog, ['before INC', 'reduce INC:true', 'after INC']);
}

main();
