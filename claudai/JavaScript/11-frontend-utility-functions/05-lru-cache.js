/**
 * ==========================================================================
 * Frontend Utility Functions | Q05: LRU Cache (get / put in O(1))
 * Difficulty: Advanced
 * Interview Importance: Frequently Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Design an LRU (Least Recently Used) cache with a fixed capacity:
 *      get(key)        -> value if present (and mark it as most recently
 *                         used), else -1
 *      put(key, value) -> insert/update; if over capacity, evict the LEAST
 *                         recently used key
 *    Both should be O(1).
 *
 *    Example (capacity 2):
 *      put(1, 'a'); put(2, 'b');
 *      get(1)      -> 'a'      (1 is now most recent; order: 2, 1)
 *      put(3, 'c')             (evicts 2 — least recent)
 *      get(2)      -> -1
 *      put(4, 'd')             (evicts 1)
 *      get(1) -> -1, get(3) -> 'c', get(4) -> 'd'
 *
 *    Frontend uses: caching API responses / images / computed results,
 *    memoize with bounded memory, router page cache.
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: two needs: (1) fast lookup by key,
 *      (2) a recency ORDER we can update in O(1). Ask: "What to return on
 *      miss?", "Does put on an existing key count as 'use'?" (yes),
 *      "Capacity 0?"
 *    - Identifying the expected output: a class with get/put.
 *    - Thinking about a solution:
 *        Brute: array of [key, value] ordered by recency -> lookups and
 *        moves are O(n).
 *        Classic optimal: HashMap + Doubly Linked List (O(1) remove/insert).
 *        JS shortcut: Map remembers INSERTION order; delete + set moves a key
 *        to the end, and map.keys().next() gives the oldest -> O(1).
 *    - Edge cases: capacity 0 or 1, updating an existing key (must not
 *      evict), get on missing key, falsy values (0, '', null) stored as values.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (array ordered by recency)
// ==========================================================================
/*
 * Logic: items = [[key, value], ...], oldest first, newest last.
 *   get: find index (O(n)), move entry to end (splice + push O(n)).
 *   put: if exists -> update & move to end; else push; if over capacity ->
 *        shift() the first (oldest) — O(n) because shift re-indexes.
 *
 * Dry run (cap 2):
 *   put(1,a): [[1,a]]
 *   put(2,b): [[1,a],[2,b]]
 *   get(1):   [[2,b],[1,a]] -> 'a'
 *   put(3,c): [[2,b],[1,a],[3,c]] -> over -> shift -> [[1,a],[3,c]]
 *   get(2):   -1
 *
 * Time: O(n) per get/put (linear search + array shifting).
 * Space: O(capacity).
 */
class LRUCacheArray {
  constructor(capacity) {
    this.capacity = capacity;
    this.items = [];
  }
  get(key) {
    const i = this.items.findIndex(([k]) => k === key);
    if (i === -1) return -1;
    const [entry] = this.items.splice(i, 1);
    this.items.push(entry);
    return entry[1];
  }
  put(key, value) {
    if (this.capacity <= 0) return;
    const i = this.items.findIndex(([k]) => k === key);
    if (i !== -1) this.items.splice(i, 1);
    this.items.push([key, value]);
    if (this.items.length > this.capacity) this.items.shift();
  }
}

/*
 * Object + timestamp variant (also brute): store { value, lastUsed: tick++ }
 * in a plain object; eviction scans all keys for the smallest lastUsed ->
 * get O(1) but put O(n). Shown briefly:
 */
class LRUCacheObject {
  constructor(capacity) { this.capacity = capacity; this.store = Object.create(null); this.tick = 0; this.size = 0; }
  get(key) {
    const e = this.store[key];
    if (!e) return -1;
    e.lastUsed = this.tick++;
    return e.value;
  }
  put(key, value) {
    if (this.capacity <= 0) return;
    if (!this.store[key]) {
      if (this.size === this.capacity) {
        let oldestKey = null; let oldest = Infinity;
        for (const k in this.store) if (this.store[k].lastUsed < oldest) { oldest = this.store[k].lastUsed; oldestKey = k; }
        delete this.store[oldestKey];
        this.size--;
      }
      this.size++;
    }
    this.store[key] = { value, lastUsed: this.tick++ };
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (Map insertion order, O(1))
// ==========================================================================
/*
 * Why improve: both operations should be O(1).
 *
 * Key insight: a JS Map iterates keys in insertion order, and
 * `delete` + `set` re-inserts a key at the END. So:
 *   - end of the Map   = most recently used
 *   - start of the Map = least recently used -> map.keys().next().value
 *
 * Logic:
 *   get(key): if !has -> -1. Else value = get; delete; set (move to end).
 *   put(key, value): if has -> delete. set. If size > capacity -> delete
 *                    the first key.
 *
 * Dry run (cap 2):
 *   | op        | Map order (old -> new) | result |
 *   |-----------|------------------------|--------|
 *   | put(1,a)  | 1                      |        |
 *   | put(2,b)  | 1, 2                   |        |
 *   | get(1)    | 2, 1                   | 'a'    |
 *   | put(3,c)  | 2, 1, 3 -> evict 2 -> 1, 3 |    |
 *   | get(2)    | 1, 3                   | -1     |
 *   | put(4,d)  | 1, 3, 4 -> evict 1 -> 3, 4 |    |
 *
 * Time: O(1) average for get/put (hash lookups; Map maintains order in a
 * linked structure internally). Space: O(capacity).
 * WHY it works: Map = hash table + ordered entries, which is exactly the
 * HashMap + linked list combo, provided by the engine.
 */
class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.cache = new Map();
  }
  get(key) {
    if (!this.cache.has(key)) return -1;
    const value = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }
  put(key, value) {
    if (this.capacity <= 0) return;
    if (this.cache.has(key)) this.cache.delete(key);
    this.cache.set(key, value);
    if (this.cache.size > this.capacity) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
  }
  get size() { return this.cache.size; }
  keys() { return [...this.cache.keys()]; } // old -> new, for debugging
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Hash map + doubly linked list (the language-agnostic answer; what
 *     you'd write in Java/C++ and what some interviewers insist on).
 *     - Sentinel head/tail nodes avoid null checks.
 *     - head.next = LEAST recent, tail.prev = MOST recent.
 *     - map: key -> node, so we can unlink any node in O(1).
 */
class ListNode {
  constructor(key, value) { this.key = key; this.value = value; this.prev = null; this.next = null; }
}
class LRUCacheDLL {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
    this.head = new ListNode(null, null);
    this.tail = new ListNode(null, null);
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }
  #unlink(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }
  #append(node) { // insert before tail = most recent
    node.prev = this.tail.prev;
    node.next = this.tail;
    this.tail.prev.next = node;
    this.tail.prev = node;
  }
  get(key) {
    const node = this.map.get(key);
    if (!node) return -1;
    this.#unlink(node);
    this.#append(node);
    return node.value;
  }
  put(key, value) {
    if (this.capacity <= 0) return;
    let node = this.map.get(key);
    if (node) {
      node.value = value;
      this.#unlink(node);
    } else {
      node = new ListNode(key, value);
      this.map.set(key, node);
      if (this.map.size > this.capacity) {
        const lru = this.head.next;
        this.#unlink(lru);
        this.map.delete(lru.key);
      }
    }
    this.#append(node);
  }
}

/*
 * (b) TTL + LRU: store { value, expires } and treat expired entries as
 *     misses (delete on read). Common for API response caches.
 *
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Say: "In JS, Map preserves insertion order, so I can get O(1) LRU with
 *   delete+set." Write it (Approach 2). If the interviewer wants the
 *   classic answer, write the HashMap + Doubly Linked List (3a) and explain
 *   that Map does the same internally.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Why a DOUBLY linked list, not singly?
 *     A: To remove a node in O(1) you need its previous node; singly linked
 *        would require O(n) search.
 * Q2. Why sentinel head/tail?
 *     A: No special cases for empty list / first / last node.
 * Q3. LRU vs LFU?
 *     A: LRU evicts least RECENTLY used; LFU evicts least FREQUENTLY used
 *        (needs frequency buckets; O(1) LFU is harder).
 * Q4. Make it work with object keys without leaking memory?
 *     A: Map keeps keys alive; capacity bounds memory. WeakMap can't
 *        enumerate keys so can't do LRU ordering.
 * Q5. Where is LRU used in frontend?
 *     A: React Query / SWR caches (time-based GC), image caches, memoize
 *        with maxSize (e.g. reselect's lruMemoize), browser HTTP cache.
 * Q6. Is Map.delete + set really O(1)?
 *     A: Average O(1) — V8's OrderedHashMap appends entries and marks deleted
 *        ones, compacting occasionally (amortised).
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. get() not updating recency (it must move the key to most recent).
 * 2. put() on an existing key evicting another key (should just update+move).
 * 3. Evicting BEFORE inserting when the key already exists.
 * 4. `if (!this.cache.get(key)) return -1` -> breaks for falsy values (0, '').
 * 5. Using a plain object and Object.keys order — integer-like keys are
 *    sorted numerically, not by insertion!
 * 6. Forgetting to delete the node's key from the map when evicting (DLL).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}

function runScenario(Cache) {
  const c = new Cache(2);
  const out = [];
  c.put(1, 'a'); c.put(2, 'b');
  out.push(c.get(1));      // 'a'
  c.put(3, 'c');           // evicts 2
  out.push(c.get(2));      // -1
  c.put(4, 'd');           // evicts 1
  out.push(c.get(1), c.get(3), c.get(4)); // -1, 'c', 'd'
  return out;
}

function runEdgeCases(Cache, name) {
  const update = new Cache(2);
  update.put('x', 1); update.put('y', 2); update.put('x', 10); // update moves x to recent
  update.put('z', 3); // evicts y
  check(`${name}: update existing key moves to recent`, [update.get('x'), update.get('y'), update.get('z')], [10, -1, 3]);

  const falsy = new Cache(2);
  falsy.put('zero', 0); falsy.put('empty', '');
  check(`${name}: falsy values`, [falsy.get('zero'), falsy.get('empty')], [0, '']);

  const zero = new Cache(0);
  zero.put(1, 1);
  check(`${name}: capacity 0`, zero.get(1), -1);

  const one = new Cache(1);
  one.put(1, 1); one.put(2, 2);
  check(`${name}: capacity 1`, [one.get(1), one.get(2)], [-1, 2]);
}

const expected = ['a', -1, -1, 'c', 'd'];
console.log('--- Approach 1: array ---');
check('array scenario', runScenario(LRUCacheArray), expected);
runEdgeCases(LRUCacheArray, 'array');
console.log('--- Approach 1b: object + timestamps ---');
check('object scenario', runScenario(LRUCacheObject), expected);

console.log('--- Approach 2: Map ---');
check('Map scenario', runScenario(LRUCache), expected);
runEdgeCases(LRUCache, 'Map');
const dbg = new LRUCache(3);
dbg.put('a', 1); dbg.put('b', 2); dbg.put('c', 3); dbg.get('a');
check('Map recency order (old -> new)', dbg.keys(), ['b', 'c', 'a']);

console.log('--- Approach 3: HashMap + DLL ---');
check('DLL scenario', runScenario(LRUCacheDLL), expected);
runEdgeCases(LRUCacheDLL, 'DLL');

console.log('--- Plain object ordering trap ---');
const obj = {}; obj.b = 1; obj['2'] = 1; obj.a = 1; obj['1'] = 1;
check('integer-like keys are reordered in objects', Object.keys(obj), ['1', '2', 'b', 'a']);

console.log('--- Perf sanity (100k ops) ---');
const big = new LRUCache(1000);
const t0 = Date.now();
for (let i = 0; i < 100000; i++) { big.put(i, i); big.get(i - 500); }
check('Map LRU stays at capacity', big.size, 1000);
console.log(`Map LRU 200k ops in ${Date.now() - t0}ms`);
