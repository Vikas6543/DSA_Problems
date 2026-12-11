/**
 * ==========================================================================
 * Objects & Array Methods | Q04: Sort Array of Objects by Multiple Keys
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Sort a list of employees by:
 *      1) department  ascending (A -> Z, case-insensitive)
 *      2) salary      descending (highest first)
 *      3) name        ascending (tie-breaker)
 *    Then write a reusable sortBy(arr, [{ key, order }]) helper.
 *
 *    Example:
 *      [ {name:"Zoe", dept:"eng", salary:100},
 *        {name:"Amy", dept:"Eng", salary:120},
 *        {name:"Bob", dept:"hr",  salary:90 },
 *        {name:"Al",  dept:"eng", salary:100} ]
 *      -> Amy(Eng,120), Al(eng,100), Zoe(eng,100), Bob(hr,90)
 *
 *    Constraints: do not mutate the input (return a new array).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: sorting by several keys means "compare by
 *      key 1; ONLY if equal, compare by key 2; only if still equal, key 3".
 *      Ask: case-sensitive? locale (accents like "Émile")? should the
 *      original array stay unchanged? how to treat null/undefined values?
 *    - Identifying the expected output: a new array, same items, new order.
 *    - Thinking about a solution: Array.prototype.sort takes a COMPARATOR
 *      (a, b) => number:
 *          negative -> a comes first
 *          positive -> b comes first
 *          0        -> keep their relative order (sort is STABLE since ES2019)
 *      Numbers: a - b (asc), b - a (desc). Strings: a.localeCompare(b).
 *      Chain comparisons with `||`: the first non-zero result wins.
 *    - Edge cases to consider: equal objects, missing keys, mixed case,
 *      numbers stored as strings ("10" < "9" as strings!), empty array,
 *      sort() mutating the original.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (multiple stable sorts, least significant first)
// ==========================================================================
/*
 * Logic: because sort is stable, you can sort by the LAST key first, then
 * the middle key, then the FIRST key. Each later sort keeps the order the
 * earlier sort created among equal items.
 *
 * Dry run (keys: name asc, then salary desc, then dept asc):
 *   start:            Zoe(eng,100) Amy(Eng,120) Bob(hr,90) Al(eng,100)
 *   sort by name:     Al Amy Bob Zoe
 *   sort salary desc: Amy(120) Al(100) Zoe(100) Bob(90)   <- Al before Zoe kept
 *   sort dept asc:    Amy(Eng) Al(eng) Zoe(eng) Bob(hr)   <- order inside "eng" kept
 *
 * Time: O(k * n log n) — k full sorts. Space: O(n) for the copy.
 * Limitation: 3 sorts instead of 1, and it silently relies on stability.
 */
function sortEmployeesBrute(list) {
  return [...list]
    .sort((a, b) => a.name.localeCompare(b.name))
    .sort((a, b) => b.salary - a.salary)
    .sort((a, b) => a.dept.localeCompare(b.dept, undefined, { sensitivity: 'base' }));
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (one comparator chained with ||)
// ==========================================================================
/*
 * Logic: one sort, one comparator. Compute each key's comparison; `||`
 * returns the first non-zero (truthy) number, so later keys only matter
 * when earlier ones tie.
 *
 * Code explanation:
 *   deptCmp   = localeCompare with sensitivity "base" -> "eng" equals "Eng"
 *   salaryCmp = b.salary - a.salary                    -> descending
 *   nameCmp   = a.name.localeCompare(b.name)           -> ascending
 *
 * Dry run comparing Al(eng,100) vs Zoe(eng,100):
 *   deptCmp = 0 -> try salary
 *   salaryCmp = 0 -> try name
 *   nameCmp = "Al" vs "Zoe" -> negative -> Al first
 *
 * Time: O(n log n) comparisons, each O(1) for numbers (strings O(len)).
 * If n doubles, work grows a little more than double.
 * Space: O(n) for the copy ([...list]); the sort itself is in place.
 */
function sortEmployees(list) {
  return [...list].sort(
    (a, b) =>
      a.dept.localeCompare(b.dept, undefined, { sensitivity: 'base' }) ||
      b.salary - a.salary ||
      a.name.localeCompare(b.name)
  );
}

/*
 * Generic, reusable version:
 *   sortBy(arr, [{ key: "dept", order: "asc" }, { key: "salary", order: "desc" }])
 * - key can be a string or a function (item) => value
 * - handles numbers, strings (localeCompare), Dates, and null/undefined
 *   (always placed last regardless of order).
 */
function compareValues(x, y) {
  if (x === y) return 0;
  if (x == null) return 1; // nulls last
  if (y == null) return -1;
  if (typeof x === 'string' && typeof y === 'string') {
    return x.localeCompare(y, undefined, { sensitivity: 'base', numeric: true });
  }
  if (x instanceof Date && y instanceof Date) return x - y;
  return x < y ? -1 : x > y ? 1 : 0;
}

function sortBy(arr, criteria) {
  const rules = criteria.map((c) => ({
    get: typeof c.key === 'function' ? c.key : (item) => item[c.key],
    dir: c.order === 'desc' ? -1 : 1,
  }));
  return [...arr].sort((a, b) => {
    for (const { get, dir } of rules) {
      const va = get(a);
      const vb = get(b);
      // keep null/undefined last even for desc
      if (va == null || vb == null) {
        const r = compareValues(va, vb);
        if (r !== 0) return r;
        continue;
      }
      const r = compareValues(va, vb) * dir;
      if (r !== 0) return r;
    }
    return 0;
  });
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) toSorted (ES2023, Node 20+): non-mutating sort built in.
 *       list.toSorted(cmp)   // no need for [...list]
 *     Pros: clear intent. Cons: older browsers need a polyfill.
 */
function sortEmployeesToSorted(list) {
  if (typeof list.toSorted !== 'function') return sortEmployees(list);
  return list.toSorted(
    (a, b) => a.dept.localeCompare(b.dept, undefined, { sensitivity: 'base' }) || b.salary - a.salary || a.name.localeCompare(b.name)
  );
}

/*
 * (b) Intl.Collator — faster than localeCompare for big lists because the
 *     locale rules are set up once, not on every comparison.
 */
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
function sortNamesCollator(names) {
  return [...names].sort(collator.compare);
}

/*
 * (c) "Schwartzian transform" / decorate-sort-undecorate: precompute
 *     expensive keys once (e.g. key = item.name.toLowerCase().trim()).
 *     Pros: key computed n times instead of ~2 n log n. Cons: more code.
 */
function sortByComputedKey(arr, keyFn) {
  return arr
    .map((item, i) => ({ item, key: keyFn(item), i }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.i - b.i))
    .map((d) => d.item);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2: a single comparator with `||` chaining, on a copy. Say out
 *   loud: "sort mutates, so I copy (or use toSorted); sort is stable since
 *   ES2019; I use localeCompare for strings and a - b for numbers."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. What does [10, 9, 1].sort() return? -> [1, 10, 9]. Default sort
 *     converts to strings and compares UTF-16 code units.
 * Q2. Is Array.prototype.sort stable? -> Yes, guaranteed since ES2019
 *     (V8 uses TimSort). Equal items keep their original order.
 * Q3. Why localeCompare instead of < for strings? -> < compares code units:
 *     "Z" < "a" is true and "é" sorts after "z". localeCompare follows
 *     language rules; option numeric:true makes "file2" < "file10".
 * Q4. Comparator returns true/false instead of a number? -> Broken: false
 *     becomes 0, true becomes 1; never negative -> inconsistent order.
 * Q5. Sort with a custom order (e.g. priority high > medium > low)?
 *     -> rank = { high: 0, medium: 1, low: 2 }; (a, b) => rank[a.p] - rank[b.p].
 * Q6. Complexity of sort? -> O(n log n) time, O(n) extra space for TimSort.
 * Q7. Sort by date strings? -> new Date(a) - new Date(b), or compare ISO
 *     strings directly (ISO format sorts correctly as text).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mutating props/state: users.sort(...) in React changes the original
 *    array -> bugs. Copy first or use toSorted.
 * 2. Returning a boolean: arr.sort((a, b) => a.age > b.age)  // wrong
 * 3. Subtracting strings: (a, b) => a.name - b.name -> NaN -> random order.
 * 4. Using a - b with numbers stored as strings that may be "" or null.
 * 5. Writing nested if/else for multi-key compare instead of `||` chaining,
 *    and forgetting to return 0 at the end.
 * 6. Forgetting case: "apple" vs "Banana" with < puts "Banana" first.
 */

// ==========================================================================
// 7. RUN & TEST   (node 04-sort-array-of-objects-by-multiple-keys.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const employees = [
  { name: 'Zoe', dept: 'eng', salary: 100 },
  { name: 'Amy', dept: 'Eng', salary: 120 },
  { name: 'Bob', dept: 'hr', salary: 90 },
  { name: 'Al', dept: 'eng', salary: 100 },
];
const names = (arr) => arr.map((e) => e.name);
const expectedOrder = ['Amy', 'Al', 'Zoe', 'Bob'];

check('brute (stable multi-pass)', names(sortEmployeesBrute(employees)), expectedOrder);
check('single comparator', names(sortEmployees(employees)), expectedOrder);
check('toSorted', names(sortEmployeesToSorted(employees)), expectedOrder);
check(
  'generic sortBy',
  names(sortBy(employees, [{ key: 'dept' }, { key: 'salary', order: 'desc' }, { key: 'name' }])),
  expectedOrder
);
check('input not mutated', names(employees), ['Zoe', 'Amy', 'Bob', 'Al']);

check('empty array', sortEmployees([]), []);
check('default sort trap', [10, 9, 1].sort(), [1, 10, 9]);
check('numeric sort', [10, 9, 1].sort((a, b) => a - b), [1, 9, 10]);
check('numeric strings with collator', sortNamesCollator(['file10', 'file2', 'File1']), ['File1', 'file2', 'file10']);

const withNulls = [{ v: 3 }, { v: null }, { v: 1 }, {}];
check('nulls last (asc)', sortBy(withNulls, [{ key: 'v' }]).map((x) => x.v ?? null), [1, 3, null, null]);
check('nulls last (desc)', sortBy(withNulls, [{ key: 'v', order: 'desc' }]).map((x) => x.v ?? null), [3, 1, null, null]);

const rank = { high: 0, medium: 1, low: 2 };
const tasks = [{ p: 'low' }, { p: 'high' }, { p: 'medium' }];
check('custom order via rank', sortBy(tasks, [{ key: (t) => rank[t.p] }]).map((t) => t.p), ['high', 'medium', 'low']);

const dates = [{ d: new Date('2024-03-01') }, { d: new Date('2023-12-25') }];
check('dates', sortBy(dates, [{ key: 'd' }]).map((x) => x.d.toISOString().slice(0, 10)), ['2023-12-25', '2024-03-01']);

check('schwartzian transform', sortByComputedKey(['  b', 'A', 'c '], (s) => s.trim().toLowerCase()), ['A', '  b', 'c ']);

// Stability demo: equal keys keep original order
const stable = [{ k: 1, id: 'a' }, { k: 0, id: 'b' }, { k: 1, id: 'c' }, { k: 0, id: 'd' }];
check('stability', [...stable].sort((a, b) => a.k - b.k).map((x) => x.id), ['b', 'd', 'a', 'c']);
