/**
 * ==========================================================================
 * Frontend Utility Functions | Q07: Query string parse() and stringify()
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Implement two functions (like the `query-string` / `qs` packages):
 *      parseQuery(str)      -> turns a URL query string into an object
 *      stringifyQuery(obj)  -> turns an object back into a query string
 *
 *    Rules:
 *      - A leading '?' is optional.
 *      - Repeated keys become ARRAYS: 'tag=a&tag=b' -> { tag: ['a', 'b'] }
 *      - Values are URL-decoded ('%20' and '+' both mean space).
 *      - A key without '=' gets value null:  'debug' -> { debug: null }
 *      - stringify encodes keys/values, expands arrays into repeated keys,
 *        and SKIPS undefined values.
 *
 *    Examples:
 *      parseQuery('?q=hello%20world&page=2')
 *        -> { q: 'hello world', page: '2' }
 *      parseQuery('tag=js&tag=react&debug')
 *        -> { tag: ['js', 'react'], debug: null }
 *      stringifyQuery({ q: 'a&b', tag: ['x', 'y'], empty: undefined })
 *        -> 'q=a%26b&tag=x&tag=y'
 *
 *    Constraints: values stay strings (no number/boolean guessing) unless
 *    asked. No nested objects (a[b]=1 syntax) unless asked as a follow-up.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it is "split + decode + group" for parse
 *      and "encode + join" for stringify. Ask the interviewer:
 *        "Repeated keys -> array or last-wins?"  "Should '1' become 1?"
 *        "Key with no '=' -> null, '' or true?"  "Nested objects needed?"
 *    - Identifying the expected output: parse -> plain object whose values
 *      are string | null | string[]. stringify -> string without leading '?'.
 *    - Thinking about a solution: split on '&', then split each pair on the
 *      FIRST '=' only (values may contain '=' like base64 'a=='). Decode
 *      AFTER splitting (decoding first would turn '%26' into a real '&' and
 *      break the split). Group repeated keys into arrays.
 *    - Edge cases: empty string, only '?', trailing '&' ('a=1&'), '=' inside
 *      values, '+' as space, unicode ('caf%C3%A9'), malformed '%E0%A4%A'
 *      (decodeURIComponent throws!), key with empty value 'a=', special
 *      characters in stringify ('&', '=', ' ', '#', unicode).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (naive split, last-wins, no decoding)
// ==========================================================================
/*
 * Logic: strip '?', split on '&', split each pair on '=', assign.
 *
 * What is wrong with it:
 *   - split('=') breaks 'token=abc==' into ['token','abc','',''] -> value 'abc'.
 *   - repeated keys overwrite each other (last wins).
 *   - no decoding: 'hello%20world' stays encoded.
 *   - 'a=1&' creates an empty key ''.
 *
 * Dry run: '?a=1&b=2&a=3'
 *   strip '?'  -> 'a=1&b=2&a=3'
 *   pairs      -> ['a=1', 'b=2', 'a=3']
 *   result     -> {a:'1'} -> {a:'1',b:'2'} -> {a:'3',b:'2'}   (lost a=1!)
 *
 * Time: O(n), n = string length (each char looked at a constant number of times).
 * Space: O(n) for the pairs array and result.
 */
function parseQueryBrute(str) {
  const result = {};
  str.replace(/^\?/, '').split('&').forEach((pair) => {
    const [key, value] = pair.split('=');
    result[key] = value;
  });
  return result;
}

function stringifyQueryBrute(obj) {
  // No encoding: { q: 'a&b' } -> 'q=a&b' which parses back as { q:'a', b:undefined }
  return Object.keys(obj).map((k) => k + '=' + obj[k]).join('&');
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (correct: first '=', decoding, arrays)
// ==========================================================================
/*
 * parse logic:
 *   1. Remove one leading '?'. If nothing left -> {}.
 *   2. Split on '&', skip empty segments (handles 'a=1&&b=2' and trailing '&').
 *   3. indexOf('=') -> split on the FIRST '=' only. No '=' -> value null.
 *   4. Decode key and value: replace '+' with ' ' first, then
 *      decodeURIComponent inside try/catch (malformed -> keep raw text).
 *   5. Group: first time -> plain value; second time -> convert to array;
 *      later -> push.
 *
 * stringify logic:
 *   - For each own key: skip undefined; null -> just 'key' (round-trips with
 *     parse); arrays -> one 'key=value' per item; else 'key=value'.
 *   - encodeURIComponent on BOTH key and value.
 *
 * Dry run parse: 'tag=js&tag=react&debug&token=ab%3D%3D'
 *   | segment          | key    | value    | result                              |
 *   |------------------|--------|----------|-------------------------------------|
 *   | 'tag=js'         | tag    | 'js'     | { tag:'js' }                        |
 *   | 'tag=react'      | tag    | 'react'  | { tag:['js','react'] }  (converted) |
 *   | 'debug'          | debug  | null     | { ..., debug:null }                 |
 *   | 'token=ab%3D%3D' | token  | 'ab=='   | { ..., token:'ab==' }               |
 *
 * Time: O(n) for both functions — every character is split/decoded once.
 * Space: O(n) — the output is about the same size as the input.
 * WHY it works: decoding AFTER splitting means an encoded '&' or '=' inside
 * a value can never be mistaken for a separator.
 */
function safeDecode(text) {
  const withSpaces = text.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(withSpaces);
  } catch {
    return withSpaces; // malformed percent-encoding: keep it instead of crashing
  }
}

function parseQuery(str) {
  const result = {};
  const query = String(str || '').replace(/^\?/, '');
  if (!query) return result;

  for (const segment of query.split('&')) {
    if (!segment) continue;
    const eq = segment.indexOf('=');
    const key = safeDecode(eq === -1 ? segment : segment.slice(0, eq));
    const value = eq === -1 ? null : safeDecode(segment.slice(eq + 1));
    if (!key) continue;

    if (!Object.prototype.hasOwnProperty.call(result, key)) {
      result[key] = value;
    } else if (Array.isArray(result[key])) {
      result[key].push(value);
    } else {
      result[key] = [result[key], value];
    }
  }
  return result;
}

function stringifyQuery(obj) {
  const parts = [];
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    const k = encodeURIComponent(key);
    if (value === undefined) continue;
    if (value === null) {
      parts.push(k);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined) continue;
        parts.push(item === null ? k : `${k}=${encodeURIComponent(item)}`);
      }
    } else {
      parts.push(`${k}=${encodeURIComponent(value)}`);
    }
  }
  return parts.join('&');
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Built-in URLSearchParams (browser + Node). In real code, USE THIS.
 *     Pros: spec-correct decoding, '+' handling, iteration order, getAll().
 *     Cons: getAll() needed for arrays — Object.fromEntries(params) keeps only
 *     the LAST value for repeated keys; key without '=' becomes '' not null;
 *     stringify encodes space as '+', not '%20'.
 */
function parseQueryURLSearchParams(str) {
  const params = new URLSearchParams(str);
  const result = {};
  for (const key of new Set(params.keys())) {
    const all = params.getAll(key);
    result[key] = all.length > 1 ? all : all[0];
  }
  return result;
}

function stringifyQueryURLSearchParams(obj) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined || value === null) continue;
    [].concat(value).forEach((v) => params.append(key, v));
  }
  return params.toString();
}

/*
 * (b) reduce-based parse — same logic as Approach 2, functional style.
 *     Pros: compact. Cons: harder to read, harder to debug.
 */
function parseQueryReduce(str) {
  return String(str || '')
    .replace(/^\?/, '')
    .split('&')
    .filter(Boolean)
    .reduce((acc, segment) => {
      const eq = segment.indexOf('=');
      const key = safeDecode(eq === -1 ? segment : segment.slice(0, eq));
      const value = eq === -1 ? null : safeDecode(segment.slice(eq + 1));
      if (!(key in acc)) acc[key] = value;
      else acc[key] = [].concat(acc[key], value);
      return acc;
    }, Object.create(null));
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Write Approach 2 by hand (they want to see first-'=' split, decoding
 *   after split, and array grouping). Then say: "In production I'd use
 *   URLSearchParams with getAll() for repeated keys."
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Support nested objects: 'user[name]=a&user[age]=3'?
 *     A: Parse the key with a regex /^([^[]+)((\[[^\]]*\])*)$/ into path
 *        segments, then walk/create nested objects (like `qs`). '[]' -> push.
 * Q2. Convert '2' -> 2 and 'true' -> true?
 *     A: Add an option { parseNumbers, parseBooleans }; be careful: '007'
 *        and '1e3' and '' should probably stay strings.
 * Q3. Why does decodeURIComponent need try/catch?
 *     A: Malformed input like '%E0%A4%A' throws URIError. URLs come from
 *        users, so never let them crash the page.
 * Q4. encodeURI vs encodeURIComponent?
 *     A: encodeURI keeps '&', '=', '?', '/' (it encodes a whole URL).
 *        For a single key/value you need encodeURIComponent.
 * Q5. Sort keys in stringify for stable cache keys?
 *     A: Object.keys(obj).sort() before building — useful for cache keys
 *        and React Query keys.
 * Q6. How do you read the current page's query in React/Next?
 *     A: new URLSearchParams(window.location.search) / useSearchParams().
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. split('=') instead of splitting on the first '=' -> 'token=a==' loses '=='.
 * 2. Decoding the whole string BEFORE splitting -> 'q=a%26b' becomes 'q=a&b'
 *    and splits into two keys.
 * 3. Forgetting '+' means space in form-encoded queries ('a+b' -> 'a b').
 * 4. Using encodeURI instead of encodeURIComponent -> 'a&b' is not encoded.
 * 5. Object.fromEntries(new URLSearchParams(s)) for repeated keys -> keeps
 *    only the last value.
 * 6. Writing 'key=undefined' into the URL instead of skipping the key.
 * 7. Not guarding against '__proto__' as a key on a plain {} — use
 *    Object.create(null) or hasOwnProperty checks.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

console.log('--- Approach 1: brute (limited) ---');
check('brute simple', parseQueryBrute('?a=1&b=2'), { a: '1', b: '2' });
check('brute loses repeated key', parseQueryBrute('a=1&a=3'), { a: '3' });
check('brute breaks on "=" in value', parseQueryBrute('t=ab==').t, 'ab');
check('brute stringify does not encode', stringifyQueryBrute({ q: 'a&b' }), 'q=a&b');

console.log('--- Approach 2: parseQuery / stringifyQuery ---');
check('decode %20', parseQuery('?q=hello%20world&page=2'), { q: 'hello world', page: '2' });
check('repeated keys -> array', parseQuery('tag=js&tag=react&debug'), { tag: ['js', 'react'], debug: null });
check('three repeats', parseQuery('a=1&a=2&a=3'), { a: ['1', '2', '3'] });
check('first "=" only', parseQuery('token=ab%3D%3D&raw=x=y'), { token: 'ab==', raw: 'x=y' });
check('plus means space', parseQuery('q=a+b'), { q: 'a b' });
check('unicode', parseQuery('city=caf%C3%A9'), { city: 'café' });
check('malformed does not throw', parseQuery('bad=%E0%A4%A'), { bad: '%E0%A4%A' });
check('empty string', parseQuery(''), {});
check('only "?"', parseQuery('?'), {});
check('trailing & and double &', parseQuery('a=1&&b=&'), { a: '1', b: '' });
check('stringify basic', stringifyQuery({ q: 'a&b', tag: ['x', 'y'], empty: undefined }), 'q=a%26b&tag=x&tag=y');
check('stringify null', stringifyQuery({ debug: null, n: 0 }), 'debug&n=0');
check('stringify unicode + space', stringifyQuery({ city: 'café au lait' }), 'city=caf%C3%A9%20au%20lait');
const original = { q: 'a & b = c', tag: ['1', '2'], flag: null };
check('round trip', parseQuery(stringifyQuery(original)), original);

console.log('--- Approach 3: alternatives ---');
check('URLSearchParams parse', parseQueryURLSearchParams('?tag=js&tag=react&q=a+b'), { tag: ['js', 'react'], q: 'a b' });
check('URLSearchParams stringify (space -> +)', stringifyQueryURLSearchParams({ q: 'a b', tag: ['x', 'y'] }), 'q=a+b&tag=x&tag=y');
check('fromEntries keeps only last', Object.fromEntries(new URLSearchParams('a=1&a=2')), { a: '2' });
check('reduce parse', { ...parseQueryReduce('a=1&a=2&b') }, { a: ['1', '2'], b: null });
