/**
 * ==========================================================================
 * DOM & Browser | Q09: Cookies vs localStorage vs sessionStorage
 * Difficulty: Beginner
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Part A (theory): compare cookies, localStorage and sessionStorage.
 *    Part B (code):
 *      parseCookies(cookieString) -> object
 *        'theme=dark; lang=en; token=a%3Db' -> { theme:'dark', lang:'en', token:'a=b' }
 *      serializeCookie(name, value, options) -> 'name=value; Max-Age=60; Path=/'
 *      getCookie(name) / setCookie(name, value, opts) / deleteCookie(name)
 *        working on document.cookie (or a mock "cookie jar" in Node).
 *
 *    Examples:
 *      parseCookies('')                       -> {}
 *      parseCookies('a=1; a=2')               -> { a: '1' }  (first wins,
 *                                                the more specific path is listed first)
 *      parseCookies('x=hello=world')          -> { x: 'hello=world' }
 *
 *    COMPARISON TABLE (say this confidently)
 *    | Feature            | Cookie                    | localStorage       | sessionStorage        |
 *    |--------------------|---------------------------|--------------------|-----------------------|
 *    | Capacity           | ~4KB per cookie           | ~5-10MB per origin | ~5MB per origin       |
 *    | Sent to server?    | YES, every matching request| No                | No                    |
 *    | Expiry             | Expires/Max-Age or session | Never (manual)    | When the TAB closes   |
 *    | Scope              | domain + path (+ subdomains)| origin           | origin + this tab     |
 *    | Shared across tabs | yes                       | yes                | NO (per tab; duplicated tab gets a copy) |
 *    | JS access          | yes, unless HttpOnly      | yes                | yes                   |
 *    | API                | one string: document.cookie| getItem/setItem   | getItem/setItem       |
 *    | Security flags     | HttpOnly, Secure, SameSite | none              | none                  |
 *    | Use for            | auth session (HttpOnly), server-read prefs | user prefs, cache | per-tab form drafts, wizard state |
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: they want (1) the differences, (2) WHEN
 *      to use which (especially for auth tokens), (3) that you can work with
 *      the awkward document.cookie API.
 *      Ask: "Does the server need this data?" (-> cookie), "Must JS be unable
 *      to read it?" (-> HttpOnly cookie), "Per tab?" (-> sessionStorage).
 *    - Identifying the expected output: parseCookies returns a plain object.
 *    - Thinking about a solution: split on ';', then split each pair on the
 *      FIRST '=' only, trim, decodeURIComponent. Improve: ignore broken
 *      pairs, keep first occurrence, safe decode.
 *    - Edge cases: empty string, spaces, '=' inside values, encoded values,
 *      malformed %, duplicate names, cookie without '=' (ignore), quotes.
 *
 *    KEY FACTS ABOUT document.cookie
 *    - READING gives "name=value; name2=value2" — no attributes.
 *    - WRITING sets ONE cookie per assignment: document.cookie = 'a=1; Path=/'
 *      It does NOT overwrite other cookies.
 *    - Deleting = set the same name + same path/domain with Max-Age=0.
 *    - HttpOnly cookies are invisible to document.cookie (XSS protection).
 *
 *    Paste into the browser console / an HTML page to see the DOM part.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (split + split)
// ==========================================================================
/*
 * Logic: split by '; ', each piece split by '=' -> [k, v] -> obj[k] = v.
 *
 * Dry run 'theme=dark; lang=en':
 *   | piece        | split('=')        | obj                       |
 *   | 'theme=dark' | ['theme','dark']  | {theme:'dark'}            |
 *   | 'lang=en'    | ['lang','en']     | {theme:'dark',lang:'en'}  |
 *
 * Bugs: 'x=a=b' -> ['x','a','b'] -> value 'a' (lost '=b'); no decoding;
 * '' -> { '': undefined }; ';' without a space breaks the split.
 *
 * Time: O(L) for string length L. Space: O(L) for the result.
 */
function parseCookiesBrute(str) {
  const obj = {};
  str.split('; ').forEach((pair) => {
    const [k, v] = pair.split('=');
    obj[k] = v;
  });
  return obj;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (robust parse + serialize + helpers)
// ==========================================================================
/*
 * Fixes:
 *   - split on ';' and trim (spaces vary).
 *   - split at the FIRST '=' with indexOf (values may contain '=').
 *   - skip pairs with no '=' or empty name.
 *   - first occurrence wins (browsers list the most specific path first).
 *   - safeDecode: decodeURIComponent inside try/catch (bad % sequences).
 *   - strip surrounding double quotes ("value") — allowed by RFC 6265.
 *
 * serializeCookie encodes the value and appends attributes:
 *   Max-Age, Expires (toUTCString), Path, Domain, Secure, HttpOnly, SameSite.
 *
 * Dry run 'x=hello=world; y=%E2%9C%93':
 *   | piece             | idx of '=' | name | value         |
 *   | 'x=hello=world'   | 1          | x    | 'hello=world' |
 *   | 'y=%E2%9C%93'     | 1          | y    | '✓' (decoded) |
 *
 * Time: O(L). Space: O(L).
 * WHY: cookie values are opaque strings; only the FIRST '=' separates name.
 */
function safeDecode(s) {
  try { return decodeURIComponent(s); } catch { return s; }
}
function parseCookies(str = '') {
  const out = {};
  if (!str) return out;
  for (const part of str.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (!name || Object.prototype.hasOwnProperty.call(out, name)) continue;
    let value = part.slice(idx + 1).trim();
    if (value.length >= 2 && value[0] === '"' && value[value.length - 1] === '"') value = value.slice(1, -1);
    out[name] = safeDecode(value);
  }
  return out;
}

function serializeCookie(name, value, opts = {}) {
  let str = `${encodeURIComponent(name)}=${encodeURIComponent(value)}`;
  if (opts.maxAge !== undefined) str += `; Max-Age=${Math.floor(opts.maxAge)}`;
  if (opts.expires instanceof Date) str += `; Expires=${opts.expires.toUTCString()}`;
  str += `; Path=${opts.path || '/'}`;
  if (opts.domain) str += `; Domain=${opts.domain}`;
  if (opts.secure) str += '; Secure';
  if (opts.httpOnly) str += '; HttpOnly'; // only meaningful in Set-Cookie headers (server)
  if (opts.sameSite) str += `; SameSite=${opts.sameSite}`;
  return str;
}

// Helpers take a `doc` so they work with document or a mock.
function getCookie(name, doc = globalThis.document) {
  const all = parseCookies(doc.cookie);
  return Object.prototype.hasOwnProperty.call(all, name) ? all[name] : null;
}
function setCookie(name, value, opts = {}, doc = globalThis.document) {
  doc.cookie = serializeCookie(name, value, opts);
}
function deleteCookie(name, opts = {}, doc = globalThis.document) {
  doc.cookie = serializeCookie(name, '', { ...opts, maxAge: 0 });
}

// Mock document.cookie: a getter/setter pair that mimics the browser:
// the setter parses ONE cookie + attributes; the getter returns "a=1; b=2".
function createCookieDocument(now = () => Date.now()) {
  const jar = new Map(); // name -> { value, expiresAt }
  return {
    get cookie() {
      const parts = [];
      for (const [k, c] of jar) {
        if (c.expiresAt !== null && now() >= c.expiresAt) { jar.delete(k); continue; }
        parts.push(`${k}=${c.value}`);
      }
      return parts.join('; ');
    },
    set cookie(str) {
      const [pair, ...attrs] = str.split(';');
      const idx = pair.indexOf('=');
      if (idx === -1) return;
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      let expiresAt = null;
      for (const a of attrs) {
        const [k, v] = a.trim().split('=');
        if (/^max-age$/i.test(k)) expiresAt = now() + Number(v) * 1000;
        if (/^expires$/i.test(k) && expiresAt === null) expiresAt = Date.parse(v);
        if (/^httponly$/i.test(k)) return; // JS can't set HttpOnly cookies
      }
      if (expiresAt !== null && now() >= expiresAt) jar.delete(name);
      else jar.set(name, { value, expiresAt });
    },
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) reduce-based one-liner (same logic, functional style):
 *      Pros: compact. Cons: harder to add "first wins" / error handling.
 *
 * B) Regex lookup for a SINGLE cookie (no full parse):
 *      new RegExp('(?:^|;\\s*)' + escaped + '=([^;]*)')
 *    Pros: fast for one read. Cons: must escape the name for regex.
 *
 * C) Cookie Store API (cookieStore.get/set) — async, Promise-based, gives
 *    change events. Pros: modern & clean. Cons: Chromium-only today.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2 parseCookies (indexOf on the
 * first '=', trim, safe decode). Mention cookieStore as the modern API.
 */
const parseCookiesReduce = (str = '') =>
  str.split(';').reduce((acc, part) => {
    const i = part.indexOf('=');
    if (i > 0) {
      const k = part.slice(0, i).trim();
      if (k && !(k in acc)) acc[k] = safeDecode(part.slice(i + 1).trim());
    }
    return acc;
  }, {});

function getCookieRegex(name, cookieStr) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = cookieStr.match(new RegExp('(?:^|;\\s*)' + escaped + '=([^;]*)'));
  return m ? safeDecode(m[1]) : null;
}

// Browser demo. Paste into the browser console / an HTML page to see the DOM part.
if (typeof document !== 'undefined') {
  setCookie('demoTheme', 'dark mode', { maxAge: 60, sameSite: 'Lax' });
  console.log('cookie:', getCookie('demoTheme'), parseCookies(document.cookie));
  sessionStorage.setItem('draft', 'per-tab');
  localStorage.setItem('pref', 'shared across tabs');
  deleteCookie('demoTheme');
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Where to store a JWT? -> HttpOnly + Secure + SameSite cookie (JS can't
 *    read it -> XSS can't steal it). localStorage is readable by any script.
 *    Then protect against CSRF (SameSite=Lax/Strict, CSRF token).
 * 2. SameSite values? -> Strict (never cross-site), Lax (default; sent on
 *    top-level GET navigations), None (always; requires Secure).
 * 3. Does sessionStorage survive a refresh? -> yes. Closing the tab clears
 *    it. Each tab has its own; "Duplicate tab" copies it.
 * 4. Listen to changes from other tabs? -> 'storage' event on window (fires
 *    in OTHER tabs for localStorage).
 * 5. Why are cookies bad for big data? -> sent with every request (bandwidth),
 *    4KB limit.
 * 6. IndexedDB? -> async, large, structured data, works in workers.
 * 7. How do you delete a cookie set with Path=/app? -> same name AND same
 *    path (and domain) with Max-Age=0.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Thinking `document.cookie = 'a=1'` replaces ALL cookies (it adds/updates one).
 * 2. Splitting on '=' and losing part of the value: 'x=a=b'.
 * 3. Not encoding values -> ';' or ',' inside a value breaks the string.
 * 4. Deleting without the original Path/Domain -> cookie survives.
 * 5. Storing auth tokens in localStorage "because it's easy" (XSS risk).
 * 6. Expecting sessionStorage to be shared across tabs.
 * 7. Trying to set HttpOnly from JS — impossible; only the server can.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

check('Brute: simple works', parseCookiesBrute('theme=dark; lang=en'), { theme: 'dark', lang: 'en' });
check('Brute: BUG loses value after second "="', parseCookiesBrute('x=a=b'), { x: 'a' });

for (const [name, fn] of [['parseCookies', parseCookies], ['parseCookiesReduce', parseCookiesReduce]]) {
  check(`${name}: basic + decode`, fn('theme=dark; lang=en; token=a%3Db'), { theme: 'dark', lang: 'en', token: 'a=b' });
  check(`${name}: empty string`, fn(''), {});
  check(`${name}: '=' in value`, fn('x=hello=world'), { x: 'hello=world' });
  check(`${name}: irregular spaces`, fn('  a=1;b=2 ;   c = 3 '), { a: '1', b: '2', c: '3' });
  check(`${name}: duplicates first wins`, fn('a=1; a=2'), { a: '1' });
  check(`${name}: malformed % kept raw`, fn('bad=%E0%A4%A'), { bad: '%E0%A4%A' });
  check(`${name}: piece without '=' ignored`, fn('flag; k=v'), { k: 'v' });
}
check('parseCookies: quoted value', parseCookies('q="hi there"'), { q: 'hi there' });

check('serializeCookie', serializeCookie('my name', 'a;b', { maxAge: 60, secure: true, sameSite: 'Lax' }),
  'my%20name=a%3Bb; Max-Age=60; Path=/; Secure; SameSite=Lax');
check('serializeCookie with Expires', serializeCookie('a', '1', { expires: new Date(Date.UTC(2030, 0, 1)) }),
  'a=1; Expires=Tue, 01 Jan 2030 00:00:00 GMT; Path=/');

check('getCookieRegex', getCookieRegex('lang', 'theme=dark; lang=en'), 'en');
check('getCookieRegex escapes name', getCookieRegex('a.b', 'aXb=1; a.b=2'), '2');
check('getCookieRegex missing', getCookieRegex('zzz', 'a=1'), null);

// helpers against a mock document.cookie with a fake clock
{
  let t = 0;
  const doc = createCookieDocument(() => t);
  setCookie('theme', 'dark mode', { maxAge: 60 }, doc);
  setCookie('lang', 'en', {}, doc);
  check('assigning document.cookie adds, not replaces', doc.cookie, 'theme=dark%20mode; lang=en');
  check('getCookie decodes', getCookie('theme', doc), 'dark mode');
  check('getCookie missing -> null', getCookie('nope', doc), null);
  t = 61_000;
  check('Max-Age expiry', getCookie('theme', doc), null);
  deleteCookie('lang', {}, doc);
  check('deleteCookie (Max-Age=0)', doc.cookie, '');
  setCookie('sid', 'x', { httpOnly: true }, doc);
  check('HttpOnly cannot be set from JS', getCookie('sid', doc), null);
}
