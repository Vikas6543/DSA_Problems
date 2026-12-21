# JavaScript Interview Preparation

A structured path from beginner to advanced JavaScript coding interviews, aimed at frontend developers with 3–5 years of experience.

**212 questions** across **21 topics**. Each question is its own runnable `.js` file containing:

1. Problem statement, with examples and constraints, plus mentor notes on how to think about it
2. Approach 1: brute force, with a dry run and complexity
3. Approach 2: optimized, explaining why it is faster
4. Approach 3: meaningful alternatives, and which one to use in an interview
5. Interview follow-up questions
6. Common mistakes
7. Tests you can run

## How to use this repo

```bash
node 03-strings/01-reverse-a-string.js   # run one question (prints PASS/FAIL)
node run-all.js                          # run every question
node run-all.js 09-async                 # run one topic
node _meta/build-readme.js               # refresh this README (keeps your ticks)
```

**For each question:**

1. Read only the problem statement. Close the file.
2. Spend 15–20 minutes solving it yourself in a scratch file, brute force first.
3. Read the approaches. Compare them with yours: what did you miss?
4. Type the optimized solution from memory, then run it.
5. Answer the follow-up questions out loud.
6. Tick the checkbox below. Re-solve it from scratch 3 days later.

Do the **Frequently Asked** questions in every topic first, then come back for the rest.

## Learning roadmap

### Phase 1 — Foundations (Weeks 1–2, 51 questions)

Get fast and accurate with loops, strings and arrays. Most first rounds start here.

- [`01-js-fundamentals`](#01-js-fundamentals): Scope, hoisting, coercion, references, cloning, equality (8)
- [`02-logic-building-basics`](#02-logic-building-basics): Warm-up number problems that build loop and math intuition (10)
- [`03-strings`](#03-strings): The most common first-round problems (15)
- [`04-arrays`](#04-arrays): Core array manipulation plus classic array algorithms (18)

### Phase 2 — Core JavaScript (Weeks 3–4, 32 questions)

The "do you really know JavaScript" questions: closures, `this`, prototypes, data transformation.

- [`05-objects-and-array-methods`](#05-objects-and-array-methods): map/filter/reduce, nested objects, data transformation (12)
- [`06-closures-scope-this-currying`](#06-closures-scope-this-currying): Closures, `this`, memoize, once, curry, compose (12)
- [`07-prototypes-and-classes`](#07-prototypes-and-classes): Prototype chain, inheritance, `new`, `instanceof` (8)

### Phase 3 — Async and polyfills (Weeks 5–6, 43 questions)

The most frontend-specific round: event loop, promises, polyfills, debounce/throttle.

- [`08-polyfills`](#08-polyfills): Array, function and object polyfills (map, reduce, bind, ...) (14)
- [`09-async-javascript`](#09-async-javascript): Event loop, promises, async/await, retries, concurrency (14)
- [`10-promise-polyfills`](#10-promise-polyfills): Promise.all / allSettled / race / any / finally and a custom Promise (6)
- [`11-frontend-utility-functions`](#11-frontend-utility-functions): Debounce, throttle, event emitter, LRU cache, helpers (9)

### Phase 4 — Browser and architecture (Week 7, 17 questions)

DOM events, browser APIs, and the patterns behind libraries you already use.

- [`12-dom-and-browser`](#12-dom-and-browser): Events, delegation, DOM traversal, storage, observers (10)
- [`13-design-patterns`](#13-design-patterns): Singleton, observer, middleware, mini Redux (7)

### Phase 5 — DSA patterns (Weeks 8–10, 58 questions)

Just enough DSA for a 3–5 YOE frontend role: recognise the pattern, then apply it.

- [`14-recursion`](#14-recursion): Recursion and backtracking basics (6)
- [`15-searching-and-sorting`](#15-searching-and-sorting): Binary search variants and the classic sorts (10)
- [`16-dsa-patterns-hashing-two-pointers-sliding-window`](#16-dsa-patterns-hashing-two-pointers-sliding-window): The three patterns behind most array/string questions (12)
- [`17-stack-and-queue`](#17-stack-and-queue): Stack/queue problems, monotonic stack, undo/redo (8)
- [`18-linked-list`](#18-linked-list): Pointer manipulation essentials (7)
- [`19-trees`](#19-trees): DFS/BFS, BST, and nested-JSON trees (comments, menus) (10)
- [`20-dynamic-programming-basics`](#20-dynamic-programming-basics): Recursion -> memo -> tabulation on classic problems (5)

### Phase 6 — Machine coding (Weeks 11–12, 11 questions)

Timed UI builds. Do each one in 60–90 minutes without looking at the solution first.

- [`21-machine-coding`](#21-machine-coding): Vanilla-JS UI components built like a real interview round (11)

## Difficulty distribution

| Topic | Beginner | Intermediate | Advanced | Frequently Asked | Total |
|---|---:|---:|---:|---:|---:|
| 01-js-fundamentals | 4 | 4 | 0 | 6 | 8 |
| 02-logic-building-basics | 10 | 0 | 0 | 6 | 10 |
| 03-strings | 10 | 4 | 1 | 10 | 15 |
| 04-arrays | 10 | 6 | 2 | 13 | 18 |
| 05-objects-and-array-methods | 3 | 6 | 3 | 7 | 12 |
| 06-closures-scope-this-currying | 2 | 8 | 2 | 10 | 12 |
| 07-prototypes-and-classes | 0 | 4 | 4 | 3 | 8 |
| 08-polyfills | 7 | 5 | 2 | 8 | 14 |
| 09-async-javascript | 3 | 7 | 4 | 8 | 14 |
| 10-promise-polyfills | 0 | 4 | 2 | 2 | 6 |
| 11-frontend-utility-functions | 0 | 6 | 3 | 4 | 9 |
| 12-dom-and-browser | 2 | 6 | 2 | 3 | 10 |
| 13-design-patterns | 0 | 5 | 2 | 1 | 7 |
| 14-recursion | 1 | 3 | 2 | 2 | 6 |
| 15-searching-and-sorting | 6 | 3 | 1 | 6 | 10 |
| 16-dsa-patterns-hashing-two-pointers-sliding-window | 3 | 7 | 2 | 6 | 12 |
| 17-stack-and-queue | 2 | 5 | 1 | 2 | 8 |
| 18-linked-list | 2 | 5 | 0 | 4 | 7 |
| 19-trees | 4 | 5 | 1 | 4 | 10 |
| 20-dynamic-programming-basics | 1 | 3 | 1 | 1 | 5 |
| 21-machine-coding | 3 | 5 | 3 | 6 | 11 |
| **Total** | **73** | **101** | **38** | **112** | **212** |

By interview importance: **112** Frequently Asked, **75** Moderately Asked, **25** Less Common.

## Progress tracker

**Completed: 0 / 212.** Tick a box when you can solve the question from scratch. The count updates when you run `node _meta/build-readme.js`.

### 01-js-fundamentals

Scope, hoisting, coercion, references, cloning, equality. 0 / 8 done.

- [ ] [Q01: var vs let vs const and Scope](01-js-fundamentals/01-var-let-const-and-scope.js) · Beginner · Frequently Asked
- [ ] [Q02: Hoisting and the Temporal Dead Zone (TDZ)](01-js-fundamentals/02-hoisting-and-temporal-dead-zone.js) · Beginner · Frequently Asked
- [ ] [Q03: Type Coercion and Equality (== vs === vs Object.is)](01-js-fundamentals/03-type-coercion-and-equality.js) · Intermediate · Frequently Asked
- [ ] [Q04: Pass by Value vs Pass by Reference](01-js-fundamentals/04-pass-by-value-vs-reference.js) · Beginner · Frequently Asked
- [ ] [Q05: Get the Exact Type of Any Value — getType()](01-js-fundamentals/05-get-exact-type-of-value.js) · Intermediate · Moderately Asked
- [ ] [Q06: Shallow Copy vs Deep Clone (write deepClone)](01-js-fundamentals/06-shallow-copy-vs-deep-clone.js) · Intermediate · Frequently Asked
- [ ] [Q07: Deep Equal — isDeepEqual(a, b)](01-js-fundamentals/07-deep-equal-two-values.js) · Intermediate · Frequently Asked
- [ ] [Q08: Swap Two Variables](01-js-fundamentals/08-swap-two-variables.js) · Beginner · Moderately Asked

### 02-logic-building-basics

Warm-up number problems that build loop and math intuition. 0 / 10 done.

- [ ] [Q01: FizzBuzz](02-logic-building-basics/01-fizzbuzz.js) · Beginner · Frequently Asked
- [ ] [Q02: Reverse a Number](02-logic-building-basics/02-reverse-a-number.js) · Beginner · Frequently Asked
- [ ] [Q03: Palindrome Number](02-logic-building-basics/03-palindrome-number.js) · Beginner · Frequently Asked
- [ ] [Q04: Factorial](02-logic-building-basics/04-factorial.js) · Beginner · Frequently Asked
- [ ] [Q05: Fibonacci Series and Nth Fibonacci Number](02-logic-building-basics/05-fibonacci-series-and-nth-fibonacci.js) · Beginner · Frequently Asked
- [ ] [Q06: Check Prime and List All Primes up to N](02-logic-building-basics/06-check-prime-and-primes-up-to-n.js) · Beginner · Frequently Asked
- [ ] [Q07: Sum of Digits and Count Digits](02-logic-building-basics/07-sum-of-digits-and-count-digits.js) · Beginner · Moderately Asked
- [ ] [Q08: Armstrong Number](02-logic-building-basics/08-armstrong-number.js) · Beginner · Less Common
- [ ] [Q09: GCD and LCM](02-logic-building-basics/09-gcd-and-lcm.js) · Beginner · Moderately Asked
- [ ] [Q10: Print Star Patterns](02-logic-building-basics/10-print-star-patterns.js) · Beginner · Moderately Asked

### 03-strings

The most common first-round problems. 0 / 15 done.

- [ ] [Q01: Reverse a String](03-strings/01-reverse-a-string.js) · Beginner · Frequently Asked
- [ ] [Q02: Palindrome String](03-strings/02-palindrome-string.js) · Beginner · Frequently Asked
- [ ] [Q03: Count Vowels and Consonants](03-strings/03-count-vowels-and-consonants.js) · Beginner · Frequently Asked
- [ ] [Q04: Character Frequency Count](03-strings/04-character-frequency-count.js) · Beginner · Frequently Asked
- [ ] [Q05: First Non-Repeating Character](03-strings/05-first-non-repeating-character.js) · Beginner · Frequently Asked
- [ ] [Q06: Valid Anagram](03-strings/06-valid-anagram.js) · Beginner · Frequently Asked
- [ ] [Q07: Capitalize the First Letter of Each Word](03-strings/07-capitalize-first-letter-of-each-word.js) · Beginner · Frequently Asked
- [ ] [Q08: Reverse Words in a Sentence](03-strings/08-reverse-words-in-a-sentence.js) · Beginner · Frequently Asked
- [ ] [Q09: Find the Longest Word](03-strings/09-find-the-longest-word.js) · Beginner · Moderately Asked
- [ ] [Q10: Remove Duplicate Characters](03-strings/10-remove-duplicate-characters.js) · Beginner · Moderately Asked
- [ ] [Q11: String Compression (Run-Length Encoding)](03-strings/11-string-compression.js) · Intermediate · Frequently Asked
- [ ] [Q12: Longest Common Prefix](03-strings/12-longest-common-prefix.js) · Intermediate · Moderately Asked
- [ ] [Q13: Group Anagrams](03-strings/13-group-anagrams.js) · Intermediate · Frequently Asked
- [ ] [Q14: Check String Rotation](03-strings/14-check-string-rotation.js) · Intermediate · Less Common
- [ ] [Q15: Longest Palindromic Substring](03-strings/15-longest-palindromic-substring.js) · Advanced · Moderately Asked

### 04-arrays

Core array manipulation plus classic array algorithms. 0 / 18 done.

- [ ] [Q01: Find Max and Min in an Array](04-arrays/01-find-max-and-min.js) · Beginner · Frequently Asked
- [ ] [Q02: Find the Second Largest Element](04-arrays/02-find-second-largest.js) · Beginner · Frequently Asked
- [ ] [Q03: Remove Duplicates from an Array](04-arrays/03-remove-duplicates-from-array.js) · Beginner · Frequently Asked
- [ ] [Q04: Reverse an Array In Place](04-arrays/04-reverse-array-in-place.js) · Beginner · Moderately Asked
- [ ] [Q05: Rotate an Array by K Steps](04-arrays/05-rotate-array-by-k.js) · Intermediate · Frequently Asked
- [ ] [Q06: Move Zeros to the End](04-arrays/06-move-zeros-to-end.js) · Beginner · Frequently Asked
- [ ] [Q07: Find the Missing Number](04-arrays/07-find-missing-number.js) · Beginner · Frequently Asked
- [ ] [Q08: Find Duplicate Elements](04-arrays/08-find-duplicate-elements.js) · Beginner · Frequently Asked
- [ ] [Q09: Intersection and Union of Two Arrays](04-arrays/09-intersection-and-union-of-arrays.js) · Beginner · Moderately Asked
- [ ] [Q10: Chunk an Array](04-arrays/10-chunk-array.js) · Beginner · Frequently Asked
- [ ] [Q11: Flatten a Nested Array (with depth)](04-arrays/11-flatten-nested-array.js) · Intermediate · Frequently Asked
- [ ] [Q12: Two Sum](04-arrays/12-two-sum.js) · Beginner · Frequently Asked
- [ ] [Q13: Best Time to Buy and Sell Stock](04-arrays/13-best-time-to-buy-and-sell-stock.js) · Intermediate · Frequently Asked
- [ ] [Q14: Maximum Subarray Sum (Kadane's Algorithm)](04-arrays/14-maximum-subarray-sum-kadane.js) · Intermediate · Frequently Asked
- [ ] [Q15: Merge Two Sorted Arrays](04-arrays/15-merge-two-sorted-arrays.js) · Intermediate · Frequently Asked
- [ ] [Q16: Product of Array Except Self](04-arrays/16-product-of-array-except-self.js) · Advanced · Moderately Asked
- [ ] [Q17: Majority Element](04-arrays/17-majority-element.js) · Intermediate · Moderately Asked
- [ ] [Q18: Spiral Matrix Traversal](04-arrays/18-spiral-matrix-traversal.js) · Advanced · Moderately Asked

### 05-objects-and-array-methods

map/filter/reduce, nested objects, data transformation. 0 / 12 done.

- [ ] [Q01: map / filter / reduce Practice Problems](05-objects-and-array-methods/01-map-filter-reduce-practice-problems.js) · Beginner · Frequently Asked
- [ ] [Q02: Count Occurrences with reduce](05-objects-and-array-methods/02-count-occurrences-with-reduce.js) · Beginner · Frequently Asked
- [ ] [Q03: Group By Property](05-objects-and-array-methods/03-group-by-property.js) · Intermediate · Frequently Asked
- [ ] [Q04: Sort Array of Objects by Multiple Keys](05-objects-and-array-methods/04-sort-array-of-objects-by-multiple-keys.js) · Intermediate · Frequently Asked
- [ ] [Q05: Flatten a Nested Object](05-objects-and-array-methods/05-flatten-nested-object.js) · Intermediate · Frequently Asked
- [ ] [Q06: Unflatten an Object](05-objects-and-array-methods/06-unflatten-object.js) · Intermediate · Moderately Asked
- [ ] [Q07: Get Nested Value by Path (lodash _.get)](05-objects-and-array-methods/07-get-nested-value-by-path.js) · Intermediate · Frequently Asked
- [ ] [Q08: Set Nested Value by Path (lodash _.set)](05-objects-and-array-methods/08-set-nested-value-by-path.js) · Intermediate · Moderately Asked
- [ ] [Q09: Deep Merge Objects](05-objects-and-array-methods/09-deep-merge-objects.js) · Advanced · Moderately Asked
- [ ] [Q10: pick and omit](05-objects-and-array-methods/10-pick-and-omit.js) · Beginner · Moderately Asked
- [ ] [Q11: Convert a Flat List to a Tree](05-objects-and-array-methods/11-convert-flat-list-to-tree.js) · Advanced · Frequently Asked
- [ ] [Q12: Compare Two Objects and Find the Diff](05-objects-and-array-methods/12-compare-objects-and-find-diff.js) · Advanced · Less Common

### 06-closures-scope-this-currying

Closures, `this`, memoize, once, curry, compose. 0 / 12 done.

- [ ] [Q01: Closure Counter (increment / decrement / reset)](06-closures-scope-this-currying/01-closure-counter.js) · Beginner · Frequently Asked
- [ ] [Q02: Closures in Loops with setTimeout (var vs let)](06-closures-scope-this-currying/02-closures-in-loops-settimeout.js) · Intermediate · Frequently Asked
- [ ] [Q03: Private Variables & the Module Pattern (Bank Account)](06-closures-scope-this-currying/03-private-variables-module-pattern.js) · Intermediate · Moderately Asked
- [ ] [Q04: Implement once(fn)](06-closures-scope-this-currying/04-once-function.js) · Intermediate · Frequently Asked
- [ ] [Q05: Implement memoize(fn)](06-closures-scope-this-currying/05-memoize-function.js) · Intermediate · Frequently Asked
- [ ] [Q06: `this` Keyword — Binding Rules & Output Questions](06-closures-scope-this-currying/06-this-keyword-rules-and-output-questions.js) · Intermediate · Frequently Asked
- [ ] [Q07: Arrow Functions vs Regular Functions](06-closures-scope-this-currying/07-arrow-vs-regular-functions.js) · Beginner · Frequently Asked
- [ ] [Q08: Currying — sum(1)(2)(3) with Fixed Arguments](06-closures-scope-this-currying/08-currying-sum-fixed-arguments.js) · Intermediate · Frequently Asked
- [ ] [Q09: Infinite Currying — sum(1)(2)(3)...()](06-closures-scope-this-currying/09-infinite-currying-sum.js) · Advanced · Frequently Asked
- [ ] [Q10: Generic curry(fn)](06-closures-scope-this-currying/10-generic-curry-function.js) · Advanced · Frequently Asked
- [ ] [Q11: compose() and pipe()](06-closures-scope-this-currying/11-compose-and-pipe.js) · Intermediate · Frequently Asked
- [ ] [Q12: Partial Application — partial(fn, ...presetArgs)](06-closures-scope-this-currying/12-partial-application.js) · Intermediate · Less Common

### 07-prototypes-and-classes

Prototype chain, inheritance, `new`, `instanceof`. 0 / 8 done.

- [ ] [Q01: The Prototype Chain Explained](07-prototypes-and-classes/01-prototype-chain-explained.js) · Intermediate · Frequently Asked
- [ ] [Q02: Constructor Functions & Prototype Methods](07-prototypes-and-classes/02-constructor-functions-and-prototype-methods.js) · Intermediate · Frequently Asked
- [ ] [Q03: Inheritance — Prototypal (ES5) vs ES6 class](07-prototypes-and-classes/03-inheritance-prototypal-vs-es6-class.js) · Intermediate · Frequently Asked
- [ ] [Q04: Implement the `new` Operator](07-prototypes-and-classes/04-implement-new-operator.js) · Advanced · Moderately Asked
- [ ] [Q05: Implement `instanceof`](07-prototypes-and-classes/05-implement-instanceof.js) · Advanced · Moderately Asked
- [ ] [Q06: Object.create Polyfill](07-prototypes-and-classes/06-object-create-polyfill.js) · Advanced · Less Common
- [ ] [Q07: Getters, Setters, Static and Private Fields](07-prototypes-and-classes/07-getters-setters-static-and-private-fields.js) · Intermediate · Moderately Asked
- [ ] [Q08: Mixins and Composition over Inheritance](07-prototypes-and-classes/08-mixins-and-composition-over-inheritance.js) · Advanced · Less Common

### 08-polyfills

Array, function and object polyfills (map, reduce, bind, ...). 0 / 14 done.

- [ ] [Q01: Array.prototype.forEach Polyfill](08-polyfills/01-array-foreach-polyfill.js) · Beginner · Frequently Asked
- [ ] [Q02: Array.prototype.map Polyfill](08-polyfills/02-array-map-polyfill.js) · Beginner · Frequently Asked
- [ ] [Q03: Array.prototype.filter Polyfill](08-polyfills/03-array-filter-polyfill.js) · Beginner · Frequently Asked
- [ ] [Q04: Array.prototype.reduce Polyfill](08-polyfills/04-array-reduce-polyfill.js) · Intermediate · Frequently Asked
- [ ] [Q05: Array.prototype.find and findIndex Polyfills](08-polyfills/05-array-find-and-findindex-polyfill.js) · Beginner · Moderately Asked
- [ ] [Q06: Array.prototype.some and every Polyfills](08-polyfills/06-array-some-and-every-polyfill.js) · Beginner · Moderately Asked
- [ ] [Q07: Array.prototype.flat Polyfill](08-polyfills/07-array-flat-polyfill.js) · Intermediate · Frequently Asked
- [ ] [Q08: Array.prototype.includes and indexOf Polyfills](08-polyfills/08-array-includes-and-indexof-polyfill.js) · Beginner · Less Common
- [ ] [Q09: Function.prototype.call Polyfill](08-polyfills/09-function-call-polyfill.js) · Intermediate · Frequently Asked
- [ ] [Q10: Function.prototype.apply Polyfill](08-polyfills/10-function-apply-polyfill.js) · Intermediate · Frequently Asked
- [ ] [Q11: Function.prototype.bind Polyfill](08-polyfills/11-function-bind-polyfill.js) · Advanced · Frequently Asked
- [ ] [Q12: Object.assign Polyfill](08-polyfills/12-object-assign-polyfill.js) · Intermediate · Moderately Asked
- [ ] [Q13: JSON.stringify Polyfill](08-polyfills/13-json-stringify-polyfill.js) · Advanced · Less Common
- [ ] [Q14: String.prototype.trim and repeat Polyfills](08-polyfills/14-string-trim-and-repeat-polyfill.js) · Beginner · Less Common

### 09-async-javascript

Event loop, promises, async/await, retries, concurrency. 0 / 14 done.

- [ ] [Q01: Callbacks and Callback Hell (refactor to Promises & async/await)](09-async-javascript/01-callbacks-and-callback-hell.js) · Beginner · Frequently Asked
- [ ] [Q02: Event Loop — "Predict the Output" Questions](09-async-javascript/02-event-loop-output-questions.js) · Intermediate · Frequently Asked
- [ ] [Q03: Promise Chaining & Error Handling — Predict the Output](09-async-javascript/03-promise-chaining-and-error-handling-output.js) · Intermediate · Frequently Asked
- [ ] [Q04: async/await and Error Handling](09-async-javascript/04-async-await-and-error-handling.js) · Beginner · Frequently Asked
- [ ] [Q05: Promisify a Callback Function](09-async-javascript/05-promisify-a-callback-function.js) · Intermediate · Moderately Asked
- [ ] [Q06: Implement a sleep / delay Function](09-async-javascript/06-sleep-delay-function.js) · Beginner · Moderately Asked
- [ ] [Q07: Sequential vs Parallel Async Execution](09-async-javascript/07-sequential-vs-parallel-async-execution.js) · Intermediate · Frequently Asked
- [ ] [Q08: Promise with Timeout](09-async-javascript/08-promise-with-timeout.js) · Intermediate · Frequently Asked
- [ ] [Q09: Retry with Exponential Backoff](09-async-javascript/09-retry-with-exponential-backoff.js) · Advanced · Frequently Asked
- [ ] [Q10: Run Async Tasks with a Concurrency Limit](09-async-javascript/10-run-async-tasks-with-concurrency-limit.js) · Advanced · Frequently Asked
- [ ] [Q11: Implement setInterval using setTimeout (+ clear)](09-async-javascript/11-implement-setinterval-using-settimeout.js) · Intermediate · Moderately Asked
- [ ] [Q12: Cancel Requests with AbortController (latest request wins)](09-async-javascript/12-cancel-requests-with-abortcontroller.js) · Intermediate · Moderately Asked
- [ ] [Q13: Async Task Queue and Scheduler (priority, pause/resume)](09-async-javascript/13-async-task-queue-and-scheduler.js) · Advanced · Moderately Asked
- [ ] [Q14: Async Generators and for await...of](09-async-javascript/14-async-generators-and-for-await.js) · Advanced · Less Common

### 10-promise-polyfills

Promise.all / allSettled / race / any / finally and a custom Promise. 0 / 6 done.

- [ ] [Q01: Promise.all Polyfill](10-promise-polyfills/01-promise-all-polyfill.js) · Intermediate · Frequently Asked
- [ ] [Q02: Promise.allSettled Polyfill](10-promise-polyfills/02-promise-allsettled-polyfill.js) · Intermediate · Frequently Asked
- [ ] [Q03: Promise.race Polyfill](10-promise-polyfills/03-promise-race-polyfill.js) · Intermediate · Moderately Asked
- [ ] [Q04: Promise.any Polyfill](10-promise-polyfills/04-promise-any-polyfill.js) · Intermediate · Moderately Asked
- [ ] [Q05: Promise.prototype.finally Polyfill](10-promise-polyfills/05-promise-finally-polyfill.js) · Advanced · Less Common
- [ ] [Q06: Implement a Custom Promise Class](10-promise-polyfills/06-implement-custom-promise-class.js) · Advanced · Moderately Asked

### 11-frontend-utility-functions

Debounce, throttle, event emitter, LRU cache, helpers. 0 / 9 done.

- [ ] [Q01: Implement debounce(fn, delay)](11-frontend-utility-functions/01-debounce.js) · Intermediate · Frequently Asked
- [ ] [Q02: Implement throttle(fn, interval)](11-frontend-utility-functions/02-throttle.js) · Intermediate · Frequently Asked
- [ ] [Q03: Debounce with leading / trailing / maxWait / cancel / flush](11-frontend-utility-functions/03-debounce-with-leading-trailing-and-cancel.js) · Advanced · Moderately Asked
- [ ] [Q04: Event Emitter / Pub-Sub (on, off, emit, once)](11-frontend-utility-functions/04-event-emitter-pub-sub.js) · Advanced · Frequently Asked
- [ ] [Q05: LRU Cache (get / put in O(1))](11-frontend-utility-functions/05-lru-cache.js) · Advanced · Frequently Asked
- [ ] [Q06: classNames() utility (like the `classnames` / `clsx` packages)](11-frontend-utility-functions/06-classnames-utility.js) · Intermediate · Moderately Asked
- [ ] [Q07: Query string parse() and stringify()](11-frontend-utility-functions/07-query-string-parse-and-stringify.js) · Intermediate · Moderately Asked
- [ ] [Q08: Template string interpolation — render("Hi {{user.name}}", data)](11-frontend-utility-functions/08-template-string-interpolation.js) · Intermediate · Less Common
- [ ] [Q09: deepFreeze(obj) — make an object fully immutable](11-frontend-utility-functions/09-deep-freeze-object.js) · Intermediate · Less Common

### 12-dom-and-browser

Events, delegation, DOM traversal, storage, observers. 0 / 10 done.

- [ ] [Q01: Event Bubbling, Capturing and Propagation](12-dom-and-browser/01-event-bubbling-capturing-and-propagation.js) · Beginner · Frequently Asked
- [ ] [Q02: Event Delegation](12-dom-and-browser/02-event-delegation.js) · Intermediate · Frequently Asked
- [ ] [Q03: Implement getElementsByClassName](12-dom-and-browser/03-implement-getelementsbyclassname.js) · Intermediate · Moderately Asked
- [ ] [Q04: Find Path & Corresponding Node in Two DOM Trees](12-dom-and-browser/04-find-path-and-corresponding-node-in-two-dom-trees.js) · Advanced · Less Common
- [ ] [Q05: Render JSON to DOM (Virtual DOM createElement)](12-dom-and-browser/05-render-json-to-dom-virtual-dom.js) · Advanced · Moderately Asked
- [ ] [Q06: Serialize DOM to JSON](12-dom-and-browser/06-serialize-dom-to-json.js) · Intermediate · Less Common
- [ ] [Q07: localStorage with Expiry (TTL)](12-dom-and-browser/07-localstorage-with-expiry.js) · Intermediate · Moderately Asked
- [ ] [Q08: Lazy-Load Images & Infinite Scroll (IntersectionObserver)](12-dom-and-browser/08-lazy-load-images-and-infinite-scroll-intersection-observer.js) · Intermediate · Moderately Asked
- [ ] [Q09: Cookies vs localStorage vs sessionStorage](12-dom-and-browser/09-cookies-localstorage-sessionstorage-comparison.js) · Beginner · Frequently Asked
- [ ] [Q10: Custom Events and dispatchEvent](12-dom-and-browser/10-custom-events-and-dispatch.js) · Intermediate · Less Common

### 13-design-patterns

Singleton, observer, middleware, mini Redux. 0 / 7 done.

- [ ] [Q01: Singleton Pattern](13-design-patterns/01-singleton-pattern.js) · Intermediate · Moderately Asked
- [ ] [Q02: Factory Pattern](13-design-patterns/02-factory-pattern.js) · Intermediate · Moderately Asked
- [ ] [Q03: Observer Pattern (Subject / Observers, store.subscribe)](13-design-patterns/03-observer-pattern.js) · Intermediate · Frequently Asked
- [ ] [Q04: Decorator Pattern (function decorators: logging, timing, caching)](13-design-patterns/04-decorator-pattern.js) · Intermediate · Less Common
- [ ] [Q05: Strategy Pattern (replace if/else chains)](13-design-patterns/05-strategy-pattern.js) · Intermediate · Less Common
- [ ] [Q06: Middleware Pipeline (Express/Koa-style use(fn) + next())](13-design-patterns/06-middleware-pipeline.js) · Advanced · Moderately Asked
- [ ] [Q07: Build a mini Redux store (createStore, combineReducers, applyMiddleware)](13-design-patterns/07-build-a-mini-redux-store.js) · Advanced · Moderately Asked

### 14-recursion

Recursion and backtracking basics. 0 / 6 done.

- [ ] [Q01: Recursion Basics — Print 1..n, n..1 and Sum of an Array](14-recursion/01-recursion-basics-print-and-sum.js) · Beginner · Frequently Asked
- [ ] [Q02: Power — Compute x^n (Fast Exponentiation)](14-recursion/02-power-of-x-to-n.js) · Intermediate · Moderately Asked
- [ ] [Q03: Generate All Subsets (Power Set)](14-recursion/03-generate-all-subsets.js) · Intermediate · Moderately Asked
- [ ] [Q04: Permutations of a String or Array (with duplicates variant)](14-recursion/04-permutations-of-string-or-array.js) · Intermediate · Frequently Asked
- [ ] [Q05: Generate All Valid (Balanced) Parentheses](14-recursion/05-generate-valid-parentheses.js) · Advanced · Moderately Asked
- [ ] [Q06: Combination Sum (and the Backtracking Template)](14-recursion/06-combination-sum.js) · Advanced · Less Common

### 15-searching-and-sorting

Binary search variants and the classic sorts. 0 / 10 done.

- [ ] [Q01: Linear Search](15-searching-and-sorting/01-linear-search.js) · Beginner · Frequently Asked
- [ ] [Q02: Binary Search (Iterative & Recursive)](15-searching-and-sorting/02-binary-search.js) · Beginner · Frequently Asked
- [ ] [Q03: First and Last Occurrence in a Sorted Array](15-searching-and-sorting/03-first-and-last-occurrence.js) · Intermediate · Frequently Asked
- [ ] [Q04: Search in a Rotated Sorted Array](15-searching-and-sorting/04-search-in-rotated-sorted-array.js) · Advanced · Moderately Asked
- [ ] [Q05: Bubble Sort (with Early-Exit Optimization)](15-searching-and-sorting/05-bubble-sort.js) · Beginner · Frequently Asked
- [ ] [Q06: Selection Sort](15-searching-and-sorting/06-selection-sort.js) · Beginner · Moderately Asked
- [ ] [Q07: Insertion Sort](15-searching-and-sorting/07-insertion-sort.js) · Beginner · Moderately Asked
- [ ] [Q08: Merge Sort](15-searching-and-sorting/08-merge-sort.js) · Intermediate · Frequently Asked
- [ ] [Q09: Quick Sort](15-searching-and-sorting/09-quick-sort.js) · Intermediate · Moderately Asked
- [ ] [Q10: Array.prototype.sort Pitfalls & Custom Comparators](15-searching-and-sorting/10-array-sort-pitfalls-and-custom-comparators.js) · Beginner · Frequently Asked

### 16-dsa-patterns-hashing-two-pointers-sliding-window

The three patterns behind most array/string questions. 0 / 12 done.

- [ ] [Q01: Pair With Target Sum in a Sorted Array](16-dsa-patterns-hashing-two-pointers-sliding-window/01-pair-with-target-sum-in-sorted-array.js) · Beginner · Frequently Asked
- [ ] [Q02: Remove Duplicates From Sorted Array In-Place](16-dsa-patterns-hashing-two-pointers-sliding-window/02-remove-duplicates-from-sorted-array-in-place.js) · Beginner · Frequently Asked
- [ ] [Q03: Three Sum (3Sum)](16-dsa-patterns-hashing-two-pointers-sliding-window/03-three-sum.js) · Intermediate · Frequently Asked
- [ ] [Q04: Container With Most Water](16-dsa-patterns-hashing-two-pointers-sliding-window/04-container-with-most-water.js) · Intermediate · Moderately Asked
- [ ] [Q05: Sort Colors (Dutch National Flag)](16-dsa-patterns-hashing-two-pointers-sliding-window/05-sort-colors-dutch-national-flag.js) · Intermediate · Moderately Asked
- [ ] [Q06: Maximum Sum Subarray of Size K](16-dsa-patterns-hashing-two-pointers-sliding-window/06-maximum-sum-subarray-of-size-k.js) · Beginner · Frequently Asked
- [ ] [Q07: Longest Substring Without Repeating Characters](16-dsa-patterns-hashing-two-pointers-sliding-window/07-longest-substring-without-repeating-characters.js) · Intermediate · Frequently Asked
- [ ] [Q08: Minimum Size Subarray Sum](16-dsa-patterns-hashing-two-pointers-sliding-window/08-minimum-size-subarray-sum.js) · Intermediate · Moderately Asked
- [ ] [Q09: Longest Consecutive Sequence](16-dsa-patterns-hashing-two-pointers-sliding-window/09-longest-consecutive-sequence.js) · Intermediate · Moderately Asked
- [ ] [Q10: Subarray Sum Equals K](16-dsa-patterns-hashing-two-pointers-sliding-window/10-subarray-sum-equals-k.js) · Advanced · Moderately Asked
- [ ] [Q11: Top K Frequent Elements](16-dsa-patterns-hashing-two-pointers-sliding-window/11-top-k-frequent-elements.js) · Intermediate · Frequently Asked
- [ ] [Q12: Find All Anagrams in a String](16-dsa-patterns-hashing-two-pointers-sliding-window/12-find-all-anagrams-in-a-string.js) · Advanced · Less Common

### 17-stack-and-queue

Stack/queue problems, monotonic stack, undo/redo. 0 / 8 done.

- [ ] [Q01: Implement a Stack and a Queue](17-stack-and-queue/01-implement-stack-and-queue.js) · Beginner · Frequently Asked
- [ ] [Q02: Valid Parentheses](17-stack-and-queue/02-valid-parentheses.js) · Beginner · Frequently Asked
- [ ] [Q03: Implement a Queue Using Two Stacks](17-stack-and-queue/03-queue-using-two-stacks.js) · Intermediate · Moderately Asked
- [ ] [Q04: Min Stack (getMin in O(1))](17-stack-and-queue/04-min-stack.js) · Intermediate · Moderately Asked
- [ ] [Q05: Next Greater Element (Monotonic Stack)](17-stack-and-queue/05-next-greater-element.js) · Intermediate · Moderately Asked
- [ ] [Q06: Daily Temperatures](17-stack-and-queue/06-daily-temperatures.js) · Intermediate · Less Common
- [ ] [Q07: Decode String  ("3[a2[c]]" -> "accaccacc")](17-stack-and-queue/07-decode-string.js) · Advanced · Moderately Asked
- [ ] [Q08: Implement Undo / Redo (text editor)](17-stack-and-queue/08-implement-undo-redo.js) · Intermediate · Moderately Asked

### 18-linked-list

Pointer manipulation essentials. 0 / 7 done.

- [ ] [Q01: Implement a Singly Linked List](18-linked-list/01-implement-singly-linked-list.js) · Beginner · Frequently Asked
- [ ] [Q02: Reverse a Linked List](18-linked-list/02-reverse-a-linked-list.js) · Intermediate · Frequently Asked
- [ ] [Q03: Find the Middle of a Linked List](18-linked-list/03-find-middle-of-linked-list.js) · Beginner · Moderately Asked
- [ ] [Q04: Detect a Cycle in a Linked List (and find where it starts)](18-linked-list/04-detect-cycle-in-linked-list.js) · Intermediate · Frequently Asked
- [ ] [Q05: Merge Two Sorted Linked Lists](18-linked-list/05-merge-two-sorted-linked-lists.js) · Intermediate · Frequently Asked
- [ ] [Q06: Remove the Nth Node From the End of a List](18-linked-list/06-remove-nth-node-from-end.js) · Intermediate · Moderately Asked
- [ ] [Q07: Palindrome Linked List](18-linked-list/07-palindrome-linked-list.js) · Intermediate · Less Common

### 19-trees

DFS/BFS, BST, and nested-JSON trees (comments, menus). 0 / 10 done.

- [ ] [Q01: Binary Tree Basics and DFS Traversals (pre/in/post order)](19-trees/01-binary-tree-basics-and-dfs-traversals.js) · Beginner · Frequently Asked
- [ ] [Q02: Level Order Traversal (BFS)](19-trees/02-level-order-traversal-bfs.js) · Intermediate · Frequently Asked
- [ ] [Q03: Maximum Depth of a Binary Tree](19-trees/03-maximum-depth-of-binary-tree.js) · Beginner · Frequently Asked
- [ ] [Q04: Invert a Binary Tree (mirror image)](19-trees/04-invert-binary-tree.js) · Beginner · Moderately Asked
- [ ] [Q05: Same Tree and Symmetric Tree](19-trees/05-same-tree-and-symmetric-tree.js) · Beginner · Moderately Asked
- [ ] [Q06: Binary Search Tree - Insert, Search, Delete](19-trees/06-binary-search-tree-insert-search-delete.js) · Intermediate · Moderately Asked
- [ ] [Q07: Validate a Binary Search Tree](19-trees/07-validate-binary-search-tree.js) · Intermediate · Moderately Asked
- [ ] [Q08: Lowest Common Ancestor (binary tree and BST)](19-trees/08-lowest-common-ancestor.js) · Advanced · Moderately Asked
- [ ] [Q09: Path Sum and Root-to-Leaf Paths](19-trees/09-path-sum-and-root-to-leaf-paths.js) · Intermediate · Less Common
- [ ] [Q10: Traverse an N-ary Tree (nested comments / menu JSON)](19-trees/10-traverse-n-ary-tree-nested-comments-or-menu.js) · Intermediate · Frequently Asked

### 20-dynamic-programming-basics

Recursion -> memo -> tabulation on classic problems. 0 / 5 done.

- [ ] [Q01: Climbing Stairs](20-dynamic-programming-basics/01-climbing-stairs.js) · Beginner · Frequently Asked
- [ ] [Q02: House Robber](20-dynamic-programming-basics/02-house-robber.js) · Intermediate · Moderately Asked
- [ ] [Q03: Coin Change (Minimum Number of Coins)](20-dynamic-programming-basics/03-coin-change-minimum-coins.js) · Intermediate · Moderately Asked
- [ ] [Q04: Unique Paths in a Grid](20-dynamic-programming-basics/04-unique-paths-in-grid.js) · Intermediate · Moderately Asked
- [ ] [Q05: Longest Common Subsequence (LCS)](20-dynamic-programming-basics/05-longest-common-subsequence.js) · Advanced · Less Common

### 21-machine-coding

Vanilla-JS UI components built like a real interview round. 0 / 11 done.

- [ ] [Q01: Todo List (add / toggle / delete / filter)](21-machine-coding/01-todo-list.js) · Beginner · Frequently Asked
- [ ] [Q02: Star Rating (hover & click)](21-machine-coding/02-star-rating.js) · Beginner · Frequently Asked
- [ ] [Q03: Accordion and Tabs](21-machine-coding/03-accordion-and-tabs.js) · Beginner · Frequently Asked
- [ ] [Q04: Pagination (page numbers with ellipsis)](21-machine-coding/04-pagination.js) · Intermediate · Frequently Asked
- [ ] [Q05: Autocomplete / Typeahead Search](21-machine-coding/05-autocomplete-typeahead-search.js) · Advanced · Frequently Asked
- [ ] [Q06: Stopwatch and Countdown Timer](21-machine-coding/06-stopwatch-and-countdown-timer.js) · Intermediate · Frequently Asked
- [ ] [Q07: Tic-Tac-Toe (n x n, winner, draw, reset, undo)](21-machine-coding/07-tic-tac-toe.js) · Intermediate · Moderately Asked
- [ ] [Q08: Nested Checkboxes (checked / indeterminate, any depth)](21-machine-coding/08-nested-checkboxes.js) · Advanced · Moderately Asked
- [ ] [Q09: File Explorer Tree (VS Code style sidebar)](21-machine-coding/09-file-explorer-tree.js) · Advanced · Moderately Asked
- [ ] [Q10: Image Carousel (prev/next, dots, autoplay, infinite)](21-machine-coding/10-image-carousel.js) · Intermediate · Moderately Asked
- [ ] [Q11: Progress Bars Queue (one at a time, then max N concurrently)](21-machine-coding/11-progress-bars-queue.js) · Intermediate · Less Common

## Daily practice schedule

This plan takes about 2 hours on weekdays and covers the repo in about 12 weeks, plus a 2-week revision buffer.

| Time | Activity |
|---|---|
| 15 min | **Revise.** Re-solve one question from 3 days ago without looking. |
| 60 min | **Learn.** Do 2 new questions using the 6-step method above. |
| 30 min | **Explain.** Pick one question and explain it out loud as if to an interviewer: clarify, brute force, optimize, complexity, follow-ups. |
| 15 min | **Track.** Tick finished boxes and note any weak concepts. |

**Weekends (2–3 hours):**

- Saturday: one machine-coding problem, timed (60–90 min), then compare with the file.
- Sunday: a mock round with 2 random questions from completed topics in 45 minutes total, then review the week's mistakes.

**Short on time (2–3 weeks)?** Do only the **Frequently Asked** questions, in topic order, 4–5 a day.

## Interview readiness checklist

### JavaScript fundamentals

- [ ] I can predict the output of scope, hoisting and TDZ snippets and explain why
- [ ] I can explain `==` vs `===` and common coercion results
- [ ] I can write a deep clone and a deep equal from scratch
- [ ] I can explain closures with a real use case (counter, memoize, once)
- [ ] I can apply the 4 `this` binding rules plus arrow functions to any snippet
- [ ] I can explain the prototype chain and implement `new` and `instanceof`

### Async JavaScript

- [ ] I can order the logs of any setTimeout / Promise / async-await snippet
- [ ] I can implement Promise.all, allSettled, race and any
- [ ] I can write retry-with-backoff and a concurrency-limited task runner
- [ ] I can explain sequential vs parallel awaits and when to use each

### Polyfills and utilities

- [ ] I can write map, filter, reduce and flat polyfills with correct edge cases
- [ ] I can write call, apply and bind polyfills
- [ ] I can write debounce and throttle, and explain the difference with a real example
- [ ] I can build an event emitter and an LRU cache

### Browser and machine coding

- [ ] I can explain bubbling, capturing and event delegation
- [ ] I can build a todo list, autocomplete and nested checkboxes in vanilla JS within 60–90 minutes
- [ ] I think about accessibility (keyboard, ARIA) and performance in UI rounds

### DSA

- [ ] I can recognise when to use a hash map, two pointers or a sliding window
- [ ] I can write binary search without off-by-one bugs
- [ ] I can do DFS and BFS on a tree and on nested JSON
- [ ] I can state time and space complexity for every solution I write

### Interview communication

- [ ] I clarify requirements and edge cases before coding
- [ ] I say the brute force first, then optimise out loud
- [ ] I dry-run my code on an example before saying "done"
- [ ] I can answer the follow-up questions listed in each file
