/**
 * ==========================================================================
 * Objects & Array Methods | Q01: map / filter / reduce Practice Problems
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You are given two small datasets:
 *
 *      users = [{ id, name, age, active }]
 *      cart  = [{ name, price, qty, category }]
 *
 *    Solve these small data-transformation tasks:
 *      T1. Names of all adult users (age >= 18).
 *      T2. Total cart value (sum of price * qty).
 *      T3. Names of active adults, in UPPERCASE.
 *      T4. Average age of active users.
 *      T5. Total value per category -> { fruit: 7, dairy: 6, ... }.
 *
 *    Examples (using the data in section 7):
 *      T1 -> ["Asha", "Ravi", "Meera", "John"]
 *      T2 -> 58.5
 *      T3 -> ["ASHA", "MEERA"]
 *
 *    Constraints: do not mutate the input arrays.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: every task is "input array -> something".
 *      Ask yourself: is the output (a) an array of the SAME length (map),
 *      (b) a SHORTER array of the same items (filter), or (c) ONE value
 *      (a number, object, string...) built from all items (reduce)?
 *      Ask the interviewer: can the array be empty? can prices be strings?
 *      Should the result be rounded?
 *    - Identifying the expected output: T1/T3 -> string[], T2/T4 -> number,
 *      T5 -> plain object.
 *    - Thinking about a solution: write a plain for-loop first (always works,
 *      easy to reason about). Then translate each loop into the matching
 *      array method. Interviewers usually want to see BOTH: that you know
 *      the fundamentals and that you write idiomatic modern JS.
 *    - Edge cases to consider: empty array (reduce WITHOUT an initial value
 *      throws!), average of zero items (divide by zero -> NaN), missing
 *      fields, floating point totals (0.1 + 0.2).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain loops)
// ==========================================================================
/*
 * Logic: one loop per task. Create an empty result (array / 0 / {}),
 * walk through every item, update the result, return it.
 *
 * Code explanation:
 *   - adultNamesLoop: push name when age >= 18.
 *   - cartTotalLoop: running sum of price * qty.
 *   - activeAdultNamesUpperLoop: two conditions in one if, push uppercase.
 *   - avgAgeActiveLoop: keep sum AND count, divide at the end (guard 0).
 *   - totalByCategoryLoop: object as a "bucket" map; create key if missing.
 *
 * Dry run for cartTotalLoop on [{price:2,qty:3},{price:1.5,qty:1}]:
 *   | step | item          | price*qty | total |
 *   |------|---------------|-----------|-------|
 *   | init |  -            |   -       | 0     |
 *   | 1    | {2, 3}        | 6         | 6     |
 *   | 2    | {1.5, 1}      | 1.5       | 7.5   |
 *
 * Time complexity: O(n) for every task — one pass; if the array doubles,
 * the work doubles. Space: O(1) for sums/average, O(n) for array results
 * (worst case every item ends up in the output), O(k) for the category
 * object where k = number of distinct categories.
 */
function adultNamesLoop(users) {
  const result = [];
  for (let i = 0; i < users.length; i++) {
    if (users[i].age >= 18) result.push(users[i].name);
  }
  return result;
}

function cartTotalLoop(cart) {
  let total = 0;
  for (const item of cart) total += item.price * item.qty;
  return total;
}

function activeAdultNamesUpperLoop(users) {
  const result = [];
  for (const u of users) {
    if (u.active && u.age >= 18) result.push(u.name.toUpperCase());
  }
  return result;
}

function avgAgeActiveLoop(users) {
  let sum = 0;
  let count = 0;
  for (const u of users) {
    if (u.active) {
      sum += u.age;
      count++;
    }
  }
  return count === 0 ? 0 : sum / count;
}

function totalByCategoryLoop(cart) {
  const totals = {};
  for (const item of cart) {
    if (!(item.category in totals)) totals[item.category] = 0;
    totals[item.category] += item.price * item.qty;
  }
  return totals;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (idiomatic map / filter / reduce)
// ==========================================================================
/*
 * "Optimized" here means optimized for READABILITY, not speed. The Big O is
 * the same (O(n)). The code says WHAT it does, not HOW it loops:
 *
 *   map(fn)        -> new array, same length, each item transformed.
 *   filter(pred)   -> new array, only items where pred returns truthy.
 *   reduce(fn, init) -> single accumulated value. ALWAYS pass `init`.
 *
 * Chaining: each method returns a new array, so you can chain:
 *     users.filter(isAdult).map(getName)
 * Read it left to right like a pipeline: "keep adults, then take names".
 *
 * Dry run for activeAdultNamesUpper (data in section 7):
 *   filter(active && adult) -> [Asha(25), Meera(30)]
 *   map(name.toUpperCase)   -> ["ASHA", "MEERA"]
 *
 * Why filter BEFORE map? Filter first shrinks the array, so map does less
 * work, and the filter still has access to the full object (age, active).
 * If you map to names first you lose the age field.
 *
 * Time: O(n) per pass. A chain of k methods is k passes = O(k*n), still
 * O(n). Space: each chain step creates an intermediate array -> O(n).
 */
const isAdult = (u) => u.age >= 18;

function adultNames(users) {
  return users.filter(isAdult).map((u) => u.name);
}

function cartTotal(cart) {
  return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function activeAdultNamesUpper(users) {
  return users
    .filter((u) => u.active && isAdult(u))
    .map((u) => u.name.toUpperCase());
}

function avgAgeActive(users) {
  const active = users.filter((u) => u.active);
  if (active.length === 0) return 0;
  return active.reduce((sum, u) => sum + u.age, 0) / active.length;
}

function totalByCategory(cart) {
  return cart.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.price * item.qty;
    return acc; // <- forgetting this return is the #1 reduce bug
  }, {});
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Single reduce instead of filter + map (one pass, no intermediate array).
 *     Pros: one loop, less memory on huge arrays.
 *     Cons: harder to read; reduce doing "filter + map" is often called
 *     "clever code". Use it only if performance really matters.
 */
function activeAdultNamesUpperReduce(users) {
  return users.reduce((acc, u) => {
    if (u.active && u.age >= 18) acc.push(u.name.toUpperCase());
    return acc;
  }, []);
}

/*
 * (b) flatMap as "filter + map in one": return [] to drop, [x] to keep.
 *     Pros: one pass, still declarative. Cons: less familiar to some readers.
 */
function adultNamesFlatMap(users) {
  return users.flatMap((u) => (u.age >= 18 ? [u.name] : []));
}

/*
 * (c) Average in ONE reduce by carrying { sum, count } in the accumulator.
 *     Pros: one pass. Cons: accumulator object is a bit more to read.
 */
function avgAgeActiveSinglePass(users) {
  const { sum, count } = users.reduce(
    (acc, u) => (u.active ? { sum: acc.sum + u.age, count: acc.count + 1 } : acc),
    { sum: 0, count: 0 }
  );
  return count === 0 ? 0 : sum / count;
}

/*
 * (d) forEach with an outer variable. Works, but it is just a loop in
 *     disguise and relies on side effects. Fine, but map/filter/reduce
 *     communicate intent better.
 */
function cartTotalForEach(cart) {
  let total = 0;
  cart.forEach((item) => {
    total += item.price * item.qty;
  });
  return total;
}

/*
 * WHEN NOT TO CHAIN
 *   - Very large arrays (100k+ items) in hot paths: each step allocates a
 *     new array. One loop / one reduce avoids that.
 *   - When you need to STOP EARLY: map/filter/reduce always visit every
 *     item. Use a for...of with break, or find / some / every.
 *       users.some(u => u.age > 60)   // stops at first match
 *   - When the chain becomes 5+ steps with complex callbacks: name the
 *     intermediate results or extract helper functions instead.
 *   - Async work: arr.map(async ...) returns an array of Promises; you
 *     need Promise.all. reduce with async callbacks is a common trap.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Start with the readable chain (filter -> map, or reduce with an initial
 *   value). Then SAY: "This is O(n); if the array were huge I could merge
 *   filter+map into a single reduce/loop to avoid the intermediate array."
 *   That shows you know both readability and performance trade-offs.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What happens with [].reduce((a, b) => a + b)?
 *     -> TypeError: "Reduce of empty array with no initial value". Always
 *        pass an initial value.
 * Q2. What does ["1","2","3"].map(parseInt) return?
 *     -> [1, NaN, NaN]. map passes (value, index, array); parseInt uses the
 *        index as radix. Use .map(Number) or .map(s => parseInt(s, 10)).
 * Q3. How is map different from forEach?
 *     -> map returns a new array; forEach returns undefined (side effects only).
 * Q4. Total cart value comes out as 0.30000000000000004. Why/fix?
 *     -> Floating point. Work in cents (integers) or round at the end:
 *        Math.round(total * 100) / 100.
 * Q5. Implement your own map/filter/reduce. -> see the polyfills topic.
 * Q6. Get the most expensive item. -> reduce((best, x) => x.price > best.price ? x : best)
 *     (guard empty array), or sort a COPY and take [0] (O(n log n), worse).
 * Q7. Do these methods mutate the array? -> No, but the callback can mutate
 *     the objects inside (they are references). Avoid u.age++ inside map.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting `return` in a reduce callback with braces:
 *      arr.reduce((acc, x) => { acc[x] = 1 }, {})  // acc becomes undefined
 * 2. No initial value in reduce -> crashes on empty arrays, and with objects
 *    the first ITEM becomes the accumulator (wrong type).
 * 3. Using map for side effects (and ignoring the returned array). Use forEach.
 * 4. Arrow function returning an object without parentheses:
 *      users.map(u => { name: u.name })   // returns undefined! (block + label)
 *      users.map(u => ({ name: u.name })) // correct
 * 5. Mapping first and filtering after, losing the fields you needed.
 * 6. Mutating inside map: users.map(u => { u.name = 'x'; return u; })
 *    changes the original objects. Return a copy: ({ ...u, name: 'x' }).
 * 7. Dividing by length without guarding 0 -> NaN.
 */

// ==========================================================================
// 7. RUN & TEST   (node 01-map-filter-reduce-practice-problems.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const users = [
  { id: 1, name: 'Asha', age: 25, active: true },
  { id: 2, name: 'Ravi', age: 17, active: true },
  { id: 3, name: 'Ravi', age: 40, active: false },
  { id: 4, name: 'Meera', age: 30, active: true },
  { id: 5, name: 'John', age: 18, active: false },
];
// Note: the second "Ravi" (40) is an adult, the first (17) is not.
const cart = [
  { name: 'Apple', price: 2, qty: 3, category: 'fruit' },
  { name: 'Banana', price: 0.5, qty: 2, category: 'fruit' },
  { name: 'Milk', price: 3, qty: 2, category: 'dairy' },
  { name: 'Headphones', price: 45.5, qty: 1, category: 'electronics' },
];

const expectedAdults = ['Asha', 'Ravi', 'Meera', 'John'];
check('T1 loop', adultNamesLoop(users), expectedAdults);
check('T1 filter+map', adultNames(users), expectedAdults);
check('T1 flatMap', adultNamesFlatMap(users), expectedAdults);

check('T2 loop', cartTotalLoop(cart), 58.5);
check('T2 reduce', cartTotal(cart), 58.5);
check('T2 forEach', cartTotalForEach(cart), 58.5);

check('T3 loop', activeAdultNamesUpperLoop(users), ['ASHA', 'MEERA']);
check('T3 chain', activeAdultNamesUpper(users), ['ASHA', 'MEERA']);
check('T3 single reduce', activeAdultNamesUpperReduce(users), ['ASHA', 'MEERA']);

// active users: 25, 17, 30 -> 72 / 3 = 24
check('T4 loop', avgAgeActiveLoop(users), 24);
check('T4 filter+reduce', avgAgeActive(users), 24);
check('T4 single pass', avgAgeActiveSinglePass(users), 24);

const expectedCat = { fruit: 7, dairy: 6, electronics: 45.5 };
check('T5 loop', totalByCategoryLoop(cart), expectedCat);
check('T5 reduce', totalByCategory(cart), expectedCat);

// Edge cases: empty input
check('empty: adults', adultNames([]), []);
check('empty: total', cartTotal([]), 0);
check('empty: avg (no divide by zero)', avgAgeActive([]), 0);
check('empty: avg single pass', avgAgeActiveSinglePass([]), 0);
check('empty: by category', totalByCategory([]), {});

// Inputs are not mutated
check('input not mutated', users.length === 5 && users[0].name === 'Asha', true);

// Demonstrate the parseInt trap from follow-up Q2
check('map(parseInt) trap', ['1', '2', '3'].map(parseInt), [1, null, null]); // NaN stringifies to null
check('map(Number) fix', ['1', '2', '3'].map(Number), [1, 2, 3]);
