/**
 * ==========================================================================
 * Recursion | Q05: Generate All Valid (Balanced) Parentheses
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given n pairs of parentheses, generate ALL combinations of
 *    well-formed (balanced) parentheses. (LeetCode 22)
 *
 *    Examples:
 *      n = 1 -> ["()"]
 *      n = 2 -> ["(())", "()()"]
 *      n = 3 -> ["((()))", "(()())", "(())()", "()(())", "()()()"]
 *
 *    Constraints: 1 <= n <= 8.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "Only one bracket type?" (yes, '()'),
 *      "Any output order?" (usually yes), "n = 0?" (return [""]).
 *
 *    - Identifying the expected output: array of strings, each length 2n.
 *      The count is the n-th Catalan number: 1, 2, 5, 14, 42, 132 ...
 *
 *    - Thinking about a solution:
 *      Simplest: generate ALL 2^(2n) strings of '(' and ')', keep the valid
 *      ones. Works, but for n = 8 that's 65,536 strings to check.
 *      Better: only build strings that CAN still become valid. Two rules
 *      at every step:
 *        1. You may add '(' if open < n          (still have '(' left)
 *        2. You may add ')' if close < open      (there's an '(' to match)
 *      Following these rules, every leaf is valid — no checking needed.
 *      This is "backtracking with pruning".
 *
 *    - Edge cases to consider: n = 0, n = 1, larger n (output grows like
 *      4^n / n^1.5 — it is the output size that limits you).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (generate all, then filter)
// ==========================================================================
/*
 * Logic:
 *   1. Recursively build every string of length 2n using '(' and ')'.
 *   2. For each complete string, check validity with a balance counter:
 *      +1 for '(', -1 for ')'; never go below 0, and end at 0.
 *
 * Dry run (n = 1): strings of length 2: "((", "()", ")(", "))"
 *   "((" -> balance ends at 2   -> invalid
 *   "()" -> 1, 0                -> VALID
 *   ")(" -> -1 at first step    -> invalid
 *   "))" -> -1                  -> invalid
 *
 * Time: O(2^(2n) * n) — 4^n strings, each checked in O(n).
 * Space: O(n) recursion depth (+ output).
 */
function isValid(s) {
  let balance = 0;
  for (const ch of s) {
    balance += ch === '(' ? 1 : -1;
    if (balance < 0) return false; // a ')' with nothing to close
  }
  return balance === 0;
}

function generateParenthesisBrute(n) {
  const result = [];
  function build(current) {
    if (current.length === 2 * n) {
      if (isValid(current)) result.push(current);
      return;
    }
    build(current + '(');
    build(current + ')');
  }
  build('');
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (backtracking with open / close counts)
// ==========================================================================
/*
 * Why improve: most of the 4^n strings are invalid early (e.g. start with
 * ')'), yet brute force keeps extending them. We should cut those branches
 * immediately — PRUNING.
 *
 * Logic: backtrack(current, open, close)
 *   - Base: current.length === 2n -> it's valid by construction, save it.
 *   - If open < n      -> try adding '('.
 *   - If close < open  -> try adding ')'.
 *
 * Code explanation: strings are immutable in JS, so `current + '('` creates
 * a new string for the child call and nothing needs undoing. (With an
 * array of chars, you would push/pop.)
 *
 * Dry run n = 2   (o = open, c = close)
 *   ""      o0 c0 -> only '(' allowed (close < open fails)
 *   "("     o1 c0 -> '(' ok, ')' ok
 *     "(("  o2 c0 -> only ')'
 *       "(()" o2 c1 -> only ')'
 *         "(())" SAVE
 *     "()"  o1 c1 -> only '(' (close == open)
 *       "()(" o2 c1 -> only ')'
 *         "()()" SAVE
 *   result = ["(())", "()()"]  — no invalid string was ever built.
 *
 * Time: O(4^n / sqrt(n)) — proportional to the number of valid results
 * (Catalan number) times their length; each leaf is a valid answer.
 * Space: O(n) recursion depth (+ output).
 *
 * WHY it works: the two rules are exactly the conditions for a prefix to
 * be extendable into a valid string. "open < n" stops too many '(', and
 * "close < open" ensures balance never goes negative. At length 2n with
 * open = n, close must equal n -> balanced.
 */
function generateParenthesis(n) {
  const result = [];
  function backtrack(current, open, close) {
    if (current.length === 2 * n) {
      result.push(current);
      return;
    }
    if (open < n) backtrack(current + '(', open + 1, close);
    if (close < open) backtrack(current + ')', open, close + 1);
  }
  backtrack('', 0, 0);
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Backtracking with a char array (push/pop) — the classic "choose,
 *    explore, un-choose" template. Avoids creating many intermediate
 *    strings; join only at the leaf. Same complexity.
 *
 * B) Closure number / Catalan decomposition (divide & conquer):
 *    Every valid string has the form "(" + A + ")" + B where A has c pairs
 *    and B has n-1-c pairs. So:
 *      gen(0) = [""]
 *      gen(n) = for c in 0..n-1: for a in gen(c): for b in gen(n-1-c):
 *                 "(" + a + ")" + b
 *    Pros: elegant, easy to memoize (DP over n). Cons: harder to come up
 *    with under pressure.
 *
 * C) BFS / iterative queue: store (string, open, close) states and expand
 *    level by level using the same two rules. Pros: no recursion.
 *    Cons: stores many partial strings in memory.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: mention brute force in one sentence,
 * then write approach 2. State the two rules out loud — that's the whole
 * insight. Bring up Catalan numbers for bonus points.
 */
function generateParenthesisArray(n) {
  const result = [];
  const chars = [];
  function backtrack(open, close) {
    if (chars.length === 2 * n) {
      result.push(chars.join(''));
      return;
    }
    if (open < n) {
      chars.push('(');
      backtrack(open + 1, close);
      chars.pop();
    }
    if (close < open) {
      chars.push(')');
      backtrack(open, close + 1);
      chars.pop();
    }
  }
  backtrack(0, 0);
  return result;
}

function generateParenthesisCatalan(n, memo = new Map()) {
  if (n === 0) return [''];
  if (memo.has(n)) return memo.get(n);
  const result = [];
  for (let c = 0; c < n; c++) {
    for (const inside of generateParenthesisCatalan(c, memo)) {
      for (const after of generateParenthesisCatalan(n - 1 - c, memo)) {
        result.push('(' + inside + ')' + after);
      }
    }
  }
  memo.set(n, result);
  return result;
}

function generateParenthesisBFS(n) {
  const result = [];
  const queue = [['', 0, 0]];
  let head = 0; // index pointer instead of shift() (shift is O(n))
  while (head < queue.length) {
    const [s, open, close] = queue[head++];
    if (s.length === 2 * n) {
      result.push(s);
      continue;
    }
    if (open < n) queue.push([s + '(', open + 1, close]);
    if (close < open) queue.push([s + ')', open, close + 1]);
  }
  return result;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. How many results for n?
 *    -> Catalan(n) = (2n)! / ((n+1)! * n!): 1, 1, 2, 5, 14, 42, 132, 429, 1430.
 *
 * 2. Check if a given string of brackets is valid (multiple types "([{")?
 *    -> Stack: push openers; on a closer, pop and compare. O(n).
 *
 * 3. Minimum additions to make a string valid (LeetCode 921)?
 *    -> Track balance; when it would go negative, count an insertion and
 *       reset to 0; answer = insertions + final balance.
 *
 * 4. Remove the minimum invalid parentheses (LeetCode 301)?
 *    -> BFS by number of removals, or backtracking with counts of extra
 *       '(' and ')' to remove. A hard follow-up.
 *
 * 5. Longest valid parentheses substring (LeetCode 32)?
 *    -> Stack of indices or two-pass counter. O(n).
 *
 * 6. Why don't we need to validate at the leaf in approach 2?
 *    -> The rules make invalid prefixes impossible; see "WHY it works".
 */
function catalan(n) {
  // C(n) = C(n-1) * 2(2n-1) / (n+1)
  let c = 1;
  for (let i = 1; i <= n; i++) c = (c * 2 * (2 * i - 1)) / (i + 1);
  return c;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using `close < n` instead of `close < open` — allows ")(" prefixes and
 *    produces invalid strings.
 *
 * 2. Using `open <= n` — allows n+1 opening brackets.
 *
 * 3. Using if / else between the two choices:
 *      if (open < n) addOpen(); else if (close < open) addClose();
 *    -> skips valid branches. Both choices must be explored independently.
 *
 * 4. With a shared array: forgetting to pop() after recursing.
 *
 * 5. Validating with a counter but forgetting the "never below zero" check:
 *    ")(" has final balance 0 but is invalid.
 *
 * 6. Using queue.shift() in BFS — O(n) per shift; use a head index.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

check('isValid("()()")', isValid('()()'), true);
check('isValid(")(")', isValid(')('), false);

const fns = { generateParenthesisBrute, generateParenthesis, generateParenthesisArray, generateParenthesisCatalan, generateParenthesisBFS };
for (const [name, fn] of Object.entries(fns)) {
  check(`${name}(1)`, fn(1), ['()']);
  check(`${name}(2)`, [...fn(2)].sort(), ['(())', '()()']);
  check(`${name}(3)`, [...fn(3)].sort(), ['((()))', '(()())', '(())()', '()(())', '()()()']);
  check(`${name}(0)`, fn(0), ['']);
  const r6 = fn(6);
  check(`${name}(6) count = Catalan(6) = 132, all valid`, [r6.length, r6.every(isValid)], [catalan(6), true]);
}
check('catalan(0..8)', [0, 1, 2, 3, 4, 5, 6, 7, 8].map(catalan), [1, 1, 2, 5, 14, 42, 132, 429, 1430]);
console.log('generateParenthesis(3):', generateParenthesis(3));
