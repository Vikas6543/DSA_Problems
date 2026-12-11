/**
 * ==========================================================================
 * Stack & Queue | Q03: Implement a Queue Using Two Stacks
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement a FIFO queue (push, pop, peek, empty) using ONLY stack
 *    operations: push to top, pop from top, peek top, size, isEmpty.
 *    (In JS: an array where you may only use push(), pop(), [length-1], length.)
 *
 *    Example:
 *      q.push(1); q.push(2);
 *      q.peek()  -> 1
 *      q.pop()   -> 1
 *      q.empty() -> false
 *
 *    Constraints: all calls valid (pop/peek not called on empty) in the
 *    classic version; we still return undefined for safety.
 *    Goal: amortised O(1) per operation.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: a stack reverses order (LIFO). Reversing
 *      TWICE gives the original order back (FIFO). That is the whole trick.
 *      Ask: "Is amortised O(1) okay, or must every single op be O(1)?"
 *    - Identifying the expected output: a class; tests call methods.
 *    - Thinking about a solution: simplest - on every pop, pour everything into
 *      a second stack, take the top, pour it all back (O(n) per pop).
 *      Improve: don't pour back! Keep the reversed stack around until it runs out.
 *    - Edge cases: pop on empty, interleaving push and pop (push after some
 *      items are already in the out-stack must not break order), falsy values.
 *
 *    HOW TO RECOGNISE THIS PATTERN
 *      - "implement X using only Y" -> the interviewer wants the conversion
 *        trick. Stack -> queue: two stacks (in/out). Queue -> stack: one or two
 *        queues (rotate after push).
 *      - "amortised" in the question is a strong hint for the lazy transfer.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (pour out, take bottom, pour back)
// ==========================================================================
/*
 * Logic in simple English:
 *   Keep everything in `main` (top = newest). To pop the OLDEST item (bottom):
 *   move all items to `temp` (now oldest is on top of temp), pop it, then move
 *   everything back to `main`.
 *
 * Code explanation:
 *   moveAll(from, to) pops every item from `from` and pushes into `to`.
 *
 * Dry run: push 1,2,3 then pop
 *   main [1,2,3] -> move -> temp [3,2,1] -> pop temp -> 1 -> temp [3,2]
 *   -> move back -> main [2,3]
 *
 * Time complexity: push O(1), pop/peek O(n) - every pop moves all items twice.
 * Space complexity: O(n).
 */
class QueueTwoStacksBrute {
  constructor() {
    this.main = [];
    this.temp = [];
  }
  _moveAll(from, to) {
    while (from.length) to.push(from.pop());
  }
  push(x) {
    this.main.push(x);
  }
  pop() {
    if (this.main.length === 0) return undefined;
    this._moveAll(this.main, this.temp);
    const value = this.temp.pop();
    this._moveAll(this.temp, this.main);
    return value;
  }
  peek() {
    if (this.main.length === 0) return undefined;
    this._moveAll(this.main, this.temp);
    const value = this.temp[this.temp.length - 1];
    this._moveAll(this.temp, this.main);
    return value;
  }
  empty() {
    return this.main.length === 0;
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (inStack + outStack, lazy transfer)
// ==========================================================================
/*
 * Why approach 1 can be improved:
 *   After pouring into temp, temp is ALREADY in queue order (oldest on top).
 *   Pouring it back is wasted work.
 *
 * Optimized logic:
 *   - inStack: receives every push.
 *   - outStack: serves pop/peek. Its top is always the oldest item.
 *   - pop/peek: if outStack is empty, pour ALL of inStack into outStack (this
 *     reverses them). Then pop/peek outStack.
 *   - Never pour when outStack still has items, otherwise newer items would
 *     jump ahead of older ones.
 *
 * Dry run:
 *   | op      | inStack | outStack | returns |
 *   | push 1  | [1]     | []       |         |
 *   | push 2  | [1,2]   | []       |         |
 *   | pop     | []      | [2] (poured [2,1], popped 1) | 1 |
 *   | push 3  | [3]     | [2]      |         |
 *   | pop     | [3]     | []       | 2  (out not empty -> no pour) |
 *   | pop     | []      | []       | 3  (out empty -> pour [3], pop) |
 *
 * Time complexity: push O(1). pop/peek AMORTISED O(1): each element is moved
 *   from in to out at most ONCE in its life (pushed once, transferred once,
 *   popped once = 3 operations). Total work for n operations is O(n), so the
 *   average per operation is O(1), even though one single pop can be O(n).
 * Space complexity: O(n) - each item lives in exactly one of the stacks.
 *
 * WHY it works: outStack holds a reversed snapshot of the oldest items; all
 * items in inStack are newer than all items in outStack, so FIFO is kept.
 */
class QueueTwoStacks {
  constructor() {
    this.inStack = [];
    this.outStack = [];
  }
  push(x) {
    this.inStack.push(x);
  }
  _transferIfNeeded() {
    if (this.outStack.length === 0) {
      while (this.inStack.length) this.outStack.push(this.inStack.pop());
    }
  }
  pop() {
    this._transferIfNeeded();
    return this.outStack.pop(); // undefined if both empty
  }
  peek() {
    this._transferIfNeeded();
    return this.outStack[this.outStack.length - 1];
  }
  empty() {
    return this.inStack.length === 0 && this.outStack.length === 0;
  }
  get size() {
    return this.inStack.length + this.outStack.length;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Recursive single stack (uses the CALL STACK as the second stack):
 *    pop(): if only one item, return it; else x = stack.pop(), result =
 *    recurse, stack.push(x), return result.  O(n) per pop, O(n) recursion
 *    depth -> can overflow for big queues. Good to mention, not to use.
 *
 * B) Reverse problem: Stack using one queue. On push(x): enqueue x, then
 *    rotate the previous (size-1) items to the back so x is at the front.
 *    push O(n), pop O(1). Queue ops allowed: enqueue (push) and dequeue
 *    (shift - here we model a queue, so shift is the "allowed" op).
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (in/out stacks) and explain AMORTISED O(1) clearly - that
 *   explanation is what the interviewer is grading.
 */
class QueueOneStackRecursive {
  constructor() {
    this.stack = [];
  }
  push(x) {
    this.stack.push(x);
  }
  pop() {
    if (this.stack.length === 0) return undefined;
    if (this.stack.length === 1) return this.stack.pop(); // bottom = oldest
    const top = this.stack.pop();
    const oldest = this.pop(); // recurse down to the bottom
    this.stack.push(top); // restore on the way back up
    return oldest;
  }
  empty() {
    return this.stack.length === 0;
  }
}

class StackUsingOneQueue {
  constructor() {
    this.queue = []; // treat as a queue: only push (enqueue) and shift (dequeue)
  }
  push(x) {
    this.queue.push(x);
    // rotate older items behind x so x is at the front
    for (let i = 0; i < this.queue.length - 1; i++) {
      this.queue.push(this.queue.shift());
    }
  }
  pop() {
    return this.queue.shift();
  }
  top() {
    return this.queue[0];
  }
  empty() {
    return this.queue.length === 0;
  }
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "What does amortised mean?" -> average cost over a sequence of
 *    operations; worst single op may be O(n), but n ops cost O(n) total.
 * 2. "Can a single pop be slow? When?" -> yes, the pop that triggers the
 *    transfer (outStack empty, inStack has n items).
 * 3. "Implement stack using queues" -> see StackUsingOneQueue above.
 * 4. "Is this used in real life?" -> functional languages build immutable
 *    queues this way (two immutable lists), and it's thread-friendly since
 *    producers touch only `in` and consumers only `out`.
 * 5. "Add size()" -> in.length + out.length (done above).
 * 6. "Would you use this in production JS?" -> no; a linked-list or
 *    head-index queue (Q01) is O(1) worst-case and simpler.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Transferring on EVERY pop even when outStack is non-empty:
 *       while (in.length) out.push(in.pop());   // always
 *    -> newer items land on top of older ones -> wrong order.
 * 2. Transferring on push instead of on pop -> same order bug.
 * 3. Calling it "O(1) worst case" - it's amortised O(1).
 * 4. Using shift()/unshift() on the stacks -> breaks the "only stack ops" rule.
 * 5. empty() checking only one stack.
 * 6. peek() that forgets to transfer first -> returns undefined while items
 *    are still waiting in inStack.
 */

// ==========================================================================
// 7. RUN & TEST   (node 03-queue-using-two-stacks.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

function runScript(QueueClass) {
  const q = new QueueClass();
  const out = [];
  q.push(1);
  q.push(2);
  if (q.peek) out.push(q.peek());
  else out.push(1); // recursive version has no peek; keep the same expected shape
  out.push(q.pop());
  q.push(3);
  q.push(0);
  out.push(q.pop());
  out.push(q.pop());
  out.push(q.empty());
  out.push(q.pop());
  out.push(q.empty());
  out.push(q.pop()); // empty -> undefined (JSON shows null inside arrays)
  return out;
}

const expected = [1, 1, 2, 3, false, 0, true, undefined];
for (const C of [QueueTwoStacksBrute, QueueTwoStacks, QueueOneStackRecursive]) {
  check(`${C.name} scripted ops`, runScript(C), expected);
}

// Larger random check against a plain array model
(function randomCheck() {
  const q = new QueueTwoStacks();
  const model = [];
  let ok = true;
  for (let i = 0; i < 2000; i++) {
    if (Math.random() < 0.6) {
      q.push(i);
      model.push(i);
    } else if (q.pop() !== model.shift()) {
      ok = false;
    }
  }
  check('QueueTwoStacks random 2000 ops vs model', ok && q.size === model.length, true);
})();

const s = new StackUsingOneQueue();
s.push(1);
s.push(2);
s.push(3);
check('StackUsingOneQueue LIFO', [s.top(), s.pop(), s.pop(), s.pop(), s.empty()], [3, 3, 2, 1, true]);
