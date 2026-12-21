/**
 * ==========================================================================
 * Linked List | Q04: Detect a Cycle in a Linked List (and find where it starts)
 * Difficulty: Intermediate
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given the head of a linked list, return true if some node's `next`
 *    points back to an earlier node (a cycle), otherwise false.
 *    Part 2: return the node where the cycle STARTS (or null).
 *
 *    Examples:
 *      3 -> 2 -> 0 -> -4 -> (back to 2)   => true, cycle starts at node 2
 *      1 -> 2 -> (back to 1)              => true, starts at node 1
 *      1 -> 2 -> 3 -> null                => false, null
 *
 *    Constraints: up to 10^4 nodes. Follow-up: O(1) memory.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: if there is a cycle, a normal
 *      `while (cur)` loop NEVER ends. So we need a way to notice "I have been
 *      here before". Ask: can values repeat? (Yes - so compare NODES, not values.)
 *    - Identifying the expected output: boolean for part 1, node for part 2.
 *    - Thinking about a solution: simplest = remember every node in a Set;
 *      if we see one again -> cycle. Improve to O(1) space with Floyd's
 *      tortoise & hare: a fast pointer (2 steps) will eventually lap a slow
 *      pointer (1 step) inside a cycle, like runners on a circular track.
 *    - Edge cases: empty list, single node with no cycle, single node
 *      pointing to itself, cycle back to head, cycle at the very end.
 *
 *    Frontend link: the same idea detects circular references in objects
 *    (JSON.stringify throws "Converting circular structure to JSON") - a
 *    deep clone uses a WeakMap/Set of visited objects, exactly approach 1.
 */

class Node {
  constructor(value, next = null) {
    this.value = value;
    this.next = next;
  }
}
// Build a list from an array; if pos >= 0, the tail links back to node at index pos.
function buildListWithCycle(arr, pos = -1) {
  const nodes = arr.map((v) => new Node(v));
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].next = nodes[i + 1];
  if (pos >= 0 && nodes.length) nodes[nodes.length - 1].next = nodes[pos];
  return { head: nodes[0] || null, nodes };
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (remember visited nodes in a Set)
// ==========================================================================
/*
 * Logic: walk the list. Before moving on, check if the current node is
 * already in `seen`. If yes -> cycle (and this node is the cycle start, since
 * it is the FIRST node we meet twice). If we reach null -> no cycle.
 *
 * Dry run on 3 -> 2 -> 0 -> -4 -> (2):
 *   | cur | in seen? | seen after       |
 *   |-----|----------|------------------|
 *   | 3   | no       | {3}              |
 *   | 2   | no       | {3,2}            |
 *   | 0   | no       | {3,2,0}          |
 *   | -4  | no       | {3,2,0,-4}       |
 *   | 2   | YES      | -> cycle, start = node 2
 *
 * Time: O(n) - each node visited once. Space: O(n) - Set grows with the list.
 */
function hasCycleSet(head) {
  const seen = new Set();
  for (let cur = head; cur; cur = cur.next) {
    if (seen.has(cur)) return true;
    seen.add(cur);
  }
  return false;
}
function detectCycleStartSet(head) {
  const seen = new Set();
  for (let cur = head; cur; cur = cur.next) {
    if (seen.has(cur)) return cur;
    seen.add(cur);
  }
  return null;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Floyd's tortoise and hare)
// ==========================================================================
/*
 * Why improve: the Set uses O(n) memory. We can detect a cycle with just two
 * pointers.
 *
 * Part 1 logic: slow moves 1, fast moves 2. If there is no cycle, fast hits
 * null. If there is a cycle, both end up circling, and each step the gap
 * between them shrinks by 1, so fast MUST land on slow (it cannot jump over).
 *
 * Dry run on 3 -> 2 -> 0 -> -4 -> (2):
 *   | step | slow | fast |
 *   |------|------|------|
 *   | 0    | 3    | 3    |
 *   | 1    | 2    | 0    |
 *   | 2    | 0    | 2    |  (fast: -4 -> 2)
 *   | 3    | -4   | -4   |  meet -> cycle!
 *
 * Part 2 (cycle start): after they meet, put one pointer back at head. Move
 * both ONE step at a time. Where they meet again is the start of the cycle.
 *
 * WHY (simple math): let a = distance head -> cycle start, b = start -> meeting
 * point, c = cycle length. Slow walked a + b. Fast walked 2(a + b), which is
 * a + b plus some full laps k*c. So a + b = k*c  =>  a = k*c - b.
 * "k*c - b" is exactly the distance from the meeting point forward to the
 * cycle start (going around). So a walker from head and a walker from the
 * meeting point arrive at the start at the same time.
 *
 * Continuing dry run: meeting at -4. p1 = head(3), p2 = -4
 *   | p1 | p2 |
 *   | 3  | -4 |
 *   | 2  | 2  |  -> start = node 2
 *
 * Time: O(n). Space: O(1).
 */
function hasCycleFloyd(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true; // compare references, not values
  }
  return false;
}

function detectCycleStartFloyd(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) {
      let p = head;
      while (p !== slow) {
        p = p.next;
        slow = slow.next;
      }
      return p;
    }
  }
  return null;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Mark visited nodes by mutating them (e.g. node.visited = true).
 *    Pros: O(1) extra structures. Cons: MUTATES input (bad practice, breaks
 *    other code using the list); must clean up after.
 */
function hasCycleMarking(head) {
  const MARK = Symbol('visited'); // Symbol avoids clashing with real props
  let found = false;
  let cur = head;
  while (cur) {
    if (cur[MARK]) { found = true; break; }
    cur[MARK] = true;
    cur = cur.next;
  }
  // cleanup so we leave the input as we found it
  for (let c = head; c && c[MARK]; c = c.next) delete c[MARK];
  return found;
}

/*
 * B) Cycle length: after Floyd's meeting, keep one pointer still and walk the
 *    other until it comes back, counting steps.
 */
function cycleLength(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) {
      let len = 1;
      for (let p = slow.next; p !== slow; p = p.next) len++;
      return len;
    }
  }
  return 0;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW: start by saying the Set idea (shows you
 * understand the problem), then code Floyd's algorithm. Be ready to explain
 * the a = k*c - b reasoning for finding the start - that is the follow-up.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why can't fast skip over slow?" -> relative speed is 1 step per move,
 *    so the gap decreases 1 at a time and must hit 0.
 * 2. "Would fast = 3 steps work?" -> it detects cycles too, but may skip
 *    slow some laps; the start-finding math changes. Stick with 2.
 * 3. "Find the cycle length." -> approach 3B.
 * 4. "Remove the cycle." -> find start, then walk around the loop to the node
 *    whose next is the start, set its next = null.
 * 5. "Find a duplicate number in an array of 1..n (LeetCode 287)." -> treat
 *    i -> nums[i] as `next`, run Floyd: same algorithm!
 * 6. "Detect circular references in a JS object." -> DFS with a WeakSet of
 *    objects on the current path.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Comparing values (slow.value === fast.value) - duplicate values give
 *    false positives. Compare node references.
 * 2. Checking slow === fast BEFORE moving (they both start at head -> instant
 *    false "cycle").
 * 3. Loop condition only `fast.next` -> crash on null fast.
 * 4. In part 2, moving the head pointer 2 steps (both must move 1 step).
 * 5. Writing `while (cur)` to print a cyclic list -> infinite loop / frozen tab.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

// [values, pos (-1 = no cycle), expected start index or -1]
const cases = [
  [[3, 2, 0, -4], 1],
  [[1, 2], 0],
  [[1], 0], // self loop
  [[1], -1],
  [[1, 2, 3, 4, 5], -1],
  [[1, 1, 1, 1], 3], // duplicate values, cycle at the end (tail -> itself)
  [[], -1],
];
for (const [arr, pos] of cases) {
  const label = `${JSON.stringify(arr)} pos=${pos}`;
  for (const fn of [hasCycleSet, hasCycleFloyd, hasCycleMarking]) {
    const { head } = buildListWithCycle(arr, pos);
    check(`${fn.name} ${label}`, fn(head), pos >= 0);
  }
  for (const fn of [detectCycleStartSet, detectCycleStartFloyd]) {
    const { head, nodes } = buildListWithCycle(arr, pos);
    const start = fn(head);
    check(`${fn.name} ${label}`, start === (pos >= 0 ? nodes[pos] : null), true);
  }
}
check('cycleLength [3,2,0,-4] pos=1', cycleLength(buildListWithCycle([3, 2, 0, -4], 1).head), 3);
check('cycleLength no cycle', cycleLength(buildListWithCycle([1, 2, 3]).head), 0);
