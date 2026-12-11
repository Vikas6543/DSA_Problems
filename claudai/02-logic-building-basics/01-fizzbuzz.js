/**
 * ==========================================================================
 * Logic Building Basics | Q01: FizzBuzz
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    For every number from 1 to n:
 *      - divisible by 3 and 5 -> "FizzBuzz"
 *      - divisible by 3 only  -> "Fizz"
 *      - divisible by 5 only  -> "Buzz"
 *      - otherwise            -> the number itself (as a string)
 *    Return the results as an array of strings.
 *
 *      n = 5  -> ["1","2","Fizz","4","Buzz"]
 *      n = 15 -> [..., "13","14","FizzBuzz"]
 *      n = 0  -> []
 *
 *    Constraints: 0 <= n <= 10^5.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it tests loops, the modulo operator `%`,
 *      and — most importantly — the ORDER of conditions. Ask: print or
 *      return? numbers as strings or numbers? what if n <= 0?
 *    - Identifying the expected output: an array of length n.
 *    - Thinking about a solution: loop 1..n, check divisibility.
 *      Key insight: "divisible by 3 and 5" means "divisible by 15", and it
 *      MUST be checked first, otherwise 15 would stop at "Fizz".
 *    - Then improve: avoid repeating conditions by BUILDING the string
 *      (append "Fizz", append "Buzz") — scales to new rules easily.
 *    - Edge cases: n = 0, n = 1, negative n, n not an integer.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (if / else-if chain)
// ==========================================================================
/*
 * Logic: for each i, test the combined rule first, then the single rules.
 *
 * Code explanation:
 *   - `i % 15 === 0` -> divisible by both 3 and 5 (15 = 3 * 5, and 3, 5 are
 *     co-prime).
 *   - else-if chain guarantees exactly one branch runs.
 *   - String(i) converts the number for the default case.
 *
 * Dry run n = 6:
 *   | i | i%15 | i%3 | i%5 | output |
 *   |---|------|-----|-----|--------|
 *   | 1 | 1    | 1   | 1   | "1"    |
 *   | 2 | 2    | 2   | 2   | "2"    |
 *   | 3 | 3    | 0   | 3   | "Fizz" |
 *   | 4 | 4    | 1   | 4   | "4"    |
 *   | 5 | 5    | 2   | 0   | "Buzz" |
 *   | 6 | 6    | 0   | 1   | "Fizz" |
 *
 * Time: O(n) — one pass; if n doubles, the work doubles.
 * Space: O(n) — the output array (O(1) extra besides the output).
 */
function fizzBuzzBrute(n) {
  const result = [];
  for (let i = 1; i <= n; i++) {
    if (i % 15 === 0) result.push('FizzBuzz');
    else if (i % 3 === 0) result.push('Fizz');
    else if (i % 5 === 0) result.push('Buzz');
    else result.push(String(i));
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (string building, rule-driven)
// ==========================================================================
/*
 * Why approach 1 can be improved: it's already O(n) (can't beat that — we
 * must output n items), but it doesn't SCALE. Add "7 -> Jazz" and you need
 * combinations 3&5&7, 3&7, 5&7... (2^k branches for k rules).
 *
 * Optimized logic: keep the rules in an ordered list. For each number,
 * build a string by appending the word of every rule that divides it.
 * If the string is empty, use the number.
 *
 * Dry run n = 15 (only i = 15 shown):
 *   | rule   | 15 % d | str          |
 *   |--------|--------|--------------|
 *   | 3 Fizz | 0      | "Fizz"       |
 *   | 5 Buzz | 0      | "FizzBuzz"   |
 *   -> "FizzBuzz" (no special "15" check needed)
 *
 * Time: O(n * k) where k = number of rules (k = 2 here -> O(n)).
 * Space: O(n) for the output.
 * WHY it works: combined words appear naturally from concatenation, and
 * adding a rule is one line of data, not new branches (Open/Closed principle).
 */
function fizzBuzzOptimized(n, rules = [[3, 'Fizz'], [5, 'Buzz']]) {
  const result = [];
  for (let i = 1; i <= n; i++) {
    let str = '';
    for (const [divisor, word] of rules) {
      if (i % divisor === 0) str += word;
    }
    result.push(str || String(i));
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Array.from + map (functional style).
 *     Pros: concise, no mutation. Cons: slightly harder for beginners.
 */
function fizzBuzzFunctional(n) {
  return Array.from({ length: Math.max(0, n) }, (_, idx) => {
    const i = idx + 1;
    return (i % 3 === 0 ? 'Fizz' : '') + (i % 5 === 0 ? 'Buzz' : '') || String(i);
  });
}

/*
 * (b) Counters instead of modulo (no % operator at all).
 *     Keep two countdowns; when one reaches 0, emit the word and reset.
 *     Pros: shows creativity; % can be "expensive" on some hardware.
 *     Cons: more state to track; overkill in JS.
 */
function fizzBuzzCounters(n) {
  const result = [];
  let fizz = 0;
  let buzz = 0;
  for (let i = 1; i <= n; i++) {
    fizz++;
    buzz++;
    let str = '';
    if (fizz === 3) {
      str += 'Fizz';
      fizz = 0;
    }
    if (buzz === 5) {
      str += 'Buzz';
      buzz = 0;
    }
    result.push(str || String(i));
  }
  return result;
}

/*
 * (c) switch(true) — sometimes seen, works but less idiomatic.
 */
function fizzBuzzSwitch(n) {
  const result = [];
  for (let i = 1; i <= n; i++) {
    switch (true) {
      case i % 15 === 0:
        result.push('FizzBuzz');
        break;
      case i % 3 === 0:
        result.push('Fizz');
        break;
      case i % 5 === 0:
        result.push('Buzz');
        break;
      default:
        result.push(String(i));
    }
  }
  return result;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Write the brute force first (2 minutes, explain why 15 is checked
 *   first). Then, unprompted, say "if rules grow, I'd make it data-driven"
 *   and show fizzBuzzOptimized. That shows you think about maintainability.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1: Add a new rule: multiples of 7 -> "Jazz".
 *     fizzBuzzOptimized(n, [[3,'Fizz'],[5,'Buzz'],[7,'Jazz']]) -> 105 = "FizzBuzzJazz".
 * Q2: Print instead of return?  Loop and console.log each item; returning is
 *     better for testing.
 * Q3: What if n is huge (10^9)?  Don't build an array — stream/print or use a
 *     generator (below) so memory stays O(1).
 * Q4: Do it without %?  Counters (approach 3b).
 * Q5: Count how many "Fizz" (only) appear up to n?  Math: multiples of 3 minus
 *     multiples of 15 -> Math.floor(n/3) - Math.floor(n/15). O(1).
 */
function* fizzBuzzGenerator(n) {
  for (let i = 1; i <= n; i++) {
    yield (i % 3 === 0 ? 'Fizz' : '') + (i % 5 === 0 ? 'Buzz' : '') || String(i);
  }
}

function countFizzOnly(n) {
  return Math.floor(n / 3) - Math.floor(n / 15);
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Checking % 3 before % 15 -> 15 becomes "Fizz".
 *      if (i % 3 === 0) ... else if (i % 15 === 0) ...   // never reached
 * 2. Starting the loop at 0 -> 0 % 3 === 0 -> extra "FizzBuzz" at the start.
 * 3. Using `i < n` instead of `i <= n` -> missing the last number.
 * 4. Pushing numbers and strings mixed when strings were asked for.
 * 5. Using separate `if`s (no else) in the brute version -> "Fizz" AND
 *    "FizzBuzz" pushed for 15.
 */
function fizzBuzzWrongOrder(n) {
  const result = [];
  for (let i = 1; i <= n; i++) {
    if (i % 3 === 0) result.push('Fizz');
    else if (i % 5 === 0) result.push('Buzz');
    else if (i % 15 === 0) result.push('FizzBuzz'); // unreachable
    else result.push(String(i));
  }
  return result;
}

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | got: ${JSON.stringify(actual)}`);
}

const expected15 = ['1', '2', 'Fizz', '4', 'Buzz', 'Fizz', '7', '8', 'Fizz', 'Buzz', '11', 'Fizz', '13', '14', 'FizzBuzz'];
const approaches = { fizzBuzzBrute, fizzBuzzOptimized, fizzBuzzFunctional, fizzBuzzCounters, fizzBuzzSwitch };

for (const [name, fn] of Object.entries(approaches)) {
  check(`${name}(15)`, fn(15), expected15);
  check(`${name}(5)`, fn(5), ['1', '2', 'Fizz', '4', 'Buzz']);
  check(`${name}(1)`, fn(1), ['1']);
  check(`${name}(0)`, fn(0), []);
  check(`${name}(-3)`, fn(-3), []);
}

check('Jazz rule: 105', fizzBuzzOptimized(105, [[3, 'Fizz'], [5, 'Buzz'], [7, 'Jazz']])[104], 'FizzBuzzJazz');
check('Jazz rule: 21', fizzBuzzOptimized(21, [[3, 'Fizz'], [5, 'Buzz'], [7, 'Jazz']])[20], 'FizzJazz');
check('generator', [...fizzBuzzGenerator(15)], expected15);
check('countFizzOnly(15)', countFizzOnly(15), fizzBuzzBrute(15).filter((s) => s === 'Fizz').length);
check('countFizzOnly(100)', countFizzOnly(100), fizzBuzzBrute(100).filter((s) => s === 'Fizz').length);
check('wrong order makes 15 "Fizz"', fizzBuzzWrongOrder(15)[14], 'Fizz');

console.log('\nfizzBuzzBrute(15) printed:', fizzBuzzBrute(15).join(' '));
