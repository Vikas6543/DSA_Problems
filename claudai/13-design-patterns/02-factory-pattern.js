/**
 * ==========================================================================
 * Design Patterns | Q02: Factory Pattern
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Write a factory that creates the right kind of object from a "type"
 *    without the caller knowing which class/constructor is used.
 *
 *    Scenario: a notification system. createNotification(type, payload)
 *    returns an object with a `send()` method:
 *      createNotification('email', { to: 'a@x.com', text: 'Hi' }).send()
 *        -> 'EMAIL to a@x.com: Hi'
 *      createNotification('sms', { phone: '999', text: 'Hi' }).send()
 *        -> 'SMS to 999: Hi'
 *      createNotification('pigeon', {})  -> throws Error('Unknown notification type: pigeon')
 *
 *    Also: new types should be addable WITHOUT editing the factory
 *    (Open/Closed principle) — registerNotification('push', PushNotification).
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "centralise object creation". The caller
 *      says WHAT it wants ('email'), the factory decides HOW to build it.
 *      Ask: "Unknown type -> throw or return a default?", "Should types be
 *      pluggable at runtime?", "Classes or plain objects?"
 *    - Identifying the expected output: objects with the SAME interface
 *      (all have send()), so callers can treat them the same way.
 *    - Thinking about a solution: first a switch on type; then improve to a
 *      lookup map (registry), so adding a type = adding one entry.
 *    - Frontend link: rendering a component by type (a "component map" in
 *      React: { text: TextField, select: SelectField }[field.type]) is the
 *      same idea — a factory for UI.
 *    - Edge cases: unknown type, case differences ('Email'), missing payload
 *      fields, registering a duplicate type, type names like '__proto__' /
 *      'toString' hitting Object.prototype in a plain-object map.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (switch statement / scattered `new`)
// ==========================================================================
/*
 * Logic: a switch that calls `new` on the right class.
 *
 * Problems:
 *   - Every new type means editing this function (violates Open/Closed).
 *   - Grows into a giant switch; easy to forget a `break`/`return`.
 *   - Can't add types from plugins at runtime.
 *
 * Dry run: createNotificationSwitch('sms', { phone: '999', text: 'Hi' })
 *   switch('sms') -> case 'sms' -> new SmsNotification(payload) -> send()
 *   -> 'SMS to 999: Hi'
 *
 * Time: O(k) worst case — the engine may test each case in order (k types).
 * Space: O(1).
 */
class EmailNotification {
  constructor({ to, text }) { this.to = to; this.text = text; }
  send() { return `EMAIL to ${this.to}: ${this.text}`; }
}
class SmsNotification {
  constructor({ phone, text }) { this.phone = phone; this.text = text; }
  send() { return `SMS to ${this.phone}: ${this.text}`; }
}
class PushNotification {
  constructor({ deviceId, text }) { this.deviceId = deviceId; this.text = text; }
  send() { return `PUSH to ${this.deviceId}: ${this.text}`; }
}

function createNotificationSwitch(type, payload) {
  switch (type) {
    case 'email': return new EmailNotification(payload);
    case 'sms': return new SmsNotification(payload);
    default: throw new Error(`Unknown notification type: ${type}`);
  }
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (registry Map + register function)
// ==========================================================================
/*
 * Logic:
 *   - A Map from type -> constructor. Map (not {}) so '__proto__' or
 *     'toString' can't accidentally match Object.prototype members.
 *   - createNotification normalises the type (lowercase), looks it up, throws
 *     a helpful error listing valid types if missing.
 *   - register(type, Ctor) adds new types without touching the factory
 *     (Open/Closed). Duplicate registration throws to avoid silent overrides.
 *
 * Dry run:
 *   registry = { email -> Email, sms -> Sms }
 *   register('push', Push)          -> registry has 3 entries
 *   create('PUSH', { deviceId:'d1', text:'Yo' })
 *     'PUSH'.toLowerCase() -> 'push' -> Push -> new Push(...) -> send()
 *     -> 'PUSH to d1: Yo'
 *
 * Time: O(1) lookup (hash map). Space: O(k) for k registered types.
 * WHY it is better: creation logic is data-driven; adding a type is one line,
 * done anywhere (even in a plugin), and nothing else changes.
 */
function createNotificationFactory() {
  const registry = new Map([
    ['email', EmailNotification],
    ['sms', SmsNotification],
  ]);

  return {
    register(type, Ctor) {
      const key = String(type).toLowerCase();
      if (registry.has(key)) throw new Error(`Type already registered: ${key}`);
      registry.set(key, Ctor);
    },
    create(type, payload = {}) {
      const Ctor = registry.get(String(type).toLowerCase());
      if (!Ctor) {
        throw new Error(`Unknown notification type: ${type}. Valid: ${[...registry.keys()].join(', ')}`);
      }
      return new Ctor(payload);
    },
    types() { return [...registry.keys()]; },
  };
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Factory FUNCTIONS returning plain objects (no classes, no `new`).
 *     Pros: closures give real privacy, no `this` bugs. Cons: methods are
 *     re-created per object (slightly more memory than prototype methods).
 */
function createUser({ name, role = 'viewer' }) {
  const permissions = { admin: ['read', 'write', 'delete'], editor: ['read', 'write'], viewer: ['read'] };
  const allowed = permissions[role] || [];
  return {
    name,
    role,
    can(action) { return allowed.includes(action); },
  };
}

/*
 * (b) Static factory method on a class: Shape.from(config).
 *     Pros: keeps creation next to the type. Cons: base class must know subclasses.
 */
class Shape {
  static from({ kind, size }) {
    if (kind === 'square') return new Square(size);
    if (kind === 'circle') return new Circle(size);
    throw new Error(`Unknown shape: ${kind}`);
  }
}
class Square extends Shape { constructor(s) { super(); this.s = s; } area() { return this.s * this.s; } }
class Circle extends Shape { constructor(r) { super(); this.r = r; } area() { return +(Math.PI * this.r * this.r).toFixed(2); } }

/*
 * (c) "Component factory" (React-style): a map from type to renderer.
 *     Same idea used for dynamic forms / CMS blocks.
 */
const fieldRenderers = {
  text: (f) => `<input type="text" name="${f.name}">`,
  checkbox: (f) => `<input type="checkbox" name="${f.name}">`,
  select: (f) => `<select name="${f.name}">${f.options.map((o) => `<option>${o}</option>`).join('')}</select>`,
};
function renderField(field) {
  const render = Object.hasOwn(fieldRenderers, field.type) ? fieldRenderers[field.type] : null;
  return render ? render(field) : `<!-- unsupported field: ${field.type} -->`;
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Start with the switch (shows you understand the idea), then refactor to
 *   the registry Map (Approach 2) and say "Open/Closed: new types without
 *   editing the factory". Mention the React component-map as a real use.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Factory vs constructor — why not just call `new EmailNotification()`?
 *     A: Caller would need to know every class; the factory hides the choice,
 *        so you can swap implementations (e.g. mock in tests) in one place.
 * Q2. Factory vs Abstract Factory?
 *     A: Abstract Factory creates FAMILIES of related objects (e.g. a theme
 *        factory that makes matching Button + Input + Modal for 'dark'/'light').
 * Q3. How would you lazy-load types (code splitting)?
 *     A: Register loaders: registry.set('chart', () => import('./Chart')),
 *        create() awaits the loader — same as React.lazy component maps.
 * Q4. Why Map instead of a plain object for the registry?
 *     A: No prototype keys ('constructor', '__proto__'), any key type, .size,
 *        guaranteed insertion order.
 * Q5. How do you validate payloads per type?
 *     A: Each class validates in its constructor, or register a schema with
 *        the type (e.g. a zod schema) and validate in create().
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning undefined for unknown types instead of throwing -> error shows
 *    up later as "Cannot read properties of undefined (reading 'send')".
 * 2. Plain-object registry: registry['constructor'] is Object -> creates a
 *    random object instead of failing.
 * 3. Products with different interfaces (one has send(), another notify()) —
 *    the whole point is a COMMON interface.
 * 4. Missing `return` in a switch case -> falls through to the next case.
 * 5. Case-sensitive type names ('Email' vs 'email') without normalising.
 * 6. Overusing factories for objects that only ever have one type.
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
function errorOf(fn) {
  try { fn(); return null; } catch (e) { return e.message; }
}

console.log('--- Approach 1: switch ---');
check('switch email', createNotificationSwitch('email', { to: 'a@x.com', text: 'Hi' }).send(), 'EMAIL to a@x.com: Hi');
check('switch sms', createNotificationSwitch('sms', { phone: '999', text: 'Hi' }).send(), 'SMS to 999: Hi');
check('switch unknown throws', errorOf(() => createNotificationSwitch('pigeon', {})), 'Unknown notification type: pigeon');

console.log('--- Approach 2: registry factory ---');
const notifications = createNotificationFactory();
check('create email', notifications.create('email', { to: 'b@x.com', text: 'Yo' }).send(), 'EMAIL to b@x.com: Yo');
check('case-insensitive', notifications.create('SMS', { phone: '1', text: 'x' }).send(), 'SMS to 1: x');
notifications.register('push', PushNotification);
check('registered new type', notifications.create('push', { deviceId: 'd1', text: 'Yo' }).send(), 'PUSH to d1: Yo');
check('types list', notifications.types(), ['email', 'sms', 'push']);
check('unknown lists valid types', errorOf(() => notifications.create('pigeon')), 'Unknown notification type: pigeon. Valid: email, sms, push');
check('prototype key is not a type', errorOf(() => notifications.create('constructor')) !== null, true);
check('duplicate register throws', errorOf(() => notifications.register('email', EmailNotification)), 'Type already registered: email');
check('common interface', ['email', 'sms', 'push'].every((t) => typeof notifications.create(t).send === 'function'), true);

console.log('--- Approach 3: alternatives ---');
const admin = createUser({ name: 'Asha', role: 'admin' });
const guest = createUser({ name: 'Ravi' });
check('factory function admin', [admin.can('delete'), guest.can('delete'), guest.can('read')], [true, false, true]);
check('static factory', [Shape.from({ kind: 'square', size: 3 }).area(), Shape.from({ kind: 'circle', size: 1 }).area()], [9, 3.14]);
check('static factory instanceof', Shape.from({ kind: 'square', size: 1 }) instanceof Shape, true);
check('component map', renderField({ type: 'select', name: 'c', options: ['a', 'b'] }), '<select name="c"><option>a</option><option>b</option></select>');
check('component map unknown', renderField({ type: 'toString', name: 'x' }), '<!-- unsupported field: toString -->');
