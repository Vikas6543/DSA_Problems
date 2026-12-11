/**
 * ==========================================================================
 * Linked List | Q02: Reverse a Linked List
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given the head of a singly linked list, reverse it and return the new head.
 *
 *    Examples:
 *      1 -> 2 -> 3 -> 4 -> 5   =>   5 -> 4 -> 3 -> 2 -> 1
 *      1 -> 2                  =>   2 -> 1
 *      null (empty)            =>   null
 *
 *    Constraints: 0 <= nodes <= 5000. Ideally O(1) extra space.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: we must change the direction of every
 *      arrow. Ask: may I modify the list in place, or must I return a new one?
 *    - Identifying the expected output: the NEW head node (the old tail).
 *    - Thinking about a solution: simplest = copy values into an array,
 *      reverse the array, write values back. Better = flip `next` pointers
 *      one by one while walking, using three variables: prev, cur, next.
 *    - Edge cases: empty list, one node, two nodes, very long list (recursion
 *      depth!).
 *
 *    Picture to keep in your head:
 *      null <- 1    2 -> 3 -> null       (in the middle of reversing)
 *              ^    ^
 *             prev  cur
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
// 2. APPROACH 1 — BRUTE FORCE (copy to array, write back)
// ==========================================================================
/*
 * Logic: walk the list and push every value into an array. Walk the list a
 * second time and overwrite each node's value by popping from the array
 * (pop gives values from the end -> reversed order).
 *
 * Dry run on 1 -> 2 -> 3:
 *   values = [1, 2, 3]
 *   | node | pop() | node becomes |
 *   |------|-------|--------------|
 *   | 1st  | 3     | 3            |
 *   | 2nd  | 2     | 2            |
 *   | 3rd  | 1     | 1            |
 *   => 3 -> 2 -> 1 (same nodes, swapped values)
 *
 * Time: O(n) - two passes. Space: O(n) - the array grows with the list.
 * Limitation: we changed VALUES, not links. If an interviewer says "nodes are
 * referenced elsewhere" or "values are huge objects", this is not accepted.
 */
function reverseListBrute(head) {
  const values = [];
  for (let cur = head; cur; cur = cur.next) values.push(cur.value);
  for (let cur = head; cur; cur = cur.next) cur.value = values.pop();
  return head;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (iterative pointer reversal)
// ==========================================================================
/*
 * Why improve: we want O(1) extra space and to really reverse the links.
 *
 * Logic: keep `prev` (already reversed part, starts null) and `cur`
 * (the node we are working on). For each node:
 *   1. save next = cur.next        (otherwise we lose the rest of the list)
 *   2. cur.next = prev             (flip the arrow)
 *   3. prev = cur                  (reversed part grows by one)
 *   4. cur = next                  (move forward)
 * When cur is null, prev is the new head.
 *
 * Dry run on 1 -> 2 -> 3:
 *   | step | cur | next | after flip           | prev |
 *   |------|-----|------|----------------------|------|
 *   | 1    | 1   | 2    | 1 -> null            | 1    |
 *   | 2    | 2   | 3    | 2 -> 1 -> null       | 2    |
 *   | 3    | 3   | null | 3 -> 2 -> 1 -> null  | 3    |
 *   cur = null -> return prev (3)
 *
 * Time: O(n) - each node visited once. Space: O(1) - only three variables.
 * WHY it works: at every moment, `prev` is a correctly reversed list of all
 * nodes seen so far, and `cur` is the untouched remainder. We move one node
 * from the remainder to the front of the reversed part each step.
 */
function reverseListIterative(head) {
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

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Recursive: "reverse the rest, then hook myself at the end of it".
 *    reverse(1->2->3): reverse(2->3) returns 3->2, and node 2 is now the tail
 *    of that reversed part. So head.next.next = head (2.next = 1) and
 *    head.next = null.
 *    Pros: elegant, short. Cons: O(n) call-stack space; a 100k-node list can
 *    throw "Maximum call stack size exceeded".
 */
function reverseListRecursive(head) {
  if (!head || !head.next) return head; // empty or last node = new head
  const newHead = reverseListRecursive(head.next);
  head.next.next = head; // the node after me now points back to me
  head.next = null; // I become the tail (for now)
  return newHead;
}

/*
 * B) Destructuring swap (same as iterative, compact one-liner):
 *    Pros: short. Cons: harder to read under pressure; order of assignment
 *    matters - JS evaluates the right side first, then assigns left to right.
 */
function reverseListDestructure(head) {
  let prev = null;
  let cur = head;
  while (cur) [cur.next, prev, cur] = [prev, cur, cur.next];
  return prev;
}

/*
 * C) Build a NEW reversed list (non-mutating): prepend each value to a new list.
 *    Pros: original list untouched (immutable style, like React state).
 *    Cons: O(n) extra space.
 */
function reverseListCopy(head) {
  let newHead = null;
  for (let cur = head; cur; cur = cur.next) newHead = new Node(cur.value, newHead);
  return newHead;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: the iterative prev/cur/next version.
 * It is O(1) space, no stack overflow risk, and is the answer interviewers
 * look for. Mention the recursive one as an alternative and its stack cost.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Reverse only positions left..right." -> walk to node before `left`,
 *    reverse (right-left+1) nodes with the same loop, reconnect both ends.
 * 2. "Reverse in groups of k." -> reverse k at a time, connect the previous
 *    group's tail to the new group head; leave the last partial group as is.
 * 3. "Do it without mutating the input." -> approach 3C.
 * 4. "Why can recursion fail?" -> each call adds a stack frame; JS stack
 *    limit is ~10k frames, so very long lists overflow.
 * 5. "Reverse a doubly linked list." -> swap prev and next of each node.
 * 6. "Check if a list is a palindrome." -> reverse the second half (see Q07).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not saving `next` before flipping:
 *        cur.next = prev; cur = cur.next;   // WRONG: goes BACKWARD to prev
 * 2. Returning `head` or `cur` instead of `prev` (cur is null at the end,
 *    head is now the tail).
 * 3. Recursive: forgetting `head.next = null` -> creates a cycle 1 <-> 2.
 * 4. Destructuring in the wrong order, e.g. [prev, cur, cur.next] = ...
 *    assigns cur first, then writes cur.next on the NEW cur.
 * 5. Not handling the empty list (head === null) in recursive version.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const approaches = {
  reverseListBrute,
  reverseListIterative,
  reverseListRecursive,
  reverseListDestructure,
  reverseListCopy,
};
const cases = [
  [[1, 2, 3, 4, 5], [5, 4, 3, 2, 1]],
  [[1, 2], [2, 1]],
  [[7], [7]],
  [[], []],
];
for (const [name, fn] of Object.entries(approaches)) {
  for (const [input, expected] of cases) {
    check(`${name}(${JSON.stringify(input)})`, listToArray(fn(buildList(input))), expected);
  }
}

// Non-mutating check for the copy version
const original = buildList([1, 2, 3]);
reverseListCopy(original);
check('reverseListCopy leaves original untouched', listToArray(original), [1, 2, 3]);

// Long list: iterative handles it, recursive may overflow
const big = buildList(Array.from({ length: 100000 }, (_, i) => i));
check('iterative on 100k nodes (first value)', reverseListIterative(big).value, 99999);
try {
  reverseListRecursive(buildList(Array.from({ length: 100000 }, (_, i) => i)));
  console.log('INFO - recursive survived 100k nodes on this machine');
} catch (e) {
  console.log('INFO - recursive overflowed on 100k nodes (expected):', e.constructor.name);
}
