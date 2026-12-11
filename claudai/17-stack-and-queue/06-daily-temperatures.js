/**
 * ==========================================================================
 * Stack & Queue | Q06: Daily Temperatures
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given daily temperatures, return an array `answer` where answer[i] is the
 *    number of days you have to wait after day i to get a WARMER temperature.
 *    If there is no future warmer day, answer[i] = 0.
 *
 *    Examples:
 *      [73,74,75,71,69,72,76,73] -> [1,1,4,2,1,1,0,0]
 *      [30,40,50,60]             -> [1,1,1,0]
 *      [30,60,90]                -> [1,1,0]
 *
 *    Constraints: 1 <= n <= 10^5, 30 <= t <= 100.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: this is "Next Greater Element" (Q05) but we
 *      return the DISTANCE (index difference), and 0 instead of -1.
 *      Ask: "Strictly warmer?" (yes), "Same temperature counts?" (no).
 *    - Identifying the expected output: an array of non-negative integers.
 *    - Thinking about a solution: brute force - for each day scan forward.
 *      Better - monotonic decreasing stack of indexes; a warmer day resolves
 *      all colder waiting days at once.
 *      Bonus: temperatures are in a small range (30..100) -> a "next
 *      occurrence" table scanning from the right also works.
 *    - Edge cases: single day, all equal ([50,50] -> [0,0]), strictly
 *      decreasing (all 0), strictly increasing (all 1).
 *
 *    HOW TO RECOGNISE THIS PATTERN (monotonic stack)
 *      - "how many days/steps until something bigger/smaller", "wait until",
 *        "next warmer", "first time it exceeds". Distance to the next greater
 *        element -> store INDEXES on the stack and subtract.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (scan forward for each day)
// ==========================================================================
/*
 * Logic: for day i, look at day j = i+1, i+2, ... until temps[j] > temps[i];
 * answer is j - i. If none, 0.
 *
 * Dry run (first few of [73,74,75,71,69,72,76,73]):
 *   i=0 (73): j=1 74 > 73 -> 1
 *   i=2 (75): 71 no, 69 no, 72 no, 76 yes at j=6 -> 6-2 = 4
 *   i=3 (71): 69 no, 72 yes at j=5 -> 2
 *
 * Time complexity: O(n^2) - a decreasing array makes every day scan to the end.
 * Space complexity: O(1) extra besides the answer array.
 */
function dailyTemperaturesBrute(temps) {
  const n = temps.length;
  const answer = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (temps[j] > temps[i]) {
        answer[i] = j - i;
        break;
      }
    }
  }
  return answer;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (monotonic decreasing stack of indexes)
// ==========================================================================
/*
 * Why approach 1 can be improved: cold days get re-scanned again and again.
 *
 * Optimized logic:
 *   stack = indexes of days still waiting for a warmer day (their temps are
 *   decreasing from bottom to top).
 *   For each day i:
 *     while stack top's temp < temps[i]: j = pop(); answer[j] = i - j.
 *     push i.
 *   Remaining indexes keep answer 0.
 *
 * Dry run: [73,74,75,71,69,72,76,73]
 *   | i | t  | popped -> answer        | stack (idx:temp)        |
 *   | 0 | 73 | -                       | 0:73                    |
 *   | 1 | 74 | 0 -> 1                  | 1:74                    |
 *   | 2 | 75 | 1 -> 1                  | 2:75                    |
 *   | 3 | 71 | -                       | 2:75 3:71               |
 *   | 4 | 69 | -                       | 2:75 3:71 4:69          |
 *   | 5 | 72 | 4 -> 1, 3 -> 2          | 2:75 5:72               |
 *   | 6 | 76 | 5 -> 1, 2 -> 4          | 6:76                    |
 *   | 7 | 73 | -                       | 6:76 7:73               |
 *   result: [1,1,4,2,1,1,0,0]
 *
 * Time complexity: O(n) - every index is pushed once and popped at most once.
 * Space complexity: O(n) - the stack (worst case: decreasing temperatures).
 *
 * WHY it works: the first warmer day after j is exactly the day that pops j,
 * because j stays on the stack until something warmer arrives.
 */
function dailyTemperaturesStack(temps) {
  const answer = new Array(temps.length).fill(0);
  const stack = [];
  for (let i = 0; i < temps.length; i++) {
    while (stack.length && temps[stack[stack.length - 1]] < temps[i]) {
      const j = stack.pop();
      answer[j] = i - j;
    }
    stack.push(i);
  }
  return answer;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Right-to-left with "jumping" (O(1) extra space besides output):
 *    Walk from the end. For day i, start at j = i+1. If temps[j] > temps[i],
 *    done. Otherwise jump j += answer[j] (skip all days we already know are
 *    not warmer than temps[j]). If answer[j] is 0, there is no warmer day.
 *    Pros: no stack. Cons: harder to explain.
 *
 * B) "Next occurrence" table (uses the small temperature range 30..100):
 *    Walk from the right, keep next[t] = nearest index with temperature t.
 *    For day i, check every warmer t (temps[i]+1 .. 100) and take the
 *    smallest index. O(n * W) where W = 71 - fine here, but only because the
 *    range is tiny.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   The monotonic stack. Mention the jumping trick if asked for less memory.
 */
function dailyTemperaturesJump(temps) {
  const n = temps.length;
  const answer = new Array(n).fill(0);
  for (let i = n - 2; i >= 0; i--) {
    let j = i + 1;
    while (j < n && temps[j] <= temps[i]) {
      if (answer[j] === 0) {
        j = n; // nothing warmer after j, so nothing warmer for i either
        break;
      }
      j += answer[j];
    }
    if (j < n) answer[i] = j - i;
  }
  return answer;
}

function dailyTemperaturesNextTable(temps) {
  const n = temps.length;
  const answer = new Array(n).fill(0);
  const next = new Array(101).fill(Infinity); // next[t] = nearest index to the right with temp t
  for (let i = n - 1; i >= 0; i--) {
    let best = Infinity;
    for (let t = temps[i] + 1; t <= 100; t++) {
      if (next[t] < best) best = next[t];
    }
    if (best !== Infinity) answer[i] = best - i;
    next[temps[i]] = i;
  }
  return answer;
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Return the warmer temperature itself, not the wait?" -> Q05 Next Greater.
 * 2. "Days until COLDER?" -> flip `<` to `>` (monotonic increasing stack).
 * 3. "Stock span: how many consecutive previous days were <= today?" ->
 *    previous greater element; span = i - prevGreaterIndex.
 * 4. "Data arrives as a stream (online)?" -> the stack approach is already
 *    online: each new reading resolves waiting days immediately.
 * 5. "Temperatures are floats in a big range?" -> the table approach breaks;
 *    the stack approach still works.
 * 6. "Why is the nested loop still O(n)?" -> each index enters and leaves the
 *    stack once.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Storing temperatures on the stack instead of indexes -> you cannot
 *    compute the distance.
 * 2. Using `<=` when popping -> equal temperature counted as "warmer".
 * 3. Writing answer[i] = i - j (negative) instead of answer[j] = i - j.
 * 4. Initialising answer with -1 (problem wants 0 for "never").
 * 5. Jump approach: not stopping when answer[j] === 0 -> infinite loop
 *    (j += 0 forever).
 */

// ==========================================================================
// 7. RUN & TEST   (node 06-daily-temperatures.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

const cases = [
  [[73, 74, 75, 71, 69, 72, 76, 73], [1, 1, 4, 2, 1, 1, 0, 0]],
  [[30, 40, 50, 60], [1, 1, 1, 0]],
  [[30, 60, 90], [1, 1, 0]],
  [[50, 50], [0, 0]],
  [[90, 80, 70], [0, 0, 0]],
  [[70], [0]],
  [[55, 38, 53, 81, 61, 93, 97, 32, 43, 78], [3, 1, 1, 2, 1, 1, 0, 1, 1, 0]],
];
for (const fn of [dailyTemperaturesBrute, dailyTemperaturesStack, dailyTemperaturesJump, dailyTemperaturesNextTable]) {
  for (const [input, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(input)})`, fn(input), expected);
  }
}
