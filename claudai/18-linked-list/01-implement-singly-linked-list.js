/**
 * ==========================================================================
 * Linked List | Q01: Implement a Singly Linked List
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a singly linked list class from scratch with these methods:
 *      append(value)        -> add at the end
 *      prepend(value)       -> add at the start
 *      insertAt(index, val) -> insert at a position (0 = head)
 *      remove(value)        -> remove the FIRST node with that value, return true/false
 *      find(value)          -> return the node with that value, or null
 *      toArray()            -> return all values as an array (for printing/testing)
 *      size                 -> number of nodes
 *
 *    Examples:
 *      list.append(1); list.append(2); list.prepend(0)  -> toArray() = [0, 1, 2]
 *      list.insertAt(1, 99)                              -> [0, 99, 1, 2]
 *      list.remove(1)                                    -> [0, 99, 2]
 *
 *    Constraints: values are any JS value; insertAt with an out-of-range
 *    index should throw (or be clamped - ask the interviewer).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: A linked list is a chain of "nodes".
 *      Each node holds a value and a pointer (`next`) to the next node.
 *      The list only remembers the FIRST node (head). Ask: do you want a tail
 *      pointer? Should remove delete all matches or only the first? What
 *      should happen on a bad index?
 *    - Identifying the expected output: a class with methods; toArray()
 *      returns a plain array so we can test it easily.
 *    - Thinking about a solution: First write the simplest version (only a
 *      head; walk to the end every time you append). Then improve: keep a
 *      `tail` pointer so append becomes O(1), and keep a `size` counter.
 *    - Edge cases to consider: empty list, list with one node, removing the
 *      head, removing the tail (tail pointer must be updated!), value not
 *      found, insertAt(0) and insertAt(size).
 *
 *    LINKED LIST vs ARRAY (the "why does this exist" question):
 *    | Operation           | Array (JS)           | Singly linked list         |
 *    |---------------------|----------------------|----------------------------|
 *    | Access by index     | O(1)                 | O(n) - must walk           |
 *    | Insert/remove front | O(n) (shift indexes) | O(1)                       |
 *    | Insert/remove end   | O(1) amortized push  | O(1) with tail / O(n) pop  |
 *    | Insert in middle    | O(n)                 | O(1) once you have the node|
 *    | Memory              | compact, cache-friendly | extra pointer per node  |
 *    In real frontend code you almost always use arrays. Linked lists show up
 *    in interviews, LRU caches (with a Map), React Fiber (child/sibling/return
 *    pointers) and undo stacks.
 */

class Node {
  constructor(value, next = null) {
    this.value = value;
    this.next = next;
  }
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (head only, walk every time)
// ==========================================================================
/*
 * Logic: store only `head`. To append, walk from head until node.next is null
 * and attach the new node there. To know the size, count nodes by walking.
 *
 * Code explanation:
 *   - append: if empty, head = new node. Else walk to last node, link it.
 *   - size(): loop and count.
 *
 * Dry run: append 1, 2, 3
 *   | step     | head chain      | nodes walked |
 *   |----------|-----------------|--------------|
 *   | append 1 | 1               | 0 (empty)    |
 *   | append 2 | 1 -> 2          | 1            |
 *   | append 3 | 1 -> 2 -> 3     | 2            |
 *
 * Time: append is O(n) - a list of 1000 nodes means walking 1000 nodes for
 * every append, so building n items costs O(n^2) in total.
 * Space: O(1) extra per operation (plus O(n) for the nodes themselves).
 */
class LinkedListBrute {
  constructor() {
    this.head = null;
  }
  append(value) {
    const node = new Node(value);
    if (!this.head) {
      this.head = node;
      return this;
    }
    let cur = this.head;
    while (cur.next) cur = cur.next; // walk to the last node
    cur.next = node;
    return this;
  }
  size() {
    let count = 0;
    for (let cur = this.head; cur; cur = cur.next) count++;
    return count;
  }
  toArray() {
    const out = [];
    for (let cur = this.head; cur; cur = cur.next) out.push(cur.value);
    return out;
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (head + tail + size)
// ==========================================================================
/*
 * Why improve: appending is the most common operation and approach 1 walks
 * the whole list for it. Keeping a `tail` reference lets us jump straight to
 * the end. Keeping `size` makes length O(1) and lets us validate indexes.
 *
 * Code explanation:
 *   - append: tail.next = node; tail = node. If empty, head = tail = node.
 *   - prepend: node.next = head; head = node. If empty, tail = node too.
 *   - insertAt(i): i === 0 -> prepend; i === size -> append; otherwise walk
 *     to node at i-1 ("prev") and splice: node.next = prev.next; prev.next = node.
 *   - remove(value): special-case head. Otherwise walk with `prev`, and when
 *     prev.next has the value, skip it: prev.next = prev.next.next. If we
 *     removed the tail, move tail back to prev.
 *   - find: simple walk.
 *
 * Dry run: append 1, append 2, prepend 0, insertAt(1, 99), remove(2)
 *   | op             | list               | head | tail | size |
 *   |----------------|--------------------|------|------|------|
 *   | append 1       | 1                  | 1    | 1    | 1    |
 *   | append 2       | 1 -> 2             | 1    | 2    | 2    |
 *   | prepend 0      | 0 -> 1 -> 2        | 0    | 2    | 3    |
 *   | insertAt(1,99) | 0 -> 99 -> 1 -> 2  | 0    | 2    | 4    |
 *   | remove(2)      | 0 -> 99 -> 1       | 0    | 1    | 3    |  <- tail moved back
 *
 * Time: append/prepend O(1). insertAt/remove/find O(n) worst case (walk).
 * Space: O(1) extra per operation.
 * WHY it works: we trade one extra pointer (tail) for skipping a full walk.
 */
class LinkedList {
  constructor() {
    this.head = null;
    this.tail = null;
    this.size = 0;
  }

  append(value) {
    const node = new Node(value);
    if (!this.head) {
      this.head = this.tail = node;
    } else {
      this.tail.next = node;
      this.tail = node;
    }
    this.size++;
    return this; // allows chaining: list.append(1).append(2)
  }

  prepend(value) {
    const node = new Node(value, this.head);
    this.head = node;
    if (!this.tail) this.tail = node;
    this.size++;
    return this;
  }

  insertAt(index, value) {
    if (index < 0 || index > this.size) throw new RangeError(`Index ${index} out of range`);
    if (index === 0) return this.prepend(value);
    if (index === this.size) return this.append(value);
    let prev = this.head;
    for (let i = 0; i < index - 1; i++) prev = prev.next; // stop one BEFORE the spot
    prev.next = new Node(value, prev.next);
    this.size++;
    return this;
  }

  remove(value) {
    if (!this.head) return false;
    if (this.head.value === value) {
      this.head = this.head.next;
      if (!this.head) this.tail = null; // list became empty
      this.size--;
      return true;
    }
    let prev = this.head;
    while (prev.next && prev.next.value !== value) prev = prev.next;
    if (!prev.next) return false; // not found
    if (prev.next === this.tail) this.tail = prev; // removing last node
    prev.next = prev.next.next;
    this.size--;
    return true;
  }

  find(value) {
    for (let cur = this.head; cur; cur = cur.next) {
      if (cur.value === value) return cur;
    }
    return null;
  }

  toArray() {
    const out = [];
    for (let cur = this.head; cur; cur = cur.next) out.push(cur.value);
    return out;
  }

  // Bonus: make the list iterable so `[...list]` and for...of work.
  *[Symbol.iterator]() {
    for (let cur = this.head; cur; cur = cur.next) yield cur.value;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Sentinel (dummy) head node: the list always starts with a fake node, so
 *    "remove the head" is no longer a special case - every real node has a prev.
 *    Pros: fewer if-branches, fewer bugs. Cons: one wasted node, must skip it
 *    when printing.
 */
class LinkedListSentinel {
  constructor() {
    this.dummy = new Node(null);
  }
  append(value) {
    let cur = this.dummy;
    while (cur.next) cur = cur.next;
    cur.next = new Node(value);
    return this;
  }
  remove(value) {
    let prev = this.dummy; // no special case for head!
    while (prev.next && prev.next.value !== value) prev = prev.next;
    if (!prev.next) return false;
    prev.next = prev.next.next;
    return true;
  }
  toArray() {
    const out = [];
    for (let cur = this.dummy.next; cur; cur = cur.next) out.push(cur.value);
    return out;
  }
}

/*
 * B) Functional / factory style (no class): closures hold head/tail.
 *    Pros: private state. Cons: methods re-created per list, less common in interviews.
 */
function createLinkedList() {
  let head = null;
  let tail = null;
  return {
    append(value) {
      const node = new Node(value);
      if (!head) head = tail = node;
      else tail = tail.next = node;
      return this;
    },
    toArray() {
      const out = [];
      for (let cur = head; cur; cur = cur.next) out.push(cur.value);
      return out;
    },
  };
}

/*
 * C) Doubly linked list (each node has prev and next) - removal of a known
 *    node becomes O(1). Used in LRU caches. More memory, more pointers to keep
 *    in sync.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (head + tail + size). It is
 * what interviewers expect, shows you think about performance (tail pointer),
 * and you can mention the sentinel trick as a way to simplify remove().
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Implement removeAt(index) / get(index)." -> walk index steps; O(n).
 * 2. "Make pop() (remove last) O(1)." -> impossible in a singly list (you need
 *    the node BEFORE tail); use a doubly linked list.
 * 3. "Why would you ever use this over an array in JS?" -> O(1) insert/remove
 *    at the front or next to a known node; queues; LRU cache. Otherwise arrays win.
 * 4. "Make it iterable." -> implement *[Symbol.iterator]() (done above).
 * 5. "Implement a queue with O(1) enqueue/dequeue." -> append at tail, remove
 *    from head - exactly this class. (array.shift() is O(n)!)
 * 6. "How does React Fiber use linked lists?" -> each fiber has child, sibling
 *    and return pointers so React can pause and resume walking the tree.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Forgetting to update `tail` when removing the last node -> next append
 *    attaches to a node that is no longer in the list.
 * 2. Forgetting `tail = null` when the list becomes empty.
 * 3. Losing the rest of the list during insert:
 *        prev.next = node; node.next = prev.next;   // WRONG: node points to itself
 *    Always set node.next FIRST, then prev.next = node.
 * 4. Walking to index instead of index-1 in insertAt (you need the node before).
 * 5. Not updating `size` in every branch (prepend inside insertAt, etc.).
 * 6. Using `while (cur.next)` when the list may be empty -> TypeError on null.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

// Brute
const b = new LinkedListBrute();
check('brute empty', b.toArray(), []);
b.append(1).append(2).append(3);
check('brute append', b.toArray(), [1, 2, 3]);
check('brute size', b.size(), 3);

// Optimized
const list = new LinkedList();
check('empty toArray', list.toArray(), []);
check('remove from empty', list.remove(5), false);
list.append(1).append(2).prepend(0);
check('append + prepend', list.toArray(), [0, 1, 2]);
list.insertAt(1, 99);
check('insertAt middle', list.toArray(), [0, 99, 1, 2]);
list.insertAt(0, -1).insertAt(list.size, 100);
check('insertAt ends', list.toArray(), [-1, 0, 99, 1, 2, 100]);
check('remove tail', list.remove(100), true);
check('tail updated', list.tail.value, 2);
list.append(3);
check('append after tail removal', list.toArray(), [-1, 0, 99, 1, 2, 3]);
check('remove head', list.remove(-1), true);
check('remove missing', list.remove(42), false);
check('find', list.find(99) && list.find(99).value, 99);
check('find missing', list.find(42), null);
check('size', list.size, 5);
check('iterable spread', [...list], [0, 99, 1, 2, 3]);
let threw = false;
try { list.insertAt(99, 1); } catch (e) { threw = e instanceof RangeError; }
check('insertAt out of range throws', threw, true);

const single = new LinkedList().append('a');
single.remove('a');
check('single removed -> empty', [single.head, single.tail, single.size], [null, null, 0]);

// Sentinel + factory
const s = new LinkedListSentinel().append(1).append(2).append(3);
s.remove(1);
check('sentinel remove head', s.toArray(), [2, 3]);
check('factory append', createLinkedList().append('x').append('y').toArray(), ['x', 'y']);
