/**
 * ==========================================================================
 * Linked List | Q06: Remove the Nth Node From the End of a List
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given the head of a linked list and an integer n, remove the n-th node
 *    counting from the END (n = 1 means the last node) and return the head.
 *
 *    Examples:
 *      1->2->3->4->5, n = 2   =>  1->2->3->5      (removed 4)
 *      1, n = 1               =>  null            (list becomes empty)
 *      1->2, n = 2            =>  2               (removed the head!)
 *
 *    Constraints: 1 <= n <= length of list. Follow-up: do it in one pass.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "n-th from end" = index (length - n) from
 *      the start. To delete a node in a singly list we need the node BEFORE
 *      it. Ask: is n always valid? What if n > length?
 *    - Identifying the expected output: the (possibly new) head.
 *    - Thinking about a solution: simplest = count length, then walk to index
 *      length - n - 1 and skip. Two passes. One-pass idea: move a `fast`
 *      pointer n steps ahead, then move `fast` and `slow` together. When fast
 *      hits the end, slow is right before the target (the gap stays n).
 *    - Edge cases: removing the head (n === length), single node list,
 *      removing the last node (n = 1), invalid n.
 *    A dummy node before head makes "remove head" a normal case.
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
// 2. APPROACH 1 — BRUTE FORCE (two passes: count then delete)
// ==========================================================================
/*
 * Logic: pass 1 counts length L. The target is at index L - n from the
 * front. With a dummy node in front, walking (L - n) steps from dummy lands
 * exactly on the node BEFORE the target. Then skip it.
 *
 * Dry run: 1->2->3->4->5, n = 2
 *   L = 5, steps = 3, start at dummy
 *   | step | prev |
 *   |------|------|
 *   | 0    | D    |
 *   | 1    | 1    |
 *   | 2    | 2    |
 *   | 3    | 3    |  prev.next = 4 -> skip -> 3.next = 5
 *
 * Time: O(L) - about 2 passes. Space: O(1).
 */
function removeNthFromEndTwoPass(head, n) {
  let length = 0;
  for (let cur = head; cur; cur = cur.next) length++;
  if (n < 1 || n > length) return head; // invalid n: leave list unchanged
  const dummy = new Node(0, head);
  let prev = dummy;
  for (let i = 0; i < length - n; i++) prev = prev.next;
  prev.next = prev.next.next;
  return dummy.next;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (one pass, two pointers with a gap of n)
// ==========================================================================
/*
 * Why improve: the follow-up asks for one pass (e.g. a stream you cannot
 * re-read). We do not need the length if we keep a fixed-size "window".
 *
 * Logic:
 *   dummy -> head. fast = slow = dummy.
 *   Move fast n + 1 steps ahead (so the gap between slow and fast is n + 1).
 *   Move both until fast is null. Now slow is the node BEFORE the target.
 *   slow.next = slow.next.next. Return dummy.next.
 *
 * Dry run: D->1->2->3->4->5, n = 2 (fast moves 3 steps first)
 *   | phase        | slow | fast |
 *   |--------------|------|------|
 *   | start        | D    | D    |
 *   | after 3 steps| D    | 3    |
 *   | move         | 1    | 4    |
 *   | move         | 2    | 5    |
 *   | move         | 3    | null |  stop. slow.next (4) is removed.
 *
 * Time: O(L) - single pass. Space: O(1).
 * WHY it works: when fast falls off the end (position L+1 counting dummy as 0),
 * slow is n+1 behind it, at position L - n = the node just before the target.
 */
function removeNthFromEndOnePass(head, n) {
  const dummy = new Node(0, head);
  let fast = dummy;
  let slow = dummy;
  for (let i = 0; i <= n; i++) {
    if (!fast) return head; // n larger than length: nothing to remove
    fast = fast.next;
  }
  while (fast) {
    fast = fast.next;
    slow = slow.next;
  }
  slow.next = slow.next.next;
  return dummy.next;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Array of nodes: store every node, then the node before target is
 *    nodes[L - n - 1]. Pros: simple random access. Cons: O(L) memory.
 */
function removeNthFromEndArray(head, n) {
  const nodes = [];
  for (let cur = head; cur; cur = cur.next) nodes.push(cur);
  const idx = nodes.length - n;
  if (idx < 0 || idx >= nodes.length) return head;
  if (idx === 0) return head.next; // removing head
  nodes[idx - 1].next = nodes[idx].next;
  return head;
}

/*
 * B) Recursion: count positions on the way BACK from the end of the list.
 *    Each call returns "my position from the end". Pros: neat. Cons: O(L)
 *    call stack.
 */
function removeNthFromEndRecursive(head, n) {
  function helper(node) {
    if (!node) return 0;
    const posFromEnd = helper(node.next) + 1;
    // If the NEXT node is the target, unlink it.
    if (posFromEnd === n + 1) node.next = node.next.next;
    return posFromEnd;
  }
  const dummy = new Node(0, head);
  helper(dummy);
  return dummy.next;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: the one-pass two-pointer version with a
 * dummy node. Explain the two-pass version first in one sentence ("count,
 * then delete"), then show how the gap trick removes the counting pass.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Return the n-th node from the end (don't delete)." -> same gap trick,
 *    but move fast only n steps and start from head; return slow.
 * 2. "What if n can be larger than the length?" -> guard while moving fast
 *    (done above) and return head unchanged, or throw.
 * 3. "Why the dummy node?" -> removing the head needs a 'prev'; dummy
 *    provides one so there is no special-case branch.
 * 4. "Delete a node when you're given ONLY that node (not head)." -> copy the
 *    next node's value into it and skip next (can't work for the tail).
 * 5. "Rotate list right by k." -> similar: find (k % L)-th from end, cut and
 *    reattach.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Moving fast only n steps when slow starts at dummy -> slow ends ON the
 *    target, not before it (off by one). Either start both at dummy and move
 *    n+1, or count carefully.
 * 2. No dummy node -> crash/incorrect when removing the head (n === length).
 * 3. Returning `head` instead of `dummy.next` -> if head was removed, you
 *    return the deleted node.
 * 4. Not checking `fast` for null while advancing -> TypeError on invalid n.
 * 5. Confusing "n-th from end" (1-based) with a 0-based index.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [[1, 2, 3, 4, 5], 2, [1, 2, 3, 5]],
  [[1], 1, []],
  [[1, 2], 1, [1]],
  [[1, 2], 2, [2]], // remove head
  [[1, 2, 3], 3, [2, 3]],
  [[1, 2, 3], 5, [1, 2, 3]], // invalid n -> unchanged
];
for (const fn of [removeNthFromEndTwoPass, removeNthFromEndOnePass, removeNthFromEndArray, removeNthFromEndRecursive]) {
  for (const [arr, n, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(arr)}, n=${n})`, listToArray(fn(buildList(arr), n)), expected);
  }
}
