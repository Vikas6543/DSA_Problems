/**
 * ==========================================================================
 * DSA Patterns (Two/Three Pointers) | Q05: Sort Colors (Dutch National Flag)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given an array with only 0s, 1s and 2s (red, white, blue), sort it
 *    IN-PLACE so all 0s come first, then 1s, then 2s. Don't use the built-in
 *    sort. Ideally do it in ONE pass with O(1) extra space.
 *
 *    Examples:
 *      [2, 0, 2, 1, 1, 0] -> [0, 0, 1, 1, 2, 2]
 *      [2, 0, 1]          -> [0, 1, 2]
 *      [1]                -> [1]
 *
 *    Constraints: 1 <= n <= 300 (LeetCode 75), values are only 0, 1, 2.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *
 *    RECOGNISE THE PATTERN (Three-way partition / Dutch National Flag):
 *      Signals in the problem statement:
 *        - Values come from a TINY fixed set (2 or 3 categories).
 *        - "Group / partition / segregate" (e.g. negatives | zeros | positives,
 *          "move all X to the front and Y to the back").
 *        - "One pass", "in-place", "without library sort".
 *      Think: three regions growing inside the array, managed by pointers
 *      low, mid, high. Same idea as quicksort's partition step with a pivot.
 *
 *    - Understanding the question: Only 0/1/2? In-place required? Is one pass
 *      required, or is two passes OK? (Counting sort = two passes.)
 *    - Identifying the expected output: the same array, mutated (we also
 *      return it for convenience).
 *    - Thinking about a solution: arr.sort() works but is O(n log n) and is
 *      "not allowed". Counting sort: count each colour, rewrite — 2 passes.
 *      DNF: one pass, swapping into place.
 *    - Edge cases: single element, all same colour, already sorted, reverse
 *      sorted, no 1s at all.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (comparison sort)
// ==========================================================================
/*
 * Logic: just sort numerically. For the interview, write a simple sort
 * (here: bubble sort) to show you know the cost, or mention arr.sort().
 *
 * Dry run (bubble sort) on [2, 0, 1]:
 *   pass 1: (2,0) swap -> [0,2,1]; (2,1) swap -> [0,1,2]
 *   pass 2: no swaps -> done.
 *
 * Time: O(n^2) for bubble sort (O(n log n) with built-in sort) — ignores the
 *       fact that there are only 3 distinct values.
 * Space: O(1).
 */
function sortColorsBrute(nums) {
  for (let i = 0; i < nums.length; i++) {
    let swapped = false;
    for (let j = 0; j < nums.length - 1 - i; j++) {
      if (nums[j] > nums[j + 1]) {
        [nums[j], nums[j + 1]] = [nums[j + 1], nums[j]];
        swapped = true;
      }
    }
    if (!swapped) break;
  }
  return nums;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Dutch National Flag, one pass)
// ==========================================================================
/*
 * Logic — keep FOUR regions at all times:
 *     [0 .. low-1]      all 0s
 *     [low .. mid-1]    all 1s
 *     [mid .. high]     UNKNOWN (not yet looked at)
 *     [high+1 .. n-1]   all 2s
 *   Look at nums[mid]:
 *     0 -> swap with nums[low]; low++, mid++   (a 1 (or the same 0) came back
 *                                               to mid, already processed)
 *     1 -> already in the right region; mid++
 *     2 -> swap with nums[high]; high--        (DON'T move mid: the value we
 *                                               swapped in is UNKNOWN)
 *   Stop when mid > high (no unknowns left).
 *
 * WHY mid doesn't advance on a 2: the element arriving from `high` hasn't
 * been inspected yet — it could be 0, 1 or 2. When we swap with `low`, the
 * element arriving is from the "1s" region (or mid itself), already checked.
 *
 * Dry run: [2, 0, 2, 1, 1, 0]
 *   | low | mid | high | nums[mid] | action          | array             |
 *   |  0  |  0  |  5   |    2      | swap(0,5) high--| [0,0,2,1,1,2]     |
 *   |  0  |  0  |  4   |    0      | swap(0,0) l++m++| [0,0,2,1,1,2]     |
 *   |  1  |  1  |  4   |    0      | swap(1,1) l++m++| [0,0,2,1,1,2]     |
 *   |  2  |  2  |  4   |    2      | swap(2,4) high--| [0,0,1,1,2,2]     |
 *   |  2  |  2  |  3   |    1      | mid++           |                   |
 *   |  2  |  3  |  3   |    1      | mid++           |                   |
 *   |  2  |  4  |  3   |  stop (mid > high)          | [0,0,1,1,2,2]     |
 *
 * Time: O(n) — every step either moves mid forward or high backward, so the
 *       unknown region shrinks by 1 each step. Space: O(1).
 */
function sortColorsDNF(nums) {
  let low = 0;
  let mid = 0;
  let high = nums.length - 1;

  while (mid <= high) {
    if (nums[mid] === 0) {
      [nums[low], nums[mid]] = [nums[mid], nums[low]];
      low++;
      mid++;
    } else if (nums[mid] === 1) {
      mid++;
    } else {
      [nums[mid], nums[high]] = [nums[high], nums[mid]];
      high--;
    }
  }
  return nums;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Counting sort — two passes, O(n) time, O(1) space (3 counters).
 *     Pros: dead simple, hard to get wrong, extends to k colours (O(k) space).
 *     Cons: two passes; doesn't work if items carry extra data (objects with
 *     a colour field) because we rewrite values instead of moving items.
 */
function sortColorsCounting(nums) {
  const count = [0, 0, 0];
  for (const n of nums) count[n]++;
  let i = 0;
  for (let color = 0; color < 3; color++) {
    for (let c = 0; c < count[color]; c++) nums[i++] = color;
  }
  return nums;
}

/*
 * (b) Two-pass partition — first push all 0s to the front (read/write
 *     pointer like Q02), then push all 1s right after them.
 *     Pros: reuses a simpler pattern. Cons: two passes.
 */
function sortColorsTwoPass(nums) {
  let write = 0;
  for (const target of [0, 1]) {
    for (let read = write; read < nums.length; read++) {
      if (nums[read] === target) {
        [nums[write], nums[read]] = [nums[read], nums[write]];
        write++;
      }
    }
  }
  return nums;
}

/*
 * (c) Built-in: nums.sort((a, b) => a - b) — O(n log n). Fine in product
 *     code, not what the interviewer wants here.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Start by saying "counting sort works in two passes", then implement the
 *   one-pass Dutch National Flag and explain the four regions. Drawing the
 *   regions [0s | 1s | unknown | 2s] is the clearest way to explain it.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Partition around a pivot: < p, === p, > p? -> Same DNF with
 *     comparisons instead of 0/1/2 (this is 3-way quicksort partition).
 * Q2. Items are objects like {id, color}? -> DNF still works (it swaps whole
 *     items); counting sort does not (it would lose ids) unless you bucket.
 * Q3. k colours instead of 3? -> Counting sort O(n + k), or repeated
 *     partitioning / "rainbow sort" O(n log k).
 * Q4. Is DNF stable? -> No: swaps can reorder equal items. If stability
 *     matters, use bucket-by-colour arrays (O(n) space).
 * Q5. Segregate negatives and positives in-place? -> Two-way version
 *     (low + high pointers only).
 */
function threeWayPartition(arr, pivot) {
  let low = 0;
  let mid = 0;
  let high = arr.length - 1;
  while (mid <= high) {
    if (arr[mid] < pivot) {
      [arr[low], arr[mid]] = [arr[mid], arr[low]];
      low++;
      mid++;
    } else if (arr[mid] > pivot) {
      [arr[mid], arr[high]] = [arr[high], arr[mid]];
      high--;
    } else mid++;
  }
  return arr;
}

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Incrementing mid after swapping with high:
 *        else { swap(mid, high); high--; mid++; }   // WRONG
 *    [1, 2, 0]: the 2 is swapped with the 0, mid skips past the 0 without
 *    inspecting it -> result [1, 0, 2] (wrong).
 * 2. Loop condition `mid < high` instead of `mid <= high` — the last unknown
 *    element is never checked ([1, 0] stays unsorted).
 * 3. Starting high at nums.length (out of bounds) instead of length - 1.
 * 4. Using nums.sort() with no compare function and calling it "O(n)".
 * 5. Creating a new array (filter 0s, 1s, 2s and concat) when the question
 *    says in-place.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

const approaches = {
  brute: sortColorsBrute,
  dnf: sortColorsDNF,
  counting: sortColorsCounting,
  twoPass: sortColorsTwoPass,
};

for (const [name, fn] of Object.entries(approaches)) {
  console.log(`\n--- ${name} ---`);
  check(`${name}: classic`, fn([2, 0, 2, 1, 1, 0]), [0, 0, 1, 1, 2, 2]);
  check(`${name}: [2,0,1]`, fn([2, 0, 1]), [0, 1, 2]);
  check(`${name}: single`, fn([1]), [1]);
  check(`${name}: all same`, fn([2, 2, 2]), [2, 2, 2]);
  check(`${name}: no 1s`, fn([2, 0, 2, 0]), [0, 0, 2, 2]);
  check(`${name}: [1,0]`, fn([1, 0]), [0, 1]);
  check(`${name}: reverse`, fn([2, 2, 1, 1, 0, 0]), [0, 0, 1, 1, 2, 2]);
}

console.log('\n--- follow-ups ---');
check('3-way partition pivot 5', threeWayPartition([7, 5, 1, 9, 5, 3], 5).map((x) => (x < 5 ? '<' : x > 5 ? '>' : '=')),
  ['<', '<', '=', '=', '>', '>']);

const mutated = [2, 1, 0];
sortColorsDNF(mutated);
check('DNF mutates in place', mutated, [0, 1, 2]);
