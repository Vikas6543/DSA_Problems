/**
 * ==========================================================================
 * Design Patterns | Q05: Strategy Pattern (replace if/else chains)
 * Difficulty: Intermediate
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You have a function full of if/else (or switch) branches that each do
 *    "the same job in a different way". Refactor it so each way is a
 *    separate, swappable STRATEGY chosen at runtime.
 *
 *    Example A — pricing: calculatePrice(cart, customerType)
 *      regular -> no discount
 *      premium -> 10% off
 *      vip     -> 20% off, min order 100 for extra 50 off
 *      calculatePrice(200, 'premium') -> 180
 *      calculatePrice(200, 'vip')     -> 110   (200 * 0.8 = 160, then -50)
 *
 *    Example B — form validation: validate(values, rules)
 *      rules = { email: ['required', 'email'], age: ['required', ['min', 18]] }
 *      validate({ email: '', age: 15 }, rules)
 *        -> { email: 'email is required', age: 'age must be at least 18' }
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: spot that every branch has the SAME
 *      input/output shape. That is the "strategy interface". Ask: "Will new
 *      types be added often?", "Can rules take parameters (min 18)?",
 *      "Stop at the first error per field or collect all?"
 *    - Identifying the expected output: same results as the if/else version,
 *      but with each behaviour in its own small function, chosen by a key.
 *    - Thinking about a solution: if/else -> object/Map of functions keyed by
 *      type ("strategy map"). The context function just looks up and calls.
 *      In JS, a strategy is usually just a FUNCTION (no classes needed).
 *    - Edge cases: unknown strategy key (throw or default), strategies with
 *      parameters, money rounding (floating point: 0.1 + 0.2), empty values
 *      vs 0 in validation, multiple rules per field (order matters).
 */

// ==========================================================================
// 2. APPROACH 1 — BRUTE FORCE (if/else chains)
// ==========================================================================
/*
 * Logic: one function, branch on type.
 *
 * Problems:
 *   - Every new customer type / rule = edit this function (Open/Closed broken).
 *   - Hard to unit test one branch alone.
 *   - Branches grow and start sharing hidden variables.
 *
 * Dry run: calculatePriceIfElse(200, 'vip')
 *   type === 'regular'? no -> 'premium'? no -> 'vip'? yes
 *   price = 200 * 0.8 = 160 -> 200 >= 100 -> 160 - 50 = 110
 *
 * Time: O(k) branch checks for k types. Space: O(1).
 */
function calculatePriceIfElse(amount, type) {
  if (type === 'regular') {
    return amount;
  } else if (type === 'premium') {
    return amount * 0.9;
  } else if (type === 'vip') {
    let price = amount * 0.8;
    if (amount >= 100) price -= 50;
    return Math.max(price, 0);
  } else {
    throw new Error(`Unknown customer type: ${type}`);
  }
}

function validateIfElse(values) {
  const errors = {};
  if (!values.email) errors.email = 'email is required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'email is invalid';
  if (values.age === undefined || values.age === '') errors.age = 'age is required';
  else if (values.age < 18) errors.age = 'age must be at least 18';
  return errors;
}

// ==========================================================================
// 3. APPROACH 2 — OPTIMIZED (strategy maps of functions)
// ==========================================================================
/*
 * Pricing:
 *   - pricingStrategies = { regular: fn, premium: fn, vip: fn }
 *   - calculatePrice(amount, type, strategies) looks up and calls.
 *     Strategies are injectable (third param) -> easy to test and extend.
 *   - Round to 2 decimals at the end (money).
 *
 * Validation:
 *   - validators = { required, email, min, maxLength } — each returns an
 *     error message string or null. Parameterised rules use tuples:
 *     ['min', 18] -> validators.min(value, field, 18).
 *   - validate(values, rules) loops fields -> rules, stops at the FIRST
 *     error per field (common UX), returns { field: message }.
 *
 * Dry run validate({ email: 'bad', age: 15 }, rules):
 *   | field | rule          | result                     |
 *   |-------|---------------|----------------------------|
 *   | email | required      | null (has value)           |
 *   | email | email         | 'email is invalid' -> stop |
 *   | age   | required      | null                       |
 *   | age   | ['min', 18]   | 'age must be at least 18'  |
 *
 * Time: pricing O(1) lookup. Validation O(f * r): f fields, r rules each —
 *   every rule runs at most once per field.
 * Space: O(f) for the errors object.
 * WHY it is better: each strategy is tiny and testable; adding one is adding
 * a key; the "context" code never changes. Rules become DATA, so forms can
 * even be configured from JSON/an API.
 */
const pricingStrategies = {
  regular: (amount) => amount,
  premium: (amount) => amount * 0.9,
  vip: (amount) => Math.max(amount * 0.8 - (amount >= 100 ? 50 : 0), 0),
};

function calculatePrice(amount, type, strategies = pricingStrategies) {
  const strategy = Object.hasOwn(strategies, type) ? strategies[type] : null;
  if (!strategy) throw new Error(`Unknown customer type: ${type}`);
  return Math.round(strategy(amount) * 100) / 100;
}

const isEmpty = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

const validators = {
  required: (value, field) => (isEmpty(value) ? `${field} is required` : null),
  email: (value, field) =>
    isEmpty(value) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : `${field} is invalid`,
  min: (value, field, limit) => (isEmpty(value) || Number(value) >= limit ? null : `${field} must be at least ${limit}`),
  maxLength: (value, field, limit) =>
    isEmpty(value) || String(value).length <= limit ? null : `${field} must be at most ${limit} characters`,
};

function validate(values, rules, strategies = validators) {
  const errors = {};
  for (const [field, fieldRules] of Object.entries(rules)) {
    for (const rule of fieldRules) {
      const [name, ...params] = Array.isArray(rule) ? rule : [rule];
      const validator = strategies[name];
      if (!validator) throw new Error(`Unknown validation rule: ${name}`);
      const message = validator(values[field], field, ...params);
      if (message) { errors[field] = message; break; }
    }
  }
  return errors;
}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS
// ==========================================================================
/*
 * (a) Class-based strategies (classic OOP / TypeScript interfaces).
 *     Context holds a strategy object and can SWAP it at runtime.
 *     Pros: good when strategies carry state/config. Cons: more ceremony.
 */
class FlatDiscount { constructor(off) { this.off = off; } apply(amount) { return Math.max(amount - this.off, 0); } }
class PercentDiscount { constructor(pct) { this.pct = pct; } apply(amount) { return amount * (1 - this.pct / 100); } }

class Checkout {
  constructor(strategy) { this.strategy = strategy; }
  setStrategy(strategy) { this.strategy = strategy; }
  total(amount) { return Math.round(this.strategy.apply(amount) * 100) / 100; }
}

/*
 * (b) Map with predicate strategies (first match wins) — for cases where
 *     the choice isn't a simple key but a CONDITION (e.g. shipping rules).
 *     Pros: replaces "if (a && b) ... else if (c)" chains. Cons: order matters.
 */
const shippingRules = [
  { when: (o) => o.country !== 'IN', cost: () => 1500 },
  { when: (o) => o.total >= 500, cost: () => 0 },
  { when: () => true, cost: (o) => (o.express ? 100 : 40) },
];
function shippingCost(order) {
  return shippingRules.find((r) => r.when(order)).cost(order);
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW:
 *   Show the if/else, point out it violates Open/Closed, then refactor to a
 *   strategy MAP of functions (Approach 2). Mention classes when strategies
 *   need config/state, and predicate lists when the choice is conditional.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. Strategy vs Factory?
 *     A: Factory decides WHICH OBJECT to create; Strategy decides WHICH
 *        ALGORITHM to run. They're often combined (factory returns a strategy).
 * Q2. How would you add async validation (is username taken?)?
 *     A: Let validators return a Promise; validate() awaits Promise.all per
 *        field; debounce the call on input.
 * Q3. How do libraries like Yup/Zod/react-hook-form relate?
 *     A: They are strategy collections: each rule (min, email, regex) is a
 *        strategy; schemas are data describing which strategies to run.
 * Q4. Where else in frontend?
 *     A: Sorting comparators (sort(byName) / sort(byDate)), payment methods,
 *        chart renderers, auth providers, storage (localStorage vs memory).
 * Q5. Avoiding floating-point errors in pricing?
 *     A: Work in the smallest unit (paise/cents, integers) and format at the end.
 * Q6. When is if/else totally fine?
 *     A: 2-3 stable branches that won't grow — a strategy map would be
 *        over-engineering.
 */

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Strategies with different signatures -> context needs if/else again.
 * 2. strategies[type] on a plain object with type 'constructor' -> returns
 *    Object (use Object.hasOwn or a Map).
 * 3. `required` treating 0 as empty (`!value`) -> age 0 "is required".
 * 4. Non-required rules failing on empty input (email on '' should pass,
 *    only `required` should complain).
 * 5. Forgetting to round money -> 179.99999999999997.
 * 6. Turning every tiny if into a strategy — patterns should remove
 *    complexity, not add it.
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

const rules = { email: ['required', 'email'], age: ['required', ['min', 18]] };

console.log('--- Approach 1: if/else ---');
check('if/else prices', ['regular', 'premium', 'vip'].map((t) => calculatePriceIfElse(200, t)), [200, 180, 110]);
check('if/else validation', validateIfElse({ email: '', age: 15 }), { email: 'email is required', age: 'age must be at least 18' });

console.log('--- Approach 2: strategy maps ---');
check('strategy prices', ['regular', 'premium', 'vip'].map((t) => calculatePrice(200, t)), [200, 180, 110]);
check('vip small order (no extra 50)', calculatePrice(50, 'vip'), 40);
check('money rounding', calculatePrice(19.99, 'premium'), 17.99);
check('unknown type throws', errorOf(() => calculatePrice(10, 'gold')), 'Unknown customer type: gold');
check('prototype key rejected', errorOf(() => calculatePrice(10, 'constructor')), 'Unknown customer type: constructor');
check('injected strategy (extend without editing)', calculatePrice(100, 'staff', { ...pricingStrategies, staff: (a) => a * 0.5 }), 50);
check('validation: required + min', validate({ email: '', age: 15 }, rules), { email: 'email is required', age: 'age must be at least 18' });
check('validation: invalid email', validate({ email: 'bad', age: 30 }, rules), { email: 'email is invalid' });
check('validation: all good', validate({ email: 'a@b.co', age: 18 }, rules), {});
check('age 0 is not "empty"', validate({ age: 0 }, { age: ['required'] }), {});
check('optional email may be empty', validate({ email: '' }, { email: ['email'] }), {});
check('maxLength', validate({ name: 'abcdef' }, { name: [['maxLength', 3]] }), { name: 'name must be at most 3 characters' });
check('unknown rule throws', errorOf(() => validate({}, { x: ['nope'] })), 'Unknown validation rule: nope');

console.log('--- Approach 3: alternatives ---');
const checkout = new Checkout(new PercentDiscount(10));
const before = checkout.total(200);
checkout.setStrategy(new FlatDiscount(30));
check('class strategies swapped at runtime', [before, checkout.total(200), checkout.total(10)], [180, 170, 0]);
check('predicate strategies', [
  shippingCost({ country: 'US', total: 1000 }),
  shippingCost({ country: 'IN', total: 600 }),
  shippingCost({ country: 'IN', total: 100, express: true }),
  shippingCost({ country: 'IN', total: 100 }),
], [1500, 0, 100, 40]);
