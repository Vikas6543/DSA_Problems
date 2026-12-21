/**
 * ==========================================================================
 * Searching & Sorting | Q10: Array.prototype.sort Pitfalls & Custom Comparators
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Classic "predict the output" + "fix it" question:
 *      a) What does [10, 1, 2, 25, 100].sort() return? Why? Fix it.
 *      b) Why did `const sorted = arr.sort()` also change `arr`? Fix it.
 *      c) Sort an array of user objects by age, then by name, without
 *         losing the original order of equal elements (stability).
 *      d) Sort strings with accents / case correctly.
 *
 *    Examples:
 *      [10, 1, 2].sort()               -> [1, 10, 2]     (surprise!)
 *      [10, 1, 2].sort((a, b) => a - b) -> [1, 2, 10]
 *      ['b', 'B', 'a'].sort()          -> ['B', 'a', 'b'] (uppercase first)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: Interviewers test whether you know
 *      the SPEC of sort():
 *        1. With no comparator, elements are converted to STRINGS and
 *           compared by UTF-16 code units (dictionary order). undefined
 *           values go to the end; holes after that.
 *        2. sort() sorts IN PLACE and returns the SAME array reference.
 *        3. Since ES2019 sort is guaranteed STABLE (V8 uses TimSort).
 *        4. A comparator returns: negative -> a first, positive -> b first,
 *           0 -> keep order.
 *        5. ES2023 added toSorted() — returns a NEW array, no mutation.
 *
 *    - Identifying the expected output: a sorted array; and whether the
 *      original changed.
 *
 *    - Thinking about a solution: always pass a comparator for numbers,
 *      copy before sorting when the data is shared (React state!), use
 *      localeCompare for human text, and chain comparisons with `||` for
 *      multi-key sorts.
 *
 *    - Edge cases to consider: negative numbers, NaN, undefined, mixed
 *      types, large numbers (a - b overflow? no — but Infinity - Infinity
 *      is NaN), equal keys (stability), dates, case/accents in strings.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (the naive code everyone writes first)
// ==========================================================================
/*
 * Naive attempts and what goes wrong:
 *
 *  A) numbers.sort()                -> lexicographic: "10" < "2" because
 *                                      '1' (code 49) < '2' (code 50).
 *     Dry run [10, 1, 2]: strings "10", "1", "2"
 *       compare "1" vs "10": "1" is a prefix -> shorter first -> "1","10"
 *       compare "10" vs "2": '1' < '2' -> "10" first
 *       result: [1, 10, 2]
 *
 *  B) const sorted = arr.sort(...)  -> arr is ALSO sorted (same reference).
 *     In React, sorting state in place means setState gets the SAME
 *     reference -> no re-render, and other components see mutated data.
 *
 *  C) Boolean comparator: arr.sort((a, b) => a > b)
 *     returns true/false -> coerced to 1/0, never negative. Some engines
 *     "happen" to work, V8's TimSort does NOT. Must return a number.
 *
 * Time: sort is O(n log n) comparisons; without a comparator each
 * comparison also converts to strings (slower). Space: O(n) for TimSort's
 * merge buffer.
 */
function naiveNumberSort(arr) {
  return arr.sort(); // BUG: string order AND mutates arr
}

function booleanComparatorSort(arr) {
  return [...arr].sort((a, b) => a > b); // BUG: comparator returns boolean
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (correct, production-quality patterns)
// ==========================================================================
/*
 * 1. Numbers ascending: (a, b) => a - b
 *    Why: if a < b, a - b is negative -> a first. Descending: (a, b) => b - a.
 *
 * 2. Don't mutate: [...arr].sort(cmp)  or  arr.slice().sort(cmp)
 *    or (ES2023, Node 20+) arr.toSorted(cmp).
 *
 * 3. Strings for humans: (a, b) => a.localeCompare(b)
 *    Handles case and accents sensibly; for big lists, reuse a
 *    new Intl.Collator(locale, options).compare (much faster).
 *    Use { numeric: true } for natural sort: "file2" < "file10".
 *
 * 4. Multi-key: compare key 1; if equal (0), fall through to key 2 via `||`.
 *      (a, b) => a.age - b.age || a.name.localeCompare(b.name)
 *
 * 5. Dates: (a, b) => a.date - b.date  (Date objects subtract to ms numbers)
 *    ISO strings 'YYYY-MM-DD' can be compared with localeCompare too.
 *
 * Dry run multi-key on [{Bo,30},{Al,25},{Cy,30}]:
 *   compare Bo vs Al: 30 - 25 = 5 (>0) -> Al first
 *   compare Bo vs Cy: 30 - 30 = 0 -> fall through -> "Bo".localeCompare("Cy") < 0 -> Bo first
 *   result: Al(25), Bo(30), Cy(30)
 *
 * Time: O(n log n) comparisons; each comparator call O(1) (or O(k) for
 * strings of length k). Space: O(n) (copy + TimSort buffer).
 *
 * WHY it works: the comparator contract is "negative/zero/positive"; a - b
 * produces exactly that for finite numbers; `||` only moves to the next key
 * when the previous comparison returned 0 (falsy).
 */
const sortNumbersAsc = (arr) => [...arr].sort((a, b) => a - b);
const sortNumbersDesc = (arr) => [...arr].sort((a, b) => b - a);
const sortNumbersToSorted = (arr) => arr.toSorted((a, b) => a - b); // ES2023, does not mutate

function sortUsers(users) {
  return [...users].sort((a, b) => a.age - b.age || a.name.localeCompare(b.name));
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const sortHumanStrings = (arr) => [...arr].sort(collator.compare);

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Generic "sortBy" helper with key selectors and directions — what
 *    lodash's orderBy does. Pros: reusable in UI tables. Cons: more code.
 *
 * B) Schwartzian transform (decorate-sort-undecorate): compute an
 *    expensive key ONCE per element, sort by it, then unwrap.
 *    Use when the key is costly (e.g. parsing dates, lowercasing, regex).
 *    Without it, the key is computed ~2 * n log n times.
 *
 * C) Safe comparator for values that may be NaN/undefined/Infinity:
 *    a - b gives NaN for Infinity - Infinity or NaN inputs, which breaks
 *    the sort's consistency. Use (a > b) - (a < b) or explicit checks.
 *
 * D) Sorting in place on purpose (performance, huge arrays, not shared):
 *    arr.sort(cmp) is fine — just be deliberate about it.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: for numbers `toSorted((a, b) => a - b)`
 * or `[...arr].sort((a, b) => a - b)`; for objects the `||` chain; for user
 * facing text `localeCompare`/`Intl.Collator`. Then explain the default
 * string conversion, in-place mutation and stability — those three facts
 * are the whole question.
 */
function sortBy(arr, ...keys) {
  // keys: [{ key: fn, dir: 'asc' | 'desc' }]
  return [...arr].sort((a, b) => {
    for (const { key, dir = 'asc' } of keys) {
      const va = key(a);
      const vb = key(b);
      const c = va < vb ? -1 : va > vb ? 1 : 0;
      if (c !== 0) return dir === 'asc' ? c : -c;
    }
    return 0;
  });
}

function sortByExpensiveKey(arr, keyFn) {
  return arr
    .map((value, index) => ({ value, key: keyFn(value), index })) // decorate once
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.index - b.index))
    .map((x) => x.value); // undecorate
}

const safeCompare = (a, b) => (a > b) - (a < b); // returns 1, 0 or -1, works for Infinity

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. What does [3, undefined, 1, , 2].sort() give?
 *    -> [1, 2, 3, undefined, <empty>] — undefined goes last, holes after it;
 *       the comparator is never called with undefined.
 *
 * 2. Is Array.prototype.sort stable? -> Yes, guaranteed since ES2019
 *    (V8 7.0 / Chrome 70 / Node 11). Older engines used unstable quicksort
 *    for large arrays.
 *
 * 3. What algorithm does V8 use? -> TimSort: O(n log n) worst, O(n) best on
 *    already-sorted runs.
 *
 * 4. How do you shuffle? Is arr.sort(() => Math.random() - 0.5) OK?
 *    -> No: biased and violates the comparator contract. Use Fisher–Yates.
 *
 * 5. toSorted vs sort vs [...arr].sort?
 *    -> toSorted (ES2023) returns a new array; also toReversed, toSpliced,
 *       with(). Equivalent to copy+sort, but expresses intent and also works
 *       on array-likes via call. Not available in old browsers -> polyfill.
 *
 * 6. Sort an array of strings that contain numbers ("item10", "item2")?
 *    -> localeCompare(b, undefined, { numeric: true }) or Intl.Collator.
 *
 * 7. Typed arrays: new Int32Array([10, 1, 2]).sort() -> [1, 2, 10]
 *    (typed arrays sort NUMERICALLY by default).
 */
function fisherYatesShuffle(input) {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. arr.sort() on numbers -> string order: [1, 10, 2, 25].
 *
 * 2. Comparator returning a boolean: (a, b) => a > b — must return a number.
 *
 * 3. Sorting React state / props in place:
 *      const sorted = items.sort(cmp); setItems(sorted); // same ref, mutated
 *    -> use toSorted or a copy.
 *
 * 4. (a, b) => a.name - b.name for strings -> NaN -> random-ish order.
 *    Use localeCompare.
 *
 * 5. Calling an expensive function inside the comparator (new Date(str),
 *    toLowerCase) -> computed O(n log n) times. Precompute keys.
 *
 * 6. Using sort for a random shuffle.
 *
 * 7. Assuming `a - b` is safe with NaN / Infinity / mixed types.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

console.log('--- default sort is lexicographic ---');
check('[10,1,2,25,100].sort()', [10, 1, 2, 25, 100].sort(), [1, 10, 100, 2, 25]);
check('[-1,-5,3].sort() (strings: "-1" < "-5" < "3")', [-1, -5, 3].sort(), [-1, -5, 3]);
check('sortNumbersAsc', sortNumbersAsc([10, 1, 2, 25, 100]), [1, 2, 10, 25, 100]);
check('sortNumbersDesc', sortNumbersDesc([10, 1, 2, 25, 100]), [100, 25, 10, 2, 1]);
check('negatives', sortNumbersAsc([-1, -5, 3, 0]), [-5, -1, 0, 3]);
check('typed array sorts numerically', Array.from(new Int32Array([10, 1, 2]).sort()), [1, 2, 10]);

console.log('--- mutation ---');
const original = [3, 1, 2];
const result = naiveNumberSort(original);
check('sort() returns the SAME reference', result === original, true);
check('original was mutated', original, [1, 2, 3]);
const data = [3, 1, 2];
const copy = sortNumbersToSorted(data);
check('toSorted returns new sorted array', copy, [1, 2, 3]);
check('toSorted leaves original untouched', data, [3, 1, 2]);

console.log('--- boolean comparator bug ---');
const bigList = [5, 1, 4, 2, 3, 9, 8, 7, 6, 0, 11, 15, 13, 12, 14];
const boolSorted = booleanComparatorSort(bigList);
console.log('(a, b) => a > b gives:', JSON.stringify(boolSorted));
check('boolean comparator does NOT sort correctly in V8', JSON.stringify(boolSorted) === JSON.stringify(sortNumbersAsc(bigList)), false);

console.log('--- undefined & holes ---');
// eslint-disable-next-line no-sparse-arrays
const withHoles = [3, undefined, 1, , 2].sort();
check('undefined last, hole after it', [withHoles.slice(0, 4), 4 in withHoles, withHoles.length], [[1, 2, 3, undefined], false, 5]);

console.log('--- objects, multi-key, stability ---');
const users = [
  { name: 'Bo', age: 30 },
  { name: 'Al', age: 25 },
  { name: 'Cy', age: 30 },
  { name: 'Ann', age: 25 },
];
check('sortUsers age then name', sortUsers(users).map((u) => u.name), ['Al', 'Ann', 'Bo', 'Cy']);
check('stable: sort by age only keeps original order of ties', [...users].sort((a, b) => a.age - b.age).map((u) => u.name), ['Al', 'Ann', 'Bo', 'Cy']);
check(
  'sortBy age desc, name asc',
  sortBy(users, { key: (u) => u.age, dir: 'desc' }, { key: (u) => u.name }).map((u) => u.name),
  ['Bo', 'Cy', 'Al', 'Ann']
);

console.log('--- strings ---');
check("['b','B','a'].sort() uppercase first", ['b', 'B', 'a'].sort(), ['B', 'a', 'b']);
check('localeCompare / collator', sortHumanStrings(['b', 'B', 'a']), ['a', 'b', 'B']);
check('natural sort file2 < file10', sortHumanStrings(['file10', 'file2', 'file1']), ['file1', 'file2', 'file10']);
check('accents: é sorts near e', sortHumanStrings(['f', 'é', 'e']), ['é', 'e', 'f'].sort(collator.compare));
check('string subtraction gives NaN', 'Bo' - 'Al', NaN);

console.log('--- dates, expensive keys, safe compare, shuffle ---');
const dates = ['2024-03-01', '2023-12-25', '2024-01-15'].map((d) => new Date(d));
check('dates by a - b', [...dates].sort((a, b) => a - b).map((d) => d.toISOString().slice(0, 10)), ['2023-12-25', '2024-01-15', '2024-03-01']);
check('sortByExpensiveKey (case-insensitive)', sortByExpensiveKey(['banana', 'Apple', 'cherry'], (s) => s.toLowerCase()), ['Apple', 'banana', 'cherry']);
check('safeCompare with Infinity', [Infinity, 1, -Infinity, Infinity].sort(safeCompare), [-Infinity, 1, Infinity, Infinity]);
const shuffled = fisherYatesShuffle([1, 2, 3, 4, 5]);
check('shuffle keeps the same elements', sortNumbersAsc(shuffled), [1, 2, 3, 4, 5]);
