/**
 * ==========================================================================
 * Objects & Array Methods | Q10: pick and omit
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement two helpers (like lodash / TypeScript's Pick & Omit):
 *      pick(obj, keys) -> new object with ONLY the listed keys
 *      omit(obj, keys) -> new object with every key EXCEPT the listed ones
 *
 *    Examples:
 *      const user = { id: 1, name: "Asha", password: "x", role: "admin" };
 *      pick(user, ["id", "name"])        -> { id: 1, name: "Asha" }
 *      omit(user, ["password"])          -> { id: 1, name: "Asha", role: "admin" }
 *      pick(user, ["id", "missing"])     -> { id: 1 }   (missing keys skipped)
 *
 *    Bonus: pickBy / omitBy with a predicate: pickBy(obj, v => v != null).
 *    Constraints: do not mutate the input.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: build a new object and copy only some
 *      keys. Ask: should missing keys appear as undefined or be skipped?
 *      Include inherited keys? Symbols? Nested paths ("a.b")?
 *    - Identifying the expected output: a new shallow object.
 *    - Thinking about a solution: pick -> loop the KEYS LIST. omit -> loop
 *      the OBJECT'S keys and skip the listed ones. For omit, turn the list
 *      into a Set so each "should I skip?" check is O(1).
 *    - Edge cases to consider: missing keys, keys whose value is undefined
 *      (present but undefined), null/undefined obj, empty keys list,
 *      inherited properties, symbol keys, numeric keys.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * pickBrute: for each key in the list, if obj has it (own property), copy.
 * omitBrute: for each own key of obj, check `keys.includes(key)` -> skip.
 *
 * Dry run omitBrute(user, ["password"]):
 *   | key      | includes? | result                         |
 *   |----------|-----------|--------------------------------|
 *   | id       | no        | {id:1}                         |
 *   | name     | no        | {id:1,name:"Asha"}             |
 *   | password | yes       | (skip)                         |
 *   | role     | no        | {id:1,name:"Asha",role:"admin"}|
 *
 * Time: pick O(k); omit O(n * k) because includes() scans the list for each
 * of the n object keys. Space: O(result size).
 */
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function pickBrute(obj, keys) {
  const result = {};
  for (const key of keys) {
    if (hasOwn(obj, key)) result[key] = obj[key];
  }
  return result;
}

function omitBrute(obj, keys) {
  const result = {};
  for (const key of Object.keys(obj)) {
    if (!keys.includes(key)) result[key] = obj[key];
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED
// ==========================================================================
/*
 * omit: convert the list to a Set -> O(1) membership -> O(n + k) total.
 * Both: guard null input, use Reflect.ownKeys to include symbol keys,
 * accept keys as an array OR as rest arguments (pick(obj, "a", "b")).
 * Keys are normalised to strings (except symbols) because object keys are
 * strings: pick(obj, [1]) should find obj["1"].
 *
 * Dry run omit(user, ["password"]): skip = Set{"password"}; walk 4 own keys,
 * each check is O(1).
 *
 * Time: pick O(k), omit O(n + k). Space: O(k) for the Set + result.
 * WHY better: Set lookup is a hash lookup instead of a linear scan.
 */
const normKeys = (keys) => keys.flat().map((k) => (typeof k === 'symbol' ? k : String(k)));

function pick(obj, ...keys) {
  if (obj == null) return {};
  const result = {};
  for (const key of normKeys(keys)) {
    if (hasOwn(obj, key)) result[key] = obj[key];
  }
  return result;
}

function omit(obj, ...keys) {
  if (obj == null) return {};
  const skip = new Set(normKeys(keys));
  const result = {};
  for (const key of Reflect.ownKeys(obj)) {
    if (!skip.has(key) && Object.prototype.propertyIsEnumerable.call(obj, key)) {
      result[key] = obj[key];
    }
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Object.fromEntries + filter — short, functional.
 *     Pros: one-liners, readable. Cons: creates intermediate arrays; for
 *     pick it walks ALL object keys (O(n)) instead of just the k wanted keys.
 */
const pickEntries = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => keys.includes(k)));
const omitEntries = (obj, keys) => {
  const skip = new Set(keys);
  return Object.fromEntries(Object.entries(obj).filter(([k]) => !skip.has(k)));
};

/*
 * (b) Destructuring + rest (best for a FIXED key known at write time).
 *       const { password, ...safeUser } = user;
 *     Pros: native, very common in React (strip props before spreading).
 *     Cons: keys can't be dynamic lists (well, one computed key works:
 *     const { [key]: _, ...rest } = obj).
 */
function omitOneByDestructuring(obj, key) {
  const { [key]: _removed, ...rest } = obj;
  return rest;
}

/*
 * (c) pickBy / omitBy — choose keys by a predicate on (value, key).
 */
function pickBy(obj, predicate) {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    if (predicate(value, key)) result[key] = value;
  }
  return result;
}
const omitBy = (obj, predicate) => pickBy(obj, (v, k) => !predicate(v, k));

/*
 * (d) reduce version of pick.
 */
const pickReduce = (obj, keys) =>
  keys.reduce((acc, key) => {
    if (key in obj) acc[key] = obj[key];
    return acc;
  }, {});

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write `pick` with a loop over the requested keys and `omit` with a Set.
 *   Mention destructuring-rest for the one-key case and TypeScript's
 *   Pick<T, K> / Omit<T, K> utility types (types only, no runtime effect).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why `hasOwnProperty` and not `key in obj`? -> `in` also finds
 *     inherited keys: "toString" in {} is true.
 * Q2. Are the results deep copies? -> No, shallow: nested objects are shared.
 * Q3. Support nested paths pick(obj, ["a.b"])? -> use get/set by path (Q07/Q08).
 * Q4. TypeScript signature? -> function pick<T, K extends keyof T>(obj: T,
 *     keys: K[]): Pick<T, K>.
 * Q5. Remove all null/undefined values? -> omitBy(obj, v => v == null).
 * Q6. React use case? -> const { isOpen, onClose, ...domProps } = props; then
 *     <div {...domProps}> to avoid unknown-prop warnings.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `if (obj[key])` to decide presence -> drops 0, "", false, null.
 * 2. Adding missing keys as undefined: pick(user, ["x"]) -> { x: undefined }
 *    (different from lodash; JSON hides it but Object.keys shows it).
 * 3. Using `delete` on the ORIGINAL object to implement omit -> mutation,
 *    and `delete` can de-optimise objects in V8.
 * 4. keys.includes inside a loop on big objects -> O(n*k).
 * 5. Using `for...in` without own check -> picks inherited properties.
 */

// ==========================================================================
// 7. RUN & TEST   (node 10-pick-and-omit.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const user = { id: 1, name: 'Asha', password: 'x', role: 'admin' };

check('pickBrute', pickBrute(user, ['id', 'name']), { id: 1, name: 'Asha' });
check('omitBrute', omitBrute(user, ['password']), { id: 1, name: 'Asha', role: 'admin' });
check('pick', pick(user, ['id', 'name']), { id: 1, name: 'Asha' });
check('pick rest args', pick(user, 'id', 'role'), { id: 1, role: 'admin' });
check('omit', omit(user, ['password']), { id: 1, name: 'Asha', role: 'admin' });
check('omit multiple', omit(user, 'password', 'role'), { id: 1, name: 'Asha' });
check('pick missing key skipped', Object.keys(pick(user, ['id', 'missing'])), ['id']);
check('pick inherited key ignored', Object.keys(pick(user, ['toString'])), []);
check('pick keeps falsy values', pick({ a: 0, b: '', c: null }, ['a', 'b', 'c']), { a: 0, b: '', c: null });
check('pick numeric key', pick({ 1: 'one' }, [1]), { 1: 'one' });
check('null input', [pick(null, ['a']), omit(undefined, ['a'])], [{}, {}]);
check('input not mutated', Object.keys(user), ['id', 'name', 'password', 'role']);

const sym = Symbol('meta');
const withSym = { a: 1, [sym]: 'm' };
check('omit keeps symbol keys', omit(withSym, 'a')[sym], 'm');
check('pick symbol key', pick(withSym, [sym])[sym], 'm');

check('pickEntries', pickEntries(user, ['id']), { id: 1 });
check('omitEntries', omitEntries(user, ['password', 'role']), { id: 1, name: 'Asha' });
check('destructuring omit', omitOneByDestructuring(user, 'password'), { id: 1, name: 'Asha', role: 'admin' });
check('pickReduce', pickReduce(user, ['name', 'nope']), { name: 'Asha' });

const messy = { a: 1, b: null, c: undefined, d: 0, e: '' };
check('omitBy nullish', omitBy(messy, (v) => v == null), { a: 1, d: 0, e: '' });
check('pickBy numbers', pickBy(messy, (v) => typeof v === 'number'), { a: 1, d: 0 });
