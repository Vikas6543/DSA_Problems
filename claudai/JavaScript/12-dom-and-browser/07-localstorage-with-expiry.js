/**
 * ==========================================================================
 * DOM & Browser | Q07: localStorage with Expiry (TTL)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    localStorage keeps data forever. Build a wrapper that supports expiry:
 *
 *      storage.setItem(key, value, ttlMs)
 *      storage.getItem(key)   -> value, or null if missing/expired
 *      storage.removeItem(key)
 *      storage.clearExpired() -> removes all expired entries
 *
 *    Examples (time in ms):
 *      t=0     setItem('token', 'abc', 1000)
 *      t=500   getItem('token') -> 'abc'
 *      t=1001  getItem('token') -> null  (and the key is deleted)
 *      setItem('user', { id: 1 })   (no ttl) -> never expires, returns the
 *                                    object (not "[object Object]")
 *
 *    Constraints: localStorage only stores STRINGS; values may be any
 *    JSON-safe type. In Node there is no localStorage, so we use an
 *    in-memory mock with the SAME API (getItem/setItem/removeItem/key/
 *    length/clear). The wrapper accepts any Storage, so in the browser you
 *    pass window.localStorage or sessionStorage.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: storage can't expire things itself, so we
 *      store the expiry TIME next to the value and check it when reading
 *      ("lazy expiry", same idea as Redis' passive expiry).
 *      Ask: "TTL or absolute date?", "Should expired keys be cleaned up
 *      proactively?", "What if the stored data is corrupted/not ours?",
 *      "Quota exceeded?"
 *    - Identifying the expected output: getItem returns the ORIGINAL value
 *      type (object/number/string) or null.
 *    - Thinking about a solution: wrapper object { value, expiresAt } ->
 *      JSON.stringify -> store. On get: parse; if Date.now() > expiresAt ->
 *      remove + null.
 *      Then improve: inject a clock for testing, namespace keys, handle bad
 *      JSON, sweep expired keys, handle QuotaExceededError.
 *    - Edge cases: ttl = 0 / negative, no ttl, value is null/false/0,
 *      corrupted JSON, values written by other code (no wrapper), quota.
 */

// --------------------------------------------------------------------------
// In-memory Storage mock with the same API as window.localStorage.
// --------------------------------------------------------------------------
class MemoryStorage {
  constructor(quotaChars = Infinity) { this._map = new Map(); this._quota = quotaChars; }
  get length() { return this._map.size; }
  key(i) { return [...this._map.keys()][i] ?? null; }
  getItem(k) { return this._map.has(String(k)) ? this._map.get(String(k)) : null; }
  setItem(k, v) {
    const str = String(v); // real localStorage coerces to string too
    let used = 0;
    for (const [kk, vv] of this._map) if (kk !== String(k)) used += kk.length + vv.length;
    if (used + String(k).length + str.length > this._quota) {
      const err = new Error('Quota exceeded'); err.name = 'QuotaExceededError'; throw err;
    }
    this._map.set(String(k), str);
  }
  removeItem(k) { this._map.delete(String(k)); }
  clear() { this._map.clear(); }
}

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE  (wrapper object, check on read)
// ==========================================================================
/*
 * Logic: setItem stores JSON {value, expiry}. getItem parses it and compares
 * expiry with Date.now().
 *
 * Code explanation: two tiny functions taking the storage as a parameter.
 *
 * Dry run (ttl 1000, clock starts at 0):
 *   | time | action          | stored                          | returns |
 *   | 0    | set('t','abc')  | {"value":"abc","expiry":1000}   |         |
 *   | 500  | get('t')        | 500 < 1000 -> valid             | 'abc'   |
 *   | 1001 | get('t')        | 1001 > 1000 -> remove           | null    |
 *
 * Limitations: uses Date.now() directly (hard to test), crashes on corrupt
 * JSON, no "no-ttl" support, expired keys stay until read.
 *
 * Time: O(1) per call (+ JSON size). Space: O(1) extra per key.
 */
function setWithExpiryBrute(storage, key, value, ttl, now = Date.now()) {
  storage.setItem(key, JSON.stringify({ value, expiry: now + ttl }));
}
function getWithExpiryBrute(storage, key, now = Date.now()) {
  const raw = storage.getItem(key);
  if (!raw) return null;
  const item = JSON.parse(raw);
  if (now > item.expiry) { storage.removeItem(key); return null; }
  return item.value;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED  (production-quality class)
// ==========================================================================
/*
 * Improvements:
 *   - Injected clock (`now`) -> deterministic tests, no real waiting.
 *   - Namespace prefix so we never touch other apps' keys and clearExpired
 *     only scans OUR keys.
 *   - Optional TTL (no ttl = never expires). ttl <= 0 = expires now.
 *   - try/catch around JSON.parse: corrupt entry -> remove + null.
 *   - Quota errors: try once more after clearExpired(), then report false.
 *   - clearExpired() sweep (call it on app start / setInterval).
 *
 * Dry run clearExpired at t=2000 with keys a(exp 1000), b(no exp), c(3000):
 *   | key | expiresAt | expired? | action |
 *   | a   | 1000      | yes      | remove |
 *   | b   | null      | no       | keep   |
 *   | c   | 3000      | no       | keep   |
 *   (collect keys FIRST, then remove — removing while iterating by index
 *    shifts indexes and skips keys.)
 *
 * Time: get/set/remove O(1) + JSON size; clearExpired O(k) for k keys.
 * Space: O(1) extra per entry (the expiresAt number).
 * WHY: storage is dumb; time-based validity must be enforced on read.
 */
class ExpiringStorage {
  constructor(storage, { prefix = 'exp:', now = () => Date.now() } = {}) {
    this.storage = storage;
    this.prefix = prefix;
    this.now = now;
  }
  _k(key) { return this.prefix + key; }

  setItem(key, value, ttlMs) {
    const expiresAt = typeof ttlMs === 'number' ? this.now() + ttlMs : null;
    const raw = JSON.stringify({ v: value, e: expiresAt });
    try {
      this.storage.setItem(this._k(key), raw);
      return true;
    } catch (err) {
      if (err && err.name === 'QuotaExceededError') {
        this.clearExpired(); // free space and retry once
        try { this.storage.setItem(this._k(key), raw); return true; } catch { return false; }
      }
      throw err;
    }
  }

  _read(fullKey) {
    const raw = this.storage.getItem(fullKey);
    if (raw === null) return { found: false };
    try {
      const item = JSON.parse(raw);
      if (!item || typeof item !== 'object' || !('v' in item)) throw new Error('bad shape');
      return { found: true, item };
    } catch {
      this.storage.removeItem(fullKey); // corrupt -> drop it
      return { found: false };
    }
  }

  _expired(item) { return item.e !== null && this.now() >= item.e; }

  getItem(key) {
    const { found, item } = this._read(this._k(key));
    if (!found) return null;
    if (this._expired(item)) { this.storage.removeItem(this._k(key)); return null; }
    return item.v;
  }

  removeItem(key) { this.storage.removeItem(this._k(key)); }

  clearExpired() {
    const ours = [];
    for (let i = 0; i < this.storage.length; i++) {
      const k = this.storage.key(i);
      if (k && k.startsWith(this.prefix)) ours.push(k);
    }
    let removed = 0;
    for (const k of ours) {
      const { found, item } = this._read(k);
      if (found && this._expired(item)) { this.storage.removeItem(k); removed++; }
    }
    return removed;
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * A) setTimeout(() => removeItem(key), ttl)
 *    Cons: timers die on page reload/close; tabs in background throttle
 *    timers. NEVER rely on this alone. (Shown below to explain why.)
 *
 * B) Separate meta key: "key" + "key__exp". Pros: the value stays readable
 *    by other code. Cons: two writes, can get out of sync.
 *
 * C) IndexedDB with an index on expiresAt -> efficient range delete of
 *    expired rows. Pros: big data, async. Cons: more code.
 *
 * D) Cookies with Max-Age/Expires — the browser expires them for you, but
 *    they are sent with every request and limited to ~4KB.
 *
 * WHICH ONE TO USE IN AN INTERVIEW: Approach 2's idea (wrapper with
 * expiresAt + lazy check on read + optional sweep). Mention why timers
 * are not enough.
 */
function setWithTimeoutOnly(storage, key, value, ttl) {
  storage.setItem(key, JSON.stringify(value));
  const id = setTimeout(() => storage.removeItem(key), ttl);
  return () => clearTimeout(id); // if the page reloads, this timer is gone forever
}

// Browser demo. Paste into the browser console / an HTML page to see the DOM part.
if (typeof window !== 'undefined' && window.localStorage) {
  const s = new ExpiringStorage(window.localStorage, { prefix: 'demo:' });
  s.setItem('greeting', { text: 'hi' }, 3000);
  console.log('now:', s.getItem('greeting'));
  setTimeout(() => console.log('after 3s:', s.getItem('greeting')), 3100);
}

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * 1. Why not check expiry with setTimeout? -> doesn't survive reloads.
 * 2. Sync across tabs? -> listen to the 'storage' event (fires in OTHER
 *    tabs on change) to update in-memory state.
 * 3. localStorage limits? -> ~5MB per origin, strings only, synchronous
 *    (blocks main thread), not available in Web Workers.
 * 4. Store a token here? -> vulnerable to XSS (any script can read it);
 *    prefer HttpOnly cookies for auth tokens.
 * 5. Sliding expiry ("expire after 30 min of inactivity")? -> on each get,
 *    rewrite with a new expiresAt.
 * 6. Clock changes? -> users can change their system clock; don't use this
 *    for security, only for cache freshness.
 * 7. Safari private mode / disabled storage? -> setItem may throw; wrap in
 *    try/catch and fall back to memory.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Storing objects without JSON.stringify -> "[object Object]".
 * 2. `if (!value) return null` -> breaks for stored 0, false, "".
 * 3. JSON.parse without try/catch -> one bad key crashes the app.
 * 4. Removing keys while looping with storage.key(i) -> skips keys.
 * 5. Calling Date.now() everywhere -> untestable; inject a clock.
 * 6. Forgetting a prefix -> clearExpired touches other libraries' data.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}${ok ? '' : ` | got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`}`);
}

// Approach 1
{
  const mem = new MemoryStorage();
  setWithExpiryBrute(mem, 'token', 'abc', 1000, 0);
  check('Brute: valid before expiry', getWithExpiryBrute(mem, 'token', 500), 'abc');
  check('Brute: null after expiry', getWithExpiryBrute(mem, 'token', 1001), null);
  check('Brute: expired key deleted', mem.getItem('token'), null);
}

// Approach 2 with a fake clock
{
  let t = 0;
  const mem = new MemoryStorage();
  const s = new ExpiringStorage(mem, { now: () => t });
  s.setItem('token', 'abc', 1000);
  s.setItem('user', { id: 1, tags: ['a'] });
  s.setItem('zero', 0, 5000);
  s.setItem('nothing', null);
  t = 500;
  check('get before expiry', s.getItem('token'), 'abc');
  check('object value restored', s.getItem('user'), { id: 1, tags: ['a'] });
  check('falsy value 0 works', s.getItem('zero'), 0);
  check('stored null returns null', s.getItem('nothing'), null);
  t = 1000;
  check('expires exactly at ttl', s.getItem('token'), null);
  check('missing key', s.getItem('nope'), null);
  t = 10_000;
  check('no ttl never expires', s.getItem('user'), { id: 1, tags: ['a'] });
  s.setItem('instant', 'x', 0);
  check('ttl 0 -> already expired', s.getItem('instant'), null);
  s.removeItem('user');
  check('removeItem', s.getItem('user'), null);
}
// corrupt data + foreign keys
{
  const mem = new MemoryStorage();
  mem.setItem('exp:bad', '{not json');
  mem.setItem('other-app', 'keep me');
  const s = new ExpiringStorage(mem, { now: () => 0 });
  check('corrupt JSON -> null and removed', [s.getItem('bad'), mem.getItem('exp:bad')], [null, null]);
  check('foreign keys untouched', mem.getItem('other-app'), 'keep me');
}
// clearExpired
{
  let t = 0;
  const mem = new MemoryStorage();
  const s = new ExpiringStorage(mem, { now: () => t });
  s.setItem('a', 1, 1000); s.setItem('b', 2); s.setItem('c', 3, 3000); s.setItem('d', 4, 500);
  mem.setItem('foreign', 'x');
  t = 2000;
  check('clearExpired removes 2 (a, d)', s.clearExpired(), 2);
  check('remaining keys', [...mem._map.keys()].sort(), ['exp:b', 'exp:c', 'foreign']);
}
// quota: retry after sweeping expired entries
{
  let t = 0;
  const mem = new MemoryStorage(80);
  const s = new ExpiringStorage(mem, { now: () => t });
  check('fits initially', s.setItem('old', 'x'.repeat(30), 100), true);
  t = 200;
  check('quota hit -> clearExpired -> retry succeeds', s.setItem('new', 'y'.repeat(30)), true);
  check('too big even after sweep -> false', s.setItem('huge', 'z'.repeat(200)), false);
}
// Approach 3: timeout-only (works only while the process/page lives)
{
  const mem = new MemoryStorage();
  setWithTimeoutOnly(mem, 'temp', 'v', 20);
  setTimeout(() => check('setTimeout removal (only if page stays open)', mem.getItem('temp'), null), 40);
}
