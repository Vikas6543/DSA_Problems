/**
 * ==========================================================================
 * Stack & Queue | Q01: Implement a Stack and a Queue
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement two classes:
 *      Stack  (LIFO - Last In, First Out):  push(x), pop(), peek(), isEmpty(), size
 *      Queue  (FIFO - First In, First Out): enqueue(x), dequeue(), peek(), isEmpty(), size
 *    pop/dequeue/peek on an empty structure return undefined.
 *
 *    Examples:
 *      Stack: push(1), push(2), push(3), pop()      -> 3, peek() -> 2
 *      Queue: enqueue(1), enqueue(2), enqueue(3), dequeue() -> 1, peek() -> 2
 *
 *    Constraints / goal: every operation should be O(1).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the interviewer is really testing whether
 *      you know that JS arrays are great stacks (push/pop at the END are O(1))
 *      but poor queues (shift() removes from the FRONT and is O(n), because
 *      every remaining element must be re-indexed: index 1 -> 0, 2 -> 1, ...).
 *      Ask: "What should pop() on empty return - undefined or throw?",
 *      "Do you care about O(1) dequeue?" (the answer is always yes).
 *    - Identifying the expected output: a class with methods; tests call
 *      methods and compare results.
 *    - Thinking about a solution: Stack = array with push/pop. Queue: first
 *      attempt = array with push/shift (works, but O(n) dequeue). Then improve
 *      with a "head pointer" object queue or a linked list.
 *    - Edge cases: pop/dequeue on empty, peek on empty, interleaving
 *      enqueue/dequeue until empty then reuse, storing falsy values (0, '',
 *      null) - your isEmpty must not use truthiness of the value.
 *
 *    HOW TO RECOGNISE A STACK PROBLEM (signals in the statement)
 *      - "most recent", "last opened", "undo", "back button", "nested",
 *        "matching pairs", "reverse order", "evaluate expression".
 *      - You need to "go back" to the latest unfinished thing -> stack.
 *    HOW TO RECOGNISE A QUEUE PROBLEM
 *      - "in order of arrival", "first come first served", "process level by
 *        level" (BFS), "task scheduler", "rate limiter", "sliding buffer".
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (array stack + array queue using shift)
// ==========================================================================
/*
 * Logic in simple English:
 *   Stack: an array; push to the end, pop from the end. The "top" is the last
 *   element. This is already optimal - O(1) for every operation.
 *   Queue: an array; push to the end, shift() from the front.
 *
 * Code explanation:
 *   ArrayStack wraps an array `items`. peek reads items[items.length - 1].
 *   ArrayQueue uses items.shift() for dequeue.
 *
 * Why shift() is O(n):
 *   An array is stored as index -> value. Removing index 0 means every other
 *   element must move one slot left so the array stays "dense" (0..n-1).
 *   With 100,000 items, one shift does ~100,000 moves. V8 has some tricks for
 *   small arrays, but you cannot rely on them - in interviews say O(n).
 *
 * Dry run (queue): enqueue 1,2,3
 *   | op         | items     | returns |
 *   | enqueue(1) | [1]       |         |
 *   | enqueue(2) | [1,2]     |         |
 *   | enqueue(3) | [1,2,3]   |         |
 *   | dequeue()  | [2,3]     | 1  (2 and 3 both shifted left) |
 *
 * Time complexity: Stack all O(1). Queue enqueue O(1), dequeue O(n): if the
 *   queue doubles in size, each dequeue does double the work.
 * Space complexity: O(n) - one slot per stored element.
 */
class ArrayStack {
  constructor() {
    this.items = [];
  }
  push(x) {
    this.items.push(x);
  }
  pop() {
    return this.items.pop(); // undefined when empty
  }
  peek() {
    return this.items[this.items.length - 1];
  }
  isEmpty() {
    return this.items.length === 0;
  }
  get size() {
    return this.items.length;
  }
}

class ArrayQueue {
  constructor() {
    this.items = [];
  }
  enqueue(x) {
    this.items.push(x);
  }
  dequeue() {
    return this.items.shift(); // O(n) re-indexing!
  }
  peek() {
    return this.items[0];
  }
  isEmpty() {
    return this.items.length === 0;
  }
  get size() {
    return this.items.length;
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (object + head/tail pointers queue: O(1) dequeue)
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   The only slow part is dequeue. We don't actually need to MOVE elements;
 *   we just need to remember where the front is.
 *
 * Optimized logic:
 *   Keep an object `store` keyed by integers and two counters:
 *     head = key of the front element, tail = key where the next item goes.
 *   enqueue: store[tail] = x; tail++.
 *   dequeue: read store[head]; delete it; head++.
 *   size = tail - head. Nothing ever shifts.
 *
 * Code explanation:
 *   - delete store[head] lets garbage collection free the value.
 *   - When the queue becomes empty, we reset head and tail to 0 (keeps
 *     numbers small; optional).
 *
 * Dry run: enqueue a, b, c ; dequeue ; enqueue d
 *   | op         | store             | head | tail | returns |
 *   | enqueue(a) | {0:a}             | 0    | 1    |         |
 *   | enqueue(b) | {0:a,1:b}         | 0    | 2    |         |
 *   | enqueue(c) | {0:a,1:b,2:c}     | 0    | 3    |         |
 *   | dequeue()  | {1:b,2:c}         | 1    | 3    | a       |
 *   | enqueue(d) | {1:b,2:c,3:d}     | 1    | 4    |         |
 *
 * Time complexity: O(1) for every operation - no loop, no shifting.
 * Space complexity: O(n) for n stored elements.
 *
 * WHY it works: a queue only ever touches its two ends. Two counters describe
 * both ends exactly, so we never need to re-arrange the middle.
 */
class ObjectQueue {
  constructor() {
    this.store = {};
    this.head = 0;
    this.tail = 0;
  }
  enqueue(x) {
    this.store[this.tail] = x;
    this.tail++;
  }
  dequeue() {
    if (this.isEmpty()) return undefined;
    const value = this.store[this.head];
    delete this.store[this.head];
    this.head++;
    if (this.head === this.tail) {
      // empty again - reset counters
      this.head = 0;
      this.tail = 0;
    }
    return value;
  }
  peek() {
    return this.isEmpty() ? undefined : this.store[this.head];
  }
  isEmpty() {
    return this.tail - this.head === 0;
  }
  get size() {
    return this.tail - this.head;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Linked-list queue: nodes { value, next }, keep `head` and `tail`.
 *    enqueue appends at tail, dequeue removes head. O(1) everything.
 *    Pros: textbook answer, no gaps in memory, no key growth.
 *    Cons: more code; one object allocation per element.
 *
 * B) Linked-list stack: push/pop at the head node. O(1). Mostly to show you
 *    understand pointers - an array stack is simpler in JS.
 *
 * C) Array + head index (no delete): keep items[] and a `head` index, and
 *    occasionally "compact" (items = items.slice(head)) when head is large.
 *    Pros: arrays are fast; amortised O(1). Cons: compaction logic.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Stack -> plain array (push/pop). Queue -> say "array.shift() is O(n)",
 *   then write the linked-list queue (most recognisable) or the object
 *   head/tail queue (shortest). Both are O(1).
 */
class ListNode {
  constructor(value) {
    this.value = value;
    this.next = null;
  }
}

class LinkedListQueue {
  constructor() {
    this.head = null;
    this.tail = null;
    this.length = 0;
  }
  enqueue(x) {
    const node = new ListNode(x);
    if (this.tail) this.tail.next = node;
    else this.head = node; // first node is both head and tail
    this.tail = node;
    this.length++;
  }
  dequeue() {
    if (!this.head) return undefined;
    const value = this.head.value;
    this.head = this.head.next;
    if (!this.head) this.tail = null; // became empty
    this.length--;
    return value;
  }
  peek() {
    return this.head ? this.head.value : undefined;
  }
  isEmpty() {
    return this.length === 0;
  }
  get size() {
    return this.length;
  }
}

class LinkedListStack {
  constructor() {
    this.top = null;
    this.length = 0;
  }
  push(x) {
    const node = new ListNode(x);
    node.next = this.top;
    this.top = node;
    this.length++;
  }
  pop() {
    if (!this.top) return undefined;
    const value = this.top.value;
    this.top = this.top.next;
    this.length--;
    return value;
  }
  peek() {
    return this.top ? this.top.value : undefined;
  }
  isEmpty() {
    return this.length === 0;
  }
  get size() {
    return this.length;
  }
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Why is shift() slow?" -> it re-indexes every remaining element: O(n).
 * 2. "Implement a queue using two stacks." -> see Q03 in this folder
 *    (amortised O(1)).
 * 3. "Implement a stack with O(1) getMin." -> see Q04 Min Stack.
 * 4. "Circular queue / ring buffer with fixed capacity?" -> fixed-size array,
 *    head and tail indexes moving with (i + 1) % capacity, plus a count.
 * 5. "Deque (double-ended queue)?" -> doubly linked list, or object with head
 *    that can go negative (store[--head] = x for pushFront).
 * 6. "Where are stacks/queues used in the browser?" -> call stack, the event
 *    loop task queue and microtask queue, history (back/forward stacks),
 *    undo/redo (Q08).
 * 7. "Make it iterable?" -> add *[Symbol.iterator]() that walks head -> tail.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using shift() for the queue and claiming O(1). It is O(n).
 * 2. isEmpty via truthiness:  `return !this.peek()` -> wrong when the stored
 *    value is 0, '' or false. Use the size/length.
 * 3. Linked-list dequeue that forgets to set tail = null when the last node is
 *    removed -> next enqueue attaches to a dead node and the item is lost.
 * 4. peek() using items[items.length] (off by one) instead of length - 1.
 * 5. Object queue: forgetting `delete store[head]` -> memory leak in a long-
 *    running queue (values are never released).
 * 6. Exposing the internal array and letting callers mutate it directly.
 */

// ==========================================================================
// 7. RUN & TEST   (node 01-implement-stack-and-queue.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

function testStack(name, StackClass) {
  const s = new StackClass();
  check(`${name}: empty pop`, s.pop(), undefined);
  check(`${name}: empty peek`, s.peek(), undefined);
  s.push(1);
  s.push(2);
  s.push(3);
  check(`${name}: size 3`, s.size, 3);
  check(`${name}: pop -> 3`, s.pop(), 3);
  check(`${name}: peek -> 2`, s.peek(), 2);
  s.push(0); // falsy value
  check(`${name}: isEmpty false with 0 on top`, s.isEmpty(), false);
  check(`${name}: pop sequence`, [s.pop(), s.pop(), s.pop()], [0, 2, 1]);
  check(`${name}: isEmpty true`, s.isEmpty(), true);
}

function testQueue(name, QueueClass) {
  const q = new QueueClass();
  check(`${name}: empty dequeue`, q.dequeue(), undefined);
  q.enqueue(1);
  q.enqueue(2);
  q.enqueue(3);
  check(`${name}: dequeue -> 1`, q.dequeue(), 1);
  check(`${name}: peek -> 2`, q.peek(), 2);
  q.enqueue(0);
  check(`${name}: size 3`, q.size, 3);
  check(`${name}: drain`, [q.dequeue(), q.dequeue(), q.dequeue()], [2, 3, 0]);
  check(`${name}: empty again`, q.isEmpty(), true);
  q.enqueue('x'); // reuse after empty
  check(`${name}: reuse after empty`, q.dequeue(), 'x');
}

testStack('ArrayStack', ArrayStack);
testStack('LinkedListStack', LinkedListStack);
testQueue('ArrayQueue', ArrayQueue);
testQueue('ObjectQueue', ObjectQueue);
testQueue('LinkedListQueue', LinkedListQueue);

// Small timing demo: shift() vs O(1) dequeue (numbers vary by machine)
(function timingDemo() {
  const N = 50000;
  const a = new ArrayQueue();
  const o = new ObjectQueue();
  for (let i = 0; i < N; i++) {
    a.enqueue(i);
    o.enqueue(i);
  }
  let t = Date.now();
  while (!a.isEmpty()) a.dequeue();
  const arrMs = Date.now() - t;
  t = Date.now();
  while (!o.isEmpty()) o.dequeue();
  const objMs = Date.now() - t;
  console.log(`Timing (${N} dequeues): ArrayQueue(shift) ${arrMs}ms, ObjectQueue ${objMs}ms`);
})();
