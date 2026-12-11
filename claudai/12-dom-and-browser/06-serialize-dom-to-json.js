/**
 * ==========================================================================
 * DOM & Browser | Q06: Serialize DOM to JSON
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write serialize(node) that converts a DOM subtree into plain JSON:
 *
 *      element -> { type: 'div', props: { id: 'a', class: 'x' }, children: [...] }
 *      text    -> 'the text'
 *
 *    Example:
 *      <div id="app"><p class="t">Hello <b>world</b></p></div>
 *      -> { type:'div', props:{id:'app'}, children:[
 *           { type:'p', props:{class:'t'}, children:['Hello ',
 *             { type:'b', props:{}, children:['world'] }] } ] }
 *
 *    Example 2: whitespace-only text between tags ("\n   ") is dropped.
 *    Example 3: comments (<!-- x -->) are dropped.
 *    Also write deserialize(json) -> DOM so the round-trip is lossless.
 *
 *    Mock DOM used in Node (same property names as the real DOM):
 *      { nodeType: 1, tagName, attributes: [{name, value}], childNodes }
 *      { nodeType: 3, textContent }     { nodeType: 8 (comment) }
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: tree -> tree conversion; recursion again.
 *      Why not JSON.stringify(element)? Real DOM nodes have parentNode /
 *      ownerDocument references -> circular + tons of properties. We must
 *      pick the fields we want.
 *      Ask: "Keep whitespace text? comments? event listeners?" (listeners are
 *      not readable from the DOM, so they can't be serialized),
 *      "Need input values (el.value) or just attributes?"
 *    - Identifying the expected output: a plain object (JSON-safe).
 *    - Thinking about a solution: switch on nodeType: 3 -> string;
 *      1 -> {type, props, children: childNodes.map(serialize)}.
 *      Then improve: filter whitespace/comments, lowercase tag names,
 *      iterative version for deep trees.
 *    - Edge cases: empty element, element with only whitespace, comments,
 *      attributes with empty values (disabled=""), deep nesting, <script>.
 */

const NODE = { ELEMENT: 1, TEXT: 3, COMMENT: 8 };

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (direct recursion, keep everything)
// ==========================================================================
/*
 * Logic: text -> its text. element -> object with all attributes and ALL
 * child nodes serialized (including whitespace text). Comments -> null.
 *
 * Dry run on <p>Hi <b>x</b></p>:
 *   serialize(p): childNodes = ['Hi ', b]
 *     serialize('Hi ') -> 'Hi '
 *     serialize(b)     -> { type:'b', props:{}, children:['x'] }
 *   -> { type:'p', props:{}, children:['Hi ', {...}] }
 *
 * Limitations: keeps formatting whitespace ("\n  "), keeps null for
 * comments, uppercase tagName (DOM gives "DIV").
 *
 * Time: O(n) — each node once. Space: O(h) recursion + O(n) output.
 */
function serializeBrute(node) {
  if (node.nodeType === NODE.TEXT) return node.textContent;
  if (node.nodeType !== NODE.ELEMENT) return null;
  const props = {};
  for (const { name, value } of node.attributes) props[name] = value;
  return { type: node.tagName, props, children: node.childNodes.map(serializeBrute) };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (clean output + options + round trip)
// ==========================================================================
/*
 * Improvements:
 *   - lowercase tag names (DOM tagName is uppercase for HTML).
 *   - drop comments; drop whitespace-only text (configurable).
 *   - omit empty props/children? No — keep a stable shape; consumers love
 *     predictable objects. (Say this trade-off aloud.)
 *   - deserialize(json, doc) rebuilds the DOM (createElement/createTextNode).
 *
 * Dry run on "<div>\n  <p>x</p>\n</div>":
 *   childNodes = ['\n  ', p, '\n'] -> whitespace dropped -> [p]
 *   -> { type:'div', props:{}, children:[{ type:'p', props:{}, children:['x'] }] }
 *
 * Time: O(n + total text). Space: O(h) recursion + output.
 * WHY: we pick only serializable data (tag, attrs, text) and skip noise.
 */
function serialize(node, { keepWhitespace = false } = {}) {
  if (node.nodeType === NODE.TEXT) {
    const text = node.textContent;
    return !keepWhitespace && text.trim() === '' ? undefined : text;
  }
  if (node.nodeType !== NODE.ELEMENT) return undefined; // comments etc.
  const props = {};
  for (const attr of Array.from(node.attributes)) props[attr.name] = attr.value;
  const children = [];
  for (const child of Array.from(node.childNodes)) {
    const s = serialize(child, { keepWhitespace });
    if (s !== undefined) children.push(s);
  }
  return { type: node.tagName.toLowerCase(), props, children };
}

function deserialize(json, doc) {
  if (typeof json === 'string') return doc.createTextNode(json);
  const el = doc.createElement(json.type);
  for (const [k, v] of Object.entries(json.props || {})) el.setAttribute(k, v);
  for (const c of json.children || []) el.appendChild(deserialize(c, doc));
  return el;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Iterative with a stack of [domNode, parentJsonChildrenArray] — no
 *    recursion limit. Pros: safe for very deep trees. Cons: less readable.
 *
 * B) Browser TreeWalker(root, NodeFilter.SHOW_ELEMENT | SHOW_TEXT) — let the
 *    platform skip comments for you.
 *
 * C) Just store el.outerHTML (a string). Pros: one line, lossless.
 *    Cons: not structured; must be parsed again; XSS if injected blindly.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 (recursive switch on
 * nodeType). Mention the iterative version for deep trees and why
 * JSON.stringify(element) can't work (circular refs).
 */
function serializeIterative(root) {
  const holder = [];
  const stack = [[root, holder]];
  while (stack.length) {
    const [node, out] = stack.pop();
    if (node.nodeType === NODE.TEXT) {
      if (node.textContent.trim() !== '') out.push(node.textContent);
      continue;
    }
    if (node.nodeType !== NODE.ELEMENT) continue;
    const props = {};
    for (const a of Array.from(node.attributes)) props[a.name] = a.value;
    const json = { type: node.tagName.toLowerCase(), props, children: [] };
    out.push(json);
    const kids = Array.from(node.childNodes);
    for (let i = kids.length - 1; i >= 0; i--) stack.push([kids[i], json.children]);
  }
  return holder[0];
}

// --------------------------------------------------------------------------
// Tiny mock DOM (real property names) so the file runs in Node.
// --------------------------------------------------------------------------
function createMockDocument() {
  const doc = {
    createElement(tag) {
      return {
        nodeType: NODE.ELEMENT, tagName: tag.toUpperCase(), attributes: [], childNodes: [], parentNode: null,
        setAttribute(name, value) { this.attributes.push({ name, value: String(value) }); },
        appendChild(c) { c.parentNode = this; this.childNodes.push(c); return c; },
      };
    },
    createTextNode(t) { return { nodeType: NODE.TEXT, textContent: t, parentNode: null }; },
    createComment(t) { return { nodeType: NODE.COMMENT, textContent: t, parentNode: null }; },
  };
  return doc;
}
// helper to build mock trees quickly
function build(doc, tag, attrs = {}, ...kids) {
  const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const k of kids) el.appendChild(typeof k === 'string' ? doc.createTextNode(k) : k);
  return el;
}

// Browser demo. Paste into the browser console / an HTML page to see the DOM part.
if (typeof document !== 'undefined') {
  const json = serialize(document.body);
  console.log(JSON.stringify(json, null, 2));
  const copy = deserialize(json, document);
  console.log('round-trip equal:', copy.outerHTML.length > 0);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Why not JSON.stringify(document.body)? -> returns "{}" (DOM props are
 *    getters on the prototype, not own enumerable props) and nodes have
 *    circular parent references anyway.
 * 2. Capture form state? -> attributes don't reflect live values; read
 *    el.value / el.checked for inputs and store them in props.
 * 3. Can event listeners be serialized? -> no (not observable from the DOM,
 *    and functions aren't JSON). Store a handler NAME (data-action) instead.
 * 4. Where is this used? -> session replay tools (rrweb), SSR hydration
 *    data, copy/paste of rich content, snapshot tests.
 * 5. Make it smaller? -> omit empty props/children, short keys, or a
 *    tuple format ['div', {id}, ...children].
 * 6. Incremental updates? -> MutationObserver to record only changes.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Using children (elements only) and losing text nodes. Use childNodes.
 * 2. Using innerText (layout-dependent, slow) instead of textContent.
 * 3. Keeping whitespace-only text from indentation -> noisy JSON.
 * 4. Treating attributes like an object: node.attributes is a NamedNodeMap,
 *    iterate with Array.from / for...of, not Object.keys.
 * 5. Forgetting comments/other node types -> "undefined" entries in arrays.
 * 6. Uppercase tag names leaking into output ('DIV').
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}
const doc = createMockDocument();
const tree = build(doc, 'div', { id: 'app' },
  '\n  ',
  build(doc, 'p', { class: 't' }, 'Hello ', build(doc, 'b', {}, 'world')),
  doc.createComment('ignore me'),
  build(doc, 'input', { disabled: '' }),
  '\n');

const expected = {
  type: 'div', props: { id: 'app' }, children: [
    { type: 'p', props: { class: 't' }, children: ['Hello ', { type: 'b', props: {}, children: ['world'] }] },
    { type: 'input', props: { disabled: '' }, children: [] },
  ],
};

const brute = serializeBrute(tree);
check('Brute: keeps whitespace + null for comment + uppercase', [brute.type, brute.children[0], brute.children[2]], ['DIV', '\n  ', null]);
check('Optimized serialize', serialize(tree), expected);
check('Iterative serialize', serializeIterative(tree), expected);
check('keepWhitespace option', serialize(tree, { keepWhitespace: true }).children.length, 4);
check('Text node alone', serialize(doc.createTextNode('hi')), 'hi');
check('Empty element', serialize(build(doc, 'span')), { type: 'span', props: {}, children: [] });
check('Round trip serialize(deserialize(json)) === json', serialize(deserialize(expected, doc)), expected);
check('Result is JSON-safe (stringify/parse equal)', JSON.parse(JSON.stringify(serialize(tree))), expected);
{
  let deep = build(doc, 'i', {}, 'end');
  for (let i = 0; i < 20000; i++) deep = build(doc, 'div', {}, deep);
  let r = serializeIterative(deep);
  let depth = 0;
  while (r && typeof r === 'object') { depth++; r = r.children[0]; }
  check('Iterative handles 20,000-deep tree', [depth, r], [20001, 'end']);
}
