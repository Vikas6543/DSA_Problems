/**
 * ==========================================================================
 * Stack & Queue | Q07: Decode String  ("3[a2[c]]" -> "accaccacc")
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    An encoded string uses the rule k[encoded_string]: the part inside the
 *    brackets is repeated exactly k times. k is a positive integer (may have
 *    several digits). Brackets can be nested. Return the decoded string.
 *
 *    Examples:
 *      "3[a]2[bc]"      -> "aaabcbc"
 *      "3[a2[c]]"       -> "accaccacc"
 *      "2[abc]3[cd]ef"  -> "abcabccdcdcdef"
 *      "10[a]"          -> "aaaaaaaaaa"
 *
 *    Constraints: input is always valid; digits only appear as repeat counts;
 *    1 <= s.length <= 30, k <= 300.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the INNERMOST brackets must be expanded
 *      first, then the result is used inside the outer bracket.
 *      Ask: "Can k have multiple digits?" (yes - classic trap), "Is the input
 *      always valid?", "Can there be letters outside brackets?" (yes).
 *    - Identifying the expected output: a string.
 *    - Thinking about a solution: simplest - find an innermost k[...] (one with
 *      no '[' inside), replace it with its expansion, repeat (regex loop).
 *      Better - one pass with a stack: when we see '[', SAVE the current work
 *      (string built so far + the number) and start fresh; on ']', the fresh
 *      string is complete -> repeat it and append to the saved string.
 *    - Edge cases: no brackets at all ("abc"), multi-digit k, letters after a
 *      closing bracket, deep nesting, adjacent groups.
 *
 *    HOW TO RECOGNISE THIS PATTERN (stack for nested structure)
 *      - "nested", "brackets", "parse expression", "evaluate", "calculator",
 *        "flatten nested list", "simplify path", "innermost first".
 *      - When you must PAUSE the current work, handle something inside, then
 *        RESUME - that pause/resume is a stack (or recursion = the call stack).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (repeatedly expand the innermost group)
// ==========================================================================
/*
 * Logic: the regex /(\d+)\[([a-z]*)\]/ matches a group that has NO brackets
 * inside, i.e. an innermost one. Replace it with the repeated text. Repeat
 * until no '[' is left.
 *
 * Dry run: "3[a2[c]]"
 *   | pass | match   | string after   |
 *   | 1    | 2[c]    | 3[acc]         |
 *   | 2    | 3[acc]  | accaccacc      |
 *
 * Time complexity: O(d * L) roughly - d = nesting/group count passes, each
 *   rescanning a string of current length L (which grows with expansion).
 *   Fine for small inputs, wasteful for large ones.
 * Space complexity: O(L) for new strings created on every pass.
 */
function decodeStringBrute(s) {
  const innermost = /(\d+)\[([a-zA-Z]*)\]/g;
  while (s.includes('[')) {
    s = s.replace(innermost, (_, k, text) => text.repeat(Number(k)));
  }
  return s;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (single pass with a stack)
// ==========================================================================
/*
 * Why approach 1 can be improved: it rescans and rebuilds the whole string on
 * every pass. A stack lets us decode in one left-to-right pass.
 *
 * Optimized logic: keep `current` (string being built) and `num` (count being
 * read). For each char:
 *   digit -> num = num * 10 + digit   (builds multi-digit numbers)
 *   '['   -> push [current, num]; reset current = '', num = 0
 *   ']'   -> pop [prevString, k]; current = prevString + current.repeat(k)
 *   letter-> current += char
 * Return current.
 *
 * Dry run: "3[a2[c]]"
 *   | ch | action                        | stack                 | current | num |
 *   | 3  | num = 3                       | []                    | ""      | 3   |
 *   | [  | push ["",3], reset            | [["",3]]              | ""      | 0   |
 *   | a  | current += a                  | [["",3]]              | "a"     | 0   |
 *   | 2  | num = 2                       | [["",3]]              | "a"     | 2   |
 *   | [  | push ["a",2], reset           | [["",3],["a",2]]      | ""      | 0   |
 *   | c  | current += c                  | ...                   | "c"     | 0   |
 *   | ]  | pop ["a",2] -> "a"+"cc"       | [["",3]]              | "acc"   | 0   |
 *   | ]  | pop ["",3]  -> ""+"acc"x3     | []                    | "accaccacc" |  |
 *
 * Time complexity: O(output length) - each output character is produced by
 *   repeat/concatenation; the scan of s itself is O(n).
 * Space complexity: O(output length + nesting depth) for strings and stack.
 *
 * WHY it works: '[' marks "pause what I was building"; ']' marks "the inner
 * part is finished". LIFO guarantees the inner-most pause is resumed first.
 */
function decodeStringStack(s) {
  const stack = [];
  let current = '';
  let num = 0;
  for (const ch of s) {
    if (ch >= '0' && ch <= '9') {
      num = num * 10 + Number(ch);
    } else if (ch === '[') {
      stack.push([current, num]);
      current = '';
      num = 0;
    } else if (ch === ']') {
      const [prev, k] = stack.pop();
      current = prev + current.repeat(k);
    } else {
      current += ch;
    }
  }
  return current;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Recursion (recursive descent parser):
 *    decode(i) reads until ']' or end and returns [string, nextIndex]. On a
 *    number followed by '[', call decode recursively for the inside.
 *    Pros: mirrors the grammar, elegant. Cons: recursion depth = nesting depth
 *    (fine here), index bookkeeping.
 *
 * B) Two separate stacks (countStack, stringStack) - same as approach 2, just
 *    split. Some people find it easier to read.
 *
 * C) Build with arrays instead of string concatenation to avoid creating many
 *    intermediate strings (join at the end). Modern engines optimise `+=`
 *    with ropes, so the gain is small in JS.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (stack). If the interviewer likes recursion, the recursive
 *   parser is a great alternative - both are O(output).
 */
function decodeStringRecursive(s) {
  function decode(i) {
    let result = '';
    let num = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch >= '0' && ch <= '9') {
        num = num * 10 + Number(ch);
        i++;
      } else if (ch === '[') {
        const [inner, next] = decode(i + 1); // decode the inside
        result += inner.repeat(num);
        num = 0;
        i = next; // next is just after the matching ']'
      } else if (ch === ']') {
        return [result, i + 1];
      } else {
        result += ch;
        i++;
      }
    }
    return [result, i];
  }
  return decode(0)[0];
}

function decodeStringTwoStacks(s) {
  const counts = [];
  const strings = [];
  let current = '';
  let num = 0;
  for (const ch of s) {
    if (/\d/.test(ch)) num = num * 10 + Number(ch);
    else if (ch === '[') {
      counts.push(num);
      strings.push(current);
      num = 0;
      current = '';
    } else if (ch === ']') {
      current = strings.pop() + current.repeat(counts.pop());
    } else current += ch;
  }
  return current;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What if the input can be invalid?" -> check stack is non-empty on ']'
 *    and empty at the end; throw or return '' otherwise.
 * 2. "What if k can be 0?" -> repeat(0) gives '' - works naturally.
 * 3. "Encode instead (compress 'aaabcbc' -> '3[a]2[bc]')?" -> much harder:
 *    DP over substrings (LeetCode 471).
 * 4. "Huge k (output of gigabytes)?" -> don't materialise; return a lazy
 *    structure or compute the length / k-th character (LeetCode 880).
 * 5. "Basic calculator with + - and parentheses?" -> same pause/resume stack
 *    idea: push (result, sign) on '(' and combine on ')'.
 * 6. "Frontend link?" -> template / markup parsers, JSON path parsing, any
 *    nested structure tokenizer uses this pattern.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Reading only one digit: `num = Number(ch)` -> "10[a]" becomes "a" x 0.
 *    Use num = num * 10 + digit.
 * 2. Forgetting to reset num after '[' -> next group multiplies wrongly.
 * 3. On ']' doing `prev.repeat(k) + current` (repeating the wrong part).
 * 4. Using `parseInt(ch)` with `if (parseInt(ch))` -> '0' is falsy, so digit
 *    zero is treated as a letter ("10[a]" breaks).
 * 5. Brute regex without the `while` loop -> only one level gets decoded.
 * 6. Forgetting letters outside any brackets ("2[a]bc") - they must be kept.
 */

// ==========================================================================
// 7. RUN & TEST   (node 07-decode-string.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const cases = [
  ['3[a]2[bc]', 'aaabcbc'],
  ['3[a2[c]]', 'accaccacc'],
  ['2[abc]3[cd]ef', 'abcabccdcdcdef'],
  ['10[a]', 'aaaaaaaaaa'],
  ['abc', 'abc'],
  ['2[a]bc', 'aabc'],
  ['2[b3[a]]', 'baaabaaa'],
  ['xy2[z]1[w2[q]]', 'xyzzwqq'],
];
for (const fn of [decodeStringBrute, decodeStringStack, decodeStringRecursive, decodeStringTwoStacks]) {
  for (const [input, expected] of cases) {
    check(`${fn.name}("${input}")`, fn(input), expected);
  }
}
