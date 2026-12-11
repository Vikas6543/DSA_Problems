/**
 * ==========================================================================
 * Stack & Queue | Q02: Valid Parentheses
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a string containing only the characters ( ) { } [ ], decide if it
 *    is valid:
 *      - every opening bracket is closed by the SAME type of bracket,
 *      - brackets are closed in the correct ORDER,
 *      - every closing bracket has a matching opening bracket.
 *
 *    Examples:
 *      "()[]{}"  -> true
 *      "([)]"    -> false   (closed in the wrong order)
 *      "{[]}"    -> true
 *      "(("      -> false   (never closed)
 *
 *    Constraints: 0 <= s.length <= 10^4.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "valid" means properly NESTED, not just
 *      equal counts. "([)]" has equal counts but is invalid.
 *      Ask: "Can other characters appear (e.g. code like `a(b)c`)? Ignore them?"
 *      "Is an empty string valid?" (usually yes).
 *    - Identifying the expected output: a boolean.
 *    - Thinking about a solution: simplest idea - repeatedly delete "()", "[]",
 *      "{}" pairs until nothing changes; valid if the string becomes empty.
 *      Better: when we see a closing bracket, it must match the MOST RECENT
 *      unmatched opening bracket -> "most recent" = stack.
 *    - Edge cases: empty string, odd length (instant false), starts with a
 *      closer ")(", only openers "(((", only closers, deep nesting.
 *
 *    HOW TO RECOGNISE THIS PATTERN (stack for matching)
 *      - "balanced", "matching", "nested", "properly closed", "tags", "HTML
 *        tags well-formed", "valid expression".
 *      - Whenever the thing that closes must pair with the LATEST thing that
 *        opened -> push openers, pop on closers.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (repeatedly remove adjacent pairs)
// ==========================================================================
/*
 * Logic in simple English:
 *   A valid string always contains at least one adjacent pair like "()".
 *   Remove all such pairs, repeat. If the string ends up empty -> valid. If a
 *   pass removes nothing and the string is not empty -> invalid.
 *
 * Code explanation:
 *   Loop: prev = s; s = s.replace(/\(\)|\[\]|\{\}/g, ''); stop when s === prev.
 *
 * Dry run: "{[()]}"
 *   | pass | before   | after  |
 *   | 1    | {[()]}   | {[]}   |
 *   | 2    | {[]}     | {}     |
 *   | 3    | {}       | ""     | -> empty -> true
 *
 * Time complexity: O(n^2) - up to n/2 passes, each pass scans the string
 *   (O(n)). Double the length -> about 4x the work.
 * Space complexity: O(n) - each replace creates a new string.
 */
function isValidBrute(s) {
  let prev;
  do {
    prev = s;
    s = s.replace(/\(\)|\[\]|\{\}/g, '');
  } while (s !== prev);
  return s.length === 0;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (stack)
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   It rescans the whole string many times. We can decide in ONE pass by
 *   remembering the unmatched openers in order.
 *
 * Optimized logic:
 *   - Map each closer to its opener: ')' -> '(' etc.
 *   - Walk the string:
 *       opener -> push on stack.
 *       closer -> stack top must be the matching opener; pop it. If the stack
 *                 is empty or the top doesn't match -> return false.
 *   - At the end the stack must be empty (no unclosed openers).
 *
 * Dry run: "([)]"
 *   | i | ch | action                         | stack   |
 *   | 0 | (  | push                           | [ ( ]   |
 *   | 1 | [  | push                           | [ (, [ ]|
 *   | 2 | )  | top is '[' but need '(' -> FALSE|         |
 *
 * Dry run: "{[]}"
 *   | 0 | { | push | [ { ]    |
 *   | 1 | [ | push | [ {, [ ] |
 *   | 2 | ] | top '[' matches -> pop | [ { ] |
 *   | 3 | } | top '{' matches -> pop | [ ]   | end: empty -> TRUE
 *
 * Time complexity: O(n) - each character is pushed/popped at most once.
 * Space complexity: O(n) - worst case all openers "((((".
 *
 * WHY it works: correct nesting means the last bracket opened is the first
 * one closed - exactly LIFO, which is what a stack gives us.
 */
function isValidStack(s) {
  if (s.length % 2 !== 0) return false; // quick exit: odd length can't pair up
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const ch of s) {
    if (ch === '(' || ch === '[' || ch === '{') {
      stack.push(ch);
    } else {
      // closer: must match the most recent opener
      if (stack.pop() !== pairs[ch]) return false; // pop() on empty -> undefined -> false
    }
  }
  return stack.length === 0;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Push the EXPECTED closer instead of the opener.
 *    On '(' push ')'. On a closer, just compare with stack.pop().
 *    Pros: slightly shorter, no lookup map for closers. Cons: less obvious.
 *
 * B) Counter (only when there is ONE bracket type, e.g. just "()").
 *    count++ on '(' and count-- on ')'; if count < 0 -> false; end count === 0.
 *    O(1) space. DOES NOT work for multiple types ("([)]" would pass).
 *
 * C) Ignore non-bracket characters (common follow-up for code strings).
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   The stack with a closer->opener map (Approach 2). Mention the counter
 *   trick only for the single-type variant.
 */
function isValidExpectedCloser(s) {
  const stack = [];
  for (const ch of s) {
    if (ch === '(') stack.push(')');
    else if (ch === '[') stack.push(']');
    else if (ch === '{') stack.push('}');
    else if (stack.pop() !== ch) return false;
  }
  return stack.length === 0;
}

function isValidSingleTypeCounter(s) {
  let open = 0;
  for (const ch of s) {
    if (ch === '(') open++;
    else if (ch === ')') {
      open--;
      if (open < 0) return false; // closer before any opener
    }
  }
  return open === 0;
}

function isValidIgnoringOthers(s) {
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const openers = new Set(['(', '[', '{']);
  const stack = [];
  for (const ch of s) {
    if (openers.has(ch)) stack.push(ch);
    else if (ch in pairs) {
      if (stack.pop() !== pairs[ch]) return false;
    }
    // any other character is ignored
  }
  return stack.length === 0;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Return the index of the first invalid bracket." -> push indexes instead
 *    of characters; on mismatch return i; at the end return stack[0].
 * 2. "Minimum additions to make it valid?" (single type) -> count unmatched
 *    ')' (when open would go negative) + remaining open.
 * 3. "Longest valid parentheses substring?" -> stack of indexes with a base
 *    index -1; length = i - stack.top after each pop.
 * 4. "Validate HTML tags like <div><p></p></div>" -> same idea, tokens are tag
 *    names; push on opening tag, pop and compare on closing tag.
 * 5. "Generate all valid combinations of n pairs" -> backtracking with
 *    open/close counts (different problem, but often asked next).
 * 6. "Can you do it in O(1) space?" -> only for one bracket type (counter).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Only counting brackets: "([)]" has balanced counts but is invalid.
 * 2. Forgetting the final `stack.length === 0` check -> "((" returns true.
 * 3. Not handling a closer on an empty stack: `stack[stack.length-1] === ...`
 *    then pop - be sure empty stack returns false (pop() gives undefined, good).
 * 4. Using `for...in` on a string -> iterates INDEXES ("0","1"...), not chars.
 *       for (const ch in s)  // wrong: ch is "0", "1", ...
 * 5. Using shift/unshift (front of array) as the stack -> O(n) per operation.
 * 6. The odd-length early exit is fine for pure-bracket strings, but WRONG if
 *    other characters are allowed - don't keep it in isValidIgnoringOthers.
 */

// ==========================================================================
// 7. RUN & TEST   (node 02-valid-parentheses.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const cases = [
  ['()[]{}', true],
  ['([)]', false],
  ['{[]}', true],
  ['((', false],
  ['', true],
  [')(', false],
  ['}', false],
  ['(((())))', true],
  ['([]{[()]})', true],
  ['(]', false],
];

for (const fn of [isValidBrute, isValidStack, isValidExpectedCloser, isValidIgnoringOthers]) {
  for (const [input, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}

check('isValidSingleTypeCounter("(())")', isValidSingleTypeCounter('(())'), true);
check('isValidSingleTypeCounter("())(")', isValidSingleTypeCounter('())('), false);
check('isValidIgnoringOthers("fn(a[0]) { return 1; }")', isValidIgnoringOthers('fn(a[0]) { return 1; }'), true);
check('isValidIgnoringOthers("if (x { }")', isValidIgnoringOthers('if (x { }'), false);
