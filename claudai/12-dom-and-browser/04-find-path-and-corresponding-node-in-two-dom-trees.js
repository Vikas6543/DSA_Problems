/**
 * ==========================================================================
 * DOM & Browser | Q04: Find Path & Corresponding Node in Two DOM Trees
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You are given two DOM trees rootA and rootB with IDENTICAL structure
 *    (e.g. rootB is a clone of rootA). You are also given a node `target`
 *    somewhere inside rootA. Return the node at the SAME POSITION in rootB.
 *
 *    Example:
 *      rootA: div > [p, section > [span, b(target)]]
 *      rootB: div > [p, section > [span, b']]
 *      findCorrespondingNode(rootA, rootB, target) -> b'
 *      If target === rootA -> rootB.
 *      If target is not inside rootA -> null.
 *
 *    Also asked as: "Return the path to a node" (e.g. [1, 1]) and
 *    "Get the node from a path".
 *
 *    Mock node shape (runs in Node): { tag, parentNode, children: [] }.
 *    In the browser use el.parentNode and el.children (or childNodes).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "same position" = same sequence of child
 *      indexes from the root. We can't compare nodes across trees by
 *      reference, so we compare by POSITION.
 *      Ask: "Do we have parent pointers?" (DOM: yes), "Are trees guaranteed
 *      identical?", "Text nodes count?" (use children vs childNodes
 *      consistently in both trees).
 *    - Identifying the expected output: a node reference from tree B (or null).
 *    - Thinking about a solution:
 *        1) Walk BOTH trees together (same DFS order); when the A-pointer is
 *           the target, return the B-pointer. Works without parent pointers.
 *        2) Use parent pointers: climb from target to rootA recording child
 *           indexes -> path. Then walk down rootB using that path. Only
 *           touches nodes on one root-to-target path.
 *    - Edge cases: target is rootA, target not in rootA, trees differ
 *      (path index out of range -> null), deep trees.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (simultaneous DFS of both trees)
// ==========================================================================
/*
 * Logic: DFS rootA and rootB in lockstep. Each step we're at "the same
 * position" in both trees. When nodeA === target, return nodeB.
 *
 * Code explanation: two stacks (or one stack of pairs). Push children
 * pairs (a.children[i], b.children[i]).
 *
 * Dry run (target = b, rootA = div > [p, section > [span, b]]):
 *   | pop pair          | match? |
 *   | (div, div')       | no     | push (section,section'), (p,p')
 *   | (p, p')           | no     |
 *   | (section,section')| no     | push (b,b'), (span,span')
 *   | (span, span')     | no     |
 *   | (b, b')           | YES    | -> return b'
 *
 * Time: O(n) — worst case visit every node (target is the last).
 * Space: O(n) stack in the worst case (wide trees).
 * Upside: needs NO parent pointers.
 */
function findCorrespondingNodeBrute(rootA, rootB, target) {
  const stack = [[rootA, rootB]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (!a || !b) continue;
    if (a === target) return b;
    const ka = a.children || [];
    const kb = b.children || [];
    for (let i = ka.length - 1; i >= 0; i--) stack.push([ka[i], kb[i]]);
  }
  return null;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (path of indexes via parent pointers)
// ==========================================================================
/*
 * Why improve: approach 1 may visit the whole tree. With parent pointers we
 * only need the nodes on the path from target up to the root.
 *
 * Logic:
 *   getPath(root, node): while node !== root:
 *        index = position of node inside node.parentNode.children
 *        path.unshift(index); node = node.parentNode
 *      If we reach null before root -> node isn't inside root -> null.
 *   getNodeFromPath(root, path): node = root; for each i: node = node.children[i].
 *
 * Dry run (target = b):
 *   | node    | parent  | index | path    |
 *   | b       | section | 1     | [1]     |
 *   | section | div     | 1     | [1, 1]  |
 *   | div = rootA -> stop.
 *   Walk rootB: div'.children[1] = section' ; .children[1] = b'  ✔
 *
 * Time: O(h * s) — h = depth, s = siblings per level (indexOf scans them).
 * For typical DOMs that's far smaller than n. Space: O(h) for the path.
 *
 * WHY it works: a node's position in a tree is fully described by the child
 * indexes from root to it. Identical trees share that description.
 */
function getPath(root, node) {
  const path = [];
  let cur = node;
  while (cur !== root) {
    const parent = cur && cur.parentNode;
    if (!parent) return null; // walked off the top: not inside root
    path.push(Array.prototype.indexOf.call(parent.children, cur));
    cur = parent;
  }
  return path.reverse(); // push + reverse is O(h); unshift each time is O(h^2)
}
function getNodeFromPath(root, path) {
  let cur = root;
  for (const i of path) {
    if (!cur || !cur.children || i < 0 || i >= cur.children.length) return null;
    cur = cur.children[i];
  }
  return cur;
}
function findCorrespondingNodeOptimized(rootA, rootB, target) {
  const path = getPath(rootA, target);
  return path === null ? null : getNodeFromPath(rootB, path);
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Recursive simultaneous DFS — short and readable.
 *      Pros: easy to write on a whiteboard. Cons: recursion depth.
 *
 * B) Path + previousElementSibling counting (browser) instead of indexOf:
 *      let i = 0; while ((el = el.previousElementSibling)) i++;
 *    Pros: no array conversion. Same complexity.
 *
 * C) Browser TreeWalker on both trees, advance both with nextNode() until
 *    walkerA.currentNode === target. Same idea as Approach 1.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Ask "do we have parent pointers?" — in
 * the real DOM we do, so Approach 2 (path) is the best answer. Mention
 * Approach 1 for trees without parent pointers.
 */
function findCorrespondingNodeRecursive(a, b, target) {
  if (a === target) return b;
  const ka = a.children || [];
  for (let i = 0; i < ka.length; i++) {
    const found = findCorrespondingNodeRecursive(ka[i], b.children[i], target);
    if (found) return found;
  }
  return null;
}

// Browser version. Paste into the browser console / an HTML page to see the DOM part.
function indexInParentDOM(el) {
  let i = 0;
  while ((el = el.previousElementSibling)) i++;
  return i;
}
if (typeof document !== 'undefined') {
  const a = document.createElement('div');
  a.innerHTML = '<p></p><section><span></span><b>target</b></section>';
  const b = a.cloneNode(true);
  const target = a.querySelector('b');
  const found = findCorrespondingNodeOptimized(a, b, target);
  console.log('found in clone:', found, found.textContent, 'index:', indexInParentDOM(target));
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. No parent pointers? -> Approach 1 (lockstep DFS), O(n).
 * 2. Trees are NOT identical — what breaks? -> index lookup goes out of
 *    range or lands on a different element; validate tagName at each step.
 * 3. Include text nodes? -> use childNodes in BOTH trees consistently.
 * 4. Real use: restoring focus/selection after re-render, mapping a node in
 *    an iframe/clone, generating a CSS selector (div > :nth-child(2) > ...).
 * 5. Generate a unique CSS selector for a node? -> same path, emitted as
 *    `:nth-child(i+1)` segments (stop early if an element has an id).
 * 6. Complexity of indexOf on children? -> O(siblings); to make it O(1),
 *    precompute an index Map (only worth it for many lookups).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Comparing nodes across trees with === (they're different objects).
 * 2. Mixing children (elements) in one tree and childNodes (incl. text) in
 *    the other -> wrong indexes.
 * 3. Forgetting the "target not inside root" case -> infinite loop or crash
 *    when parentNode becomes null.
 * 4. Using unshift in a loop -> O(h^2); push + reverse is O(h).
 * 5. Calling children.indexOf directly — HTMLCollection has no indexOf; use
 *    Array.prototype.indexOf.call(...) or Array.from.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
function n(tag, children = []) {
  const node = { tag, parentNode: null, children };
  children.forEach((c) => (c.parentNode = node));
  return node;
}
function clone(node) {
  return n(node.tag + "'", node.children.map(clone));
}

const rootA = n('div', [n('p'), n('section', [n('span'), n('b')]), n('ul', [n('li'), n('li'), n('li')])]);
const rootB = clone(rootA);
const targetB = rootA.children[1].children[1]; // b
const targetLi = rootA.children[2].children[2]; // third li
const outsider = n('x');

check('getPath to <b>', getPath(rootA, targetB), [1, 1]);
check('getPath to root', getPath(rootA, rootA), []);
check('getPath outside node', getPath(rootA, outsider), null);
check('getNodeFromPath invalid path', getNodeFromPath(rootB, [5]), null);

const impls = { findCorrespondingNodeBrute, findCorrespondingNodeOptimized, findCorrespondingNodeRecursive };
for (const [name, fn] of Object.entries(impls)) {
  check(`${name}: <b>`, fn(rootA, rootB, targetB) === rootB.children[1].children[1], true);
  check(`${name}: third <li>`, fn(rootA, rootB, targetLi) === rootB.children[2].children[2], true);
  check(`${name}: root -> root`, fn(rootA, rootB, rootA) === rootB, true);
  check(`${name}: outsider -> null`, fn(rootA, rootB, outsider), null);
}
{
  // deep chain (built iteratively — a recursive clone would overflow)
  let a = n('leaf');
  let b = n("leaf'");
  for (let i = 0; i < 5000; i++) { a = n('d', [n('sib'), a]); b = n("d'", [n("sib'"), b]); }
  let t = a;
  while (t.children.length) t = t.children[1];
  const r = findCorrespondingNodeOptimized(a, b, t);
  check('Optimized works on 5,000-deep tree', r && r.tag, "leaf'");
}
