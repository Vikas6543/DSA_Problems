/**
 * ==========================================================================
 * Objects & Array Methods | Q03: Group By Property
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement groupBy(arr, keyOrFn). It returns an object where each key
 *    is a group, and each value is the ARRAY of items in that group.
 *    keyOrFn can be:
 *      - a string  -> property name, e.g. "city"
 *      - a function -> computes the key, e.g. (n) => (n % 2 ? "odd" : "even")
 *
 *    Examples:
 *      groupBy([{n:"A",city:"Pune"},{n:"B",city:"Delhi"},{n:"C",city:"Pune"}], "city")
 *        -> { Pune: [{n:"A",...},{n:"C",...}], Delhi: [{n:"B",...}] }
 *      groupBy([1,2,3,4,5], n => n % 2 ? "odd" : "even")
 *        -> { odd: [1,3,5], even: [2,4] }
 *      groupBy(["one","two","three"], "length")   // works on strings too
 *        -> { 3: ["one","two"], 5: ["three"] }
 *
 *    Constraints: keep the original order of items inside each group.
 *    Do not mutate the input.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is "count occurrences" but instead
 *      of a number per key we keep a LIST per key. Ask: string key only or
 *      function too? Object or Map output? Nested paths like "address.city"?
 *    - Identifying the expected output: Record<string, T[]>.
 *    - Thinking about a solution: naive = find unique keys, then filter the
 *      array once per key (O(n*k)). Better = one pass, push into a bucket.
 *      Normalise keyOrFn into a function first so the main loop is simple.
 *    - Edge cases to consider: empty array, items missing the property
 *      (key "undefined"), keys like "__proto__"/"constructor", numeric keys
 *      (become strings), function returning objects (use Map then).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (unique keys + filter per key)
// ==========================================================================
/*
 * Logic:
 *   1. Compute the key of every item.
 *   2. Collect unique keys (Set).
 *   3. For each unique key, filter the whole array for items with that key.
 *
 * Dry run on [1,2,3,4] with odd/even:
 *   keys        -> ["odd","even","odd","even"]
 *   unique keys -> ["odd","even"]
 *   "odd"  -> filter -> [1,3]
 *   "even" -> filter -> [2,4]
 *
 * Time: O(n * k) — for each of k unique keys we scan n items. If every
 * item has its own key (k = n) this becomes O(n^2).
 * Space: O(n) for the keys array + the result.
 */
function toKeyFn(keyOrFn) {
  return typeof keyOrFn === 'function' ? keyOrFn : (item) => item[keyOrFn];
}

function groupByBrute(arr, keyOrFn) {
  const getKey = toKeyFn(keyOrFn);
  const keys = arr.map((item) => getKey(item));
  const unique = [...new Set(keys.map(String))];
  const result = {};
  for (const k of unique) {
    result[k] = arr.filter((_, i) => String(keys[i]) === k);
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single pass with reduce)
// ==========================================================================
/*
 * Why improve: we scan the array once per key. Instead, put each item into
 * its bucket the moment we see it — one pass.
 *
 * Logic:
 *   getKey = function form of keyOrFn
 *   for each item (with index):
 *     key = getKey(item, index)
 *     if no bucket for key -> create []
 *     push item into bucket
 *
 * We use Object.create(null) so keys like "constructor" or "toString" do
 * not collide with Object.prototype methods.
 *
 * Dry run on [{n:"A",city:"Pune"},{n:"B",city:"Delhi"},{n:"C",city:"Pune"}]:
 *   | item | key   | acc after                          |
 *   |------|-------|------------------------------------|
 *   | A    | Pune  | {Pune:[A]}                         |
 *   | B    | Delhi | {Pune:[A], Delhi:[B]}              |
 *   | C    | Pune  | {Pune:[A,C], Delhi:[B]}            |
 *
 * Time: O(n) — every item is visited once, bucket lookup is O(1) average.
 * Space: O(n) — every item is placed in exactly one bucket.
 * WHY it works: a hash map turns "find my group" from a scan into a lookup.
 */
function groupBy(arr, keyOrFn) {
  const getKey = toKeyFn(keyOrFn);
  return arr.reduce((acc, item, index) => {
    const key = getKey(item, index);
    (acc[key] ||= []).push(item);
    return acc;
  }, Object.create(null));
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Built-in Object.groupBy (ES2024, Node 21+, modern browsers).
 *       Object.groupBy(items, callback) -> null-prototype object
 *       Map.groupBy(items, callback)    -> Map (keys keep their type)
 *     It only takes a CALLBACK (not a property string). Mention it in the
 *     interview, then implement your own because they usually want that.
 *     Note: it is NOT Array.prototype.groupBy (that name was dropped because
 *     it broke old websites).
 */
function groupByNative(arr, keyOrFn) {
  if (typeof Object.groupBy !== 'function') return groupBy(arr, keyOrFn);
  return Object.groupBy(arr, toKeyFn(keyOrFn));
}

/*
 * (b) Map version — use when keys are objects or when 1 and "1" must be
 *     different groups. Pros: real key types, ordered. Cons: not JSON.
 */
function groupByToMap(arr, keyOrFn) {
  const getKey = toKeyFn(keyOrFn);
  const map = new Map();
  for (const item of arr) {
    const key = getKey(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

/*
 * (c) Support nested paths: groupBy(users, "address.city").
 */
function groupByPath(arr, path) {
  const parts = path.split('.');
  return groupBy(arr, (item) => parts.reduce((o, p) => (o == null ? undefined : o[p]), item));
}

/*
 * (d) Group and transform at the same time (e.g. only keep names).
 */
function groupByMapValues(arr, keyFn, valueFn) {
  const out = {};
  for (const item of arr) {
    const key = keyFn(item);
    (out[key] ||= []).push(valueFn(item));
  }
  return out;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   The single-pass reduce/loop (Approach 2) that accepts a string OR a
 *   function. Say "In modern runtimes Object.groupBy exists; it takes a
 *   callback and returns a null-prototype object; Map.groupBy returns a Map."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why does the result's key for 3 show as "3"? -> Object keys are strings.
 *     Use a Map for real number/object keys.
 * Q2. Group by multiple fields (city + role)? -> key = `${u.city}|${u.role}`,
 *     or build nested groups: groupBy each group again.
 * Q3. Count per group? -> Object.fromEntries(Object.entries(g).map(([k,v]) => [k, v.length])).
 * Q4. Why does Object.groupBy return an object with no prototype?
 *     -> So keys like "toString" or "__proto__" are safe and do not collide.
 * Q5. How would you do it in TypeScript? -> function groupBy<T, K extends PropertyKey>
 *     (arr: T[], fn: (x: T) => K): Partial<Record<K, T[]>>.
 * Q6. Is order preserved? -> Inside a group yes (we push in order). Group
 *     ORDER follows insertion, except integer-like keys which objects sort
 *     ascending. A Map preserves insertion order for all keys.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. acc[key].push(item) before creating the array -> TypeError.
 * 2. Forgetting `return acc` in reduce.
 * 3. Using {} as accumulator: groupBy(words, w => w) with word "constructor"
 *    -> acc.constructor is Object (a function), and .push is not a function.
 * 4. Assuming Array.prototype.groupBy exists — it does not.
 * 5. Calling Object.groupBy(arr, "city") with a string -> TypeError; it
 *    needs a callback.
 * 6. Expecting object key ORDER to equal first-seen order when keys are
 *    numbers: { 10: [], 2: [] } is iterated as 2, 10.
 */

// ==========================================================================
// 7. RUN & TEST   (node 03-group-by-property.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const people = [
  { n: 'A', city: 'Pune', address: { city: 'Pune' } },
  { n: 'B', city: 'Delhi', address: { city: 'Delhi' } },
  { n: 'C', city: 'Pune', address: { city: 'Pune' } },
];
const byCity = { Pune: [people[0], people[2]], Delhi: [people[1]] };

check('brute by string key', groupByBrute(people, 'city'), byCity);
check('reduce by string key', { ...groupBy(people, 'city') }, byCity);
check('native/fallback by key', { ...groupByNative(people, 'city') }, byCity);
check('nested path', { ...groupByPath(people, 'address.city') }, byCity);

const oddEven = (n) => (n % 2 ? 'odd' : 'even');
check('brute by fn', groupByBrute([1, 2, 3, 4, 5], oddEven), { odd: [1, 3, 5], even: [2, 4] });
check('reduce by fn', { ...groupBy([1, 2, 3, 4, 5], oddEven) }, { odd: [1, 3, 5], even: [2, 4] });
check('by length (strings)', { ...groupBy(['one', 'two', 'three'], 'length') }, { 3: ['one', 'two'], 5: ['three'] });

check('empty array', { ...groupBy([], 'x') }, {});
check('missing property -> "undefined" group', { ...groupBy([{ a: 1 }, {}], 'a') }, { 1: [{ a: 1 }], undefined: [{}] });
check('"constructor" key is safe', { ...groupBy(['constructor', 'x'], (w) => w) }, { constructor: ['constructor'], x: ['x'] });

const m = groupByToMap([1, '1', 2], (x) => x);
check('Map keeps types', [...m.keys()], [1, '1', 2]);

check('group + transform', groupByMapValues(people, (p) => p.city, (p) => p.n), { Pune: ['A', 'C'], Delhi: ['B'] });

const counts = Object.fromEntries(Object.entries(groupBy(people, 'city')).map(([k, v]) => [k, v.length]));
check('count per group', counts, { Pune: 2, Delhi: 1 });

if (typeof Map.groupBy === 'function') {
  check('Map.groupBy built-in', [...Map.groupBy([1, 2, 3], oddEven).entries()], [['odd', [1, 3]], ['even', [2]]]);
}
