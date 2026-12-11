/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q12: Partial Application — partial(fn, ...presetArgs)
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement `partial(fn, ...presetArgs)` that returns a new function with
 *    some arguments already filled in. When called, it passes the preset
 *    args followed by the new args to fn.
 *
 *      const greet = (greeting, name, punct) => `${greeting}, ${name}${punct}`;
 *      const hello = partial(greet, 'Hello');
 *      hello('Asha', '!')          -> 'Hello, Asha!'
 *      partial(greet, 'Hi', 'Ravi')('?') -> 'Hi, Ravi?'
 *
 *    Bonus: placeholders — partial(greet, _, 'Neha', '.')('Bye') -> 'Bye, Neha.'
 *           partialRight — fix arguments from the right.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: unlike currying, partial application is a
 *      ONE-TIME fix of some arguments; the returned function takes ALL the
 *      remaining args in a single call. Ask: "Placeholders needed?",
 *      "Should `this` be dynamic?"
 *    - Identifying the expected output: a function.
 *    - Thinking about a solution: closure over presetArgs, then
 *      fn.apply(this, [...presetArgs, ...laterArgs]). Built-in equivalent:
 *      fn.bind(thisArg, ...presetArgs).
 *    - Edge cases: no preset args, all args preset, placeholders not filled
 *      (pass undefined), `this` handling, the original fn must not change.
 *
 *    CURRYING vs PARTIAL APPLICATION (the real interview point)
 *      curry(f)(a)(b)(c)       -> returns functions until arity is reached
 *      partial(f, a)(b, c)     -> fixes a once; next call runs f immediately
 *      Both use closures to remember earlier arguments.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (hand-written wrapper per case)
// ==========================================================================
/*
 * Logic: write a new wrapper by hand for each preset value.
 *   const helloFixed = (name, punct) => greet('Hello', name, punct);
 * Works, but you repeat yourself for every combination and every function.
 *
 * Dry run: helloFixed('Asha', '!') -> greet('Hello','Asha','!') -> 'Hello, Asha!'
 * Time: O(1). Space: O(1).
 */
const greet = (greeting, name, punct) => `${greeting}, ${name}${punct}`;
const helloFixed = (name, punct) => greet('Hello', name, punct);

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (generic partial, keeps `this`)
// ==========================================================================
/*
 * Why improve: one reusable helper for any function and any preset.
 *
 * Logic: closure keeps fn + presetArgs; the returned regular function
 * forwards its own `this` and concatenates arguments.
 *
 * Dry run: const hello = partial(greet, 'Hello');  hello('Asha', '!')
 *   presetArgs = ['Hello'], laterArgs = ['Asha', '!']
 *   fn.apply(this, ['Hello', 'Asha', '!']) -> 'Hello, Asha!'
 *
 * Time: O(p + l) to build the argument list. Space: O(p) kept in closure.
 * WHY it works: presetArgs is captured once at creation time and reused for
 * every call (never mutated).
 */
function partial(fn, ...presetArgs) {
  if (typeof fn !== 'function') throw new TypeError('fn must be a function');
  return function partiallyApplied(...laterArgs) {
    return fn.apply(this, [...presetArgs, ...laterArgs]);
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Built-in bind. Pros: native, fast. Cons: fixes `this` permanently;
 *     can't use placeholders.
 */
const helloBind = greet.bind(null, 'Hello');

/*
 * (b) Placeholders — fill holes with later args, left to right.
 */
const _ = Symbol('placeholder');
function partialWithPlaceholders(fn, ...presetArgs) {
  return function (...laterArgs) {
    let i = 0;
    const args = presetArgs.map((a) => (a === _ ? laterArgs[i++] : a));
    return fn.apply(this, [...args, ...laterArgs.slice(i)]);
  };
}

/*
 * (c) partialRight — preset args go at the END.
 */
function partialRight(fn, ...presetArgs) {
  return function (...laterArgs) {
    return fn.apply(this, [...laterArgs, ...presetArgs]);
  };
}

/*
 * (d) Real-world uses:
 *     - API helpers: const getJSON = partial(request, 'GET', { json: true })
 *     - Event handlers: onClick={partial(handleDelete, item.id)}
 *     - parseInt base: const parseBinary = partialRight(parseInt, 2)
 */
const request = (method, url, body) => `${method} ${url}${body ? ' ' + JSON.stringify(body) : ''}`;
const get = partial(request, 'GET');
const post = partial(request, 'POST');
const parseBinary = partialRight(parseInt, 2);

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Write `partial` (Approach 2) — 3 lines — and immediately say "this is
 *   what Function.prototype.bind does for arguments". Then explain the
 *   difference with currying. Placeholders are a nice bonus.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Partial application vs currying?
 *     A: See header. Partial: fix some args once, call with the rest.
 *        Curry: unary chain until arity; can be used to do partial application.
 * Q2. Why does ['1','2','3'].map(parseInt) give [1, NaN, NaN]?
 *     A: map passes (value, index); parseInt('2', 1) -> NaN. Fix with
 *        partialRight(parseInt, 10) wrapped to one arg, or Number.
 * Q3. Can you partially apply with `bind` and still use `new`?
 *     A: Yes — bound functions can be constructed; preset args are kept,
 *        bound `this` is ignored with new.
 * Q4. Implement bind using partial ideas?
 *     A: Function.prototype.myBind = function (ctx, ...pre) {
 *          const fn = this; return function (...rest) { return fn.apply(ctx, [...pre, ...rest]); } }
 * Q5. Does partial change fn.length?
 *     A: Our wrapper's length is 0 (rest param). bind sets length to
 *        max(0, fn.length - preset.length).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating presetArgs (push laterArgs into it) -> each call adds more args.
 *       presetArgs.push(...laterArgs); return fn(...presetArgs)   // WRONG
 * 2. Using an arrow wrapper and then wondering why `this` is wrong.
 * 3. Confusing partial with curry and returning a function again after the
 *    second call.
 * 4. Forgetting order: preset args come FIRST (unless partialRight).
 * 5. Using bind(this, ...) inside class code and forgetting it fixes `this`.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1 ---');
check('hand-written wrapper', helloFixed('Asha', '!'), 'Hello, Asha!');

console.log('--- Approach 2 ---');
const hello = partial(greet, 'Hello');
check('partial one preset', hello('Asha', '!'), 'Hello, Asha!');
check('partial two presets', partial(greet, 'Hi', 'Ravi')('?'), 'Hi, Ravi?');
check('partial all presets', partial(greet, 'Yo', 'Sam', '.')(), 'Yo, Sam.');
check('partial no presets', partial(greet)('A', 'B', 'C'), 'A, BC');
check('reuse does not accumulate args', [hello('X', '!'), hello('Y', '?')], ['Hello, X!', 'Hello, Y?']);
const shop = { tax: 0.1, price: partial(function (discount, amount) { return (amount - discount) * (1 + this.tax); }, 10) };
check('this forwarded', Math.round(shop.price(110)), 110);
let err = '';
try { partial('nope'); } catch (e) { err = e.name; }
check('non-function rejected', err, 'TypeError');

console.log('--- Approach 3 ---');
check('bind', helloBind('Neha', '.'), 'Hello, Neha.');
check('bind length', helloBind.length, 2);
const bye = partialWithPlaceholders(greet, _, 'Neha', '.');
check('placeholder', bye('Bye'), 'Bye, Neha.');
check('placeholder middle', partialWithPlaceholders(greet, 'Hey', _, '!')('Kiran'), 'Hey, Kiran!');
check('partialRight', partialRight(greet, '!!!')('Wow', 'Dev'), 'Wow, Dev!!!');
check('API helper GET', get('/users'), 'GET /users');
check('API helper POST', post('/users', { n: 1 }), 'POST /users {"n":1}');
check('parseBinary', parseBinary('101'), 5);
check('map(parseInt) gotcha', ['1', '2', '3'].map(parseInt), [1, null, null]); // NaN -> null in JSON
check('fixed with partialRight + unary', ['1', '2', '3'].map((s) => partialRight(parseInt, 10)(s)), [1, 2, 3]);
