/**
 * ==========================================================================
 * Linked List | Q07: Palindrome Linked List
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given the head of a singly linked list, return true if it reads the same
 *    forwards and backwards.
 *
 *    Examples:
 *      1->2->2->1      => true
 *      1->2->3->2->1   => true
 *      1->2            => false
 *
 *    Constraints: up to 10^5 nodes. Follow-up: O(n) time and O(1) space.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: with an array you would compare arr[i]
 *      with arr[n-1-i]. A singly list cannot walk backwards. Ask: may I
 *      modify the list temporarily? Is an empty list a palindrome (yes)?
 *    - Identifying the expected output: boolean.
 *    - Thinking about a solution: simplest = copy values to an array and use
 *      two pointers. O(n) space. For O(1) space combine two earlier patterns:
 *        1. find the middle with slow/fast (Q03)
 *        2. reverse the second half (Q02)
 *        3. compare first half and reversed second half node by node
 *        4. (good manners) reverse the second half back to restore the input
 *    - Edge cases: empty list, one node, two nodes equal/unequal, odd vs even
 *      length.
 */

class Node {
  constructor(value, next = null) {
    this.value = value;
    this.next = next;
  }
}
function buildList(arr) {
  let head = null;
  for (let i = arr.length - 1; i >= 0; i--) head = new Node(arr[i], head);
  return head;
}
function listToArray(head) {
  const out = [];
  for (let cur = head; cur; cur = cur.next) out.push(cur.value);
  return out;
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (copy to array + two pointers)
// ==========================================================================
/*
 * Logic: push all values into an array. Compare from both ends moving inward.
 *
 * Dry run on 1->2->3->2->1 -> vals [1,2,3,2,1]
 *   | i | j | vals[i] | vals[j] | equal |
 *   |---|---|---------|---------|-------|
 *   | 0 | 4 | 1       | 1       | yes   |
 *   | 1 | 3 | 2       | 2       | yes   |
 *   | 2 | 2 | stop (i >= j)            -> true
 *
 * Time: O(n). Space: O(n) - array as long as the list.
 */
function isPalindromeArray(head) {
  const vals = [];
  for (let cur = head; cur; cur = cur.next) vals.push(cur.value);
  for (let i = 0, j = vals.length - 1; i < j; i++, j--) {
    if (vals[i] !== vals[j]) return false;
  }
  return true;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (middle + reverse second half, O(1) space)
// ==========================================================================
/*
 * Why improve: the follow-up asks for O(1) extra space.
 *
 * Logic:
 *   1. slow/fast to find the END of the first half (first middle).
 *   2. Reverse the list starting at firstHalfEnd.next.
 *   3. Walk p1 from head and p2 from the reversed half; compare values
 *      until p2 is null (second half is equal or 1 shorter).
 *   4. Reverse the second half again and reattach (restore input).
 *
 * Dry run on 1->2->2->1:
 *   first-half end = node 2 (index 1); second half = 2->1 -> reversed 1->2
 *   | p1 | p2 | equal |
 *   |----|----|-------|
 *   | 1  | 1  | yes   |
 *   | 2  | 2  | yes   |
 *   p2 null -> true. Restore: 1->2->2->1
 *
 * Dry run on 1->2->3->2->1 (odd): first-half end = 3; second half 2->1 ->
 *   reversed 1->2. Compare 1==1, 2==2 -> true. Middle 3 is never compared
 *   (it matches itself).
 *
 * Time: O(n) - a few linear passes. Space: O(1) - only pointers.
 * WHY it works: a palindrome's second half reversed equals its first half.
 */
function reverse(head) {
  let prev = null;
  let cur = head;
  while (cur) {
    const next = cur.next;
    cur.next = prev;
    prev = cur;
    cur = next;
  }
  return prev;
}
function endOfFirstHalf(head) {
  let slow = head;
  let fast = head;
  while (fast.next && fast.next.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}
function isPalindromeOptimized(head) {
  if (!head || !head.next) return true;
  const firstEnd = endOfFirstHalf(head);
  const secondStart = reverse(firstEnd.next);

  let p1 = head;
  let p2 = secondStart;
  let result = true;
  while (p2) {
    if (p1.value !== p2.value) {
      result = false;
      break; // don't return yet - we still restore the list below
    }
    p1 = p1.next;
    p2 = p2.next;
  }
  firstEnd.next = reverse(secondStart); // restore original list
  return result;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Stack: push the values, then walk again popping (pop gives reverse
 *    order). Same O(n) space as the array; nice when you think "reverse = stack".
 */
function isPalindromeStack(head) {
  const stack = [];
  for (let cur = head; cur; cur = cur.next) stack.push(cur.value);
  for (let cur = head; cur; cur = cur.next) {
    if (cur.value !== stack.pop()) return false;
  }
  return true;
}

/*
 * B) Recursion with a "front" pointer: recursion reaches the end first, so
 *    on the way back we see nodes from the END, while `front` moves forward.
 *    Pros: clever, no explicit array. Cons: O(n) call-stack space (still not
 *    O(1)), stack overflow on long lists.
 */
function isPalindromeRecursive(head) {
  let front = head;
  function check(node) {
    if (!node) return true;
    if (!check(node.next)) return false;
    if (node.value !== front.value) return false;
    front = front.next;
    return true;
  }
  return check(head);
}

/*
 * C) String join (only for primitive single-char-safe values):
 *    const s = listToArray(head).join(',');  compare to reversed join.
 *    Cons: breaks for objects; extra string memory.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: say the array approach first (30 seconds),
 * then implement the O(1)-space middle + reverse approach - it shows you can
 * combine patterns. Mention restoring the list (interviewers notice!).
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why restore the list?" -> the caller owns the list; mutating input is
 *    a side effect, and in concurrent code others may be reading it.
 * 2. "Is a string a palindrome ignoring case and non-alphanumerics?" -> two
 *    pointers on the string, skipping non-alphanumerics.
 * 3. "What about a doubly linked list?" -> walk from head and tail inward;
 *    O(1) space with no reversing.
 * 4. "Reorder list L0->Ln->L1->Ln-1..." -> same 3 steps: middle, reverse
 *    second half, then weave the two halves.
 * 5. "Check palindrome of a number without converting to string." -> reverse
 *    half of the digits with % 10 and compare.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Reversing the WHOLE list and comparing with itself - you destroyed the
 *    original, so you are comparing the list to itself (always true).
 * 2. Wrong middle for even lengths -> halves of unequal size, comparison off.
 * 3. Returning early before restoring the list.
 * 4. Comparing nodes (p1 === p2) instead of values.
 * 5. Recursive version: forgetting that `front` must be shared (outer
 *    variable), not passed by value.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [[1, 2, 2, 1], true],
  [[1, 2, 3, 2, 1], true],
  [[1, 2], false],
  [[1], true],
  [[], true],
  [[1, 2, 3, 1], false],
  [['a', 'b', 'a'], true],
];
for (const fn of [isPalindromeArray, isPalindromeOptimized, isPalindromeStack, isPalindromeRecursive]) {
  for (const [arr, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(arr)})`, fn(buildList(arr)), expected);
  }
}
const original = buildList([1, 2, 3, 4, 2, 1]);
isPalindromeOptimized(original);
check('optimized restores the list', listToArray(original), [1, 2, 3, 4, 2, 1]);
