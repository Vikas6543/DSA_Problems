/**
 * ==========================================================================
 * Linked List | Q03: Find the Middle of a Linked List
 * Difficulty: Beginner
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given the head of a singly linked list, return the middle node.
 *    If there are two middle nodes (even length), return the SECOND one.
 *
 *    Examples:
 *      1 -> 2 -> 3 -> 4 -> 5        => node 3
 *      1 -> 2 -> 3 -> 4 -> 5 -> 6   => node 4   (second middle)
 *      1                            => node 1
 *
 *    Constraints: 1 <= nodes <= 100 (but think about huge lists too).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: we cannot do list[length/2] - there are no
 *      indexes. Ask: for even length, first or second middle? Empty list -> null?
 *    - Identifying the expected output: a NODE (not just the value).
 *    - Thinking about a solution: simplest = count nodes, then walk half of
 *      that. Two passes. Better = one pass with two pointers: "slow" moves
 *      1 step, "fast" moves 2 steps. When fast reaches the end, slow is at the
 *      middle (it travelled half the distance).
 *    - Edge cases: empty list, 1 node, 2 nodes, even vs odd length.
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

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (count, then walk half)
// ==========================================================================
/*
 * Logic: pass 1 counts nodes (n). The second middle is at index floor(n/2).
 * Pass 2 walks floor(n/2) steps from head.
 *
 * Dry run on 1->2->3->4->5->6:
 *   n = 6, target index = 3
 *   | step | cur |
 *   |------|-----|
 *   | 0    | 1   |
 *   | 1    | 2   |
 *   | 2    | 3   |
 *   | 3    | 4   |  <- return node 4
 *
 * Time: O(n) - about 1.5n steps (full pass + half pass).
 * Space: O(1).
 */
function middleNodeBrute(head) {
  let n = 0;
  for (let cur = head; cur; cur = cur.next) n++;
  let cur = head;
  for (let i = 0; i < Math.floor(n / 2); i++) cur = cur.next;
  return cur;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (slow & fast pointers / "tortoise and hare")
// ==========================================================================
/*
 * Why improve: still O(n), but ONE pass. This matters when the list is a
 * stream you can only walk once, and the slow/fast pattern is reused in many
 * other problems (cycle detection, palindrome list, reorder list).
 *
 * Logic: slow = fast = head. While fast and fast.next exist: slow += 1,
 * fast += 2. Return slow.
 *
 * Dry run on 1->2->3->4->5 (odd):
 *   | step | slow | fast |
 *   |------|------|------|
 *   | 0    | 1    | 1    |
 *   | 1    | 2    | 3    |
 *   | 2    | 3    | 5    |  fast.next is null -> stop, return 3
 *
 * Dry run on 1->2->3->4->5->6 (even):
 *   | 0    | 1    | 1    |
 *   | 1    | 2    | 3    |
 *   | 2    | 3    | 5    |
 *   | 3    | 4    | null |  fast is null -> stop, return 4 (second middle)
 *
 * Time: O(n) - fast walks the list once (n/2 loop iterations).
 * Space: O(1).
 * WHY it works: fast is always exactly twice as far as slow. When fast has
 * covered the whole list, slow has covered half of it.
 */
function middleNodeFastSlow(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Copy nodes into an array, return arr[floor(n/2)].
 *    Pros: dead simple, gives you random access afterwards.
 *    Cons: O(n) extra space.
 */
function middleNodeArray(head) {
  const nodes = [];
  for (let cur = head; cur; cur = cur.next) nodes.push(cur);
  return nodes[Math.floor(nodes.length / 2)] ?? null;
}

/*
 * B) FIRST middle for even length: start fast one step ahead
 *    (or loop while fast.next && fast.next.next). Needed when you want to
 *    split a list into two halves (merge sort on a list).
 */
function middleNodeFirstMiddle(head) {
  if (!head) return null;
  let slow = head;
  let fast = head;
  while (fast.next && fast.next.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: slow/fast pointers. One pass, O(1)
 * space, and it signals you know the pattern. Mention the counting approach
 * first as the "obvious" idea, then optimize.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Return the first middle instead." -> approach 3B.
 * 2. "Delete the middle node." -> keep a `prev` behind slow, then
 *    prev.next = slow.next (handle 1-node list -> return null).
 * 3. "Split the list into two halves." -> find first middle, second half
 *    starts at mid.next, then set mid.next = null.
 * 4. "Find the node at 1/3 of the list." -> fast moves 3 steps per slow step.
 * 5. "Where else is slow/fast used?" -> cycle detection (Q04), palindrome
 *    list (Q07), finding cycle start.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Loop condition `while (fast.next)` only -> crashes when fast becomes
 *    null on even lists (fast.next.next was null). Always check `fast && fast.next`.
 * 2. Returning slow.value when the question asks for the node (or vice versa).
 * 3. Mixing up first/second middle conditions.
 * 4. Off-by-one in brute force: walking n/2 - 1 steps gives the first middle.
 * 5. Forgetting the empty list case (head null).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const val = (node) => (node ? node.value : null);

const cases = [
  [[1, 2, 3, 4, 5], 3],
  [[1, 2, 3, 4, 5, 6], 4],
  [[1], 1],
  [[1, 2], 2],
  [[], null],
];
for (const fn of [middleNodeBrute, middleNodeFastSlow, middleNodeArray]) {
  for (const [input, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(input)})`, val(fn(buildList(input))), expected);
  }
}
check('first middle even', val(middleNodeFirstMiddle(buildList([1, 2, 3, 4, 5, 6]))), 3);
check('first middle odd', val(middleNodeFirstMiddle(buildList([1, 2, 3, 4, 5]))), 3);
check('first middle empty', middleNodeFirstMiddle(null), null);
