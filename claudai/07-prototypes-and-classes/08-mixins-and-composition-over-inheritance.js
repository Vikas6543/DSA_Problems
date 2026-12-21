/**
 * ==========================================================================
 * Prototypes & Classes | Q08: Mixins and Composition over Inheritance
 * Difficulty: Advanced
 * Interview Importance: Less Common
 * ==========================================================================
 *
 * 1. PROBLEM STATEMENT
 *    You are modelling game characters. Some can walk, some can swim, some
 *    can fly, some can do several of these:
 *
 *      Duck     -> walk, swim, fly
 *      Fish     -> swim
 *      Penguin  -> walk, swim
 *      Drone    -> fly           (not even an animal!)
 *
 *    1) Show why a single inheritance tree (class X extends Y) struggles.
 *    2) Share behaviour with MIXINS (copying methods onto a prototype, and
 *       "subclass factory" mixins: const Swimmer = Base => class extends Base).
 *    3) Share behaviour with COMPOSITION (objects built from small
 *       capability functions / "has-a" instead of "is-a").
 *
 *      const duck = new Duck('Donald');
 *      duck.walk()  -> "Donald walks"
 *      duck.swim()  -> "Donald swims"
 *      duck.fly()   -> "Donald flies"
 *
 * HOW TO THINK ABOUT IT (mentor notes)
 *    - Understanding the question: JS has SINGLE prototype inheritance —
 *      one [[Prototype]] per object. When behaviours cut ACROSS the tree
 *      (a Duck and a Drone both fly), inheritance forces you to either
 *      duplicate code or push everything into a "god" base class.
 *      This is the classic "gorilla/banana" problem: you wanted a banana
 *      but got the gorilla holding it and the entire jungle.
 *    - Identifying the expected output: objects that have exactly the
 *      capabilities they need, no more.
 *    - Thinking about a solution:
 *        naive   -> deep inheritance tree (show its problems)
 *        better  -> mixins (Object.assign onto prototype) or subclass
 *                   factories (keeps super, instanceof-ish checks)
 *        best default -> composition: small functions that ADD a
 *                   capability to a state object; or objects that HOLD
 *                   helpers (this.engine = new Engine()).
 *    - Edge cases to consider: name collisions between mixins (last one
 *      wins silently), Object.assign copies getters as VALUES, `super`
 *      inside copied methods is bound to the original home object,
 *      mixin order matters, instanceof doesn't work with copied mixins.
 */

// ==========================================================================
// 2. APPROACH 1 — NAIVE IMPLEMENTATION (deep inheritance tree)
// ==========================================================================
/*
 * Logic: put shared behaviour in parent classes.
 *
 *            Animal
 *           /      \
 *     WalkingAnimal  SwimmingAnimal
 *          |              |
 *     FlyingWalker?   Fish
 *
 * Problems appear immediately:
 *   - Duck needs walk + swim + fly. It can extend only ONE class, so swim
 *     must be copy-pasted, or moved up into Animal (now Fish can walk!).
 *   - Drone flies but is not an Animal — fly() lives inside the Animal tree,
 *     so it gets duplicated again.
 *   - Changing a base class ripples to every descendant (fragile base
 *     class problem).
 *
 * Dry run: new NaiveDuck('Donald').swim()
 *   NaiveDuck.prototype -> no swim
 *   WalkingAnimal.prototype -> no swim
 *   Animal.prototype -> swim (we had to push it up to the root)
 *   -> works, but now NaiveFish ALSO has walk? No — but every Animal has
 *      swim, including a NaiveDog. Wrong capabilities leak everywhere.
 *
 * Time: O(h) method lookup along the chain. Space: O(1) per instance.
 */
class NaiveAnimal {
  constructor(name) {
    this.name = name;
  }
  swim() {
    return `${this.name} swims`; // pushed up to the root so Duck can have it
  }
}
class NaiveWalkingAnimal extends NaiveAnimal {
  walk() {
    return `${this.name} walks`;
  }
}
class NaiveDuck extends NaiveWalkingAnimal {
  fly() {
    return `${this.name} flies`; // duplicated in NaiveDrone below
  }
}
class NaiveDog extends NaiveWalkingAnimal {}
class NaiveDrone {
  constructor(name) {
    this.name = name;
  }
  fly() {
    return `${this.name} flies`; // copy-paste #2
  }
}

// ==========================================================================
// 3. APPROACH 2 — MIXINS (two flavours)
// ==========================================================================
/*
 * 2a) OBJECT MIXINS: plain objects of methods, copied onto a prototype.
 *
 *   const CanWalk = { walk() { return `${this.name} walks`; } };
 *   Object.assign(Duck.prototype, CanWalk, CanSwim, CanFly);
 *
 *   Methods use `this`, so after copying they work for any object that has
 *   a `name`. We write a helper `mixin(target, ...sources)` that copies
 *   property DESCRIPTORS (so getters stay getters — Object.assign would
 *   call the getter once and copy the VALUE) and warns on collisions.
 *
 * 2b) SUBCLASS-FACTORY MIXINS ("mixin classes"):
 *
 *   const Swimmer = (Base) => class extends Base { swim() {...} };
 *   class Duck extends Flyer(Swimmer(Walker(Animal))) {}
 *
 *   Each mixin is a function that takes a class and returns a NEW subclass.
 *   Applying several builds a linear chain:
 *     Duck -> Flyer(..) -> Swimmer(..) -> Walker(Animal) -> Animal
 *   Pros: works with `super` (mixins can call super.method()), constructors
 *   chain properly, a class can apply only the mixins it needs.
 *
 * Dry run: new Duck('Donald').swim()
 *   Duck.prototype (no swim) -> FlyerClass.prototype (no) ->
 *   SwimmerClass.prototype (swim!) -> "Donald swims"
 *
 * Time: O(m) to apply m mixins once (definition time). Method lookup is
 * O(chain length). Space: no per-instance cost — methods stay on prototypes.
 */

// --- 2a: object mixins ---
const CanWalk = {
  walk() {
    return `${this.name} walks`;
  },
};
const CanSwim = {
  swim() {
    return `${this.name} swims`;
  },
};
const CanFly = {
  fly() {
    return `${this.name} flies`;
  },
  get canFly() {
    return true;
  },
};

function mixin(target, ...sources) {
  const collisions = [];
  for (const source of sources) {
    for (const key of Reflect.ownKeys(source)) {
      if (Object.hasOwn(target, key)) collisions.push(String(key));
      Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
    }
  }
  return collisions; // caller decides whether a collision is a bug
}

class Animal {
  constructor(name) {
    this.name = name;
  }
}
class MixedDuck extends Animal {}
mixin(MixedDuck.prototype, CanWalk, CanSwim, CanFly);

class MixedDrone {
  constructor(name) {
    this.name = name;
  }
}
mixin(MixedDrone.prototype, CanFly); // same fly code, no Animal needed

// --- 2b: subclass-factory mixins ---
const Walker = (Base) =>
  class extends Base {
    walk() {
      return `${this.name} walks`;
    }
  };
const Swimmer = (Base) =>
  class extends Base {
    swim() {
      return `${this.name} swims`;
    }
    describe() {
      return `${super.describe()} + swimmer`; // super works!
    }
  };
const Flyer = (Base) =>
  class extends Base {
    fly() {
      return `${this.name} flies`;
    }
    describe() {
      return `${super.describe()} + flyer`;
    }
  };

class Creature {
  constructor(name) {
    this.name = name;
  }
  describe() {
    return this.name;
  }
}

class Duck extends Flyer(Swimmer(Walker(Creature))) {}
class Fish extends Swimmer(Creature) {}
class Penguin extends Swimmer(Walker(Creature)) {}
class Drone extends Flyer(class Machine {
  constructor(name) {
    this.name = name;
  }
  describe() {
    return `machine ${this.name}`;
  }
}) {}

// ==========================================================================
// 4. APPROACH 3 — ALTERNATIVE SOLUTIONS (composition)
// ==========================================================================
/*
 * (a) FUNCTIONAL COMPOSITION: "capability functions" take a state object
 *     and return methods. A factory merges the capabilities it needs.
 *       const createDuck = (name) => {
 *         const state = { name };
 *         return { ...state, ...walker(state), ...swimmer(state), ...flyer(state) };
 *       };
 *     Pros: no classes, no `this`, no prototype chain, perfectly flexible,
 *     easy to test each capability alone. Very common in React-land thinking
 *     (custom hooks are composition!).
 *     Cons: each object gets its own copies of the functions (more memory
 *     for millions of objects), no instanceof.
 */
const walker = (state) => ({ walk: () => `${state.name} walks` });
const swimmer = (state) => ({ swim: () => `${state.name} swims` });
const flyer = (state) => ({
  fly: () => {
    state.flights = (state.flights || 0) + 1;
    return `${state.name} flies`;
  },
  flights: () => state.flights || 0,
});

function createDuck(name) {
  const state = { name };
  return Object.freeze({ name, ...walker(state), ...swimmer(state), ...flyer(state) });
}
function createFish(name) {
  const state = { name };
  return Object.freeze({ name, ...swimmer(state) });
}
function createDrone(name) {
  const state = { name };
  return Object.freeze({ name, ...flyer(state) });
}

/*
 * (b) OBJECT COMPOSITION / DELEGATION ("has-a"): a class HOLDS helper
 *     objects and forwards calls. Swapping a part (strategy) is trivial.
 *     Pros: clear ownership, swap behaviour at runtime, classic OOP design.
 *     Cons: forwarding boilerplate.
 */
class Engine {
  constructor(power) {
    this.power = power;
  }
  start() {
    return `engine(${this.power}) started`;
  }
}
class ElectricEngine extends Engine {
  start() {
    return `electric motor(${this.power}) humming`;
  }
}
class Car {
  constructor(name, engine) {
    this.name = name;
    this.engine = engine; // has-a
  }
  drive() {
    return `${this.name}: ${this.engine.start()}`;
  }
}

/*
 * WHICH ONE TO USE IN AN INTERVIEW
 *   Say the principle first: "favour composition over inheritance —
 *   inherit for true is-a relationships, compose for capabilities".
 *   Show the subclass-factory mixin if they want classes (it keeps super
 *   and prototype methods), and functional composition as the most
 *   flexible option. Explicitly mention name collisions and order.
 */

// ==========================================================================
// 5. INTERVIEW FOLLOW-UP QUESTIONS
// ==========================================================================
/*
 * Q1. When IS inheritance right? Real "is-a" with a stable base: e.g.
 *     class ValidationError extends Error, React's old class components
 *     extending React.Component, framework base classes.
 * Q2. Two mixins define the same method — who wins? Object.assign / our
 *     mixin(): the LAST source. Subclass factories: the OUTERMOST mixin
 *     (it's closest to the instance in the chain), and it can call super
 *     to reach the inner one.
 * Q3. Can you check "is this a Swimmer"? With object mixins: duck-type
 *     (typeof obj.swim === 'function'). With subclass factories each call
 *     makes a NEW class, so instanceof the mixin isn't possible directly;
 *     you can add a Symbol brand + static [Symbol.hasInstance].
 * Q4. Why does Object.assign break getters? It READS the getter (runs it)
 *     and writes the resulting value as a data property. Copy descriptors.
 * Q5. How do React hooks relate? Custom hooks are composition: a component
 *     uses useAuth() + useTheme() instead of extending an AuthComponent.
 * Q6. Problem with mixins in general? Implicit dependencies (a mixin
 *     assumes `this.name` exists), name clashes, harder to trace where a
 *     method came from. That's why React dropped createClass mixins.
 */
const SwimmerBrand = Symbol('Swimmer');
const BrandedSwimmer = (Base) => {
  class S extends Base {
    swim() {
      return `${this.name} swims`;
    }
  }
  S.prototype[SwimmerBrand] = true;
  return S;
};
const isSwimmer = (obj) => obj != null && obj[SwimmerBrand] === true;

// ==========================================================================
// 6. COMMON MISTAKES
// ==========================================================================
/*
 * 1. Mixing into the INSTANCE in the constructor (Object.assign(this, CanFly))
 *    -> every instance gets its own copies; methods are not shared.
 * 2. Using arrow functions inside object mixins:
 *      const CanWalk = { walk: () => `${this.name} walks` };  // `this` is NOT the object
 *    Use method shorthand so `this` is dynamic.
 * 3. Object.assign with getters -> the getter becomes a frozen value.
 * 4. Silent name collisions: two mixins both define `move()`; the later
 *    one overwrites the earlier without warning.
 * 5. Building deep "is-a" trees for capabilities ("FlyingSwimmingWalkingAnimal").
 * 6. Forgetting that mixin order changes behaviour (and the super chain) in
 *    subclass factories: Flyer(Swimmer(X)) !== Swimmer(Flyer(X)) for describe().
 * 7. Spreading class instances to "compose" them: {...instance} drops
 *    prototype methods (spread copies only own enumerable props).
 */

// ==========================================================================
// 7. RUN & TEST   (node <file>)
// ==========================================================================
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}` + (ok ? '' : ` | got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`));
}
const abilities = (o) => ['walk', 'swim', 'fly'].filter((m) => typeof o[m] === 'function');

// Approach 1: problems with the deep tree
check('naive duck works', [new NaiveDuck('Donald').walk(), new NaiveDuck('Donald').fly()], ['Donald walks', 'Donald flies']);
check('naive LIMITATION: dog can swim (leaked capability)', abilities(new NaiveDog('Rex')), ['walk', 'swim']);
check('naive LIMITATION: fly() duplicated', NaiveDuck.prototype.fly === NaiveDrone.prototype.fly, false);

// Approach 2a: object mixins
const md = new MixedDuck('Donald');
check('object mixin duck abilities', abilities(md), ['walk', 'swim', 'fly']);
check('object mixin uses this', md.swim(), 'Donald swims');
check('object mixin drone (no Animal)', [new MixedDrone('DJI').fly(), new MixedDrone('DJI') instanceof Animal], ['DJI flies', false]);
check('same fly function shared by Duck and Drone', MixedDuck.prototype.fly === MixedDrone.prototype.fly, true);
check('methods on prototype, not instance', Object.keys(md), ['name']);
check('getter copied as getter (descriptor copy)', typeof Object.getOwnPropertyDescriptor(MixedDuck.prototype, 'canFly').get, 'function');
const assignTarget = {};
Object.assign(assignTarget, CanFly);
check('Object.assign turns getter into value', Object.getOwnPropertyDescriptor(assignTarget, 'canFly').get, undefined);
const LoudWalk = {
  walk() {
    return `${this.name} STOMPS`;
  },
};
class Collide {}
const collisions = mixin(Collide.prototype, CanWalk, LoudWalk);
check('collision reported', collisions, ['walk']);
check('last mixin wins', Collide.prototype.walk.call({ name: 'X' }), 'X STOMPS');

// Approach 2b: subclass factories
const duck = new Duck('Donald');
check('factory duck abilities', abilities(duck), ['walk', 'swim', 'fly']);
check('factory fish abilities', abilities(new Fish('Nemo')), ['swim']);
check('factory penguin abilities', abilities(new Penguin('Pingu')), ['walk', 'swim']);
check('factory drone abilities', abilities(new Drone('DJI')), ['fly']);
check('super chain through mixins', duck.describe(), 'Donald + swimmer + flyer');
check('drone describe via super', new Drone('DJI').describe(), 'machine DJI + flyer');
check('instanceof base still works', [duck instanceof Creature, new Drone('x') instanceof Creature], [true, false]);
class ReversedDuck extends Swimmer(Flyer(Walker(Creature))) {}
check('mixin order changes super chain', new ReversedDuck('D').describe(), 'D + flyer + swimmer');

// Approach 3a: functional composition
const cDuck = createDuck('Daisy');
check('composed duck abilities', abilities(cDuck), ['walk', 'swim', 'fly']);
check('composed fish abilities', abilities(createFish('Dory')), ['swim']);
check('composed drone abilities', abilities(createDrone('Mavic')), ['fly']);
cDuck.fly();
cDuck.fly();
check('composed private state', cDuck.flights(), 2);
const detached = cDuck.walk;
check('no `this` problems when detached', detached(), 'Daisy walks');
check('composition: no shared methods (per-object copies)', createDuck('a').walk === createDuck('b').walk, false);

// Approach 3b: has-a composition
check('car with petrol engine', new Car('Civic', new Engine(150)).drive(), 'Civic: engine(150) started');
const tesla = new Car('Model 3', new Engine(200));
tesla.engine = new ElectricEngine(300); // swap behaviour at runtime
check('swap part at runtime', tesla.drive(), 'Model 3: electric motor(300) humming');

// Brand check follow-up
class Otter extends BrandedSwimmer(Creature) {}
check('brand check', [isSwimmer(new Otter('O')), isSwimmer(new Fish('F')), isSwimmer(null)], [true, false, false]);

// Mistake: arrow function in object mixin
const BadWalk = { walk: () => `${this && this.name} walks` };
class BadWalker extends Animal {}
mixin(BadWalker.prototype, BadWalk);
check('MISTAKE: arrow fn ignores the instance', new BadWalker('Bob').walk(), 'undefined walks');
// Mistake: spreading an instance drops prototype methods
check('MISTAKE: spread drops prototype methods', abilities({ ...duck }), []);
