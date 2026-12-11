/**
 * ==========================================================================
 * DSA Patterns (Two Pointers) | Q03: Three Sum (3Sum)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an integer array nums, return ALL UNIQUE triplets [a, b, c] (from
 *    different indices) such that a + b + c === 0. The answer must not
 *    contain duplicate triplets.
 *
 *    Examples:
 *      [-1, 0, 1, 2, -1, -4] -> [[-1, -1, 2], [-1, 0, 1]]
 *      [0, 1, 1]             -> []
 *      [0, 0, 0, 0]          -> [[0, 0, 0]]
 *
 *    Constraints: 3 <= n <= 3000, values in [-10^5, 10^5]. Order of triplets
 *    and of numbers inside a triplet doesn't matter.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Sort + "fix one, two-pointer the rest"):
 *      Signals in the problem statement:
 *        - "Find triplets / quadruplets whose sum is X".
 *        - "Return all UNIQUE combinations" — sorting makes de-duplication
 *          easy because equal values become neighbours.
 *        - n is a few thousand -> O(n^2) is expected, O(n^3) is too slow.
 *      Recipe: k-Sum = sort, fix (k-2) numbers with loops, solve the last two
 *      with the sorted two-pointer from Q01.
 *
 *    - Understanding the question: Values or indices? (Values.) Can I modify /
 *      sort the input? Is target always 0? (Ask — easy to generalise.)
 *    - Identifying the expected output: array of [a, b, c] arrays, no repeats.
 *    - Thinking about a solution: Triple loop + a Set of "sorted triplet
 *      strings" to remove duplicates (O(n^3)). Improve: fix nums[i], then
 *      find pairs summing to -nums[i] with two pointers -> O(n^2).
 *    - Edge cases: fewer than 3 elements, all zeros, all positive (no
 *      answer), many duplicates like [-2, 0, 0, 2, 2].
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE
// ==========================================================================
/*
 * Logic: try every triple (i < j < k). If the sum is 0, sort the triple and
 * store its string key in a Set to drop duplicates.
 *
 * Dry run: [-1, 0, 1, 2, -1]
 *   (-1,0,1) -> key "-1,0,1" added
 *   (-1,2,-1) -> sorted [-1,-1,2] -> key "-1,-1,2" added
 *   (0,1,-1) -> sorted [-1,0,1] -> key already present, skipped
 *
 * Time: O(n^3) — three nested loops; n = 3000 means ~4.5 billion triples: too
 *       slow. Space: O(m) for the Set of m answers.
 */
function threeSumBrute(nums) {
  const seen = new Set();
  const result = [];
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      for (let k = j + 1; k < nums.length; k++) {
        if (nums[i] + nums[j] + nums[k] === 0) {
          const triplet = [nums[i], nums[j], nums[k]].sort((a, b) => a - b);
          const key = triplet.join(',');
          if (!seen.has(key)) {
            seen.add(key);
            result.push(triplet);
          }
        }
      }
    }
  }
  return result;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Sort + Two Pointers)
// ==========================================================================
/*
 * Why improve: once nums[i] is fixed, finding two numbers summing to
 * -nums[i] is exactly Q01 (pair with target sum in a SORTED array), O(n).
 *
 * Logic:
 *   1. Sort ascending (numeric compare!).
 *   2. For each i:
 *        - if nums[i] > 0, stop: the three smallest remaining are positive.
 *        - if nums[i] === nums[i-1], skip (same first number = same triplets).
 *        - left = i + 1, right = n - 1; while left < right:
 *            sum < 0 -> left++, sum > 0 -> right--,
 *            sum === 0 -> record, move both, and skip duplicates of left
 *            (and right) so the same pair isn't recorded twice.
 *
 * WHY it works: sorting turns "unique triplets" into "unique positions of
 * the first distinct value + unique pairs", and the two-pointer scan is
 * correct for the same reason as Q01 (each move discards an element that
 * can't be part of any remaining answer for this i).
 *
 * Dry run: sorted [-4, -1, -1, 0, 1, 2]
 *   i=0 (-4): need 4. l/r: -1+2=1 <4 l++ ... never reaches 4 -> none.
 *   i=1 (-1): need 1. l=2(-1), r=5(2): 1 === 1 -> [-1,-1,2]; l=3, r=4
 *             0+1 = 1 -> [-1,0,1]; l=4, r=3 stop.
 *   i=2 (-1): same as nums[1] -> skip.
 *   i=3 (0):  l=4(1), r=5(2): 3 > 0 r-- -> stop.
 *   Result: [[-1,-1,2], [-1,0,1]]
 *
 * Time: O(n^2) — the outer loop is n, the inner two-pointer scan is n.
 *       Sorting (n log n) is smaller, so it doesn't change the total.
 * Space: O(1) extra besides the output (sort is in-place; JS engines may use
 *        O(log n) or O(n) internally for the sort).
 */
function threeSumTwoPointers(input) {
  const nums = [...input].sort((a, b) => a - b); // copy: don't mutate caller's array
  const result = [];

  for (let i = 0; i < nums.length - 2; i++) {
    if (nums[i] > 0) break;
    if (i > 0 && nums[i] === nums[i - 1]) continue;

    let left = i + 1;
    let right = nums.length - 1;
    while (left < right) {
      const sum = nums[i] + nums[left] + nums[right];
      if (sum < 0) left++;
      else if (sum > 0) right--;
      else {
        result.push([nums[i], nums[left], nums[right]]);
        left++;
        right--;
        while (left < right && nums[left] === nums[left - 1]) left++;
        while (left < right && nums[right] === nums[right + 1]) right--;
      }
    }
  }
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Fix one number + hash Set for the pair (Two Sum style) — O(n^2) time,
 *     O(n) space. Still sort first so we can skip duplicate first numbers,
 *     and use a Set of string keys for the final de-dup.
 *     Pros: shows hashing knowledge; works when you must not sort (but then
 *     de-dup is harder). Cons: more memory, fiddlier de-duplication.
 */
function threeSumHashing(input) {
  const nums = [...input].sort((a, b) => a - b);
  const result = [];
  const keys = new Set();
  for (let i = 0; i < nums.length - 2; i++) {
    if (i > 0 && nums[i] === nums[i - 1]) continue;
    const seen = new Set();
    for (let j = i + 1; j < nums.length; j++) {
      const need = -nums[i] - nums[j];
      if (seen.has(need)) {
        const key = `${nums[i]},${need},${nums[j]}`;
        if (!keys.has(key)) {
          keys.add(key);
          result.push([nums[i], need, nums[j]]);
        }
      }
      seen.add(nums[j]);
    }
  }
  return result;
}

/*
 * (b) Generic k-Sum (recursion down to two-pointer) — useful for 4Sum.
 */
function kSum(sorted, k, target, start = 0) {
  const res = [];
  if (k === 2) {
    let l = start;
    let r = sorted.length - 1;
    while (l < r) {
      const s = sorted[l] + sorted[r];
      if (s < target) l++;
      else if (s > target) r--;
      else {
        res.push([sorted[l], sorted[r]]);
        l++;
        r--;
        while (l < r && sorted[l] === sorted[l - 1]) l++;
      }
    }
    return res;
  }
  for (let i = start; i < sorted.length - k + 1; i++) {
    if (i > start && sorted[i] === sorted[i - 1]) continue;
    for (const rest of kSum(sorted, k - 1, target - sorted[i], i + 1)) {
      res.push([sorted[i], ...rest]);
    }
  }
  return res;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Sort + two pointers. It's the expected answer, O(n^2) time and O(1)
 *   extra space, and the duplicate-skipping is clean. Mention brute force
 *   only to set the baseline; mention k-Sum if they ask "what about 4Sum?".
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Target is any number T, not 0? -> Compare sum to T; remove the
 *     `nums[i] > 0` early break (it's only valid for T = 0 / non-negative).
 * Q2. 3Sum Closest: return the sum closest to target?
 *     -> Same loop, track best = argmin |sum - target| (see below).
 * Q3. 4Sum? -> Fix two numbers (O(n^3)) or use the generic kSum.
 * Q4. Count triplets with sum < target? -> When sum < target, all
 *     (right - left) pairs work: count += right - left; left++.
 * Q5. Why can't we skip sorting? -> Without sorting, two pointers has no
 *     "direction" and de-duplication needs string keys.
 * Q6. Can it be better than O(n^2)? -> Not in general (3Sum is believed to
 *     need about n^2 time); say so confidently.
 */
function threeSumClosest(input, target) {
  const nums = [...input].sort((a, b) => a - b);
  let best = nums[0] + nums[1] + nums[2];
  for (let i = 0; i < nums.length - 2; i++) {
    let l = i + 1;
    let r = nums.length - 1;
    while (l < r) {
      const sum = nums[i] + nums[l] + nums[r];
      if (Math.abs(sum - target) < Math.abs(best - target)) best = sum;
      if (sum === target) return sum;
      if (sum < target) l++;
      else r--;
    }
  }
  return best;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. `nums.sort()` without a compare function sorts as STRINGS:
 *        [-1, -4, 2, 10].sort() -> [-1, -4, 10, 2]   (wrong order!)
 *    Always use .sort((a, b) => a - b).
 * 2. Forgetting to skip duplicates for i -> [[-1,-1,2], [-1,-1,2]...].
 * 3. Skipping duplicates with `nums[i] === nums[i + 1]` (looking forward)
 *    for i — this skips valid triplets like [-1, -1, 2]. Look BACKWARD.
 * 4. After finding a triplet, moving only one pointer -> infinite loop or
 *    duplicate answers.
 * 5. Keeping the `nums[i] > 0` break when target isn't 0.
 * 6. Mutating the caller's array with sort when they didn't expect it —
 *    mention it, or copy first.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

// Normalise: sort each triplet and the list, so different orders compare equal.
const norm = (list) =>
  list.map((t) => [...t].sort((a, b) => a - b)).sort((x, y) => x.join(',').localeCompare(y.join(',')));

const approaches = {
  brute: threeSumBrute,
  twoPointers: threeSumTwoPointers,
  hashing: threeSumHashing,
  kSum: (nums) => kSum([...nums].sort((a, b) => a - b), 3, 0),
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: classic`, norm(fn([-1, 0, 1, 2, -1, -4])), norm([[-1, -1, 2], [-1, 0, 1]]));
  check(`${name}: none`, norm(fn([0, 1, 1])), []);
  check(`${name}: zeros`, norm(fn([0, 0, 0, 0])), [[0, 0, 0]]);
  check(`${name}: duplicates`, norm(fn([-2, 0, 0, 2, 2])), [[-2, 0, 2]]);
  check(`${name}: too short`, norm(fn([1, -1])), []);
  check(`${name}: all positive`, norm(fn([1, 2, 3, 4])), []);
}

console.log('\n--- follow-ups ---');
check('3Sum closest', threeSumClosest([-1, 2, 1, -4], 1), 2);
check('4Sum via kSum', norm(kSum([1, 0, -1, 0, -2, 2].sort((a, b) => a - b), 4, 0)),
  norm([[-2, -1, 1, 2], [-2, 0, 0, 2], [-1, 0, 0, 1]]));
