/**
 * ==========================================================================
 * Linked List | Q05: Merge Two Sorted Linked Lists
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You are given the heads of two linked lists, each sorted in ascending
 *    order. Merge them into ONE sorted list by splicing the existing nodes
 *    together, and return its head.
 *
 *    Examples:
 *      1->2->4  +  1->3->4   =>  1->1->2->3->4->4
 *      null     +  0         =>  0
 *      null     +  null      =>  null
 *
 *    Constraints: 0..50 nodes each, values -100..100.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it is the "merge" step of merge sort, but
 *      on lists. Ask: reuse nodes or create new ones? Are duplicates allowed?
 *      Stable order for equal values?
 *    - Identifying the expected output: head node of the merged list.
 *    - Thinking about a solution: simplest = dump all values into an array,
 *      sort, rebuild a list. That ignores the fact they are already sorted.
 *      Better = two pointers: compare the current heads, take the smaller,
 *      advance that list. A "dummy" starting node removes the special case
 *      of "which node is the head?".
 *    - Edge cases: one or both lists empty, lists of very different lengths,
 *      all values of one list smaller than the other, equal values.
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
// 2. APPROACH 1 — BRUTE FORCE (collect, sort, rebuild)
// ==========================================================================
/*
 * Logic: put every value from both lists into one array, sort numerically,
 * build a fresh list.
 *
 * Dry run: [1,2,4] + [1,3,4] -> values [1,2,4,1,3,4] -> sorted
 *   [1,1,2,3,4,4] -> list 1->1->2->3->4->4
 *
 * Time: O((n+m) log(n+m)) because of sort - if the total doubles, work a bit
 * more than doubles. Space: O(n+m) for the array and new nodes.
 * Limitation: wastes the "already sorted" information and creates new nodes.
 */
function mergeTwoListsBrute(l1, l2) {
  const values = [];
  for (let cur = l1; cur; cur = cur.next) values.push(cur.value);
  for (let cur = l2; cur; cur = cur.next) values.push(cur.value);
  values.sort((a, b) => a - b); // default sort is string-based! need comparator
  return buildList(values);
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (two pointers + dummy node)
// ==========================================================================
/*
 * Why improve: both inputs are sorted, so the smallest remaining value is
 * always at one of the two heads. One comparison per node -> linear time.
 *
 * Logic:
 *   dummy = new Node(0); tail = dummy
 *   while both lists have nodes:
 *     attach the smaller head to tail, advance that list, advance tail
 *   attach whatever is left (only one list can have leftovers; it is sorted)
 *   return dummy.next
 *
 * Dry run: l1 = 1->2->4, l2 = 1->3->4
 *   | l1 | l2 | pick     | merged so far   |
 *   |----|----|----------|-----------------|
 *   | 1  | 1  | l1 (<=)  | 1               |
 *   | 2  | 1  | l2       | 1 1             |
 *   | 2  | 3  | l1       | 1 1 2           |
 *   | 4  | 3  | l2       | 1 1 2 3         |
 *   | 4  | 4  | l1 (<=)  | 1 1 2 3 4       |
 *   | -  | 4  | leftover | 1 1 2 3 4 4     |
 *
 * Time: O(n+m) - each node is attached once. Space: O(1) - we only re-link
 * existing nodes (plus one dummy).
 * WHY the dummy helps: without it we would need an `if (!head)` check to
 * decide the first node. With it, every node is "attach after tail".
 * Using `<=` keeps equal values from l1 first (stable merge).
 */
function mergeTwoListsIterative(l1, l2) {
  const dummy = new Node(0);
  let tail = dummy;
  while (l1 && l2) {
    if (l1.value <= l2.value) {
      tail.next = l1;
      l1 = l1.next;
    } else {
      tail.next = l2;
      l2 = l2.next;
    }
    tail = tail.next;
  }
  tail.next = l1 || l2; // attach the remaining part in one go
  return dummy.next;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Recursive: the smaller head is the answer's head; its next is the merge
 *    of the rest.
 *    Pros: very short, easy to explain. Cons: O(n+m) call-stack depth;
 *    overflow risk on long lists.
 */
function mergeTwoListsRecursive(l1, l2) {
  if (!l1) return l2;
  if (!l2) return l1;
  if (l1.value <= l2.value) {
    l1.next = mergeTwoListsRecursive(l1.next, l2);
    return l1;
  }
  l2.next = mergeTwoListsRecursive(l1, l2.next);
  return l2;
}

/*
 * B) Merge K sorted lists by merging in pairs (divide and conquer).
 *    Each round halves the number of lists: O(N log k) total where N = all nodes.
 *    Pros: reuses mergeTwoLists. (A min-heap is the other common answer.)
 */
function mergeKLists(lists) {
  if (!lists.length) return null;
  let current = lists;
  while (current.length > 1) {
    const next = [];
    for (let i = 0; i < current.length; i += 2) {
      next.push(mergeTwoListsIterative(current[i], current[i + 1] || null));
    }
    current = next;
  }
  return current[0];
}

/*
 * C) Same idea on plain arrays (very common frontend variant: merge two
 *    sorted arrays of timestamps/events):
 */
function mergeSortedArrays(a, b) {
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) out.push(a[i] <= b[j] ? a[i++] : b[j++]);
  while (i < a.length) out.push(a[i++]);
  while (j < b.length) out.push(b[j++]);
  return out;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: the iterative dummy-node version. O(1)
 * extra space, no recursion limit, and the dummy-node trick is a reusable
 * pattern interviewers like to see. Offer the recursive one as a bonus.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Merge k sorted lists." -> pairwise merging (3B) or a min-heap. O(N log k).
 * 2. "Lists sorted descending?" -> flip the comparison to >=.
 * 3. "Remove duplicates while merging." -> skip a node if its value equals
 *    tail.value.
 * 4. "Sort a linked list." -> merge sort: split with slow/fast (Q03), sort
 *    each half, merge with this function. O(n log n), O(log n) stack.
 * 5. "Don't modify the inputs." -> create new nodes: tail.next = new Node(v).
 * 6. "Merge two sorted arrays in place (nums1 has extra space)." -> fill from
 *    the END with three pointers to avoid overwriting.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting to attach the leftover list (`tail.next = l1 || l2`) -> lost nodes.
 * 2. Forgetting `tail = tail.next` -> every node overwrites dummy.next.
 * 3. Returning `dummy` instead of `dummy.next` -> extra 0 at the front.
 * 4. In brute force: `values.sort()` without comparator sorts as strings:
 *        [10, 9, 1].sort()  // [1, 10, 9]
 * 5. Looping with `while (l1 || l2)` and then reading l1.value when l1 is null.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const cases = [
  [[1, 2, 4], [1, 3, 4], [1, 1, 2, 3, 4, 4]],
  [[], [0], [0]],
  [[], [], []],
  [[5, 6, 7], [1, 2], [1, 2, 5, 6, 7]],
  [[-3, 10], [-10, 0, 10, 20], [-10, -3, 0, 10, 10, 20]],
];
for (const fn of [mergeTwoListsBrute, mergeTwoListsIterative, mergeTwoListsRecursive]) {
  for (const [a, b, expected] of cases) {
    check(`${fn.name}(${JSON.stringify(a)}, ${JSON.stringify(b)})`, listToArray(fn(buildList(a), buildList(b))), expected);
  }
}
check(
  'mergeKLists',
  listToArray(mergeKLists([buildList([1, 4, 5]), buildList([1, 3, 4]), buildList([2, 6])])),
  [1, 1, 2, 3, 4, 4, 5, 6]
);
check('mergeKLists empty', mergeKLists([]), null);
check('mergeSortedArrays', mergeSortedArrays([1, 3, 5], [2, 4, 6, 8]), [1, 2, 3, 4, 5, 6, 8]);
