/**
 * ==========================================================================
 * DSA Patterns (Two Pointers) | Q04: Container With Most Water
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You get an array `height` where height[i] is a vertical line at x = i.
 *    Pick two lines that, together with the x-axis, form a container. Return
 *    the MAXIMUM amount of water it can hold.
 *    Water between lines i and j = (j - i) * Math.min(height[i], height[j]).
 *
 *    Examples:
 *      [1, 8, 6, 2, 5, 4, 8, 3, 7] -> 49   (lines at 1 and 8: width 7 * min(8,7))
 *      [1, 1]                      -> 1
 *      [4, 3, 2, 1, 4]             -> 16   (width 4 * min(4,4))
 *
 *    Constraints: 2 <= n <= 10^5, 0 <= height[i] <= 10^4.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Two Pointers, greedy "shrink from both ends"):
 *      Signals in the problem statement:
 *        - "Choose TWO positions i < j" and maximise/minimise something that
 *          depends on the DISTANCE (j - i) and on the values at i and j.
 *        - The array is NOT sorted, yet n is large (10^5) so O(n^2) is out.
 *      Start with the widest pair (0, n-1); every move makes width smaller,
 *      so we only move when it gives a CHANCE of a taller limiting wall.
 *      (Don't confuse with "Trapping Rain Water" — that sums water over ALL
 *      bars; here you pick just two lines.)
 *
 *    - Understanding the question: Lines have no thickness; the container
 *      can't be slanted; we return the area number, not the indices.
 *    - Identifying the expected output: a single non-negative number.
 *    - Thinking about a solution: Try every pair -> O(n^2). Improve: start
 *      wide and always move the SHORTER wall inward. O(n).
 *    - Edge cases: exactly 2 lines, zeros, all equal heights, strictly
 *      increasing / decreasing heights.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * Logic: compute the area for every pair and keep the max.
 *
 * Dry run: [1, 8, 6, 2]
 *   (0,1): 1*1=1  (0,2): 2*1=2  (0,3): 3*1=3
 *   (1,2): 1*6=6  (1,3): 2*2=4  (2,3): 1*2=2   -> max 6
 *
 * Time: O(n^2) — n*(n-1)/2 pairs. 10^5 lines = 5 * 10^9 pairs: too slow.
 * Space: O(1).
 */
function maxAreaBrute(height) {
  let best = 0;
  for (let i = 0; i < height.length; i++) {
    for (let j = i + 1; j < height.length; j++) {
      const area = (j - i) * Math.min(height[i], height[j]);
      if (area > best) best = area;
    }
  }
  return best;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Two Pointers, move the shorter wall)
// ==========================================================================
/*
 * Logic:
 *   left = 0, right = n - 1. Compute area, update best. Then move the pointer
 *   at the SHORTER line inward. Repeat while left < right.
 *
 * WHY moving the shorter wall is safe (the proof interviewers ask for):
 *   Say height[left] < height[right]. Consider ANY container that keeps
 *   `left` and uses some right' < right. Its width is smaller, and its height
 *   is min(height[left], height[right']) <= height[left]. So its area is
 *   <= the area we JUST computed. Therefore `left` can't do better with any
 *   other partner — we can throw it away. Moving the TALLER wall instead
 *   could never help, because the shorter wall still limits the height.
 *
 * Dry run: [1, 8, 6, 2, 5, 4, 8, 3, 7]
 *   | l | r | h[l] | h[r] | area        | best | move |
 *   | 0 | 8 |  1   |  7   | 8*1  = 8    |  8   | l++  |
 *   | 1 | 8 |  8   |  7   | 7*7  = 49   | 49   | r--  |
 *   | 1 | 7 |  8   |  3   | 6*3  = 18   | 49   | r--  |
 *   | 1 | 6 |  8   |  8   | 5*8  = 40   | 49   | r--  (tie: either is fine)
 *   | 1 | 5 |  8   |  4   | 4*4  = 16   | 49   | r--  |
 *   | ... areas only get smaller ...        -> 49
 *
 * Time: O(n) — each step moves one pointer; at most n - 1 steps.
 * Space: O(1).
 */
function maxAreaTwoPointers(height) {
  let left = 0;
  let right = height.length - 1;
  let best = 0;

  while (left < right) {
    const h = Math.min(height[left], height[right]);
    best = Math.max(best, (right - left) * h);
    if (height[left] < height[right]) left++;
    else right--;
  }
  return best;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Two pointers + skip lines that can't help — same O(n) worst case,
 *     but faster in practice: after moving past the shorter wall, keep moving
 *     while the new line is not taller than the limiting height `h`
 *     (a shorter-or-equal wall with less width can never win).
 *     Pros: fewer area computations. Cons: slightly more code; a common
 *     source of off-by-one bugs. Mention as an optimisation only.
 */
function maxAreaSkip(height) {
  let left = 0;
  let right = height.length - 1;
  let best = 0;
  while (left < right) {
    const h = Math.min(height[left], height[right]);
    best = Math.max(best, (right - left) * h);
    while (left < right && height[left] <= h) left++;
    while (left < right && height[right] <= h) right--;
  }
  return best;
}

/*
 * (b) Functional brute force with reduce — same O(n^2), shown only because
 *     some interviewers ask "can you write it with array methods?".
 *     Pros: compact. Cons: still quadratic, harder to read.
 */
const maxAreaReduce = (height) =>
  height.reduce(
    (best, hi, i) =>
      height.slice(i + 1).reduce((b, hj, k) => Math.max(b, (k + 1) * Math.min(hi, hj)), best),
    0
  );

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2. It is short, O(n)/O(1), and the "move the shorter wall"
 *   argument is the real thing being tested. Practise saying the proof in
 *   two sentences.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Return the indices, not the area? -> Store [left, right] when best
 *     improves.
 * Q2. When heights are equal, which pointer to move? -> Either. Neither line
 *     can form a bigger container with a narrower partner, so both could
 *     even be moved.
 * Q3. How is this different from Trapping Rain Water? -> Trapping water sums
 *     water above EVERY bar (needs left-max / right-max); here only two
 *     walls matter and bars in between are ignored.
 * Q4. Could sorting help? -> No: sorting destroys the positions (width).
 * Q5. Prove the greedy is correct. -> See the WHY in approach 2: the shorter
 *     wall's best possible area is the one we just measured.
 */
function maxAreaWithIndices(height) {
  let l = 0;
  let r = height.length - 1;
  let best = { area: 0, pair: [-1, -1] };
  while (l < r) {
    const area = (r - l) * Math.min(height[l], height[r]);
    if (area > best.area) best = { area, pair: [l, r] };
    if (height[l] < height[r]) l++;
    else r--;
  }
  return best;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Moving the TALLER wall: area can only stay the same or drop, and you
 *    may skip the real answer: on [1, 8, 6, 2, 5, 4, 8, 3, 7] the first move
 *    would throw away the 7 at the right end, which is part of the best (49).
 * 2. Using Math.max(height[l], height[r]) for the water level — water spills
 *    over the shorter wall.
 * 3. Width = r - l + 1 (counting bars) instead of r - l (distance).
 * 4. Confusing it with Trapping Rain Water and computing prefix maxes.
 * 5. Sorting the heights first — the x-positions are what define width.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: maxAreaBrute,
  twoPointers: maxAreaTwoPointers,
  skip: maxAreaSkip,
  reduce: maxAreaReduce,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: classic`, fn([1, 8, 6, 2, 5, 4, 8, 3, 7]), 49);
  check(`${name}: two lines`, fn([1, 1]), 1);
  check(`${name}: equal ends`, fn([4, 3, 2, 1, 4]), 16);
  check(`${name}: with zeros`, fn([0, 0, 5, 0]), 0);
  check(`${name}: increasing`, fn([1, 2, 3, 4, 5]), 6);
  check(`${name}: tall middle`, fn([1, 2, 100, 100, 2, 1]), 100);
}

console.log('\n--- follow-ups ---');
check('with indices', maxAreaWithIndices([1, 8, 6, 2, 5, 4, 8, 3, 7]), { area: 49, pair: [1, 8] });

// Random cross-check: optimized vs brute on random arrays
let allMatch = true;
for (let t = 0; t < 200; t++) {
  const arr = Array.from({ length: 2 + Math.floor(Math.random() * 15) }, () => Math.floor(Math.random() * 20));
  if (maxAreaTwoPointers(arr) !== maxAreaBrute(arr) || maxAreaSkip(arr) !== maxAreaBrute(arr)) allMatch = false;
}
check('random cross-check (200 arrays)', allMatch, true);
