/**
 * ==========================================================================
 * Prototypes & Classes | Q07: Getters, Setters, Static and Private Fields
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a `BankAccount` class that:
 *      - keeps `balance` PRIVATE (cannot be changed from outside),
 *      - exposes a read-only `balance` getter,
 *      - has an `owner` setter that validates (non-empty string, trimmed),
 *      - deposit(amount) / withdraw(amount) with validation,
 *      - a STATIC counter `BankAccount.count` of accounts created and a
 *        static factory `BankAccount.fromJSON(json)`,
 *      - a private helper method #log(msg) and a private `#history`.
 *
 *      const acc = new BankAccount('Asha', 100);
 *      acc.deposit(50);    acc.balance        -> 150
 *      acc.balance = 1e9;  acc.balance        -> 150  (getter only)
 *      acc.#balance                            -> SyntaxError (truly private)
 *      acc.owner = '  ';                       -> throws Error
 *      BankAccount.count                       -> 1
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: it tests 4 class features and WHERE
 *      each one lives:
 *        get/set  -> accessor properties on the PROTOTYPE (shared)
 *        static   -> properties on the CLASS (constructor function) itself
 *        #private -> per-instance hidden slots, only accessible by code
 *                    lexically inside the class body
 *        public fields (x = 1) -> OWN properties created on each instance
 *      Ask: "Must privacy be enforced at runtime or is a convention (_x)
 *      ok? Which Node/browser versions?"
 *    - Identifying the expected output: a class whose public surface is
 *      exactly: balance (get), owner (get/set), deposit, withdraw, history.
 *    - Thinking about a solution: naive = everything public with an
 *      underscore convention. Better = real # fields + accessors + static.
 *      Alternatives: closures (factory function), WeakMap (pre-# era),
 *      Object.defineProperty getters.
 *    - Edge cases to consider: setter validation, getter without setter
 *      (assignment silently ignored in sloppy mode, TypeError in strict /
 *      class bodies), `this` inside static methods (= the class), static
 *      inheritance (subclass sees parent statics), private fields are NOT
 *      inherited-accessible by subclasses, `#x in obj` brand checks,
 *      JSON.stringify ignores getters on the prototype and private fields.
 */

// ==========================================================================
// 2. APPROACH 1 — NAIVE IMPLEMENTATION (underscore convention)
// ==========================================================================
/*
 * Logic: store data as `this._balance` and trust callers not to touch it.
 * A module-level variable counts instances.
 *
 * What's wrong:
 *   - `_balance` is fully public: acc._balance = 1e9 works.
 *   - Validation in methods can be bypassed by writing the field directly.
 *   - The counter is a loose global, not tied to the class.
 *
 * Dry run:
 *   acc = new NaiveAccount('Asha', 100)   -> { _owner: 'Asha', _balance: 100 }
 *   acc._balance = 1e9                     -> nothing stops it
 *
 * Time: O(1) per operation. Space: O(1) per instance.
 */
let naiveCount = 0;
class NaiveAccount {
  constructor(owner, balance) {
    this._owner = owner;
    this._balance = balance;
    naiveCount++;
  }
  deposit(amount) {
    this._balance += amount;
  }
}

// ==========================================================================
// 3. APPROACH 2 — CORRECT IMPLEMENTATION (#private, get/set, static)
// ==========================================================================
/*
 * Code explanation:
 *   - `static #nextId = 1` and `static count = 0` live on the class object.
 *     Inside static methods, `this` is the class (or a subclass!).
 *   - `#balance`, `#owner`, `#history` are private instance fields: each
 *     object gets its own hidden slots; accessing them on an object that
 *     doesn't have them throws TypeError.
 *   - `get balance()` has NO setter -> read-only from outside. Class bodies
 *     are strict mode, so assignment from a class method would throw; from
 *     sloppy outside code it's silently ignored. (This file is not strict.)
 *   - `set owner(v)` validates and normalises; the constructor uses the
 *     setter too (this.owner = owner) so validation lives in ONE place.
 *   - `#log()` is a private method: not on the prototype, not callable
 *     from outside.
 *   - `static fromJSON()` is a factory: an alternate constructor.
 *   - toJSON() controls JSON.stringify (otherwise privates are invisible).
 *
 * Internals — where things live:
 *   | member          | stored on                      |
 *   |-----------------|--------------------------------|
 *   | id (public fld) | each instance (own property)   |
 *   | #balance        | each instance (hidden slot)    |
 *   | get balance     | BankAccount.prototype          |
 *   | deposit()       | BankAccount.prototype          |
 *   | count, fromJSON | BankAccount (the function)     |
 *
 * Dry run:
 *   new BankAccount('  Asha ', 100)
 *     -> count = 1, id = 1, owner setter trims -> 'Asha', #balance = 100
 *   deposit(50)   -> #balance = 150, #history = ['open 100', 'deposit 50']
 *   withdraw(500) -> throws 'Insufficient funds', balance stays 150
 *
 * Time: O(1) per operation. Space: O(h) per account for the history.
 */
class BankAccount {
  static count = 0;
  static #nextId = 1;

  id = BankAccount.#nextId++;
  #owner = '';
  #balance = 0;
  #history = [];

  constructor(owner, initialBalance = 0) {
    this.owner = owner; // goes through the setter -> validation
    if (initialBalance < 0) throw new RangeError('Initial balance cannot be negative');
    this.#balance = initialBalance;
    this.#log(`open ${initialBalance}`);
    BankAccount.count++;
  }

  get balance() {
    return this.#balance;
  }

  get owner() {
    return this.#owner;
  }

  set owner(value) {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error('Owner must be a non-empty string');
    }
    this.#owner = value.trim();
  }

  get history() {
    return [...this.#history]; // return a COPY so callers can't mutate ours
  }

  deposit(amount) {
    BankAccount.#assertPositive(amount);
    this.#balance += amount;
    this.#log(`deposit ${amount}`);
    return this;
  }

  withdraw(amount) {
    BankAccount.#assertPositive(amount);
    if (amount > this.#balance) throw new Error('Insufficient funds');
    this.#balance -= amount;
    this.#log(`withdraw ${amount}`);
    return this;
  }

  #log(message) {
    this.#history.push(message);
  }

  static #assertPositive(amount) {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      throw new RangeError('Amount must be a positive number');
    }
  }

  static isAccount(obj) {
    return #balance in obj; // ergonomic brand check (ES2022)
  }

  static fromJSON(json) {
    const { owner, balance } = JSON.parse(json);
    return new this(owner, balance); // `this` = the class it was called on
  }

  toJSON() {
    return { id: this.id, owner: this.#owner, balance: this.#balance };
  }
}

// Subclass to show static inheritance and private field rules.
class SavingsAccount extends BankAccount {
  static interestRate = 0.05;

  addInterest() {
    // this.#balance here would be a SyntaxError: #balance belongs to
    // BankAccount's body only. Subclasses must use the public API.
    return this.deposit(this.balance * SavingsAccount.interestRate);
  }
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Closure-based factory (works in any JS version).
 *     Private state = local variables captured by the returned methods.
 *     Pros: true privacy, no `this` problems. Cons: every instance gets its
 *     OWN copy of every method (more memory), no instanceof, no prototype.
 */
function createAccount(owner, initial = 0) {
  let balance = initial;
  return {
    get balance() {
      return balance;
    },
    get owner() {
      return owner;
    },
    deposit(amount) {
      if (amount <= 0) throw new RangeError('Amount must be positive');
      balance += amount;
      return this;
    },
  };
}

/*
 * (b) WeakMap for privacy (how TypeScript/Babel compiled #fields before
 *     native support). Key = instance, value = private data. WeakMap lets
 *     the data be garbage-collected with the instance.
 *     Pros: methods stay on the prototype. Cons: verbose; anyone with the
 *     WeakMap (same module) can read it.
 */
const privateData = new WeakMap();
class WeakMapAccount {
  constructor(owner, balance) {
    privateData.set(this, { owner, balance });
  }
  get balance() {
    return privateData.get(this).balance;
  }
  deposit(amount) {
    privateData.get(this).balance += amount;
    return this;
  }
}

/*
 * (c) Object.defineProperty accessors (what `get`/`set` in a class do
 *     under the hood, on the prototype):
 */
function Temperature(celsius) {
  this._c = celsius;
}
Object.defineProperty(Temperature.prototype, 'fahrenheit', {
  get() {
    return (this._c * 9) / 5 + 32;
  },
  set(f) {
    this._c = ((f - 32) * 5) / 9;
  },
  enumerable: false,
  configurable: true,
});

/*
 * (d) TypeScript `private` keyword: compile-time only! At runtime the field
 *     is a normal public property. `#field` is enforced by the JS engine.
 *
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Approach 2 (native # fields + get/set + static). Explain where each
 *   member lives (instance vs prototype vs class) — that's what they're
 *   really checking. Mention closures/WeakMap as the pre-ES2022 options.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Difference between a public class field (x = 1) and a method?
 *     Field = own property on every instance; method = one shared function
 *     on the prototype. Arrow-function fields (handle = () => {}) are
 *     per-instance and auto-bind `this` (handy for React handlers, costs
 *     memory).
 * Q2. Can a subclass access the parent's #private field? No — SyntaxError.
 *     Privacy is per CLASS BODY, not per instance hierarchy.
 * Q3. What is `this` in a static method? The class it was called on, so
 *     SavingsAccount.fromJSON(...) creates a SavingsAccount.
 * Q4. Getter with no setter — what happens on assignment? Sloppy mode:
 *     silently ignored. Strict mode (modules, class bodies): TypeError.
 * Q5. Why does JSON.stringify(acc) not show balance? Getters live on the
 *     prototype and # fields are hidden; stringify only copies own
 *     enumerable properties. Add toJSON().
 * Q6. How to check if an object is a "real" BankAccount (not a fake with the
 *     same prototype)? `#balance in obj` (brand check) — instanceof can be
 *     fooled with Object.setPrototypeOf.
 * Q7. Static blocks? `static { ... }` runs once when the class is defined —
 *     for complex static initialisation.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Infinite recursion in a setter:
 *      set name(v) { this.name = v; }   // calls the setter again -> stack overflow
 *    Store the value in a different slot (#name or _name).
 * 2. Defining a getter and a field with the same name -> the own field
 *    SHADOWS the prototype getter.
 * 3. Calling a static method on an instance: acc.fromJSON -> undefined.
 *    Statics are on the class: BankAccount.fromJSON.
 * 4. Thinking TypeScript `private` is runtime privacy.
 * 5. Returning the private array from a getter (return this.#history) ->
 *    callers can push into it. Return a copy.
 * 6. Using `this.constructor.count++` in a subclass -> creates a NEW static
 *    property on the subclass instead of incrementing the parent's.
 * 7. Accessing #field on an object without it -> TypeError (e.g. calling
 *    BankAccount.prototype.deposit.call({}, 5)).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}
function errorMessage(fn) {
  try {
    fn();
    return 'no error';
  } catch (e) {
    return `${e.constructor.name}: ${e.message}`;
  }
}

// naive limitation
const naive = new NaiveAccount('Asha', 100);
naive._balance = 1e9;
check('naive LIMITATION: balance overwritten from outside', naive._balance, 1e9);
check('naive counter is a loose global', naiveCount, 1);

// correct implementation
const acc = new BankAccount('  Asha ', 100);
check('owner trimmed by setter', acc.owner, 'Asha');
acc.deposit(50);
check('deposit', acc.balance, 150);
acc.balance = 1e9; // ignored: getter only (this file is sloppy mode)
check('balance is read-only', acc.balance, 150);
check('withdraw too much throws', errorMessage(() => acc.withdraw(500)), 'Error: Insufficient funds');
check('balance unchanged after failed withdraw', acc.balance, 150);
check('negative deposit throws', errorMessage(() => acc.deposit(-5)), 'RangeError: Amount must be a positive number');
check('NaN deposit throws', errorMessage(() => acc.deposit(NaN)), 'RangeError: Amount must be a positive number');
check('empty owner rejected', errorMessage(() => (acc.owner = '   ')), 'Error: Owner must be a non-empty string');
check('owner unchanged', acc.owner, 'Asha');
acc.withdraw(20).deposit(5); // chaining because methods return this
check('chaining', acc.balance, 135);
check('history', acc.history, ['open 100', 'deposit 50', 'withdraw 20', 'deposit 5']);
acc.history.push('hack');
check('history getter returns a copy', acc.history.length, 4);
check('private fields not visible as keys', Object.keys(acc), ['id']);
check('#log is not public', typeof acc.log, 'undefined');
check('private access from outside is a SyntaxError', errorMessage(() => new Function('a', 'return a.#balance')).startsWith('SyntaxError'), true);
check('JSON uses toJSON', JSON.parse(JSON.stringify(acc)), { id: acc.id, owner: 'Asha', balance: 135 });

// where things live
check('getter lives on the prototype', typeof Object.getOwnPropertyDescriptor(BankAccount.prototype, 'balance').get, 'function');
check('deposit is shared on the prototype', acc.deposit === new BankAccount('B', 0).deposit, true);
check('static count on the class', BankAccount.count, 2);
check('statics are not on instances', acc.count, undefined);

// static factory + subclass
const savings = SavingsAccount.fromJSON('{"owner":"Ravi","balance":200}');
check('fromJSON with `this` builds the subclass', savings instanceof SavingsAccount, true);
savings.addInterest();
check('subclass uses public API', savings.balance, 210);
check('subclass inherits statics', typeof SavingsAccount.fromJSON, 'function');
check('count shared (incremented via BankAccount.count)', BankAccount.count, 3);
check('ids increase', [acc.id < savings.id], [true]);

// brand check vs instanceof
const fake = Object.create(BankAccount.prototype);
check('instanceof is fooled by a fake', fake instanceof BankAccount, true);
check('#x in obj brand check is not fooled', BankAccount.isAccount(fake), false);
check('brand check on real account', BankAccount.isAccount(acc), true);
check('getter on a fake throws TypeError', errorMessage(() => fake.balance).startsWith('TypeError'), true);

// alternatives
const closureAcc = createAccount('Mira', 10).deposit(5);
check('closure factory balance', closureAcc.balance, 15);
check('closure factory: no instanceof/prototype methods', Object.getPrototypeOf(closureAcc) === Object.prototype, true);
const wm = new WeakMapAccount('Zed', 1).deposit(2);
check('WeakMap privacy', [wm.balance, Object.keys(wm)], [3, []]);
const t = new Temperature(100);
check('defineProperty getter', t.fahrenheit, 212);
t.fahrenheit = 32;
check('defineProperty setter', t._c, 0);
