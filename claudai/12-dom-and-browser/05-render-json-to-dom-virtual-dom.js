/**
 * ==========================================================================
 * DOM & Browser | Q05: Render JSON to DOM (Virtual DOM createElement)
 * Difficulty: Advanced
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Given a JSON "virtual node" tree, build the real DOM for it:
 *
 *      vnode = string | number                       (text node)
 *            | { type, props?, children? }            (element)
 *
 *      render({ type: 'div', props: { id: 'app', className: 'box' },
 *               children: ['Hi ', { type: 'b', children: ['there'] }] })
 *      -> <div id="app" class="box">Hi <b>there</b></div>
 *
 *    Props rules (like React):
 *      - className -> class attribute
 *      - style: { fontSize: '12px' } -> style="font-size:12px"
 *      - onClick: fn -> addEventListener('click', fn)  (not an attribute)
 *      - boolean true -> attribute present (disabled=""); false/null -> skip
 *    In Node we render to an HTML STRING, and also to a tiny mock document
 *    to prove the createElement logic.
 *
 *    Example 2: render('a < b') -> text "a &lt; b" (escaped!)
 *    Example 3: { type: 'input', props: { disabled: true } } -> <input disabled="">
 *               (void element: no closing tag)
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it's recursion over a tree. Each vnode
 *      becomes one DOM node; its children are rendered recursively and
 *      appended. Ask: "What prop conventions? (className, style, events)",
 *      "Do we need diffing/updates or just the first render?" (usually first
 *      render; diff is the follow-up), "Fragments / null children?"
 *    - Identifying the expected output: a DOM Node (browser) or an HTML string.
 *    - Thinking about a solution: write `createElement(vnode)`:
 *        if text -> document.createTextNode(String(vnode))
 *        else -> el = document.createElement(type); apply props; for each
 *        child -> el.appendChild(createElement(child)).
 *      Then improve the string version: escaping (XSS!), void tags, styles.
 *    - Edge cases: null/undefined/boolean children (skip, like React), number
 *      children, nested arrays in children (flatten), XSS in text and attrs,
 *      void elements (img, input, br), event handlers in string rendering
 *      (can't serialize — skip), deep trees.
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 */

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const camelToKebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const isEventProp = (k) => /^on[A-Z]/.test(k);
const flattenChildren = (children = []) =>
  children.flat(Infinity).filter((c) => c !== null && c !== undefined && typeof c !== 'boolean');

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (naive string concatenation)
// ==========================================================================
/*
 * Logic: if text -> return it. Else return `<type attrs>` + children joined
 * + `</type>`. Props are dumped as key="value".
 *
 * Dry run: { type:'p', props:{id:'x'}, children:['hi'] }
 *   attrs = ' id="x"' ; children = 'hi' -> '<p id="x">hi</p>'
 *
 * What's WRONG with it (say this in the interview!):
 *   - No escaping: text '<img src=x onerror=alert(1)>' becomes real HTML (XSS).
 *   - className stays "className", style object becomes "[object Object]".
 *   - Void elements get </input>; onClick becomes an attribute string.
 *
 * Time: O(n) nodes (+ string building). Space: O(h) recursion + output.
 */
function renderToStringNaive(vnode) {
  if (typeof vnode === 'string' || typeof vnode === 'number') return String(vnode);
  const { type, props = {}, children = [] } = vnode;
  const attrs = Object.entries(props).map(([k, v]) => ` ${k}="${v}"`).join('');
  return `<${type}${attrs}>${children.map(renderToStringNaive).join('')}</${type}>`;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (correct createElement + safe renderToString)
// ==========================================================================
/*
 * Why improve: correctness + security. Two functions sharing the same rules:
 *
 *  createElement(vnode, doc = document)  -> real Node (browser or mock)
 *    1. null/boolean -> null (render nothing)
 *    2. string/number -> doc.createTextNode(String(v))  (text nodes are
 *       auto-escaped by the browser — that's why createTextNode is safe and
 *       innerHTML is not)
 *    3. element -> doc.createElement(type); setProp for each prop;
 *       append each flattened child.
 *  setProp: className -> class, style object -> el.style[key] = v,
 *           onX -> addEventListener(x), true -> setAttribute(k, ''),
 *           false/null -> skip, else setAttribute(k, v).
 *
 *  renderToString(vnode): same rules, with escapeHTML for text and
 *  attribute values, void tags, event props skipped.
 *
 * Dry run renderToString({type:'div',props:{className:'a',style:{fontSize:'2px'}},
 *                         children:['x<y',{type:'br'}]}):
 *   | step      | output so far                                     |
 *   | open tag  | <div class="a" style="font-size:2px">             |
 *   | child 1   | ...x&lt;y                                          |
 *   | child 2   | ...<br>          (void, no closing)               |
 *   | close     | ...</div>                                         |
 *
 * Time: O(n + total text length). Space: O(h) recursion depth.
 * WHY it works: the vnode tree and the DOM tree have the same shape, so a
 * single recursive pass mirrors one into the other.
 */
function setProp(el, key, value) {
  if (key === 'children' || key === 'key') return;
  if (isEventProp(key)) {
    if (typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    return;
  }
  if (key === 'style' && value && typeof value === 'object') {
    for (const [prop, v] of Object.entries(value)) el.style[prop] = v;
    return;
  }
  const attr = key === 'className' ? 'class' : key === 'htmlFor' ? 'for' : key;
  if (value === false || value === null || value === undefined) return;
  el.setAttribute(attr, value === true ? '' : String(value));
}

function createElement(vnode, doc = typeof document !== 'undefined' ? document : null) {
  if (vnode === null || vnode === undefined || typeof vnode === 'boolean') return null;
  if (typeof vnode === 'string' || typeof vnode === 'number') return doc.createTextNode(String(vnode));
  const el = doc.createElement(vnode.type);
  for (const [k, v] of Object.entries(vnode.props || {})) setProp(el, k, v);
  for (const child of flattenChildren(vnode.children)) {
    const node = createElement(child, doc);
    if (node) el.appendChild(node);
  }
  return el;
}

function renderToString(vnode) {
  if (vnode === null || vnode === undefined || typeof vnode === 'boolean') return '';
  if (typeof vnode === 'string' || typeof vnode === 'number') return escapeHTML(vnode);
  const { type, props = {}, children } = vnode;
  let attrs = '';
  for (const [k, v] of Object.entries(props)) {
    if (k === 'children' || k === 'key' || isEventProp(k)) continue;
    if (v === false || v === null || v === undefined) continue;
    if (k === 'style' && typeof v === 'object') {
      const css = Object.entries(v).map(([p, val]) => `${camelToKebab(p)}:${val}`).join(';');
      attrs += ` style="${escapeHTML(css)}"`;
      continue;
    }
    const name = k === 'className' ? 'class' : k === 'htmlFor' ? 'for' : k;
    attrs += v === true ? ` ${name}=""` : ` ${name}="${escapeHTML(v)}"`;
  }
  if (VOID_TAGS.has(type)) return `<${type}${attrs}>`;
  return `<${type}${attrs}>${flattenChildren(children).map(renderToString).join('')}</${type}>`;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) Iterative renderer with an explicit stack — avoids recursion limits on
 *    very deep trees. Each stack frame is either a node to OPEN or a tag to
 *    CLOSE. Pros: no stack overflow. Cons: harder to read.
 *
 * B) h() / JSX factory: h('div', { id: 'x' }, 'hi', h('b', null, 'yo'))
 *    builds the same vnode shape — this is exactly what JSX compiles to.
 *
 * C) innerHTML = renderToString(vnode) — fast to write but: loses event
 *    listeners, XSS risk if escaping is wrong, re-parses HTML.
 *    DocumentFragment + createElement batches insertion into one reflow.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2's createElement (recursive,
 * createTextNode for safety). Mention escaping + events + void tags; that's
 * what separates a senior answer.
 */
function renderToStringIterative(root) {
  let out = '';
  const stack = [{ node: root }];
  while (stack.length) {
    const frame = stack.pop();
    if (frame.close) { out += `</${frame.close}>`; continue; }
    const v = frame.node;
    if (v === null || v === undefined || typeof v === 'boolean') continue;
    if (typeof v !== 'object') { out += escapeHTML(v); continue; }
    // reuse renderToString for the opening tag only (children: none)
    const open = renderToString({ type: v.type, props: v.props });
    if (VOID_TAGS.has(v.type)) { out += open; continue; }
    out += open.slice(0, open.length - (`</${v.type}>`).length);
    stack.push({ close: v.type });
    const kids = flattenChildren(v.children);
    for (let i = kids.length - 1; i >= 0; i--) stack.push({ node: kids[i] });
  }
  return out;
}

function h(type, props, ...children) {
  return { type, props: props || {}, children };
}

// --------------------------------------------------------------------------
// Tiny mock document so createElement runs in Node.
// --------------------------------------------------------------------------
function createMockDocument() {
  class Text { constructor(t) { this.nodeType = 3; this.textContent = t; } get outerHTML() { return escapeHTML(this.textContent); } }
  class Elem {
    constructor(tag) { this.nodeType = 1; this.tagName = tag.toUpperCase(); this.attributes = {}; this.style = {}; this.childNodes = []; this.listeners = {}; }
    setAttribute(k, v) { this.attributes[k] = v; }
    appendChild(c) { this.childNodes.push(c); return c; }
    addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
    click() { (this.listeners.click || []).forEach((fn) => fn({ type: 'click', target: this })); }
    get outerHTML() {
      const tag = this.tagName.toLowerCase();
      let attrs = Object.entries(this.attributes).map(([k, v]) => ` ${k}="${escapeHTML(v)}"`).join('');
      const css = Object.entries(this.style).map(([p, v]) => `${camelToKebab(p)}:${v}`).join(';');
      if (css) attrs += ` style="${css}"`;
      if (VOID_TAGS.has(tag)) return `<${tag}${attrs}>`;
      return `<${tag}${attrs}>${this.childNodes.map((c) => c.outerHTML).join('')}</${tag}>`;
    }
  }
  return { createElement: (t) => new Elem(t), createTextNode: (t) => new Text(t) };
}

// Browser demo. Paste into the browser console / an HTML page to see the DOM part.
if (typeof document !== 'undefined') {
  const app = createElement(h('div', { className: 'card', style: { padding: '8px' } },
    h('h3', null, 'Hello'), h('button', { onClick: () => alert('clicked') }, 'Click')));
  document.body.appendChild(app);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Implement diff/patch (update instead of re-create)? -> compare old vs
 *    new vnode: different type -> replace; same type -> update changed props
 *    (remove old listeners!) and recurse into children by index (or by key).
 * 2. Why keys? -> to match children across renders when lists reorder,
 *    so nodes are moved instead of re-created (and state is kept).
 * 3. Why is createTextNode safe but innerHTML isn't? -> text nodes are never
 *    parsed as HTML.
 * 4. Support components? -> if typeof type === 'function', call
 *    type(props) and render the returned vnode.
 * 5. Performance for big trees? -> build into a DocumentFragment, insert once.
 * 6. Reverse problem? -> serialize DOM to JSON (see Q06).
 * 7. What about `dangerouslySetInnerHTML`? -> explicit opt-in to set
 *    innerHTML; caller is responsible for sanitizing.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Not escaping text/attributes in string rendering -> XSS.
 * 2. setAttribute('onClick', fn) -> becomes the string "function..." and
 *    never runs as a listener.
 * 3. setAttribute('style', {...}) -> "[object Object]".
 * 4. Rendering `false`/`null` children as the text "false"/"null".
 * 5. Closing void tags (<input></input>) or giving them children.
 * 6. Writing disabled="false" — any presence of a boolean attribute means
 *    TRUE in HTML; you must omit it.
 * 7. Appending each node directly to the live document in a loop (many
 *    reflows) instead of building the subtree first.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

const basic = { type: 'div', props: { id: 'app', className: 'box' }, children: ['Hi ', { type: 'b', children: ['there'] }] };
check('Naive: basic works', renderToStringNaive({ type: 'p', props: { id: 'x' }, children: ['hi'] }), '<p id="x">hi</p>');
check('Naive: BUG — no escaping', renderToStringNaive('<script>'), '<script>');
check('Naive: BUG — className not mapped', renderToStringNaive({ type: 'p', props: { className: 'a' } }), '<p className="a"></p>');

check('renderToString basic', renderToString(basic), '<div id="app" class="box">Hi <b>there</b></div>');
check('renderToString escapes text', renderToString('a < b & "c"'), 'a &lt; b &amp; &quot;c&quot;');
check('renderToString escapes attrs', renderToString({ type: 'a', props: { title: '"><script>' } }), '<a title="&quot;&gt;&lt;script&gt;"></a>');
check('void + boolean attrs', renderToString({ type: 'input', props: { disabled: true, checked: false, value: 3 } }), '<input disabled="" value="3">');
check('style object + event skipped', renderToString({ type: 'p', props: { style: { fontSize: '12px', color: 'red' }, onClick() {} } }), '<p style="font-size:12px;color:red"></p>');
check('null/bool children skipped, nested arrays flattened, numbers ok', renderToString({ type: 'ul', children: [null, false, [[{ type: 'li', children: [1] }]], 0] }), '<ul><li>1</li>0</ul>');
check('h() factory = JSX shape', renderToString(h('div', null, h('span', { className: 'x' }, 'y'))), '<div><span class="x">y</span></div>');

// createElement with the mock document
{
  const doc = createMockDocument();
  let clicks = 0;
  const vnode = h('div', { className: 'card', style: { fontSize: '2px' } },
    'x<y', h('br'), h('button', { onClick: () => clicks++, disabled: false }, 'Go'));
  const el = createElement(vnode, doc);
  check('createElement -> DOM matches renderToString', el.outerHTML, renderToString(vnode));
  el.childNodes[2].click();
  el.childNodes[2].click();
  check('createElement wires onClick as a real listener', clicks, 2);
  check('createElement: text node, not parsed', el.childNodes[0].textContent, 'x<y');
  check('createElement(null) -> null', createElement(null, doc), null);
}

// iterative == recursive, and handles deep trees
{
  const sample = h('section', { id: 's' }, 'a', h('img', { src: 'x.png' }), h('p', null, h('i', null, 'deep')));
  check('Iterative matches recursive', renderToStringIterative(sample), renderToString(sample));
  let deep = 'leaf';
  for (let i = 0; i < 20000; i++) deep = h('div', null, deep);
  const s = renderToStringIterative(deep);
  check('Iterative handles 20,000-deep tree', s.length, 20000 * '<div></div>'.length + 4);
}
