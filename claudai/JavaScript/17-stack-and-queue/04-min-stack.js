/**
 * ==========================================================================
 * Stack & Queue | Q04: Min Stack (getMin in O(1))
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Design a stack that supports push, pop, top, and getMin - retrieving the
 *    minimum element currently in the stack - ALL in O(1) time.
 *
 *    Example:
 *      push(-2), push(0), push(-3)
 *      getMin() -> -3
 *      pop()
 *      top()    -> 0
 *      getMin() -> -2
 *
 *    Constraints: pop/top/getMin called only on non-empty stacks (we return
 *    undefined anyway). Values can be negative and can repeat.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: the hard part is POP. If you only store one
 *      `min` variable, what is the min after you pop the minimum? You'd have
 *      to rescan. So we need to remember the min "as of" every level.
 *      Ask: "Duplicates allowed?" (yes - classic trap), "Empty behaviour?"
 *    - Identifying the expected output: a class; getMin returns a number.
 *    - Thinking about a solution: simplest - getMin scans the array (O(n)).
 *      Better - store, alongside each value, the minimum of everything at or
 *      below it. Then the top entry always knows the current min.
 *    - Edge cases: duplicate minimums (push 1, push 1, pop -> min still 1),
 *      negative numbers, pop to empty then push again, single element.
 *
 *    HOW TO RECOGNISE THIS PATTERN ("augmented stack")
 *      - "design a stack/queue that ALSO supports X in O(1)" where X is a
 *        summary (min, max, sum...).
 *      - Because a stack only changes at the top, each level can store a
 *        snapshot of the summary for "everything below me". Popping restores
 *        the previous snapshot for free.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (scan on getMin)
// ==========================================================================
/*
 * Logic: normal array stack; getMin uses Math.min over the array / a loop.
 * Dry run: [-2, 0, -3] -> scan -> -3. After pop: [-2, 0] -> scan -> -2.
 * Time complexity: push/pop/top O(1), getMin O(n) - doubles with stack size.
 * Space complexity: O(n) for the items only.
 * Note: Math.min(...arr) can also throw "Maximum call stack size exceeded"
 * for very large arrays (spread passes every item as an argument) - a loop is
 * safer.
 */
class MinStackBrute {
  constructor() {
    this.items = [];
  }
  push(x) {
    this.items.push(x);
  }
  pop() {
    return this.items.pop();
  }
  top() {
    return this.items[this.items.length - 1];
  }
  getMin() {
    if (this.items.length === 0) return undefined;
    let min = Infinity;
    for (const v of this.items) if (v < min) min = v;
    return min;
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (store [value, minSoFar] pairs)
// ==========================================================================
/*
 * Why approach 1 can be improved: getMin re-does the same scan every call
 * although the stack changed by just one item.
 *
 * Optimized logic:
 *   Each entry is { value, min } where min = Math.min(value, previous top's min).
 *   getMin = top entry's min. pop just removes the entry - the entry below
 *   already holds the correct min for the smaller stack.
 *
 * Dry run:
 *   | op       | stack (value,min)            | getMin |
 *   | push(-2) | (-2,-2)                      | -2     |
 *   | push(0)  | (-2,-2) (0,-2)               | -2     |
 *   | push(-3) | (-2,-2) (0,-2) (-3,-3)       | -3     |
 *   | pop()    | (-2,-2) (0,-2)               | -2     |
 *
 * Time complexity: O(1) for all operations - just reading/writing the top.
 * Space complexity: O(n) - one extra number per element (2x memory).
 *
 * WHY it works: a stack's lower part never changes while it is covered, so a
 * min computed at push time stays valid until that entry is popped.
 */
class MinStack {
  constructor() {
    this.stack = [];
  }
  push(x) {
    const currentMin = this.stack.length ? this.stack[this.stack.length - 1].min : x;
    this.stack.push({ value: x, min: Math.min(x, currentMin) });
  }
  pop() {
    const entry = this.stack.pop();
    return entry ? entry.value : undefined;
  }
  top() {
    const entry = this.stack[this.stack.length - 1];
    return entry ? entry.value : undefined;
  }
  getMin() {
    const entry = this.stack[this.stack.length - 1];
    return entry ? entry.min : undefined;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Two stacks: `stack` for values, `minStack` that only gets a push when the
 *    new value is <= current min. On pop, if the popped value === minStack top,
 *    pop minStack too.
 *    Pros: less memory when mins change rarely. Cons: the `<=` (not `<`) detail
 *    is easy to get wrong with duplicates.
 *
 * B) Single variable + encoded values (O(1) extra space):
 *    Store `2*x - min` when x < min, and update min = x. When popping a value
 *    smaller than min, it is an encoded marker: restore prevMin = 2*min - top.
 *    Pros: O(1) extra space. Cons: tricky, overflow risk in other languages,
 *    hard to explain - mention it, implement only if asked.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Approach 2 (pairs) - simplest to get right. Offer the two-stack version as
 *   a memory optimisation, and the encoding trick only if pushed for O(1) space.
 */
class MinStackTwoStacks {
  constructor() {
    this.stack = [];
    this.minStack = [];
  }
  push(x) {
    this.stack.push(x);
    const m = this.minStack[this.minStack.length - 1];
    if (this.minStack.length === 0 || x <= m) this.minStack.push(x); // <= handles duplicates
  }
  pop() {
    const x = this.stack.pop();
    if (x === this.minStack[this.minStack.length - 1]) this.minStack.pop();
    return x;
  }
  top() {
    return this.stack[this.stack.length - 1];
  }
  getMin() {
    return this.minStack[this.minStack.length - 1];
  }
}

class MinStackEncoded {
  constructor() {
    this.stack = [];
    this.min = undefined;
  }
  push(x) {
    if (this.stack.length === 0) {
      this.stack.push(x);
      this.min = x;
    } else if (x < this.min) {
      this.stack.push(2 * x - this.min); // encoded: always < new min
      this.min = x;
    } else {
      this.stack.push(x);
    }
  }
  pop() {
    if (this.stack.length === 0) return undefined;
    const t = this.stack.pop();
    if (t < this.min) {
      // encoded marker: real value was the current min
      const value = this.min;
      this.min = 2 * this.min - t; // restore previous min
      if (this.stack.length === 0) this.min = undefined;
      return value;
    }
    if (this.stack.length === 0) this.min = undefined;
    return t;
  }
  top() {
    if (this.stack.length === 0) return undefined;
    const t = this.stack[this.stack.length - 1];
    return t < this.min ? this.min : t;
  }
  getMin() {
    return this.min;
  }
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. "Max stack?" -> same idea with Math.max.
 * 2. "Min QUEUE in O(1)?" -> build a queue from two MinStacks (Q03 trick);
 *    min = Math.min(in.getMin(), out.getMin()). Or a monotonic deque.
 * 3. "Support popMin()?" -> needs a heap/sorted structure + doubly linked list,
 *    O(log n).
 * 4. "Why not just keep one min variable?" -> after popping the min you don't
 *    know the next min without a rescan.
 * 5. "Memory concerns?" -> two-stack version stores fewer extras when the min
 *    rarely changes.
 * 6. "Generic comparator?" -> accept compareFn in the constructor.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Single `this.min` variable and no history -> wrong after popping the min.
 * 2. Two-stack version using `<` instead of `<=`:
 *       push(1), push(1), pop()  -> minStack is now empty, getMin() wrong.
 * 3. Comparing with `==` on mixed types, or forgetting negative numbers when
 *    initialising min to 0 instead of the first value / Infinity.
 * 4. Math.min(...hugeArray) - can throw RangeError for very large stacks.
 * 5. Encoded trick: forgetting that top() must decode the marker too.
 */

// ==========================================================================
// 7. RUN & TEST   (node 04-min-stack.js)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}

for (const C of [MinStackBrute, MinStack, MinStackTwoStacks, MinStackEncoded]) {
  const s = new C();
  s.push(-2);
  s.push(0);
  s.push(-3);
  const r1 = s.getMin();
  s.pop();
  check(`${C.name} classic example`, [r1, s.top(), s.getMin()], [-3, 0, -2]);

  const d = new C();
  d.push(1);
  d.push(1);
  d.pop();
  check(`${C.name} duplicate mins`, d.getMin(), 1);

  const e = new C();
  e.push(5);
  e.push(3);
  e.push(7);
  e.push(2);
  const seq = [];
  while (e.top() !== undefined) {
    seq.push(e.getMin());
    e.pop();
  }
  check(`${C.name} min while draining`, seq, [2, 3, 3, 5]);
  e.push(10);
  check(`${C.name} reuse after empty`, [e.top(), e.getMin()], [10, 10]);
}
