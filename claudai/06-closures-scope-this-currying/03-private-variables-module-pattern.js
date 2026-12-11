/**
 * ==========================================================================
 * Closures, Scope, this & Currying | Q03: Private Variables & the Module Pattern (Bank Account)
 * Difficulty: Intermediate
 * Interview Importance: Moderately Asked
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    Build a bank account whose balance cannot be changed directly from
 *    outside. Expose: deposit(amount), withdraw(amount), getBalance(),
 *    getHistory(). Reject invalid amounts and overdrafts.
 *    Then show the classic "Module Pattern" using an IIFE (a singleton).
 *
 *    Example:
 *      const acc = createBankAccount('Asha', 100);
 *      acc.deposit(50);        // 150
 *      acc.withdraw(30);       // 120
 *      acc.withdraw(1000);     // throws Error('Insufficient funds')
 *      acc.balance = 1e9;      // does nothing to the real balance
 *      acc.getBalance();       // 120
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: "private" in JS (before #fields) means
 *      "only reachable through a closure". Ask: should errors throw or return
 *      false? Can amounts be decimals? Should history be returned as a copy?
 *    - Identifying the expected output: an object of public methods (the
 *      public API); private data lives in the enclosing function scope.
 *    - Thinking about a solution: Naive = plain object with a `balance`
 *      property (no privacy). Better = factory function / IIFE that keeps
 *      `balance` as a local variable and returns only methods.
 *    - Edge cases: negative/zero/NaN/string amounts, overdraft, returning the
 *      internal history array by reference (caller could mutate it!),
 *      floating point (0.1 + 0.2) — store money in paise/cents.
 *
 *    MODULE PATTERN — INTERNALS
 *      const Bank = (function () { let secret; return { api }; })();
 *      - The IIFE runs ONCE, creating one function scope.
 *      - The returned object's methods close over that scope.
 *      - After the IIFE returns, the only path to `secret` is through the
 *        methods -> encapsulation. This is how libraries (jQuery, old
 *        Lodash) were written before ES modules. ES modules give the same
 *        privacy at file level: anything not `export`ed is private.
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (plain object, no privacy)
// ==========================================================================
/*
 * Logic: store balance as a property and validate inside methods.
 * Problem: validation is useless because anyone can write
 *   account.balance = -5000   and skip all rules.
 *
 * Dry run: acc = { balance: 100 }; deposit(50) -> 150; acc.balance = 1e9 -> 1e9 (!!)
 * Time: O(1) per op. Space: O(1).
 */
function createAccountNaive(owner, balance = 0) {
  return {
    owner,
    balance,
    deposit(amount) { this.balance += amount; return this.balance; },
    withdraw(amount) {
      if (amount > this.balance) throw new Error('Insufficient funds');
      this.balance -= amount;
      return this.balance;
    },
  };
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (factory function + closure = private state)
// ==========================================================================
/*
 * Why improve: we need state that is unreachable except through our rules.
 *
 * Logic:
 *   - `balance` and `history` are local variables of createBankAccount.
 *   - `validate` is a private helper (not returned).
 *   - The returned object is frozen so nobody can replace methods.
 *   - getHistory returns a COPY so callers can't mutate internal state.
 *
 * Dry run: createBankAccount('Asha', 100)
 *   | call           | balance | history                       |
 *   |----------------|---------|-------------------------------|
 *   | deposit(50)    | 150     | [+50]                         |
 *   | withdraw(30)   | 120     | [+50, -30]                    |
 *   | withdraw(1000) | 120     | unchanged, throws             |
 *
 * Time: O(1) for deposit/withdraw; O(h) for getHistory (copy of h entries).
 * Space: O(h) for history.
 *
 * WHY it works: privacy comes from lexical scope — there is simply no
 * reference path from the outside to `balance`.
 */
function createBankAccount(owner, initialBalance = 0) {
  let balance = initialBalance;
  const history = [];

  function validate(amount) { // private helper
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      throw new Error('Invalid amount');
    }
  }

  return Object.freeze({
    owner,
    deposit(amount) {
      validate(amount);
      balance += amount;
      history.push({ type: 'deposit', amount });
      return balance;
    },
    withdraw(amount) {
      validate(amount);
      if (amount > balance) throw new Error('Insufficient funds');
      balance -= amount;
      history.push({ type: 'withdraw', amount });
      return balance;
    },
    getBalance() { return balance; },
    getHistory() { return history.map((h) => ({ ...h })); }, // defensive copy
  });
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Classic MODULE PATTERN — IIFE singleton (one bank for the whole app).
 *     Pros: one instance, private registry, revealing only what's needed.
 *     Cons: singleton = harder to test/reset; can't make two.
 */
const BankModule = (function () {
  const accounts = new Map(); // private
  let nextId = 1;             // private

  function openAccount(owner, initial = 0) {
    const id = nextId++;
    accounts.set(id, createBankAccount(owner, initial));
    return id;
  }
  function getAccount(id) {
    const acc = accounts.get(id);
    if (!acc) throw new Error('No such account');
    return acc;
  }
  function totalDeposits() {
    let sum = 0;
    for (const acc of accounts.values()) sum += acc.getBalance();
    return sum;
  }
  // "Revealing module pattern": define everything privately, reveal a subset.
  return { openAccount, getAccount, totalDeposits };
})();

/*
 * (b) ES2022 class with #private fields.
 *     Pros: language-enforced privacy, works with instanceof, methods on the
 *     prototype (shared, less memory than per-instance closures).
 *     Cons: methods depend on `this`.
 */
class BankAccount {
  #balance;
  constructor(owner, initial = 0) { this.owner = owner; this.#balance = initial; }
  deposit(amount) {
    if (!(amount > 0)) throw new Error('Invalid amount');
    this.#balance += amount;
    return this.#balance;
  }
  withdraw(amount) {
    if (!(amount > 0)) throw new Error('Invalid amount');
    if (amount > this.#balance) throw new Error('Insufficient funds');
    this.#balance -= amount;
    return this.#balance;
  }
  getBalance() { return this.#balance; }
}

/*
 * (c) WeakMap-based privacy (pre-#fields pattern used by Babel/TS).
 *     Private data keyed by instance; GC-friendly because WeakMap keys are weak.
 */
const _balances = new WeakMap();
class WeakMapAccount {
  constructor(initial = 0) { _balances.set(this, initial); }
  deposit(amount) { _balances.set(this, _balances.get(this) + amount); return _balances.get(this); }
  getBalance() { return _balances.get(this); }
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   If asked "closures / module pattern" -> factory function (Approach 2)
 *   and the IIFE module (3a). Mention #private fields as the modern
 *   alternative and that ES modules give file-level privacy.
 *   Trade-off: closures create new method functions per instance (more
 *   memory); classes share methods via the prototype.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Difference between Module Pattern and Revealing Module Pattern?
 *     A: Revealing = define all functions privately, then return an object
 *        mapping public names to them. Cleaner, consistent references.
 *
 * Q2. How do ES modules relate?
 *     A: Each file has its own module scope and is evaluated once (singleton);
 *        non-exported bindings are private. Same idea, built-in.
 *
 * Q3. How to handle money precisely?
 *     A: Store integers in the smallest unit (paise/cents) or use BigInt;
 *        avoid floats (0.1 + 0.2 !== 0.3).
 *
 * Q4. Why freeze the returned object?
 *     A: Otherwise someone can do acc.deposit = () => {} and replace logic.
 *        Freeze doesn't affect the private closure variables.
 *
 * Q5. Add a transfer(to, amount)?
 *     A: withdraw from this, deposit to `to`; if deposit fails, roll back
 *        (deposit back) to keep it atomic.
 *
 * Q6. Memory cost of closures vs prototype methods?
 *     A: Factory: each instance has its own copies of the method functions.
 *        For thousands of instances, prefer classes.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Returning `balance` as a property: `return { balance, deposit }` — it's
 *    a snapshot copy that never updates and gives a false sense of state.
 * 2. Returning the internal `history` array directly — caller can push fake
 *    transactions. Return a copy.
 * 3. Forgetting the trailing `()` of the IIFE — you get a function, not a module.
 * 4. Validation like `if (amount < 0)` that lets 0, NaN, '50' through.
 *    '50' + number becomes string concatenation!
 * 5. Using `this.balance` inside the factory — that's a public property
 *    again, not private.
 * 6. Thinking Object.freeze makes things private — it only prevents changes
 *    to the object's own properties (shallowly).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label} -> ${JSON.stringify(actual)}`);
}
function errorOf(fn) { try { fn(); return null; } catch (e) { return e.message; } }

console.log('--- Approach 1: naive ---');
const naive = createAccountNaive('Ravi', 100);
naive.deposit(50);
naive.balance = 1e9; // bypasses all rules
check('naive balance can be hacked', naive.balance, 1e9);

console.log('--- Approach 2: closure factory ---');
const acc = createBankAccount('Asha', 100);
check('deposit', acc.deposit(50), 150);
check('withdraw', acc.withdraw(30), 120);
check('overdraft rejected', errorOf(() => acc.withdraw(1000)), 'Insufficient funds');
check('negative rejected', errorOf(() => acc.deposit(-5)), 'Invalid amount');
check('string rejected', errorOf(() => acc.deposit('50')), 'Invalid amount');
check('NaN rejected', errorOf(() => acc.deposit(NaN)), 'Invalid amount');
acc.balance = 1e9; // ignored (frozen object, and no such variable anyway)
check('balance unchanged after hack attempt', acc.getBalance(), 120);
const hist = acc.getHistory();
hist.push({ type: 'deposit', amount: 1e6 });
check('history is a defensive copy', acc.getHistory().length, 2);
check('history content', acc.getHistory(), [{ type: 'deposit', amount: 50 }, { type: 'withdraw', amount: 30 }]);
check('methods cannot be replaced (frozen)', (() => { acc.deposit = null; return typeof acc.deposit; })(), 'function');

console.log('--- Approach 3a: IIFE module ---');
const id1 = BankModule.openAccount('A', 100);
const id2 = BankModule.openAccount('B', 200);
BankModule.getAccount(id1).deposit(25);
check('module total', BankModule.totalDeposits(), 325);
check('module hides internals', [BankModule.accounts, BankModule.nextId], [undefined, undefined]);
check('unknown account', errorOf(() => BankModule.getAccount(99)), 'No such account');
check('ids', [id1, id2], [1, 2]);

console.log('--- Approach 3b/3c: classes ---');
const ba = new BankAccount('C', 10);
check('#private deposit', ba.deposit(5), 15);
check('#private overdraft', errorOf(() => ba.withdraw(100)), 'Insufficient funds');
check('#balance not visible as property', ba.balance, undefined);
const wm = new WeakMapAccount(7);
check('WeakMap privacy', [wm.deposit(3), Object.keys(wm).length], [10, 0]);
