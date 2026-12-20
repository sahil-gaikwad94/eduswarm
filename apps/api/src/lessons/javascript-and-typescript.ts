import type { TopicLesson } from "../topicLessons.js";

/**
 * JavaScript and TypeScript — 14 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const javascriptAndTypeScript: Record<string, TopicLesson> = {
  "web-dev-javascript-and-typescript-modern-javascript": {
    intro: `Imagine every object lives at a street address and every variable is a sticky note that may point at one. Run these three lines in your head: create an object with n equal to 1, point a second note at the same object, then set n to 2 through the second note. The first note now also shows 2, because nothing was copied — both notes name the same house.

That one picture explains half of modern JavaScript, including why a shallow copy surprises people, why two counters made by one factory stay independent, and why an innocent assignment can rewrite data another part of the program trusted. This chapter builds that picture slowly: values versus addresses, scopes you can draw on paper, closures that remember a room, prototype chains that answer property questions by walking relatives, the caller-decided meaning of this, honest copying, collections with different promises, and equality rules strict enough to stop coercion accidents. Each idea opens with a tiny trace you can run mentally, then earns its formal name.

By the end you should be able to predict the output of small programs before running them, which is the real skill underneath every framework you will ever learn.`,
    prereq: `This chapter opens the JavaScript and TypeScript module, so no earlier chapter in this module is assumed. Recall one elementary idea from reading any sequential program: statements run top to bottom, assignment stores a value in a name, and a function body runs when called rather than when written. If naming, calling, loops or conditions feel unfamiliar, pause and practise tracing tiny paper programs first; this chapter then teaches JavaScript naming and calling from that trace, starting with values and addresses.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Variables | Prefer \`const\`, use \`let\` when reassigning | Never use \`var\` in modern code |
| Equality | Use strict \`===\` instead of coercive \`==\` | \`0 == ""\` is true; \`0 === ""\` is false |
| Modules | Use \`import\` / \`export\` ESM syntax | Strict mode is automatic in ESM |`,
    foundations: `JavaScript runs one main thread to completion: a script or callback starts, runs until it returns or waits, and only then does the runtime pick the next piece of work. Numbers, strings, booleans, null, undefined, symbols and bigints are primitives — the value itself travels when you copy them. Arrays, plain objects and functions are objects — copying a variable copies the address of the one object, so both names observe later changes.

Names are resolved lexically, meaning by where code is written, not where it is called from. Block scope with let and const confines a name to its braces; var escapes to the enclosing function and is hoisted with an undefined value; let and const are hoisted into a temporal dead zone where touching them early throws. A closure packages a function with the binding room where it was created.

Property lookup checks the object, then its prototype chain, then gives undefined. Iteration comes in flavours: for-of walks values of iterables, for-in walks enumerable string keys and is rarely what you want for arrays, and array methods map, filter and reduce describe transforms without hand-managed indexes. Finally, the boundary rules: strict equality === never converts types, Object.is handles NaN and signed zero precisely, structuredClone makes a deep copy of plain data where spread only copies the top level, and JSON is a lossy wire format, not a clone.`,
    concepts: [
      {
        title: "Values sit in variables; objects sit at addresses",
        body: `Start with the sticky-note picture made precise. A primitive assignment copies the value: let a = 1; let b = a; b = b + 1; leaves a at 1, because b received its own number. An object assignment copies the address: const box = { n: 1 }; const alias = box; alias.n = 2; now reads box.n as 2, because alias and box name one object.

Trace the difference with a second line: alias = { n: 9 } only repoints the alias note, leaving box.n at 2. That distinction — repointing a note versus editing the house — is the whole story. It also explains why function arguments behave both ways at once: passing an object hands the callee the same address, so the callee can edit fields the caller sees, while reassigning the parameter inside the callee changes only the local note.

Primitives have no address to share, so the callee can never edit the caller's number. Reference equality asks whether two notes name the same house: box === alias is true until one is repointed. Structural sameness asks whether houses contain equal contents, which === never checks for objects.

Keep the two questions separate and a large family of bugs — changed unexpectedly, shared unexpectedly, copied but not really — becomes predictable before you run anything.`,
      },
      {
        title: "Scope is drawn by braces and functions",
        body: `Picture scope as nested rooms drawn around the code. Code inside an inner room can see names in outer rooms, but code outside cannot see names declared inside. A tiny trace makes it concrete: let x = 1 outside a block, then inside braces declare let y = 2 and read x fine, but after the block ends y is gone while x remains. let and const belong to the nearest block — a brace pair, a loop body, one branch of an if. var belongs to the nearest function, so a var declared inside a block leaks out to the whole function and shows up as undefined before its line runs, because var declarations are hoisted and initialised early. let and const are hoisted too, but into a temporal dead zone: the name exists yet is unusable until its declaration line executes, so reading it early throws a ReferenceError instead of silently yielding undefined.

Function declarations are hoisted fully — callable above their definition in the same scope — while const arrow functions are not, because the binding is still in its dead zone. Shadowing is the inner room reusing a name: an inner let x hides the outer x inside that room only. The practical habit follows directly: default to const, use let when rebinding is intended, avoid var in new code, and when a ReferenceError mentions a dead zone, look for a use textually before its declaration.

\`\`\`widget
{"kind":"eventloop","preset":"closure"}
\`\`\`

**Try it.** Toggle \`for (let i...)\` vs \`for (var i...)\` to see why block-scoped \`let\`/\`const\` eliminate one of JavaScript's oldest closure bugs.`,
      },
      {
        title: "A closure keeps the room alive",
        body: `A closure is a function plus a saved ticket to the room where it was born. Trace the classic counter: a factory declares let n = 0, returns a function that adds one to n and returns it. Calling the factory twice creates two separate rooms, each with its own n, so the counters tick independently — first counter reads 1, 2 while the second still reads 1 after its first call.

Both calls share the code, never the room. The returned function keeps its room alive even after the factory has returned, which is exactly how private state works: n is unreachable from outside because no other name points at that binding, yet the inner function can still read and change it. The famous loop trap is the same mechanism with one shared room: a loop using var creates one binding for the whole function, so three timers all close over the final value 3 and print 3, 3, 3.

Switching to let gives each iteration a fresh binding, so they print 0, 1, 2. Two lessons hide here. First, closures capture bindings, not snapshots: if the room's variable changes later, the closure sees the new value. Second, lifetime follows reachability: while any live closure references a room, everything that room references stays alive — powerful for factories and event handlers, and the root of the memory leaks covered later in this module.`,
      },
      {
        title: "Property lookup walks the family chain",
        body: `When code reads obj.prop, JavaScript first looks on the object itself. If the property is absent, it walks to the object's prototype — its family representative — and looks there, then up that object's prototype, and so on until the chain ends at null, answering undefined. Trace a small family: a Dog constructor makes instances with their own name field, while a sound method lives once on Dog.prototype.

Reading rex.sound misses on rex, finds the shared method on the prototype, and calls it with rex as this. Reading rex.name hits immediately on rex. hasOwnProperty separates the two answers honestly: true for name, false for sound. Assigning rex.sound cuts the walk short — the object gains its own property that shadows the prototype's, and deleting it later reveals the prototype version again.

Object.create(proto) builds an object with a chosen prototype and no constructor at all, which is the purest form of the mechanism. Classes are syntax over this same machinery: a class method lives on the prototype, instance fields live on the instance, and extends wires the subclass prototype to the parent prototype so missing properties keep walking upward. One caution matters at security boundaries: because lookup inherits, a polluted prototype property becomes visible on every object, which is why merging untrusted keys needs a guard — a later practice item builds one.`,
      },
      {
        title: "This is decided by the caller, not the writer",
        body: `The keyword this is the one name in JavaScript whose meaning is chosen at the call site. Trace the rules in order. In a method call obj.m(), this is obj — the receiver before the dot. In a plain call f(), this is undefined in strict mode (modules are always strict), which is why a detached method so often fails.

Detaching is the classic trap: const spend = account.spend; spend(3) throws or misbehaves because the method no longer knows its account, even though the function text never changed. Two repairs attach the receiver again: spend.bind(account) creates a new function permanently aimed at account, and an arrow wrapper () => account.spend(3) calls it as a method each time. Arrow functions themselves never own a this; they capture the nearest enclosing this lexically, at definition time.

So a method that returns an arrow reading this.owner hands out a function that forever refers to the original object, no matter how the returned function is later called. Constructor calls with new are the remaining case: this is the fresh object under construction. The debugging habit is mechanical: find the call expression, ask what sits before the dot, and if nothing does, the answer is not the object you expected.

Event handlers, callbacks passed to timers, and methods extracted for reuse all hit this rule, which is why bind and arrows appear so often in framework code.`,
      },
      {
        title: "Copying an object copies the top drawer only",
        body: `Spread looks like photocopying and behaves like copying only the top drawer of a filing cabinet. Trace it: state has a nested prefs object; next = { ...state, name: 'new' } creates a new top object with the new name, but next.prefs is the very same drawer as state.prefs, so editing next.prefs.theme quietly edits state too. The top level is a fresh house; every nested house is still shared by address.

Object.assign({}, state) does the same shallow job. Object.freeze(state) locks only the top drawer's handles — nested objects stay editable, a shallow freeze on a deep structure. When you truly need an independent copy of plain data, structuredClone(state) walks the whole structure and builds fresh houses everywhere, which is the honest deep copy for JSON-like data.

It refuses functions and symbols, which is a feature: those have identity and behaviour, not data to clone. Immutable update style uses the shallow behaviour deliberately: rebuild only the path you change — new top object, new nested object on the changed path, every untouched branch shared by reference. That sharing is a feature, giving you O(path) allocation per edit and instant === checks for unchanged branches, the foundation of efficient UI state updates.

The review question for any copy is simply: which level did I mean to copy, and who else still points at the levels below it?`,
      },
      {
        title: "Lists, maps and sets keep different promises",
        body: `Arrays are ordered lists with numeric positions, and their methods read like verbs: map transforms each item, filter keeps items passing a test, reduce folds a list into one answer by carrying an accumulator, find stops at the first match, and some/every ask yes-or-no questions. Trace the classic accident: [10, 2, 3, 100].sort() with no comparator converts numbers to strings and yields a lexicographic order where '10' precedes '2'. Passing (a, b) => a - b asks for numeric order and gives the expected sequence; the comparator's sign is the whole contract — negative means a first.

Sort also mutates in place, so copy first when the original must survive. Map trades array positions for keyed lookup: keys may be strings, numbers or objects, membership is fast, and iteration follows insertion order. Set keeps each value once under SameValueZero equality, so [...new Set(list)] deduplicates in one line — and surprisingly NaN counts as equal to NaN there, unlike ===.

WeakMap and WeakSet hold object keys weakly so entries vanish when the key object dies; they cannot be listed, which is the price of letting the garbage collector decide. Choosing between them is choosing a promise: arrays promise order by position, Map promises lookup by identity or key, Set promises uniqueness, weak collections promise not to keep anything alive.`,
      },
      {
        title: "Equality: strict first, coercion never by accident",
        body: `Strict equality === compares without converting types, with two famous exceptions: NaN is not strictly equal to itself, and -0 equals 0. Loose equality == converts operands first, producing true surprises: the string '1' loosely equals the number 1, null loosely equals undefined, but null does not loosely equal 0. The safe policy is strict by default, with one deliberate exception sometimes used for null-or-undefined checks, and even there spelling both cases out is clearer.

Object.is is the precise instrument: Object.is(NaN, NaN) is true, Object.is(-0, 0) is false, which matters when the sign of zero carries meaning, such as through 1 divided by x. For NaN detection use Number.isNaN, never the global isNaN, because the global coerces its argument first and reports text as NaN-like. Falsy values — the complete list is false, 0, -0, 0n, empty string, null, undefined and NaN — drive conditionals, so defaulting with || quietly replaces a legitimate 0 or empty string; the nullish coalescing operator ?? falls back only for null and undefined, which is usually the intent.

Numbers add a backend twist: 0.1 + 0.2 is not 0.3, and integers above 9007199254740991 lose precision, so money belongs in integer minor units and large identifiers belong in strings. Coercion is a conversion the language performs for you; validation is a question you ask on purpose. Prefer the question.

> **Common traps.** Thinking \`const user = { name: "Asha" }\` makes the object immutable. \`const\` only prevents reassigning the binding \`user\`; its properties can still be mutated unless you copy or freeze.

**Quick self-check.** What is the difference between \`??\` (nullish coalescing) and \`||\` (logical OR) when \`count\` is \`0\` or \`""\`?`,
      },
    ],
    worked: [
      {
        title: "Two counters, two rooms — closures traced",
        body: `Run this mentally, then with node: function makeCounter() { let n = 0; return { inc() { return ++n; }, get() { return n; } }; } const a = makeCounter(); const b = makeCounter(); a.inc(); a.inc(); b.inc(); Reading the trace: each makeCounter call creates a fresh room containing one n. The inc and get functions returned from the first call share the first room; those from the second call share the second. So a.get() is 2 and b.get() is 1, verified by execution.

Notice n never appears outside: privacy is not a keyword here, it is the absence of any other path to the binding. Replace the single shared variable with this factory anywhere state must be per-instance — counters, id generators, per-request caches — and the independence is structural, not a matter of discipline. If both counters had shared one module-level n, b.inc() would have advanced a as well; the factory is what prevents that leak of state between logical instances.`,
      },
      {
        title: "The loop that prints 3, 3, 3 — and its one-word fix",
        body: `Programme: for (var i = 0; i < 3; i++) setTimeout(() => out.push(i), 0); executed under node collects [3, 3, 3]. Trace it in two phases. Phase one runs the loop immediately: var i is one function-scoped binding, and each iteration registers a callback closing over that same binding.

Phase two, after the stack empties, the three timers fire and read the binding — by now incremented to 3 — so all three print 3. Change var to let and the same programme collects [0, 1, 2]: block scoping gives every iteration its own binding with its own starting value. The historical fix wrapped the callback in an immediately-invoked function taking i as a parameter, manufacturing a fresh room per iteration manually.

Modern code simply uses let or for-of with const. The reusable lesson is bigger than loops: whenever several callbacks outlive the moment that created them, ask how many bindings exist and who shares each one. Captured-per-iteration versus captured-once is a decision the scoping keyword makes for you, whether or not you noticed making it.`,
      },
      {
        title: "Walking the prototype chain one step at a time",
        body: `Build the family with constructors: function Animal(name) { this.name = name; } then Animal.prototype.sound returns this.name plus ' makes a sound'. function Dog(name) { Animal.call(this, name); } Dog.prototype = Object.create(Animal.prototype); Dog.prototype.constructor = Dog; and give Dog.prototype its own sound returning this.name plus ' barks'. Now const rex = new Dog('Rex'). Trace rex.sound(): rex owns only name, so lookup moves to Dog.prototype, finds sound there, and answers 'Rex barks' — all verified under node.

Trace rex.hasOwnProperty('sound'): false, because the method is inherited, shared by every dog. Assign rex.sound = () => 'silent' and the next read stops at rex itself; delete rex.sound and the prototype answer returns. Animal.prototype.sound remains reachable through the chain for anything that is an Animal but not a Dog.

Classes write exactly this wiring in shorter syntax: methods on prototypes, fields on instances, extends linking the chains. When a property mysteriously exists on objects that never declared it, or a method change affects every instance at once, the walk explains both: shared answers live on shared prototypes.`,
      },
      {
        title: "The detached method loses its owner — two repairs",
        body: `Start with a working object: const account = { owner: 'Ada', balance: 10, spend(n) { this.balance -= n; return this.balance; } }; account.spend(3) returns 7 because the dot before spend supplies account as this. Now detach: const spend = account.spend; spend(3) — in a module this is undefined, and reading this.balance throws. The function text is identical; only the call shape changed, and this follows the call shape.

Repair one binds permanently: const boundSpend = account.spend.bind(account); boundSpend(3) returns 7 and keeps returning account-relative answers however it is passed around. Repair two wraps in an arrow: const wrapped = (n) => account.spend(n); the arrow calls spend as a method each time, so the receiver is supplied at call time. A third pattern appears inside objects: a method returning () => this.owner gives the caller an arrow that captured the original object's this at definition, so detached calls still answer 'Ada'.

Choose bind when you hand the function itself to other machinery such as timers or event systems; choose the wrapper when you need to add behaviour around the call. The diagnostic sentence to memorise: this is whatever stood before the dot, or undefined when nothing stood there.`,
      },
      {
        title: "Spread shares the nested drawer; structuredClone does not",
        body: `Trace the trap with execution-verified answers: const orig = { nested: { x: 1 }, v: 1 }; const shallow = { ...orig }; shallow.nested.x = 2; Now orig.nested.x reads 2, because spread copied the top object but both objects point at the same nested house. shallow === orig is false — the top level really is new — while shallow.nested === orig.nested is true. The fix depends on intent. For a snapshot boundary where independence must be total, const cloned = structuredClone(orig); cloned.nested.x = 9; leaves orig.nested.x at 2, because every level was rebuilt.

For routine immutable updates, keep the shallow style but rebuild the changed path: const next = { ...orig, nested: { ...orig.nested, x: 3 } }; here next and next.nested are new, orig is untouched, and any other branches remain shared on purpose. Object.freeze would not have saved the nested object, since freezing is shallow too. The review habit: whenever you see spread used to 'copy' state, ask whether nested objects are shared intentionally.

Shared-by-design is efficient and correct for immutable updates; shared-by-accident is how one screen's edit rewrites another screen's data.`,
      },
      {
        title: "Numeric sort and NaN dedup — two one-liners with teeth",
        body: `First line: const xs = [10, 2, 3, 100].sort((a, b) => a - b); gives [2, 3, 10, 100]. Without the comparator, sort converts elements to strings and orders '10' before '2' — the single most repeated JavaScript bug in production reviews. The comparator contract is purely the sign of its result: negative puts the first argument earlier, positive puts it later, zero keeps relative order, and modern sort is stable.

Descending is (a, b) => b - a; objects sort by a field with (a, b) => a.total - b.total; text sorts with localeCompare. Because sort mutates, [...xs].sort(cmp) when the original must survive. Second line: new Set([NaN, NaN, -0, 0]).size is 2. Set membership uses SameValueZero, where NaN equals NaN and -0 equals 0, so both duplicates collapse — even though NaN !== NaN under === and -0 === 0 is true anyway.

That is why [...new Set(items)] is the standard dedupe, and why Set and Map make safer lookup structures than plain objects for mixed or NaN-bearing keys. Two tiny programmes, two spec corners — comparator default and SameValueZero — responsible for a disproportionate share of 'the data looks wrong' incidents.`,
      },
    ],
    exam: [
      {
        question: "Practice: What does typeof return for null, an array, and a function — and why?",
        answer: `typeof null is 'object', a first-edition artefact frozen for compatibility: null's internal tag collided with object tags. typeof [] is also 'object', because arrays are objects with special length behaviour; use Array.isArray to detect them. typeof aFunction is 'function', the one case where typeof names a callable object. Solution habit: treat typeof as a coarse tag check with three known scars — null, arrays, functions — and reach for Array.isArray, explicit null checks, and Number.isNaN when precision matters. Every one of these answers is directly verifiable in any console or node session.`,
      },
      {
        question: "Practice: Why does reading a let variable before its declaration throw, while var reads undefined?",
        answer: `Both declarations are hoisted — the binding is created when the scope is entered — but they differ in initialisation. var bindings are initialised to undefined at scope entry, so early reads succeed with undefined. let and const bindings spend the period before their declaration line in the temporal dead zone: created but uninitialised, and any read or write throws ReferenceError. Trace: console.log(a) before var a = 1 prints undefined; the same before let a = 1 throws. The dead zone is a feature — it converts silent undefined bugs into loud errors at the exact line — and the fix is always to move the declaration above its first use or reorder the code so initialisation precedes access.`,
      },
      {
        question: "Practice: When do Object.is, ===, and Number.isNaN each earn their place?",
        answer: `=== is the default strict comparison: no coercion, so '1' === 1 is false, and it is right for almost every value comparison. Object.is is the precision tool: it treats NaN as equal to NaN and distinguishes -0 from 0, which matters for memoisation keys, test assertions, and sign-of-zero arithmetic such as 1/x. Number.isNaN answers exactly one question — is this the number NaN — without coercing, unlike global isNaN which coerces first and calls the string 'abc' NaN-like.

Solution pattern: compare values with ===, detect NaN with Number.isNaN before numeric work, and use Object.is where SameValueZero-style semantics or signed zero are intended. Sets and Maps already use SameValueZero internally, which is why NaN deduplicates there despite NaN !== NaN.`,
      },
      {
        question: "Practice: What goes wrong with for-in on an array, and what should replace it?",
        answer: `for-in enumerates enumerable string keys, including inherited ones, in an order you should not rely on for indexes. On arrays those keys are the string forms '0', '1', '2' plus any extra properties anyone attached — handy for debugging objects, wrong for ordered data. It also slows down because engines optimise array iteration for numeric loops and for-of.

Replace it: for-of over the array yields values directly; indexed access with arr[i] when position matters; arr.entries() when both position and value matter. Reserve for-in for plain-object property tooling, and even there prefer Object.keys(obj) for an explicit own-keys array. A plain object is not iterable, so for-of on one throws TypeError — that error is the language telling you the two loops answer different questions.`,
      },
      {
        question: "Practice: Build a merge guard that blocks prototype pollution from untrusted keys.",
        answer: `The attack: merging attacker-controlled JSON keys such as __proto__ into objects by assignment can write onto Object.prototype, after which every object inherits the attacker's values. The guard rejects the three dangerous keys before any assignment: function setSafe(obj, key, value) { if (key === '__proto__' || key === 'constructor' || key === 'prototype') return false; obj[key] = value; return true; } Verified behaviour: setSafe(target, 'a', 1) stores normally, setSafe(target, '__proto__', {}) returns false, and {}.polluted stays undefined. For deep merges, apply the same check at every recursion level, prefer Object.create(null) dictionaries for untrusted key spaces, and treat structuredClone plus explicit field allow-lists as stronger still. The principle generalises: keys are data, and data that names properties must be validated like any other input.`,
      },
      {
        question: "Practice: Why is 0.1 + 0.2 not 0.3, and how should money and large ids travel?",
        answer: `JavaScript numbers are IEEE-754 double-precision decimals in binary disguise: 0.1 and 0.2 have no exact binary representation, so their sum is the nearest representable double, printed as 0.30000000000000004. The fix at API boundaries is to store money in integer minor units — 1999 cents plus 1 cent is exactly 2000 — and format only for display. Integers are exact only up to Number.MAX_SAFE_INTEGER, 9007199254740991; beyond that, 9007199254740991 + 1 is not safely representable, checked with Number.isSafeInteger.

Large identifiers such as 64-bit database keys therefore travel as strings, never as numbers. Solution pattern: validate numeric input with Number.isFinite and isSafeInteger where integers are required, keep money integral until presentation, and never let a JSON number silently truncate an identifier the database considers exact.`,
      },
    ],
    cheat: [
      "Primitives copy values; objects copy addresses — assignment never clones an object.",
      "let/const: block scope + temporal dead zone. var: function scope, hoisted as undefined.",
      "Closures capture bindings, not snapshots; each factory call creates a fresh room.",
      "Lookup walks own properties, then the prototype chain, then undefined — never an error.",
      "Methods live on prototypes (shared); fields live on instances (per-object).",
      "this follows the call: before the dot, bound, new-constructed, or captured by arrows.",
      "Detached methods lose their receiver — repair with bind or an arrow wrapper.",
      "Spread and Object.freeze are shallow; structuredClone copies plain data deeply.",
      "Immutable updates rebuild only the changed path; untouched branches stay shared.",
      "sort needs (a, b) => a - b for numbers; default sort is lexicographic and mutates.",
      "Set/Map use SameValueZero: NaN dedupes, -0 equals 0; === is the strict default.",
      "Money rides in integer minor units; ids beyond the safe-integer limit travel as strings.",
    ],
    recap: `Modern JavaScript reduces to a handful of mechanisms you can trace by hand: values copied versus addresses shared, rooms drawn by scope, closures keeping their birth room alive, property questions walking a prototype family, this decided by the caller, copies that stop at the top drawer, collections keeping different promises, and strict equality refusing to guess. Master those traces and framework magic stops being magic — hooks, classes, immutable updates and event handlers all become the same few moves, recognisable on sight.`,
    code: {
      title: "SameValueZero in one line",
      language: "javascript",
      code: `const unique = [...new Set([NaN, NaN, -0, 0])];
console.log(unique.length); // 2 — NaN dedupes, -0 and 0 collapse`,
      explanation: `Set membership uses SameValueZero, the equality behind Map and Set deduplication.`,
    },
    diagram: {
      title: "Property resolution walks the family",
      caption: "Own property first, then each prototype, then undefined — assignment shadows, deletion reveals.",
      mermaid: `flowchart LR
  O[obj.prop] --> W{own property?}
  W -->|yes| V[value]
  W -->|no| P[prototype chain]
  P --> U[undefined]`,
    },
  },
  "web-dev-javascript-and-typescript-async-javascript-and-the-event-loop": {
    intro: `Picture one cook in a kitchen who never stands idle staring at a pot. She puts water on, and while it heats she chops, checks a timer, and answers the door. JavaScript's single thread works the same way: it starts waiting work — a network reply, a timer, a file — then walks away to run whatever is already ready, and returns to each waiting pot when it signals done.

Trace four lines: print 1, schedule a timer to print 2, schedule a promise to print 3, print 4. The output is 1, 4, 3, 2, because the current job finishes first, then promised continuations run, and only then does the timer job get its turn. That ordering is the entire subject in miniature: a call stack that runs to completion, a microtask queue for promise continuations that always empties before anything else, task queues for timers and input, and rendering steps borrowed between tasks in a browser.

This chapter teaches you to predict that order by hand, to read promises as one-time outcome machines, to parallelise independent waits without stampeding downstream services, to cancel work properly instead of merely abandoning it, and to recognise the two ways waiting code can freeze everything else: blocking the thread with synchronous work, and starving the queues with endlessly self-scheduling microtasks.`,
    prereq: `Recall Modern JavaScript before starting: functions passed as callbacks close over lexical bindings, methods lose this when detached, and an object assignment shares an address. The single idea to carry forward is that a callback is work for later, so its outcome cannot be read on the next line. If closures or detached methods are shaky, revisit Modern JavaScript, especially its scope and this sections; then add the promise picture that Async JavaScript and the Event Loop builds on that foundation.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Single thread | JS executes one call-stack frame at a time | Long sync loops freeze UI and servers |
| Promises | States: pending → fulfilled or rejected | Always attach error handling |
| Concurrency | Know \`Promise.all\` vs \`Promise.allSettled\` | Don't \`await\` independent fetches serially |`,
    foundations: `The runtime has one call stack: frames pile up as functions call each other and unwind as they return, and the event loop only chooses the next job when the stack is empty. Three kinds of continuation wait their turns. Microtasks — promise reactions, await resumptions, queueMicrotask — drain completely at every checkpoint, before any rendering or any other task.

Tasks (often called macrotasks) include timers, I/O completions, message events and user input; the loop runs one task, drains microtasks, optionally renders a frame in a browser, then takes the next task. Node replaces the browser's render step with named phases — timers, pending callbacks, poll, check for setImmediate, close callbacks — and adds a process.nextTick queue also checked at operation boundaries; both nextTick and promise jobs run before the loop advances, and portable code should not depend on their fine interleaving. A promise settles exactly once: pending, then fulfilled with a value or rejected with a reason, irreversibly. async/await is syntax over promises: the function always returns a promise, await suspends the function (not the thread) until the awaited promise settles, and rejections become throwns that try/catch can catch.

Concurrency means overlapping in time on one thread through waiting; parallelism means truly simultaneous execution on multiple threads or processes, which JavaScript code itself does not do — Node's libuv worker pool runs some file and crypto work off-thread, and worker threads run separate JavaScript contexts.`,
    concepts: [
      {
        title: "One cook, many pots: run-to-completion",
        body: `Trace a tiny stack: calling outer(), which calls inner(), which prints and returns, then outer prints and returns. The stack grows outer, inner, unwinds, unwinds — inner's print is never interrupted halfway by a timer, because timers cannot preempt running JavaScript. This run-to-completion rule is both the guarantee and the hazard.

The guarantee: while your synchronous code runs, no other callback can mutate your half-finished state, so reasoning about one task at a time is sound. The hazard: a long synchronous computation — parsing a huge JSON body, sorting a giant array, a catastrophic regular expression — blocks every other request, timer and frame behind it, because the loop cannot choose the next job until the stack empties. On a server that means one expensive request delays unrelated requests queued behind it.

Waiting, by contrast, is free: starting a fetch or a database query registers interest in a future completion and returns immediately, letting the cook chop something else. The design consequence shapes all backend JavaScript: keep synchronous stretches short, push waiting to asynchronous APIs, and move genuinely heavy computation to worker threads or background jobs. Whenever a page or endpoint feels mysteriously laggy under load, ask first whether some job is cooking synchronously while others merely wait.`,
      },
      {
        title: "Microtasks finish before the next job",
        body: `A microtask is a continuation that must run at the next checkpoint, before rendering and before any timer or I/O task. Trace the canonical experiment line by line: print 'sync' first; schedule a timer; schedule Promise.resolve().then(...); print 'sync2'. Output is sync, sync2, promise, timer.

The two prints happen during the initial task. When the stack empties, the checkpoint drains the microtask queue completely — including microtasks queued by microtasks — so the promise continuation runs now. Only after the queue is empty does the loop consider the timer task.

In a browser, rendering happens after microtasks drain and before the next task, which is why a long microtask cascade can delay a paint: the browser is politely waiting for the queue to empty. Await resumptions are microtasks too, which is why an async function resumes promptly after its awaited promise settles. The sharp edge is starvation: a microtask that endlessly schedules another microtask never lets the checkpoint finish, so timers, input and rendering freeze even though the thread is busy.

The same failure exists in Node with recursive process.nextTick. The discipline: microtasks are for prompt continuation, not for looping; long or repeated work belongs in tasks, chunks, setImmediate, or a worker, where the loop regains control between pieces.

\`\`\`widget
{"kind":"eventloop","preset":"loop"}
\`\`\`

**Try it.** Step through lines 1–6 and watch the Microtask Queue (\`Promise.then\`) drain completely BEFORE the Macrotask Queue (\`setTimeout(cb, 0)\`) ever runs!`,
      },
      {
        title: "Timers, input and paint are later jobs",
        body: `Tasks are the loop's heavier queue: each timer firing, I/O completion, posted message and user event arrives as its own task, and the loop runs exactly one before returning to microtask checkpoints and, in browsers, to a possible rendering step. Trace the rendering step: script task runs, microtasks drain, the browser may recalculate style, lay out, paint and composite a frame if dirty, then takes the next task. requestAnimationFrame callbacks run just before that paint, which is why they are the right hook for visual animation — they are scheduled by the frame, not by a wall-clock guess. setTimeout(fn, 0) does not mean now; it means eligible after roughly a millisecond plus whatever tasks precede it, and nested timeouts in browsers are clamped. Timers are thresholds, not appointments: a busy thread delays them, and many of them may become runnable together.

Node organises tasks into phases instead of one queue: timers whose time has come, pending callbacks, the poll phase waiting on I/O, the check phase for setImmediate, and close callbacks. Inside an I/O callback, setImmediate reliably beats setTimeout(0); at top level the order has historically depended on process startup timing, which is why portable code never races them. The portable rule across both worlds: promise continuations first, everything else later, and never promise a user an exact millisecond.`,
      },
      {
        title: "A promise remembers one outcome forever",
        body: `A promise is a sealed envelope for a future answer: pending while work proceeds, then fulfilled with one value or rejected with one reason, and never changed again. Trace chaining: Promise.resolve(2).then(n => n * 3).then(n => delayed(n + 1)) — the first reaction receives 2 and returns 6; the second reaction would receive 6, returns a promise, and the chain adopts that inner promise's eventual value rather than delivering a promise-inside-a-promise. That adoption, called flattening, is why returning a promise from a reaction just works.

Registering .then on an already-settled promise schedules the reaction as a microtask with the remembered outcome; nothing runs synchronously, which keeps ordering predictable. Rejections travel down the chain until a .catch or an await inside try/catch handles them; .finally runs on either outcome for cleanup without seeing the value. Two consequences deserve respect.

First, settlement is once-only: extra resolve attempts are ignored, so races between success and timeout resolve to whichever settles first. Second, an unhandled rejection is a process-level event — a console error in browsers and, by default in modern Node, a crash — because the runtime cannot tell whether you forgot the answer or intended to ignore it. Treat every promise you create as owing you a handler: consume it, return it, await it, or explicitly park it with a catch.`,
      },
      {
        title: "Await is a pause button, not a sleep",
        body: `Read async/await as promise plumbing with kinder syntax. An async function always returns a promise; returning a plain value fulfils it, throwing rejects it. Await on a promise suspends that function — its local state is preserved by the closure machinery — and schedules resumption as a microtask when the promise settles.

The thread meanwhile runs other jobs; nothing sleeps. Trace desugaring: async function f() { const a = await step1(); return a + 1; } behaves like step1().then(a => a + 1) wrapped so the outer return is itself a promise. The performance trap is serialisation by habit: const a = await fetchA(); const b = await fetchB(); pays latency A plus latency B even when the calls are independent.

Starting both first — const pa = fetchA(); const pb = fetchB(); then awaiting — overlaps the waits and pays roughly the maximum. Promise.all over a mapped array expresses the same overlap declaratively. Await inside a loop serialises iteration by iteration; that is correct when each step needs the previous answer, and wasteful when it does not.

Error shape stays familiar: a rejection at an await becomes a throw at that line, so one try/catch around a dependent chain handles every step, and finally blocks release whatever the chain acquired. The question at every await is therefore twofold: does the next line need this answer, and could this wait have overlapped with a neighbour?`,
      },
      {
        title: "Choosing how a group of waits finishes",
        body: `Four combinators answer four different questions about a group, and picking by mood instead of by question is a common production bug. Promise.all asks: must every result exist for the answer to mean anything? It fulfils with an array in input order — not completion order — and rejects at the first rejection; use it for all-or-nothing batches such as assembling one response from required parts, remembering that the other operations are not cancelled, merely unobserved.

Promise.allSettled asks: may parts fail independently? It never rejects and reports each outcome as fulfilled with value or rejected with reason; use it for dashboards where one panel failing must not blank the page. Promise.race asks: who finishes first, win or lose?

Use it to impose timeouts, knowing the loser keeps running unless separately abortable. Promise.any asks: who succeeds first? It fulfils with the first success and rejects only when every input rejects, which suits fastest-mirror fetching. Trace all with three delays of 30, 10 and 20 milliseconds, the middle one rejecting: all rejects at 10, allSettled waits until 30 and reports all three, race rejects at 10, any fulfils at 30 with the last success only if the 10-millisecond failure is skipped — timing decides, which is exactly the point.

The combinator is a policy statement about partial failure; write the policy in the code shape, not in a comment hoping a reader agrees.`,
      },
      {
        title: "Cancelling means signalling, not abandoning",
        body: `Abandoning and cancelling look identical from the caller's chair and differ everywhere else. Promise.race([work, timeout]) rejects promptly at timeout, but work continues consuming its network connection, database cursor or CPU until it finishes on its own — verified easily with a flag set at completion long after the race rejected. Real cancellation requires cooperation: an AbortController produces an AbortSignal handed to the operation, and aborting flips the signal, which well-behaved fetch calls, timers and many client libraries honour by stopping and rejecting with an AbortError.

Trace a timeout that truly cancels: create a controller, schedule ctrl.abort() after the budget, race the abortable work against its own rejection, and translate AbortError into your timeout error at the boundary. Cleanup discipline pairs with cancellation: clearTimeout in a finally, remove the abort listener, and never let a late-resolving abandoned promise write state for a screen or request that has moved on — the classic set-state-after-unmount bug is an uncancelled promise writing to a dead owner. On servers, client disconnects should propagate the same way: when the socket closes, abort downstream calls whose answers nobody will read.

Cancellation is a resource-ownership protocol, not a racing trick: whoever starts the work owns its signal, its deadline, and its cleanup path.`,
      },
      {
        title: "Bounded overlap: concurrency without the stampede",
        body: `Promise.all over ten thousand items starts ten thousand waits at once, and downstream systems notice: connection pools exhaust, rate limits trip, memory swells with queued responses. Bounded concurrency keeps the overlap benefit while capping in-flight work. The shape is a small pool of runners pulling indexes from a shared counter: each runner awaits one item, stores its result by index, and takes the next; with a limit of two, at most two workers are ever active — a property verified by execution with an active-count probe peaking at exactly 2.

Choose the limit from the downstream budget, not from optimism: pool size divided across replicas, provider quotas, and acceptable queueing delay. When the queue grows past what a request should hold, the honest escalation is a background job with its own queue and backpressure, not a bigger in-process fan-out. Starvation is the mirror failure: recursive microtasks or nextTick calls postpone timers and I/O indefinitely, so chunk long synchronous loops and yield between chunks with setImmediate in Node or a task boundary in browsers.

Finally, remember what parallelism is not: libuv's worker pool runs file system and crypto work off the main thread, but JavaScript arithmetic still runs on the main thread; CPU-heavy JavaScript belongs in worker threads or separate processes, where it cannot block request handling. Overlap waits freely, cap the fan-out, yield the thread, and exile the arithmetic.

> **Common traps.** Writing \`const a = await fetchA(); const b = await fetchB();\` when \`B\` does not depend on \`A\` doubles latency unnecessarily. Launch both concurrently with \`Promise.all([fetchA(), fetchB()])\`.

**Quick self-check.** In what exact order do \`console.log("A")\`, \`setTimeout(() => console.log("B"), 0)\`, and \`Promise.resolve().then(() => console.log("C"))\` print?`,
      },
    ],
    worked: [
      {
        title: "Predict this output order by hand",
        body: `Programme: print 1; setTimeout printing 2 after 0; Promise.resolve().then printing 3; an async function printing 4, awaiting null, then printing 5; print 6. Executed under node the order is 1, 4, 6, 3, 5, 2 — verify it yourself rather than trusting this sentence. Trace: 1 prints during the initial task.

The async function starts synchronously, prints 4, reaches await null and suspends, scheduling its resumption as a microtask. Print 6 finishes the task. Checkpoint: microtasks drain in scheduling order — the .then reaction was queued before the await resumption, so 3 prints, then the async function resumes and prints 5.

Only now does the loop reach the timer task and print 2. Every element of the lesson is present: synchronous start of async functions, await as microtask resumption, .then queued at registration time, timers after the checkpoint. Reordering any two lines and predicting again is the fastest way to internalise the scheduler; the platform's behaviour here is fully deterministic and small enough to hold in your head once the queues are named.`,
      },
      {
        title: "Serial awaits taxed this page; starting early fixed it",
        body: `Slow shape: async function load() { const a = await fetchA(); const b = await fetchB(); return combine(a, b); } with independent fetches. Timeline: wait A, then start B, wait B — total latency is the sum. Fixed shape: const pa = fetchA(); const pb = fetchB(); const [a, b] = await Promise.all([pa, pb]); Calling fetchA() starts its wait immediately, before any await suspends, so both waits overlap and total latency approaches the maximum, not the sum.

Execution with 15-millisecond delays confirms identical results from both shapes, the difference being wall-clock overlap. The dependent case must stay serial: const draft = await createDraft(); const saved = await save(draft.id); — the second call needs the first answer, and parallelising it would be a logic error, not an optimisation. Review rule of thumb: scan for consecutive awaits and ask whether the second statement references the first result.

If not, start both promises before awaiting either. Waterfall charts in browser devtools show this bug as a staircase of network bars that never overlap; the fix is usually visible in the chart before it is visible in the code.`,
      },
      {
        title: "A timeout that abandons, and one that cancels",
        body: `Timeout by race: Promise.race([slowWork(), delayReject(10)]) rejects at 10 milliseconds while slowWork keeps running — executed proof: a completion flag inside slowWork was still false when the race rejected, and became true only 40 milliseconds later. The race bought a prompt answer and paid with invisible continued work. Cancellation by signal: function abortable(ms, signal) returns a promise whose timer is cleared and promise rejected with AbortError when signal fires; a controller aborted immediately makes await assert an AbortError, and the underlying timer never fires.

Production timeout wrapper combines both ideas: create controller, setTimeout(() => controller.abort(), budget), await the abortable operation, map AbortError to a domain timeout error, clearTimeout in finally. Hand the same signal to fetch and to database calls that accept one, so the budget governs the whole downstream chain rather than one hop. Deadline propagation is the server-side version: each layer receives the remaining budget and passes a signal or deadline downstream, so a slow layer cannot silently spend time already promised to the client.

If your timeout helper cannot name what it cancels, it only renames waiting.`,
      },
      {
        title: "A dashboard panel fails alone — allSettled earns its keep",
        body: `Three panels load independently: profile, activity, recommendations. With Promise.all, a rejected recommendations call destroys profile and activity answers the user could have seen. With allSettled, each outcome is reported separately — executed check with one rejection among successes yields statuses fulfilled, rejected, fulfilled in input order — and the renderer shows two panels and a retry placeholder for the third.

The code shape is explicit policy: const results = await Promise.allSettled([...]); then map each result, rendering value or fallback per status. The same shape suits batch imports, multi-region probes and best-effort notifications. Reserve Promise.all for batches where partial results are meaningless or unsafe — charging a card where one leg failed, assembling a signed payload missing a required part.

The interview-grade distinction is one sentence: allSettled trades a rejection channel for per-item outcomes; choose it when partial success is a legitimate product state. Combine with Promise.any for first-success mirrors and race only for genuine first-finisher semantics, and each combinator in the toolbox corresponds to a sentence you can say out loud about failure — which is how you know the choice was deliberate.`,
      },
      {
        title: "Cap the fan-out with a two-runner pool",
        body: `Runnable limiter shape: async function mapLimit(items, limit, worker) keeps a results array and a shared next-index counter; limit runner loops each run while next is in bounds, take index i = next++, store results[i] = await worker(items[i], i); Promise.all over the runners joins them. Executed with five items, limit 2 and an active counter incremented inside the worker: results are in input order [10, 20, 30, 40, 50] for workers returning ten times the input, and the observed maximum active count is exactly 2. Order preservation comes from writing by index, not from completion order — the same guarantee Promise.all gives.

Sizing guidance: the limit is a claim about downstream capacity. Ten concurrent calls against a pool of ten connections shared by eight replicas is a claim that fails in production arithmetic; divide the downstream budget by replica count and callers before multiplying by optimism. When queues must grow beyond a request's lifetime — reports, emails, image pipelines — move them to a job queue where depth, retries and backpressure are first-class, and let the request return an identifier instead of holding a socket open.

Bounded concurrency is how async elegance survives contact with other people's servers.`,
      },
      {
        title: "Chunk a long loop so timers can breathe",
        body: `A million-item synchronous transform blocks the loop for its whole duration: timers fire late, requests answering behind it wait, and in browsers the frame rate collapses. Chunking trades a little total time for responsiveness: process items in slices, and between slices await a boundary that lets the loop breathe — new Promise with setImmediate in Node, or a queued task in a browser. Executed Node version: processInChunks([1,2,3,4,5], 2) slices into pairs, awaits setImmediate between slices, flattens results, and returns the input sequence unchanged — the yield costs microseconds and buys the loop chances to run timers and I/O between slices.

The same instinct explains why recursive queueMicrotask or process.nextTick loops are dangerous: microtask-class continuations must drain before tasks, so a self-rescheduling microtask loop starves everything else indefinitely while looking busy. Choose the yield by platform and purpose: setImmediate for Node server chunks, requestAnimationFrame or a zero timer for browser work that must interleave with paint, worker threads when the computation itself is the problem rather than its scheduling. Yielding cooperatively is honest scheduling — you announce that other jobs matter and voluntarily return the thread on a predictable cadence.`,
      },
    ],
    exam: [
      {
        question: "Practice: Predict the order for print A, timer printing B, promise printing C, print D — then state the rule.",
        answer: `Order: A, D, C, B. A and D run during the initial synchronous task; the promise reaction C was queued as a microtask and runs at the checkpoint when the stack empties; the timer B is a task and runs only after the microtask queue is empty (and, in browsers, after any rendering step). Executed under node this arrangement prints exactly that sequence.

The rule compresses to: finish the current task, drain all microtasks, maybe render (browser) or advance a Node phase, then take the next task. Any ordering puzzle in interviews or debugging sessions reduces to labelling each callback with its queue and simulating those three steps — there is no fourth source of reordering in platform code.`,
      },
      {
        question: "Practice: Does Promise.race cancel the losing operation? How do you cancel for real?",
        answer: `No. race settles with the first outcome and ignores the rest, but every input keeps running to its natural end — verified by a completion flag that flipped long after the race rejected. Real cancellation is cooperative through AbortSignal: create an AbortController, pass its signal to fetch or to an abortable helper whose timer and listeners check the signal, abort when the deadline or owner disappears, and translate the resulting AbortError into your domain outcome. The timeout wrapper owns three things — controller, timer id, and cleanup in finally — so no timer leaks after settlement.

On servers, propagate the same signal from client disconnect downstream. Racing buys promptness; signalling buys back the resources.`,
      },
      {
        question: "Practice: Choose all, allSettled, race, or any for: (a) assembling a signed bundle, (b) a status page, (c) first-mirror download, (d) imposing a 2s budget.",
        answer: `(a) Promise.all — partial results are invalid, so first rejection should fail the whole operation. (b) Promise.allSettled — each probe reports independently and the page renders around failures. (c) Promise.any — the first success wins and rejections are skipped until all fail. (d) Promise.race between the work and a rejecting timer, paired with an AbortController so the budget also cancels rather than abandons. The selection principle is failure policy stated as code: what may fail alone, what must fail together, and whether the loser still owes cleanup. If you cannot state the policy in one sentence, the combinator choice is not finished yet.`,
      },
      {
        question: "Practice: Why can recursive process.nextTick or queueMicrotask freeze a server that looks busy?",
        answer: `Both queues drain at checkpoints that precede timers, I/O and rendering. A callback that schedules its successor into the same queue therefore runs again before the loop ever returns to checking I/O — the checkpoint never empties, so external events starve while the CPU spins usefully-looking work. Production symptoms: timers seconds late, health checks timing out, yet the process pinned at full CPU.

Fixes: bound the recursion and yield with setImmediate (Node) or a task/host callback (browser), chunk the work so each slice is finite, and move heavy computation to workers when chunking is not enough. The general law: continuations that must drain completely are for finishing thoughts, not for sustaining loops.`,
      },
      {
        question: "Practice: A request handler awaits three independent database calls in sequence. Latency is 900ms. What is the fix and what is the new floor?",
        answer: `Start all three calls before awaiting: const [a, b, c] = await Promise.all([q1(), q2(), q3()]); Sequential awaits pay the sum of latencies (300 + 300 + 300); overlapped waits pay approximately the slowest single call, near 300ms, plus scheduling overhead. The new floor is max(latency), not sum — provided the calls are truly independent and the downstream can absorb the concurrency. If it cannot, apply a bounded pool (mapLimit) sized from pool and quota arithmetic, or move the work to a background job.

Dependent steps stay sequential: a call needing the previous id cannot overlap its prerequisite. Review heuristic: any await whose result the next await does not reference is a waterfall waiting to be flattened.`,
      },
      {
        question: "Practice: Distinguish concurrency from parallelism, and name where each lives in Node.",
        answer: `Concurrency is overlapping progress in time: while one operation waits on I/O, the single JavaScript thread runs others, interleaving at await points and completions. Parallelism is simultaneous execution on multiple execution resources. In Node, JavaScript itself is concurrent on the main thread; parallelism appears around it — libuv's worker pool executes some file-system, DNS and crypto work off-thread while your code waits, worker threads run separate JavaScript isolates on other threads, and child processes or container replicas run entirely separate programs with separate memory.

Increasing libuv pool size does not parallelise your arithmetic, and async/await creates no threads. Choose by bottleneck: I/O waits want overlap, CPU arithmetic wants workers or processes, and scale-out wants replicas with shared external state instead of process-local memory.`,
      },
    ],
    cheat: [
      "Run-to-completion: running code is never interrupted; long sync work blocks everything.",
      "Stack empties → microtasks drain fully → render (browser) or next Node phase → next task.",
      "Promise reactions and await resumptions are microtasks; timers and I/O are tasks.",
      "requestAnimationFrame runs before paint; setTimeout(0) means later, never now.",
      "Promises settle exactly once and irreversibly; late reactions get the remembered outcome.",
      "await suspends the function, not the thread; rejections become throws at the await.",
      "Start independent promises before awaiting to overlap waits; dependent steps stay serial.",
      "all = fail-fast batch; allSettled = per-item outcomes; race = first settles; any = first fulfils.",
      "race abandons losers; AbortSignal cancels cooperatively — own controller, timer, cleanup.",
      "Cap fan-out with a bounded pool sized from downstream capacity, not optimism.",
      "Recursive microtasks/nextTick starve tasks — chunk work and yield with setImmediate.",
      "Unhandled rejections crash modern Node by default: return, await, or catch every promise.",
    ],
    recap: `The event loop is a scheduler with a strict courtesy order: finish the current job, empty every promised continuation, render or advance a phase, then take the next external job. Promises are one-time outcome envelopes, await is a resumable pause, combinators are failure policies, and cancellation is a signal the worker must honour. Engineers who can simulate those queues on paper stop being surprised by ordering puzzles, waterfall latencies, stampeding fan-outs and mysterious freezes — the four async failure families that account for most production surprises in JavaScript systems.`,
    code: {
      title: "Queue order in three lines",
      language: "javascript",
      code: `setTimeout(() => console.log('task'), 0);
Promise.resolve().then(() => console.log('microtask'));
console.log('sync'); // sync, microtask, task`,
      explanation: `The current task finishes, microtasks drain, then the timer task runs.`,
    },
    diagram: {
      title: "Event loop courtesy order",
      caption: "Microtasks always drain before rendering and before the next task; Node phases replace the render step.",
      mermaid: `flowchart LR
  S[Task runs to completion] --> M[Microtasks drain empty]
  M --> R[Render or Node phase]
  R --> T[Next task]
  T --> M`,
    },
  },
  "web-dev-javascript-and-typescript-browser-apis-and-performance": {
    intro: `Think of a browser page as a stage crew with a sixteen-millisecond budget per act. Your script speaks, the crew restyles the set, measures it exactly, paints it, and hands the finished picture to the screen — and if your script keeps shouting new measurements between every line, the crew remeasures the whole stage every time and the show stutters. A concrete trace: a loop that moves an element then immediately reads its width, two hundred times, forces two hundred measurements, while reading all widths first and moving everything second pays for one.

That single read-then-write habit is the difference between a smooth page and a jank clinic, and it is only the first of this chapter's themes. The others: fetching data with cancellation wired in, choosing storage by who must read it and how long, watching visibility and size with observers instead of polling scroll events, building DOM content safely as nodes rather than raw markup strings, and proving speed with the three numbers users actually feel — largest contentful paint, interaction to next paint, and cumulative layout shift. Browser APIs are generous, but every one of them charges rent on the main thread; this chapter teaches you to spend that budget where users can see the benefit.`,
    prereq: `Recall Modern JavaScript and Async JavaScript and the Event Loop before starting. Carry forward one idea: a callback runs later, after the current synchronous stretch finishes, and it sees the lexical bindings from where it was written. If promise ordering or closure capture is unclear, revisit Async JavaScript and the Event Loop and Modern JavaScript respectively; Browser APIs and Performance assumes both when explaining events, observers, workers, storage and timers.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Event Loop | Main thread shares JS + layout + paint | Review Async JS and Event Loop |
| DOM Events | Understand capturing, target, and bubbling | Use event delegation on lists |
| Observers | Prefer \`IntersectionObserver\` over \`scroll\` | Avoid synchronous scroll handlers |`,
    foundations: `A frame flows through stages: a task runs your JavaScript, microtasks drain, then the browser recalculates style, performs layout (computing exact geometry), paints, and composites layers to the screen — usually targeting 60 frames per second, roughly 16.7 milliseconds each. requestAnimationFrame callbacks run just before paint; reading geometry such as offsetWidth after writing style forces a synchronous layout to answer. The network surface centres on fetch: it rejects only on network failure or abort, never on HTTP error statuses, so checking the ok flag and status is your job; AbortController signals cancellation; response bodies are streams readable as json, text, blob or via a reader for progress. Storage tiers differ by transport and lifetime: cookies ride along with every request and support HttpOnly, Secure and SameSite flags; localStorage is synchronous string storage per origin with a few megabytes of quota; sessionStorage lasts one tab; IndexedDB is an asynchronous structured store for serious offline data; the Cache API stores responses for service-worker offline fallback.

Observers replace polling: IntersectionObserver reports viewport intersection, MutationObserver reports DOM changes, ResizeObserver reports size changes, PerformanceObserver reports long tasks and layout shifts. Measurement uses performance timelines — now, mark, measure — plus lab tools such as Lighthouse and field data such as the web-vitals library feeding Core Web Vitals thresholds at the 75th percentile of real visits.`,
    concepts: [
      {
        title: "A frame is a budget: script, style, layout, paint",
        body: `Trace one frame in slow motion. A task runs — say an event handler. It changes a class on an element, dirtying style. Microtasks drain. The browser decides a paint is needed, recalculates style for affected elements, runs layout to compute exact positions and sizes, paints pixels into layers, and composites them.

Your next animation callback registered with requestAnimationFrame runs before the paint step, which is why frame-synced animation belongs there instead of on a timer guessing at the display rate. Now the cost model: style recalculation is proportional to what changed, layout can mean measuring the whole document flow, and paint of large areas is the expensive rasterising step the compositor tries to avoid by keeping layers separate. Transform and opacity changes can often skip layout and paint entirely by compositing cached layers, which is why animating transform is the standard advice and animating width is the standard regret.

Hidden tabs suspend requestAnimationFrame and throttle timers, so background work schedules differently than foreground work — a feature for batteries, a trap for code assuming callbacks keep arriving. The working rule is a budget question asked at every change: which stages does this mutation force, how often, and can the visual effect be achieved at the composite stage alone? Answer those three and most performance advice you will ever read becomes a corollary.`,
      },
      {
        title: "Reading size after writing forces layout now",
        body: `The layout-thrash trace deserves its own concept because it is the most misdiagnosed jank in browser code. Loop over elements: write a new style position, then read offsetWidth to decide the next thing. The write dirties layout; the read demands the truth immediately; the browser must run layout synchronously, mid-loop, then your next write dirties it again.

Two hundred elements means two hundred layouts where one would have done. The fix is phase separation: first collect every read into an array, then perform every write. Verified with fake elements counting layout-forcing reads, the batched version reads once per element in the read phase and writes afterwards, collapsing the interleaving that caused repeated work.

The same pattern composes with requestAnimationFrame: schedule reads and writes together inside a frame callback and the browser answers from one consistent layout pass. Detection is direct — the Performance panel flags forced reflow events with stacks pointing at the offending read, and layout-shift attribution names the elements. Related habits compound the win: attach many nodes through a DocumentFragment so the tree changes once, toggle classes instead of inline styles where the cascade can handle both states, and reserve dimensions for media so late-loading content does not shove the page — that last habit is also your CLS insurance.

\`\`\`widget
{"kind":"csslayout","preset":"pipeline"}
\`\`\`

**Try it.** Inspect how DOM writes vs compositor updates interact with main-thread frame budgets, and when to offload work to a Web Worker.`,
      },
      {
        title: "Fetching: check the status, own the cancellation",
        body: `Fetch has exactly one rejection path of its own: network failure or abort. An HTTP 404 or 500 is a successful fetch delivering an error response — executed proof with a fake fetch: getJson over a 404-shaped response must check the ok flag itself and throw 'HTTP 404', because res.json() alone would happily hand you the error body as if it were data. The canonical wrapper therefore does three things: awaits the response, checks ok (or the numeric status), and only then parses the body.

Cancellation is the second discipline: every component or route that fetches owns an AbortController, passes its signal, and aborts in cleanup on unmount, navigation or supersession; the signal cooperates with fetch to stop the request and reject with AbortError, which handlers swallow deliberately rather than reporting as failure. Bodies are streams: json and text buffer the whole payload, while res.body.getReader() yields chunks for progress reporting or huge downloads without holding everything in memory at once. Classify by need before coding: small JSON wants the simple wrapper with status check and signal; large payloads want streaming; user-visible slowness wants the earlier waterfall question — could this request have started earlier, overlapped a sibling, or been answered by one combined endpoint?

Most fetch bugs in the wild are one of three: unchecked status, uncancelled stragglers writing into dead owners, or serial waterfalls that parallel calls would erase.`,
      },
      {
        title: "Storage tiers: choose by reader and lifetime",
        body: `Four stores, four different readers. Cookies are read by the server automatically on every matching request, capped near four kilobytes, and carry flags that make them the only store with transport guarantees: HttpOnly keeps JavaScript out, Secure restricts to encrypted transport, SameSite governs cross-site sending — which makes them the correct home for session tokens the server must see and scripts must not steal. localStorage is read synchronously by your scripts, forever, per origin, a few megabytes of strings; it suits preferences and feature flags and nothing secret, because any script on the origin can read it and quota failures throw — verified wrapper shape catches quota errors and degrades instead of crashing. sessionStorage copies that model scoped to one tab's lifetime. IndexedDB is the asynchronous structured database for offline-first data volumes, caches of API results and queued mutations, readable across tabs and large enough for real user content.

The Cache API stores whole Response objects for instant repeat visits and offline fallbacks, managed alongside service workers. Cross-tab coherence rides on storage events and BroadcastChannel, since each tab otherwise keeps its own view. The selection questions are mechanical: must the server receive it per request? must scripts be unable to read it? how large, how long, and what breaks when quota or private-mode restrictions refuse the write?

Answer those before reaching for a default, and wrap every synchronous store access in try/catch because browsers reserve the right to refuse.`,
      },
      {
        title: "Watching beats polling: the observer family",
        body: `Polling asks the same question wastefully forever; observers are told the answer when it changes. IntersectionObserver reports when an observed element crosses a visibility threshold relative to a root, delivering batched entries with intersection ratios — the engine for lazy media, scroll-triggered reveals and infinite-scroll sentinels, vastly cheaper than scroll listeners firing per pixel. Native lazy loading covers plain images, so reach for the observer when behaviour is custom: pause off-screen charts, mount heavy widgets on approach, or fire analytics once.

MutationObserver reports child-list, attribute and character-data changes in configured subtrees, which suits embedding into pages you do not own; its callbacks arrive batched, so act once per batch rather than per mutation. ResizeObserver reports element size changes, solving canvas and dashboard problems that window resize events cannot see because the window never changed. PerformanceObserver streams entries such as long tasks over fifty milliseconds and layout shifts, feeding real-user monitoring without hand-rolled instrumentation.

Threshold choice is a product decision disguised as a number: intersection threshold 0 catches first visibility, 0.5 means half visible — verify with the pure predicate ratio at least threshold. Every observer needs its disconnect path in cleanup, because observations pin their targets exactly like listeners do. The pattern to internalise: name the change you care about, subscribe to its observer, and delete the polling loop, the scroll listener and the interval that were pretending to be it.`,
      },
      {
        title: "Build DOM as nodes, reject raw markup strings",
        body: `There are two ways to put new content on the page: manufacture nodes, or pour a markup string into a hole. Fully built-out trace: createElement makes an element, textContent assigns inert text that can never become markup, classList toggles presentation, appendChild or a DocumentFragment inserts the finished subtree once. The string route — assigning markup through innerHTML — parses fast for static trusted templates and is catastrophic for user data, because any unescaped angle bracket in the data becomes live markup and the door to cross-site scripting stands open.

When templating trusted server-rendered fragments, sanitise with a dedicated sanitiser and treat every interpolation as hostile until proven otherwise; the safe default for data you display is textContent, always, no exceptions for convenience. Batching composes with safety: build fragments off-tree, insert once, and the browser pays one style-and-layout cycle instead of one per node. Query costs follow similar logic: querySelector with a semantic selector is fine at interaction scale, while querySelectorAll snapshots taken inside loops quietly multiply work — cache collections, iterate once, and prefer getElementById where identity is known.

Event delegation belongs in the same toolbox: one listener on a stable ancestor deciding by target beats a listener per row, and survives rows being replaced entirely. Nodes over strings, fragments over sprinkles, delegation over brood-of-listeners: the DOM rewards code that treats structure as data and data as text.`,
      },
      {
        title: "Heavy work leaves the main thread",
        body: `JavaScript you write runs on the main thread, sharing its budget with rendering. Parsing a large payload, filtering ten thousand rows or encrypting a file on that thread freezes frames and input in direct proportion. Web Workers run a separate script context with its own thread, exchanging messages by structured clone; a worker can parse, compress or search while the main thread paints, and its results stream back as messages.

The ownership questions are the design: the main thread sends a self-contained payload with messageable data, the worker replies with results or progress, and termination is explicit in cleanup — an unbegged worker keeps its thread and closures alive exactly like an unremoved listener. Chunking is the gentler alternative when work must stay on the main thread: process a slice, yield to the frame via requestAnimationFrame, continue later, so input stays responsive at the cost of total duration. Compression and parsing libraries increasingly ship worker modes for precisely this reason.

Visibility matters too: hidden documents throttle timers and pause animation frames, so background sync belongs in service-worker territory or explicit retry queues, not in optimism about tab lifetimes. The decision procedure: estimate the synchronous cost; under a frame or two, keep it simple; beyond that, chunk; for sustained CPU work, go to a worker and keep the message protocol boring, typed, and cancellable.`,
      },
      {
        title: "Prove it: vitals, marks, and lab versus field",
        body: `Performance claims require instruments, and the platform provides three layers. Inside code, performance.now gives monotonic timestamps, mark stamps moments, and measure computes named spans — executed in node to confirm the mechanics, and visible in browser timelines where you can see exactly which handler ate the frame. In the lab, Lighthouse runs throttled audits repeatedly and comparably; it catches what a simulated slow network and CPU can see, which makes it perfect for CI gates and regressions, and blind to what only real devices reveal.

In the field, the web-vitals library collects real-user timings reported at the 75th percentile — the numbers ranking systems actually use. The three Core Web Vitals are the contract: largest contentful paint at or under about 2.5 seconds (the hero image or headline arriving), interaction to next paint at or under about 200 milliseconds (handlers staying brief), cumulative layout shift at or under 0.1 (reserved space keeping injected content from shoving the page). Each maps to a chapter mechanic: LCP improves with fetchpriority and preload discipline for the hero asset plus earlier discovery, not with general optimism; INP improves by keeping handlers short and chunking long work; CLS improves by dimensioning media and reserving ad and embed slots.

Ritual: reproduce, mark and measure, change one thing, re-measure in lab and watch the field p75 — never ship an optimisation whose delta you cannot point at.

> **Common traps.** Attaching a \`scroll\` listener that queries \`getBoundingClientRect()\` on every pixel scrolled instead of using \`IntersectionObserver\`, which runs asynchronously off the hot path.

**Quick self-check.** Why does event delegation on a parent \`<ul>\` scale better than attaching 1,000 individual \`click\` listeners to \`<li>\` rows?`,
      },
    ],
    worked: [
      {
        title: "Batch the reads, then the writes — layout count collapses",
        body: `Runnable model with fake elements: each fake exposes an offsetWidth getter that increments a layout counter, mirroring how real geometry reads force layout. Interleaved version — write style width, read offsetWidth, repeat per element — pays one forced layout per iteration because every read follows a dirtying write. Batched version: const widths = els.map(el => el.offsetWidth); then els.forEach((el, i) => { el.style.width = (widths[i] + 10) + 'px'; }); all reads happen against a clean layout, all writes after, and the frame pays one recalculation.

Execution with three fake elements confirms the widths arrive [100, 200, 50] and final widths are offset by ten, with the style writes applied after the read phase. Translating to real DOM: the same two-pass shape over a NodeList, ideally inside a requestAnimationFrame callback so reads and writes share one frame. Detection in the wild: open the Performance panel, look for forced reflow warnings whose stacks name the geometry read inside your loop.

The fix never requires cleverness — only the discipline of finishing every question before asking the browser to change anything, every loop, every handler, every render pass.`,
      },
      {
        title: "A fetch wrapper that respects 404s and abort",
        body: `Core shape, logic verified against fake fetch implementations: async function getJson(fetchImpl, url, signal) { const res = await fetchImpl(url, { signal }); if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); } Against a fake 200 response it resolves the parsed body; against a fake 404 it rejects with HTTP 404 instead of handing you the error payload as data — the exact failure the wrapper exists to prevent. Add ownership in component code: const ctrl = new AbortController(); getJson(fetch, url, ctrl.signal).then(setData).catch(err => { if (err.name !== 'AbortError') report(err); }); return () => ctrl.abort(); The cleanup aborts on unmount or supersession, AbortError is recognised and swallowed as the expected cancellation outcome, and no state writes land on a dead owner. For progress or very large bodies, swap res.json() for res.body.getReader() and consume chunks.

Checklist at review: status checked before parsing, signal owned and aborted in cleanup, error types distinguished, and no serial waterfall where parallel starts or one combined endpoint belong. Four lines of wrapper, four incident classes prevented.`,
      },
      {
        title: "Storage writes that survive quota refusal",
        body: `Synchronous stores throw: quota exceeded, private-mode denial, serialization surprises. Verified wrapper against a fake storage with a five-character limit: function savePref(storage, key, value) { try { storage.setItem(key, value); return true; } catch { return false; } } Saving 'dark' under a small limit returns true; saving an over-limit blob returns false instead of crashing the caller. The caller decides the degradation: fall back to a default preference, evict older entries, promote the data to IndexedDB, or surface a storage-full message — anything except an unhandled exception in a render path.

Multi-key writes need transaction thinking the synchronous store does not provide: write a versioned single blob, or accept and document partial states. Choosing the tier remains the first decision: session secrets in HttpOnly cookies the server reads per request, preferences in localStorage behind the wrapper, offline data masses in IndexedDB, cached responses in the Cache API behind a service worker. Every storage review asks the same four questions: who reads it, how long must it live, how big can it grow, and what is the graceful answer when the browser says no?

Code that cannot answer the fourth question is not finished, because the browser will eventually ask it on your behalf.`,
      },
      {
        title: "Make the LCP candidate arrive first and sized",
        body: `Trace a hero image page whose largest contentful paint lands at four seconds. Two causes hide behind the number: discovery latency (the browser cannot prioritise an image it has not parsed yet) and layout instability (no dimensions reserved, so late arrival shifts content and inflates CLS). The fixes are declarative: create a preload link element for the hero image with its responsive source set and high fetch priority so the download starts before the element is parsed, mark the image element itself fetchpriority high, and give it explicit width and height or an aspect-ratio so its box exists before a single byte lands.

In JavaScript terms the same properties are plain assignments — img.fetchPriority = 'high' — and the preload is a link node built with createElement, appended once in the head. Lighthouse's 'preload key request' audit names exactly this candidate when it is missing. The arithmetic to internalise: LCP equals discovery time plus download plus decode and paint readiness, so starting earlier beats downloading faster when discovery was the delay.

Reserve the box, prioritise the bytes, and re-measure: the delta should appear in both lab runs and the field 75th percentile before anyone celebrates.`,
      },
      {
        title: "Measure the handler, not the vibe",
        body: `Instrumentation shape that works in browsers and node alike: performance.mark('handler-start'); runHandler(); performance.mark('handler-end'); const span = performance.measure('handler', 'handler-start', 'handler-end'); span.duration is the span in milliseconds — executed here at a fraction of a millisecond for trivial work, and honestly reported by real handlers under load. Pair marks with the Performance panel, where long tasks over fifty milliseconds appear as named blocks and forced reflows carry their stacks. The workflow this enables: reproduce the jank on a throttled CPU profile in devtools, mark the suspect interaction, profile again after one change, and compare durations rather than impressions.

Field confirmation comes from the web-vitals library: onINP, onLCP and onCLS callbacks report the same quantities from real visits, percentiles included. Beware lab-only victory: a desktop on localhost measures your network that no user has. Throttle to a mid-tier mobile profile in the lab, then watch the field p75 for several days before declaring the optimisation real.

Measurement is not paperwork after the fix; it is the instrument that tells you which fix deserved to exist — layout batching, parallel fetching, worker offload, or hero prioritisation each show up in a different vital, and the marks tell you which bill you actually paid down.`,
      },
      {
        title: "Infinite scroll sentinel with IntersectionObserver",
        body: `Intent: load the next page of results when the user approaches the bottom, without scroll listeners or interval polling. Shape: the observer watches a sentinel element sitting after the list; its callback checks entries for isIntersecting and a planned-content gate, then loads once and unobserves or re-arms after insertion. The pure visibility predicate under it — ratio at least threshold — is trivially testable: isVisible(0.6, 0.5) is true, isVisible(0.2, 0.5) is false, verified as plain logic.

Production details matter more than the skeleton: guard against concurrent loads with an in-flight flag owned by the same AbortController used for the fetch, disconnect the observer in cleanup so the sentinel is not pinned after navigation, and choose rootMargin to start loading slightly before the sentinel truly enters view so slow networks hide behind the margin. The same observer pattern powers lazy heavy widgets: mount the chart only when its container approaches the viewport, keeping initial code and render cost off the critical path. Replace the scroll-listener version whenever you meet it: one event per crossing instead of a callback per pixel scrolled, and zero work while the sentinel sits far away.

Polling visibility in a timer is the smell; an observer subscription with a disconnect path is the cure.`,
      },
    ],
    exam: [
      {
        question: "Practice: What is forced synchronous layout, and how does batching remove it?",
        answer: `Any geometry read — offsetWidth, getBoundingClientRect, scrollHeight — issued after a style or DOM mutation forces the browser to finish layout immediately so the answer is current, even though no frame was requested. Inside a loop alternating writes and reads, that becomes one layout per element: the definition of layout thrash. Batching separates phases: collect all reads into an array against a clean layout, then perform all writes, so the browser recalculates once for the frame.

Verified with counting fake elements: the batched shape returns identical widths and final styles with a single read phase before any write. Detection is the forced-reflow warning whose stack names your read line. Rule: never read geometry after writing in the same loop or handler; finish asking questions, then make all your changes at once.`,
      },
      {
        question: "Practice: Why does fetch not reject on a 500, and what must your wrapper do?",
        answer: `Fetch models transport, not application success: it rejects only on network-level failure (offline, DNS, TLS) or abort, and resolves for every HTTP response including error statuses. Application correctness is yours: check res.ok (true for 200s) or the numeric res.status before parsing, and throw a domain error carrying status and, where safe, the error body. Verified against fake responses: a 200-shaped reply resolves the JSON, a 404-shaped reply rejects with HTTP 404 from the wrapper rather than leaking the error payload as data.

Also own an AbortController in the caller, abort in cleanup, and treat AbortError as expected cancellation, not failure. Most production fetch bugs are exactly one of unchecked status, uncancelled stragglers, or serial waterfalls.`,
      },
      {
        question: "Practice: Session token, user preference, and 80MB offline library — which store for each?",
        answer: `Session token: an HttpOnly, Secure, SameSite cookie — the server receives it automatically per request and JavaScript cannot read or exfiltrate it, which no script-accessible store can promise. User preference such as theme: localStorage behind a try/catch wrapper, accepting synchronous string limits and quota refusal gracefully. Eighty megabytes of offline content: IndexedDB for structured records the app queries, plus the Cache API via a service worker for response-level offline fallback; localStorage's few megabytes and synchronous blocking disqualify it regardless of enthusiasm.

The selection tests: who must read it (server per request versus scripts), lifetime (session, tab, forever), size and query needs, and the degradation path when the browser refuses the write. Secrets never go in script-readable storage.`,
      },
      {
        question: "Practice: LCP 4.1s, INP 640ms, CLS 0.32 on a product page. Name one lever per vital.",
        answer: `LCP: prioritise the hero asset — preload link with responsive sources and fetchpriority high on the image so download starts at discovery instead of after parse — and ensure the hero is the actual largest element measured. INP: shorten handlers and chunk long work; a 640ms interaction usually hides a synchronous render, parse or list transform that must be split, deferred to a worker, or reduced — measure with performance marks around the handler to find the block. CLS: reserve space before content arrives — width and height or aspect-ratio on media, fixed slots for embeds and banners — so late resources occupy prepared boxes instead of shoving text. Verify each lever separately in lab throttling and then in field p75 via web-vitals; numbers moved by one lever should attribute to that vital, and if they do not, the diagnosis was wrong.`,
      },
      {
        question: "Practice: A user-provided comment is rendered with innerHTML and contains a script-like tag. What breaks, and what is the safe build?",
        answer: `The comment text becomes live markup: parsed elements, event-handler attributes and links planted by the author execute or deceive in your origin — stored cross-site scripting. The safe build manufactures nodes: create the paragraph element, assign the comment via textContent (inert text, never parsed), apply classes via classList, and append through a fragment for one insertion. Reserve markup-string insertion for trusted templates, sanitised with a dedicated sanitiser, and never interpolate raw user data into it.

The same discipline governs error messages echoing input, tooltips, and rich previews. Rule of the road: data is text until a sanitiser and a deliberate design decision promote it to markup; textContent is the promotion that never happens by accident.`,
      },
      {
        question: "Practice: Scroll listener fires 300 times per second to check visibility. What replaces it and what must cleanup do?",
        answer: `IntersectionObserver replaces the listener: it reports crossings and ratio changes only when visibility actually changes, with threshold and rootMargin knobs for early-triggering lazy work. The callback checks entries, acts once per crossing (load, mount, pause), and batches naturally. Cleanup disconnects the observer and unobserves targets on teardown, because an observation pins its element and callback closure exactly like an unremoved listener pins a component.

Same family logic: MutationObserver for DOM change-watching in foreign pages, ResizeObserver for element size, PerformanceObserver for long-task telemetry. Polling scroll, resize or timers to infer passive facts is the smell; subscribing to the observer that reports the fact, with a disconnect path, is the platform-intended cure.`,
      },
    ],
    cheat: [
      "Frame = task, microtasks, style, layout, paint, composite — about 16.7ms per act at 60fps.",
      "Geometry read after a write forces synchronous layout; batch all reads, then all writes.",
      "requestAnimationFrame runs before paint; transform and opacity can skip layout entirely.",
      "fetch rejects only on network failure or abort — check res.ok before parsing the body.",
      "Own an AbortController per effect; abort in cleanup; AbortError is expected, not failure.",
      "Cookies carry server-read secrets; localStorage prefs behind try/catch; IndexedDB for bulk.",
      "Observers report change: intersection, mutation, resize, performance — stop polling.",
      "Build nodes with createElement and textContent; raw markup strings are an XSS doorway.",
      "Fragments insert many nodes once; delegation needs one listener, not one per row.",
      "Workers move CPU off the main thread; chunked yields keep input alive meanwhile.",
      "LCP at most about 2.5s, INP about 200ms, CLS at most 0.1 — field p75 is the contract.",
      "Mark, measure, change one thing, re-measure: lab for regressions, field for truth.",
    ],
    recap: `Browser performance is budget accounting: every DOM write may force style, layout and paint stages, every geometry read after a write buys a synchronous layout, every uncancelled fetch and pinned listener spends frames and memory nobody sees. The winning habits are mechanical — batch reads before writes, check fetch status and own its cancellation, store by reader and lifetime, observe instead of polling, build nodes instead of pouring markup, exile heavy CPU to workers, and let LCP, INP and CLS arbitrate every claim. Pages that feel instant are usually pages whose authors stopped paying those rents accidentally.`,
    code: {
      title: "Status-checked fetch wrapper shape",
      language: "javascript",
      code: `async function getJson(fetchImpl, url, signal) {
  const res = await fetchImpl(url, { signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}`,
      explanation: `Fetch resolves on HTTP errors too; the wrapper turns a bad status into a throw before parsing.`,
    },
    diagram: {
      title: "One frame of the stage crew",
      caption: "Task, microtasks, style, layout, paint, composite — writes before reads charge extra layouts.",
      mermaid: `flowchart LR
  T[Task] --> M[Microtasks]
  M --> S[Style recalc]
  S --> L[Layout]
  L --> P[Paint]
  P --> C[Composite]`,
    },
  },
  "web-dev-javascript-and-typescript-modules-bundlers-and-build-tools": {
    intro: `Think of a module as a small shop with a glass counter. Inside the shop, staff move freely among shelves nobody outside can touch; at the counter, only the items wrapped and labelled as exports change hands. Trace the counter behaviour that surprises everyone once: a shop exports a counter variable starting at zero and a bump function; another file imports that counter, prints zero, calls bump, and prints again — now it reads one, because the import is a window onto the shop's living shelf, not a photocopy taken at import time.

That live-binding picture, plus the fact that all imports are resolved and linked before any shop opens for business, explains almost everything bundlers do. Because the import graph is static, a bundler can see which labelled items nobody ever asks for and leave them on the shelf (tree shaking), can split rarely visited shops into separate parcels fetched on demand (code splitting), and can stamp stable filenames on unchanged parcels so browsers cache them for months. This chapter covers the two module dialects you will meet — ES modules and CommonJS — the live-binding and hoisting rules, circular-import wounds and their cure, the side-effects promise that makes shaking safe, dynamic import chunking, source maps that translate minified crashes back to your lines, and the dual-package trap where one library secretly ships as two identities.`,
    prereq: `Recall Modern JavaScript before starting, particularly functions as values, object addresses and lexical scope. Carry forward one idea: a module is a file-sized scope whose exported names are links other files read, rather than copies made at import time. If name resolution feels uncertain, revisit Modern JavaScript; Modules Bundlers and Build Tools then builds linking, cycles and bundling on that scope picture, with Async JavaScript and the Event Loop needed only where dynamic import promises appear.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| ESM syntax | Static \`import { x } from "pkg"\` | Dynamic \`import()\` creates split chunks |
| CJS vs ESM | Know \`require()\` is dynamic; \`import\` is static | Tree-shaking requires static ESM |
| Source maps | Map minified prod stack traces back to TS | Upload maps privately, not public |`,
    foundations: `An ES module is a file with top-level import or export syntax: imports are hoisted and linked before the importing file executes, exported names are live bindings onto the exporter's variables, and modules are strict mode by default. CommonJS loads through require at runtime when the call executes, returns the mutable cached module.exports object, and evaluates each file once per process. The static, declarative shape of ESM is what makes bundling analysis possible: the bundler builds the whole dependency graph before emission, drops unreferenced exports when modules promise no import-time side effects, splits at dynamic import boundaries, and emits source maps mapping minified positions back to originals.

Side effects are import-time behaviour beyond bindings — registering styles, patching prototypes, touching the DOM — declared per package through the sideEffects field (false for none, a list for specific files, unset for conservative retention). Chunking separates entry code (changes every deploy), route and feature chunks (fetched on demand), shared chunks (common dependencies across routes), and vendor chunks (libraries whose bytes stay stable across deploys, enabling long-lived cache headers). Node honours the same dialects through the package type field and exports maps, and modern dev servers such as Vite serve native ESM in development while bundling for production, which is why 'works in dev, breaks in prod' usually means a dialect or side-effect assumption changed.`,
    concepts: [
      {
        title: "A module is a shop with a glass counter",
        body: `Every file with import or export syntax is an ES module with three properties worth picturing. Privacy: top-level declarations not exported are shop-internal shelves — unreachable from outside no matter how clever the importer. Contract: exports are the labelled items handed across the counter, by name, default, or star namespace.

Timing: the shop's top-level code runs once, when first linked and evaluated, and every later import receives the same finished shop rather than a fresh copy. Trace the counter shop from the introduction: export let count = 0 plus bump(); the importer reads count as 0, calls bump(), and reads 1 — not because the importer wrote anything, but because the imported name is a live alias to the exporter's variable. Reassigning the exporter's variable is visible everywhere; assigning to an imported name is forbidden, because windows are for looking, not for moving shelves.

Default exports are simply one specially labelled item; named exports scale better because tooling can check spelling and shake unused names. Module scope also means top-level names never collide across files — two shops may each keep a private helper called format — replacing the global-script era where every file shared one namespace and load order was destiny. If a file contains no import or export, browsers treat it as a classic script with global scope; mixed dialects in one file are the seed of the 'works here, breaks there' family.`,
      },
      {
        title: "Imports link first, code runs second",
        body: `The two-phase life of a module explains both its power and its classic wound. Phase one, linking: the engine loads the whole import graph, creates every binding, and resolves names — before any top-level statement in any of those files runs. Phase two, evaluation: files execute their top-level code in dependency order.

Trace a diamond: main imports left and right; both import shared. Linked first are all four shops' counters; evaluated is shared once, then left, then right, then main — shared's top-level code running exactly once per process is why module-level singletons work and why a module-level cache is shared by every importer. Import statements appearing after code in a file still execute during the link phase, which is the precise sense in which imports hoist: you may see an import written at the bottom, but its shop was stocked and counted before the first line ran.

Function declarations exported from a shop are initialised during linking, so they are callable even by cyclic partners during evaluation. Const and let exports sit in their temporal dead zone until their own evaluation line runs — a cyclic partner touching one early throws the dead-zone ReferenceError, the language pointing at the wound instead of silently handing out undefined. Dynamic import(expr) is the deliberate exception: a runtime promise that links and evaluates later, on demand, which is the foundation of code splitting.

\`\`\`widget
{"kind":"tsnarrowing","preset":"narrowing"}
\`\`\`

**Try it.** Combine static ESM imports with strict TypeScript types so bundlers like Vite/Rollup can statically analyze and tree-shake unused exports.`,
      },
      {
        title: "CommonJS trades static promises for runtime freedom",
        body: `CommonJS tells a different story with require: when the call executes, Node loads the file if uncached, runs it, and returns whatever object sits on module.exports at that moment. Trace the cache sharing verified in execution: module a exports an object with n = 0; one file requires it and sets n to 5; a second file requires it again and reads 5, and both references are strictly equal — one shop, one object, mutation visible. Reassigning module.exports = fn replaces the handed-out object, while adding module.exports.fn = fn decorates the existing one; the two styles produce different import shapes, which interop layers then paper over inconsistently.

Because require takes any runtime-computed string and runs code mid-file wherever called, no tool can know the full graph without executing your program — that is the fundamental reason tree shaking is an ESM superpower and a CommonJS hope. ESM interop runs both directions with conventions: importing a CommonJS file gives its module.exports as the default; requiring an ES module from CommonJS yields its namespace object. The package type field declares which dialect a package's files default to, and the exports map in package.json is the modern counter sign declaring entry points per condition.

New Node code should pick ESM deliberately and import CommonJS dependencies through their default export, rather than letting accidental .js dialect defaults choose for you.`,
      },
      {
        title: "Cycles link half-built shops",
        body: `A cycle means shop A imports shop B which imports shop A, so linking finishes for both before either evaluates. Trace the safe and unsafe versions. Safe: A exports a function declaration and B exports a function declaration, each calling the other's function only later, at runtime, after both evaluated — hoisted function bindings exist from link time, so the cycle is benign.

Unsafe: A exports a const arrow function whose body B's top-level code calls during B's own evaluation. B evaluating first asks A for that const while A's evaluation has not reached its declaration: the binding is in its dead zone and the read throws ReferenceError. The mirror failure with var exports yields undefined silently, converting a loud ordering bug into a mysterious later crash.

Cycles also smuggle state surprises: the partner may observe a shop before its initialisation assignments have run, reading half-built shelves as if they were final. The cure is architectural, not syntactic: extract the shared piece both shops need into a third shop neither cyclic partner owns, invert the dependency so one direction only calls at runtime, or route through an event or registry. Bundlers resolve cycles with the same semantics, so a cycle that 'works in the bundler' can still break under native Node ESM evaluation order.

When a dead-zone error names a module, draw the import arrows before touching code — the cycle is the bug, the error is merely its messenger.`,
      },
      {
        title: "Erasing unused code needs a promise of no side effects",
        body: `Tree shaking deletes exports nobody imports, but deletion is only safe if importing a module does nothing beyond providing its exports. A module whose top level registers fonts, patches a global, or injects styles performs side effects: erasing it because its exports look unused would silently change behaviour. The sideEffects field in package.json is the promise that governs this: false declares import-time emptiness so bundlers may drop whole unreferenced modules; a list such as only the stylesheet and polyfill files keeps exactly those and lets the rest shake; leaving it unset forces the conservative assumption that everything might matter, which is the usual reason a bundle weighs ten times its usage.

Trace the canonical bloat: importing an entire utility library by its bare package name pins every export when the package makes no promise; importing the tree-shakeable build or individual function paths shrinks the entry to what the code names. CSS-injecting packages are the honest exception — their side effect is the point — so they belong in the keep list explicitly rather than being shaken into invisible breakage. Audit loop: build with a bundle analyser, find the largest contributors, then ask of each whether it is imported whole, side-effectful by design, or duplicated across dialect builds.

Every '800KB for a form' postmortem ends at this concept plus one import statement at the top of some file.`,
      },
      {
        title: "Ship the route parcel only when visited",
        body: `Dynamic import(expr) returns a promise of the module namespace and marks a chunk boundary: the imported shop and its exclusive dependencies become a separate file the bundler emits, fetched only when that import actually executes. Framework lazy-loading is sugar over exactly this primitive — a React.lazy component, a lazy route, a router that awaits the feature chunk before rendering. Trace the payoff: an admin panel imported lazily costs zero bytes to visitors who never open the admin route; executed measurement stories report hundreds of kilobytes removed from the entry chunk by this one move.

Chunk economics follow from sharing rules: dependencies used by several chunks are hoisted into shared chunks so they download once and cache across routes; vendor chunks (libraries) keep stable content hashes across deploys while entry chunks change, letting browsers reuse months of library cache; a tiny runtime chunk carries the module-loading manifest. The trade-offs are latency and failure surfaces: a lazy chunk fetch on a slow network delays that feature, and a missing chunk (stale tab after a deploy) must degrade gracefully with a reload-or-retry boundary. Keep the entry chunk ruthlessly small — shell, router, first screen — and let everything else earn its download by being visited.

LCP is decided before lazy code matters; bundle strategy is how you keep it that way.`,
      },
      {
        title: "Source maps translate crashes back to your lines",
        body: `Minification renames variables, folds constants and rewrites structure into dense single lines — superb for bytes, useless for stack traces. A source map is the translation table shipped beside the bundle: segments of generated code map to original files, lines and columns, with names for variables and for TypeScript or JSX before transpilation. DevTools and error reporters consume the map to show your real code in breakpoints and your real line in a production stack.

The operating rule splits by audience: upload maps to your error-tracking pipeline so crashes are debuggable, but do not serve them to end users, because a public map is a guided tour of your source. Missing maps turn every production incident into archaeology over one-letter identifiers, which is why 'ship maps to the reporter, not the browser' is a release-checklist item rather than trivia. The same analyser tooling that reads maps (source-map-explorer and friends) doubles as the bundle audit: it renders exactly which modules compose each chunk and how large each contributor is.

Workers get their own bundles and maps through the same machinery, built from a URL-relative worker entry so bundlers emit them as separate chunks with imports resolved. Minifiers respect exported names and reserved words under contracts bundlers enforce; the contract you keep is maps plus analysis, without which optimisation is guesswork wearing a lab coat.`,
      },
      {
        title: "One library, two copies: the dual-package hazard",
        body: `If a library ships both an ES module build and a CommonJS build, and your application imports the ESM copy in one place while a dependency requires the CJS copy in another, the process now hosts two independent shops under one name. Trace the failure: each copy owns its module-level state and its own class identities, so an object created by copy A fails instanceof against copy B's class, a singleton configured in A is unconfigured in B, and a cache in A never sees entries written through B. Nothing throws at import time; the bugs surface as identity checks failing and configuration mysteriously half-applied, which is why this hazard earned its reputation as a senior-engineer rite of passage.

The exports map in the library's package.json is the intended counter sign: conditions for import and require pointing at the appropriate builds so each consumer dialect gets its natural artefact — correct per consumer, catastrophic when one process mixes dialects. Fixes align on one identity: bundle everything to one dialect at your application boundary, force the dependency to a single build through your bundler's resolution aliases, or persuade the library to ship a single ESM build. The diagnostic question whenever instanceof or singleton state misbehaves across a boundary is not 'which version' but 'how many copies are alive in this process' — print the module identity before suspecting the logic.

> **Common traps.** Creating giant barrel files (\`index.ts\` re-exporting 200 modules) without \`"sideEffects": false\` can defeat tree-shaking and pull megabytes of unused code into your initial bundle.

**Quick self-check.** Why can a bundler tree-shake ES modules (\`import\`/\`export\`) reliably, whereas CommonJS (\`require\`) resists dead-code elimination?`,
      },
    ],
    worked: [
      {
        title: "Live bindings across two real files",
        body: `counter.mjs: export let count = 0; export function bump() { count = count + 1; } main.mjs: import { count, bump } from './counter.mjs'; console.log('before', count); bump(); console.log('after', count); const m = await import('./counter.mjs'); console.log('namespace', m.count); Executed with node the output is before 0, after 1, namespace 1. Trace the mechanics: the import of count in main is not a variable holding a copied zero; it is a read-only window onto the counter module's binding, so bump()'s reassignment is visible on the next read. The namespace object from dynamic import exposes the same live values as properties.

Assigning count = 5 in main would be a TypeError, protecting the exporter's ownership of its shelf. Contrast CommonJS, where const { count } = require(...) snapshots the primitive at require time and later increments stay invisible without getter tricks. Choose live bindings deliberately for shared counters, feature flags and registries; choose snapshot values when a consumer genuinely needs a frozen picture.

The two-file experiment takes a minute to run and permanently replaces the vague phrase 'imports are references' with a traced mechanism.`,
      },
      {
        title: "CommonJS cache shares one mutable object",
        body: `a.cjs: module.exports = { n: 0 }; use.cjs: const a = require('./a.cjs'); a.n = 5; const b = require('./a.cjs'); console.log(b.n, a === b); Executed output: 5 and true. Trace: the first require evaluates a.cjs once, caches its exports object, and returns it; every subsequent require returns the identical object without re-running the file. Mutating a property is therefore process-wide visible — the mechanism behind both singleton services and spooky cross-request state leaks in servers.

Replacing the whole export differs: if a.cjs later runs module.exports = { n: 99 }, files that already required it keep the old object, while new requires get the replacement — assignment to module.exports repoints the cache entry's handed-out value at that moment only. ESM live bindings avoid the snapshot half of this story but share the once-only evaluation and module-level state half, which is why server code treats top-level mutable state as shared-across-requests by default. Practical exam answer: require returns the same object every time within a process; import returns live bindings onto one evaluated module.

Both sentences fit in a code review comment, and both prevent a class of 'but I set it right there' mysteries.`,
      },
      {
        title: "Break a cycle by extracting the shared shop",
        body: `Broken shape described: orders.mjs exports const ROUTES = [...] computed at top level by calling pricing.mjs helpers; pricing.mjs imports ROUTES to validate at its own top level. Whichever evaluates first reads the other's const inside its dead zone and throws, or reads a half-built value and caches a wrong answer forever. Diagnosis: draw the arrows — orders to pricing, pricing to orders — and mark which top-level lines touch the partner during evaluation.

Cure: create routing.mjs holding ROUTES with no imports at all; both orders and pricing import routing; the cycle becomes a diamond with a leaf at the bottom, evaluation order becomes total and boring, and the dead-zone error evaporates. Where extraction is impossible, invert: pricing exposes a register(routes) function called by orders after evaluation, turning a top-level read into a runtime call — the safe pattern from the concept trace. Verification: run the entry under node directly, not only through a bundler, because native ESM evaluation order is the stricter contract.

Cycles are not forbidden by the language; they are deferred until every cross-call happens after evaluation. The refactor rule is therefore mechanical: move shared constants down, move cross-calls late, and let the graph become a DAG wherever honesty permits.`,
      },
      {
        title: "Audit a 1.4MB bundle down to size",
        body: `Command shape: npx source-map-explorer over the built assets renders each chunk as a treemap of contributing modules. Marquee result pattern from real audits: a utility library at 38 percent, a date library at 22 percent, polyfill bulk at 11 percent — for a form that uses a handful of functions. Fixes in order of honesty: import the tree-shakeable ESM build or per-function paths instead of the whole library; replace the date library with Intl formatting and small hand-rolled helpers where only formatting was needed; scope polyfills to the browserslist you actually support instead of importing everything.

Add the package-level promise where the library honestly makes none: its own sideEffects false means your named imports are the only bytes shipped. Then enforce: a bundle-size check in CI fails when the entry chunk grows past an agreed budget, turning this audit from a yearly archaeology event into a per-PR gate. Expected outcome pattern: entry drops by roughly two-thirds, because most of the weight was never named by any import in your code.

The transferable skill is the loop — measure with the map, replace whole-library habits, declare side-effect honesty, gate in CI — applicable to every bundler and every framework you will ever inherit.`,
      },
      {
        title: "Defer the admin panel with dynamic import",
        body: `Shape: const AdminPanel = lazy(() => import('./admin/AdminPanel')); in React, or plain const admin = await import('./admin/AdminPanel.js') before mounting an admin view outside a framework. The bundler sees the static string in the dynamic import, emits AdminPanel and its exclusive dependencies as a separate chunk, and the entry chunk shrinks by exactly that subtree — reported drops of a few hundred kilobytes are routine for editor or reporting features. Trace the visitor experience: a public visitor never triggers the import, never downloads the chunk, and never pays its parse cost; an admin visitor pays one fetch at the boundary, ideally behind the route transition or a suspense fallback the design already anticipates.

Failure handling is part of the pattern: a stale tab referencing a torn-down chunk URL gets a network error at import time, so wrap the lazy boundary with a retry-or-reload fallback rather than a blank screen. Preload on intent signals (hover, focus, idle time) when the feature is likely next, keeping the zero-cost default for everyone else. Verification is one network-tab glance away: reload, confirm AdminPanel chunk absent; navigate to the admin route, watch it arrive exactly once and cache thereafter.

Code splitting is the highest-return bundle move precisely because it aligns cost with demonstrated interest.`,
      },
      {
        title: "Side effect or not: reading one package.json line",
        body: `Scenario: adding one stylesheet import from a charting package doubles the entry bundle, because the stylesheet and its component registrations are import-time side effects the bundler cannot prove unused. Options ranked: first, import the narrow theme file actually used instead of the package's all-in-one stylesheet; second, keep the needed file explicitly by listing it in your own handling or the package's keep-list rather than deleting the import and wondering where the styles went; third, when the package publishes honest metadata, rely on its declaration — a package whose modules truly have no import-time effects declares sideEffects false, and your named imports then shake aggressively, while a package injecting styles declares the list form. The counter-trap: setting sideEffects false on a package that secretly registers something at import time makes the bundler erase real behaviour — the same class of invisible breakage as lint rules that delete code.

So the verification step is behavioural, not just arithmetic: after any shaking change, run the app's critical paths (charts render, fonts load, polyfilled APIs exist where targeted) rather than only admiring the smaller number. Bundle work is a semantics-preserving optimisation or it is a bug with good metrics; the sideEffects field is where the promise lives, and promises deserve a test.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why can bundlers tree-shake ESM but not CommonJS?",
        answer: `ESM imports and exports are static declarations resolved at link time before any code runs: the graph, names and files are fixed by syntax, so a bundler can prove an export unreferenced and prove (with the sideEffects promise) that removing it changes nothing. CommonJS require takes a runtime value from any expression and executes at the call site, returning a mutable cached object; the graph exists only by running the program, and any property might be read dynamically. Hence shaken ESM and retained-everything CJS are the same bundler being honest about two different contracts.

Practical consequence: libraries shipping ESM builds shake; requiring their CJS builds, or importing whole barrels without sideEffects metadata, retains the world. The fix is dialect and import-shape hygiene, not a cleverer bundler flag.`,
      },
      {
        question: "Practice: What does the sideEffects field promise, and what breaks when it lies?",
        answer: `false promises that importing the module has no effects beyond providing its bindings, licensing the bundler to drop entire unreferenced modules; a list form promises effects only in the named files; unset promises nothing, forcing conservative retention of everything. When false lies — a module that registers styles, patches globals or installs handlers at import — the bundler erases real behaviour and the failure is invisible absence: missing styles, dead registrations, features silently gone while the bundle size looks heroic. When a package is honest, the field is the difference between shipping a library and shipping the three functions you named. Verify any change behaviourally on critical paths, because the optimiser trusts the promise absolutely and the runtime collects on lies.`,
      },
      {
        question: "Practice: An imported count changes after bump() in the exporter. What mechanism, and how is CommonJS different?",
        answer: `Live bindings: the importer's name is an alias to the exporter's variable, created at link time, so reads always see the current value — executed output 0 then 1 across files proves it. The importer cannot assign through the alias; ownership stays with the exporter. CommonJS require returns the exports object at call time: object identity is shared (mutations to properties are visible everywhere, one cached object), but destructured primitives snapshot at require time and never update.

So for counters and flags, ESM gives live read-only windows and CJS gives a shared mutable object — both once-only evaluation, different visibility rules. Namespace import in ESM exposes the same live values as object properties.`,
      },
      {
        question: "Practice: A cycle throws a temporal-dead-zone ReferenceError. Diagnose and cure in three steps.",
        answer: `Diagnosis: the cycle linked both modules before either evaluated; one module's top-level code read the other's const or let export before its evaluation line initialised it. Steps: draw the import arrows and find which top-level lines touch the partner during evaluation; extract the shared constants or helpers into a third leaf module both sides import, converting the cycle into a diamond; if extraction is impossible, invert so the cross-call happens at runtime through a registration function called after evaluation. Function declarations are safe in cycles because they initialise at link time; consts are not. Verify under native node ESM, not only through a bundler, since evaluation order is the stricter contract and bundlers may mask the wound you are trying to heal.`,
      },
      {
        question: "Practice: instanceof fails across two copies of one library in the same app. Root cause and fixes?",
        answer: `Root cause is the dual-package hazard: the ESM and CJS builds loaded as separate module instances, each with its own class identities and module-level state, so objects from copy A are not instances of copy B and singletons/config split-brain. Fixes, in preference order: align the whole application boundary on one dialect build; alias the library to a single build in bundler resolution; or adopt the library's exports-map conditions consistently so the process only ever loads one condition. Diagnose by printing module identity or the class reference from both sides before touching logic — the bug is multiplicity, not behaviour. The same hazard explains why 'works when imported directly, breaks through a dependency' reports cluster around dual-build packages.`,
      },
      {
        question: "Practice: Entry chunk is 900KB while the landing route looks trivial. Give the audit sequence.",
        answer: `Measure first: run source-map-explorer (or your bundler's analyser) over the built entry and rank contributors. Then classify each large contributor: whole-library imports to replace with ESM builds or per-function paths; side-effectful stylesheets and polyfills to narrow to actual targets; duplicated dialect copies to unify; feature code reachable from entry to move behind dynamic import route boundaries. Add CI bundle budgets so growth fails the build instead of accumulating.

Verify behaviour after shaking, not only bytes: erased modules with real side effects fail silently. Expected pattern in real audits: a handful of import lines account for most of the mass, because the entry pays for every library habit in every file rather than for the landing screen itself.`,
      },
    ],
    cheat: [
      "ESM linking happens before evaluation; imports are hoisted whatever their position.",
      "Named ESM imports are live read-only bindings onto the exporter's variables.",
      "CommonJS require returns one cached mutable exports object per process.",
      "Function declarations initialise at link time; const and let wait for evaluation (dead zone).",
      "Cycles are safe only when cross-calls happen after evaluation; extract shared leaves.",
      "sideEffects false licenses erasing modules; a list keeps named files; unset keeps all.",
      "Whole-library bare imports defeat shaking; name functions or use the ESM build.",
      "Dynamic import splits chunks; lazy routes ship only when visited.",
      "Vendor chunks stay cache-stable; entry chunks change every deploy.",
      "Source maps go to error reporters, never to end users; analysers double as audits.",
      "Dual ESM and CJS builds mean two identities: instanceof and singletons split.",
      "package type and exports map declare the dialect counter sign — read them first.",
    ],
    recap: `Modules are a static contract the runtime trusts before it trusts your code: linkage before execution, live bindings instead of snapshots, privacy by default, and a dependency graph knowable without running anything. Bundlers cash that contract in for tree shaking, chunk splitting, stable vendor caching and source-mapped errors — and charge rent in the same currency when side-effect promises lie or cycles read half-built shops. Read the imports first, the graph second, and the bundle third, and the build artefacts stop being surprising in either direction.`,
    code: {
      title: "Dynamic import makes a chunk boundary",
      language: "javascript",
      code: `const admin = await import('./admin/AdminPanel.js');
console.log(Object.keys(admin)); // fetched only when this line runs`,
      explanation: `The bundler emits this subtree separately; visitors who never reach it never download it.`,
    },
    diagram: {
      title: "Chunks after route splitting",
      caption: "Entry stays lean; routes fetch their own parcels; shared code caches once.",
      mermaid: `flowchart LR
  E[Entry shell] --> A[Public route]
  E --> B[Admin chunk lazy]
  A --> S[Shared vendor chunk]
  B --> S`,
    },
  },
  "web-dev-javascript-and-typescript-typescript-deep-dive": {
    intro: `Imagine JavaScript as a workshop where every tool can secretly be a hammer, a saw or a banana until the moment you swing it. TypeScript stations an inspector at the door of the workshop: before anything runs, she checks that every tool you pick up matches the label you claimed, and she refuses to build the project when a label lies. Trace the smallest version: declare that a task's priority is only low, medium or high, then try to build one with priority 'urgent' — your own code refuses to compile, and the banana never reaches the swing.

Now the crucial boundary: a browser on the other side of the network never met the inspector. It can still send JSON claiming a numeric title and a 'super-admin' priority, because HTTP bytes do not pass through your compiler. So the professional mental model is two checkpoints, not one: types make trusted code honest with each other, and runtime validators interrogate untrusted data at the door.

This chapter teaches the whole inspection system in working order — inference and widening, narrowing wide types down step by step, generics that carry caller information through reusable code, utility types that reshape trusted shapes, the any, unknown and never triangle, branded types that stop ids and money from being swapped, and the strict compiler settings that make the inspector worth having. Every pattern is exercised with code that runs under tsx, because a type trick you cannot execute is a rumour.`,
    prereq: `Recall Modern JavaScript and Modules Bundlers and Build Tools before starting. Carry forward one idea: JavaScript values already have shapes at run time, while TypeScript describes expected shapes before run time and erases those descriptions when emitting JavaScript. If exports, imports or module scope are shaky, revisit Modules Bundlers and Build Tools; if runtime values and prototypes are shaky, revisit Modern JavaScript. TypeScript Deep Dive assumes both pictures and adds static checking over them.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Structural typing | Types match by shape, not class name | Two interfaces with same fields are compatible |
| Strict mode | Enable \`"strict": true\` in \`tsconfig.json\` | Catches null/undefined bugs at compile time |
| Runtime erasure | TS types vanish at runtime! | Validate external JSON with Zod |`,
    foundations: `TypeScript is a structural, erasable layer over JavaScript: annotations, interfaces and type assertions vanish at compile time, leaving plain JavaScript, while the compiler checks the program against the types you and inference provide. Inference runs everywhere — const declarations keep literal types, let widens them, function returns follow bodies, generic arguments flow from call sites. Narrowing refines unions along control-flow paths using typeof, instanceof, the in operator, equality checks on literal tags, and user-defined type predicates; discriminated unions model state so impossible combinations are unrepresentable and exhaustive switches end in a never check that fails compilation when a case is missing.

Generics parameterise over types with constraints, defaults and inference from multiple positions. Utility types — Partial, Required, Pick, Omit, Record, ReturnType, Parameters, Awaited — plus mapped and conditional types manufacture new shapes from old ones without hand-duplication. The honesty vocabulary: any opts out of checking entirely, unknown is the safe top type requiring narrowing before use, and never is the bottom type of impossible values and non-returning functions.

Declaration files and module augmentation extend checking to JavaScript libraries and third-party interfaces. Strict mode bundles the safeguards that matter — strictNullChecks, noImplicitAny, strictFunctionTypes, strictPropertyInitialization, useUnknownInCatchVariables — and a runtime validator such as a hand-written guard or a schema library converts untrusted bytes into trusted, typed values at boundaries, because types alone prove nothing about data that arrives over the wire.`,
    concepts: [
      {
        title: "Types are erased; validation is not",
        body: `Follow one value through a backend door and watch where trust is actually earned. Network bytes arrive. The framework parses JSON into ordinary JavaScript values — still completely untrusted, whatever an interface somewhere claims. A runtime validator then inspects the real value: is title a string, is priority one of the three allowed literals, are unknown fields stripped?

Only the validator's output may be mapped into a domain command with server-owned fields such as tenant and timestamps added from trusted context. The repository maps that command to storage shape, and a response mapper selects fields the client may see. TypeScript watches every step after the door: your validator's return type, the domain command, the repository contract — but the compiler never saw the bytes, so types cannot validate them.

The failure mode this prevents is the classic: a handler typed as accepting a CreateTask body, trusting req.body because the annotation looks reassuring, and storing a numeric title sent by a curl command. The teaching rule is one sentence: types help trusted code communicate; runtime schemas check untrusted data; use both and confuse neither. Every JSON.parse, fetch response, localStorage read and websocket frame starts life as unknown and earns a narrower type by passing checks you wrote and can test.`,
      },
      {
        title: "Inference you can steer: widening, literals, satisfies",
        body: `TypeScript infers aggressively, and two defaults shape almost every beginner surprise. First, const keeps literal types: const mode = 'fast' has type 'fast', while let mode = 'fast' widens to string because the variable may be reassigned. Second, object literals widen their fields unless anchored: a config written inline infers its fields as number and string, losing the exact literals a discriminated union or a save function's parameter list may need.

Three steering tools fix the three situations. Declare the narrow type explicitly when a contract exists. Constrain with let and union annotations when mutation is intended. Use as const to freeze a structure into literal, readonly form — arrays become readonly tuples, fields keep their exact strings — ideal for configuration tables and route definitions.

The fourth tool, satisfies, checks a value against a type without widening its inferred type: const cfg = { retries: 3, mode: 'fast' } satisfies Config keeps mode exactly 'fast' for later code while still proving the object matches Config; plain annotation const cfg: Config = {...} widens mode to the union member type. Inference also flows through returns and generic call sites: a function returning a.body yields body's narrowed type, and generic arguments instantiate from what callers pass. When an error says 'string is not assignable to literal', the fix order is almost always declare narrow, const the binding, assert or satisfy — in that sequence, at the definition site, not at the error site.

\`\`\`widget
{"kind":"tsnarrowing","preset":"narrowing"}
\`\`\`

**Try it.** Click \`ok\`, \`err\`, and \`loading\` to watch TypeScript narrow the discriminated union and catch missing cases via \`never\` exhaustiveness.`,
      },
      {
        title: "Narrowing: shrinking a wide type step by step",
        body: `A union type is a promise that a value is one of several shapes; narrowing is earning the specific shape by asking questions control flow can answer. typeof separates primitives: after checking typeof x === 'string', x is string in the true branch. Equality on literal tags does the same for objects: with a discriminated union whose members share a kind field, checking x.kind === 'circle' refines x to the circle member, fields and all. The in operator narrows on property presence between object shapes. instanceof narrows class instances.

Truthiness checks strip null and undefined. User-defined predicates — a function declared to return x is Fish — let your own guards teach the compiler, and assertion signatures let a guard throw instead of returning false. The crown pattern is the exhaustive switch: handle every kind in cases, then in default assign the remaining value to a variable of type never.

If a new member is added to the union and a case forgotten, that assignment stops compiling, because the leftover is the new member, not never. This converts a class of runtime 'unhandled state' bugs into compile errors at the exact switch that missed the case. Narrowing is also your boundary protocol: unknown input passes typeof and property checks until it has earned a precise type, function by function, field by field — the compiler tracks your evidence, so evidence gathered in one branch does not leak into another where it does not hold.`,
      },
      {
        title: "Generics carry the caller's facts through shared code",
        body: `A generic is a reusable definition leaving one fact to be supplied by each caller. Trace identity: function identity(value) with a type parameter T returns T — called with a string it returns string, with a number, number; the parameter is inferred from the argument, so call sites rarely write it. Constraints bound the fact: T extends an object with an id field lets the body safely read .id while still preserving the caller's exact subtype.

Multiple type parameters with shared positions force consistency: a function taking two values of the same T rejects a mixed call at compile time. Defaults — T defaults to unknown — give library entry points a safe resting type when callers do not care. Real shapes recur everywhere once seen: Promise of T is built in, Map and Set and Record are generic in key and value, arrays of T, state hooks whose initial value determines the stored type, response helpers that preserve payload types end to end.

The typed groupBy in the worked examples is the pattern in miniature: generic over element and key, constrained key to PropertyKey, returning a Record keyed by the caller's literal key type — callers receive fully precise groups with no casts. Write generics when information must flow from caller to result; avoid them when a plain concrete type says the same thing with less machinery. Every unnecessary generic is a riddle posed to the next reader.`,
      },
      {
        title: "Utility types reshape trusted shapes",
        body: `Utility types are small machines that manufacture new types from old ones, exercised here on a User shape with id, role and name. Partial makes every field optional — the patch shape for updates where absent means unchanged. Required does the inverse for finalised records.

Pick selects fields — a public profile is Pick of User by name — and Omit removes fields, such as stripping internal flags before responding. Record builds dictionaries keyed by unions: Record of role to quota number is a complete lookup table whose missing keys are compile errors. ReturnType extracts a function's return type, Parameters its argument tuple — the emitter pattern uses Parameters so emit arguments must match handler signatures exactly.

Awaited unwraps a Promise type to its value. These compose with generics: a pickKeys helper generic over the object and its keys returns exactly the picked shape, verified by execution. The discipline mirrors the boundary lesson: utility types reshape shapes inside the trusted region, after validation has earned them; they cannot launder untrusted input into safety because the resulting type is still just erased annotation.

Reach for utilities when a new shape is genuinely the old shape transformed — patches, projections, event payloads — and write the interface by hand when the shape has its own lifecycle and invariants. Premature cleverness with mapped types over plain interfaces is abstraction debt; utility types earn their keep when the transformation is the meaning.`,
      },
      {
        title: "Any lies, unknown asks, never ends",
        body: `Three special types form the honesty scale of the language. any surrenders: every operation is allowed, every assignment accepted, and checking quietly switches off for anything touching it — a single any from a parse library can silence errors across a file. unknown is the audited top type: everything is assignable to unknown, and nothing is usable until narrowing proves a specific shape; JSON.parse annotated to return unknown forces exactly the readId discipline in the worked examples. never is the bottom type: no value inhabits it, function return positions declare 'never returns' for throwers and infinite loops, and exhaustive branches prove unreachability by assigning leftovers to never. The triangle's practical rules follow. Public boundaries — parsers, fetch wrappers, storage readers, catch variables under strict settings — produce unknown or validated domain types, never any.

Internal code treats any as a defect with a ticket attached: quarantine it behind a cast at the boundary with a comment naming the missing library types, and prefer a narrow local interface describing exactly the fields consumed over a bare any. Catch clauses under strict mode yield unknown, forcing an instanceof Error neighbourhood before reading message. never appears at the ends of switches and the ends of throwing helpers, turning 'we believe this is unreachable' into a compiler-checked fact. When a type error offers any as the easy escape, the professional reflex is to ask what evidence the compiler lacks and supply the guard — the error is a question, and unknown is how you answer it honestly.`,
      },
      {
        title: "Branded types stop ids and money swapping places",
        body: `Structural typing has a famous blind spot: two strings with different meanings share a type. A UserId and a TaskId are both strings, so passing one where the other belongs compiles happily — until the wrong entity is fetched, billed or deleted. Branding fixes identity by intersection: type UserId = string and a readonly brand field, a shape no plain string satisfies accidentally.

The only sanctioned mint is a constructor function that validates format — lowercase alphanumerics and hyphens here — and returns the branded type, verified by execution: asUserId('user-1') yields the id, asUserId('User 1!') yields null. Money earns the same treatment with units: a Cents brand prevents dollars-meets-cents arithmetic, and a Milliseconds brand keeps durations distinct from timestamps. Branding is nominal typing smuggled into a structural system at exactly the joints where confusion is expensive: identifiers crossing service boundaries, units crossing arithmetic, tenant ids crossing authorization checks.

The costs are ceremony at construction sites and brand parameters in generic plumbing; pay them where a swap is a security or billing incident, and skip them for ordinary local strings. The general principle generalises past brands: make illegal states unrepresentable at compile time wherever the domain offers a distinction, and let the type system carry invariants the runtime would otherwise check repeatedly and forgetfully.`,
      },
      {
        title: "Mapped and conditional types build new shapes",
        body: `Sometimes the transformation from old shape to new shape is itself the reusable asset. Mapped types iterate over the keys of a type and rebuild each property: a Nullable mapper turning every field into field-or-null is the worked example, written as an object type over keyof T with each property widened. The same machinery powers the built-in utilities — Partial, Required and Readonly are mapped types wearing names.

Modifiers in mapped types add or remove optionality and readonly-ness homomorphically, following the source shape's structure. Conditional types choose between shapes by testing one type against another: IsString testing T extends string yields 'yes' or 'no' — a toy here, but the same conditional is the engine under extraction helpers that peel return types, awaited values and union members apart. The infer keyword names the matched piece inside a conditional, which is how ReturnType-style machinery pulls a function's result out of a function type.

Used with restraint, these mechanisms let libraries ship precise contracts — event maps whose emit arguments track handler signatures, schema builders whose output mirrors input declarations. Used without restraint, they produce types no teammate can read at 2 a.m. The senior heuristic: prefer named utilities and plain interfaces first; reach for mapped and conditional constructions when the transformation genuinely recurs across many shapes, and name the result so call sites read as intent rather than puzzle.`,
      },
      {
        title: "Declaration files and strict settings extend the inspector",
        body: `JavaScript libraries arrive without the inspector's labels, so declaration files supply them: .d.ts files declare modules, functions and global interfaces, letting the compiler check calls into untyped code as if it were typed. Module augmentation patches third-party types from your side — declaring an additional property on a framework's request interface is the standard cure for middleware that cannot see the user your auth layer attached. Triple-slash references, path aliases, and emit-declaration settings for published libraries complete the toolchain.

Strict mode is the settings bundle that decides whether any of this matters: strictNullChecks makes null and undefined distinct citizens instead of silent defaults, noImplicitAny turns untyped parameters into errors at their definition, strictFunctionTypes closes parameter-variance holes in callbacks, strictPropertyInitialization demands class fields be born initialised, and useUnknownInCatchVariables forces catch values through narrowing. Without strict, TypeScript mostly documents intentions the compiler never enforces; with it, the examples in this chapter — exhaustive switches, unknown parsing, branded mints — type-check as claimed. Two diagnostics keep the inspector honest over time: a lint rule against any and non-null assertion sprawl, and treating @ts-expect-error with a written reason as acceptable while @ts-ignore without one hides anything silently.

The inspector is only as strict as the settings you refused to relax when the first wave of errors arrived — and that first wave is precisely the bugs the settings exist to catch.

> **Common traps.** Using \`as MyType\` type assertions on \`await res.json()\`. TypeScript erases types at runtime — an \`as\` cast silences the compiler without checking a single byte of incoming API data.

**Quick self-check.** What is the difference between \`unknown\` and \`any\`, and why is \`unknown\` always safer for parsed JSON?`,
      },
    ],
    worked: [
      {
        title: "groupBy with two inferred generics",
        body: `Code: function groupBy(xs, key) with element parameter T and key parameter K constrained to PropertyKey returns a Record from K to arrays of T; body builds an empty record, loops items, pushes into out[k] creating the array on first sight. Call at runtime under tsx with users Ada (admin), Bo and Cy (user): grouped.admin has length 1, grouped.user has length 2 — executed and asserted. The type story is the payload: u => u.role infers K as the literal union 'admin' or 'user', so the result is Record keyed by those literals, and grouped.admin is known at compile time with no cast anywhere.

Contrast the untyped version returning a plain object where every access is any and typos like grouped.admim compile silently. The pattern generalises to every 'collect by field' utility and to library code generally: inference carries caller facts in, constraints keep the body honest, the return type preserves the facts out. When a reviewer asks why the function is generic instead of taking the specific User type, the answer is reuse without loss — the same five lines serve tasks by status, orders by customer, logs by level, each fully typed at its own call site.`,
      },
      {
        title: "Exhaustive reducer: the never default",
        body: `Code: type Action is a discriminated union — kind 'inc', kind 'dec' with a by number, kind 'reset'; function reducer(state, action) switches on action.kind: inc returns state plus 1, dec subtracts by, reset returns 0, and default assigns action to const exhausted: never then throws with its string form. Executed under tsx: reducer(5, inc) is 6, reducer(5, dec by 2) is 3, reducer(5, reset) is 0. The compile-time payload: add a fourth member kind 'set' to the union without a case, and the default assignment fails — 'set' variant is not assignable to never — pointing at the exact switch that owes a case.

No runtime test suite finds a missing case half as reliably, because tests only cover cases someone remembered to write. This is the shape behind typed stores, form state machines, websocket message handlers and protocol parsers: one tag field, refined branches, never at the bottom. Senior codebases treat a non-exhaustive switch without the never check as a review defect for the same reason a missing catch is one.

The two extra lines cost nothing at runtime — the throw is unreachable by construction — and buy a permanent tripwire between the type declaration and every consumer that switches over it.`,
      },
      {
        title: "Utility types doing runtime-visible work",
        body: `Shapes: interface User with id number, role union, name string; type OnlyName = Pick of User by 'name'; helper pickKeys generic over object and keys returns Pick of the object by those keys, implemented by copying named fields into a fresh record. Executed under tsx: pickKeys(users[0], ['name']) deep-equals { name: 'Ada' }, matching the OnlyName value — the type and the runtime behaviour agree because the helper's signature forces them to. Partial earns its place in toPatch(u, patch): return { ...u, ...patch } accepts a patch with only name changed, verified by its result's name.

Record earns its place in quota tables keyed by the role union, where a missing role is a compile error rather than a runtime undefined. ReturnType and Parameters do the same steering for function-shaped contracts — the emitter pattern from earlier drafts of this chapter: emit(key, ...args) with args: Parameters of the handler type means wrong-shaped emits fail compilation. The lesson is division of labour: utilities reshape trusted shapes mechanically, runtime helpers implement the reshaping with signatures that keep types impossible to drift from behaviour.

When a utility and its runtime twin disagree, the type error is the cheaper of the two bugs to have.`,
      },
      {
        title: "Parse to unknown, narrow to trusted",
        body: `Code: function readId(data: unknown): string or undefined — first guard typeof data is not object or data is null, return undefined; cast to a record of unknown values (the one sanctioned cast, local and named); return rec.id when typeof rec.id is string, else undefined. Executed assertions: readId({ id: 'u1' }) is 'u1'; readId({ id: 7 }) is undefined; readId(null) and readId('str') are undefined. Trace the trust journey: JSON.parse delivers unknown because bytes owe you nothing; the guard earns object-ness; the record cast names the assumption temporarily; the typeof check on the field earns string-ness — only then does a typed id exist for downstream code.

Replace the field checks with a schema validator returning a Result and the same journey gains complete error reporting, but the shape of the discipline is identical: unknown at the door, evidence at every step, precise type only at the end. The anti-pattern being cured is parseJSON returning any, which then flows silently into handlers that believe whatever the annotation says. Every boundary in a typed codebase — HTTP bodies, storage reads, websocket frames, environment variables — deserves this exact ceremony, sized to what the consumer actually needs.`,
      },
      {
        title: "Mint branded ids; refuse plain strings",
        body: `Code: type UserId = string intersected with a readonly brand field; function asUserId(s: string): UserId or null tests /^[a-z0-9-]+$/ and casts on success, returns null on failure. Executed under tsx: asUserId('user-1') returns 'user-1', asUserId('User 1!') returns null. Downstream, a function demanding UserId cannot be handed a TaskId or a raw request string — the compiler rejects both before runtime, converting a class of wrong-entity bugs (fetching, billing, deleting by the wrong tenant's id) into build errors at the call sites that confuse them.

The cast inside asUserId is the single controlled mint: auditability is the point, one function owns the brand, and its regex is the format law. The same pattern brands money as Cents, durations as Milliseconds, and tenant ids where cross-tenant confusion is a security incident rather than a typo. Runtime validation still happens at ingress — the brand proves your code passed the mint, not that the wire told the truth — so parsers mint brands after checking, never before.

Where both ids are minted and checked in one place, the type system thereafter carries the invariant for free at every call site, which is the cheapest security review a codebase can buy.`,
      },
      {
        title: "Result values instead of thrown surprises",
        body: `Code: type Result of T and E is the union { ok: true, value: T } or { ok: false, error: E }; mapResult(r, f) returns r.ok ? { ok: true, value: f(r.value) } : r. Executed under tsx: a Result holding 21 mapped by doubling deep-equals { ok: true, value: 42 }, and the error branch passes through untouched by construction. Trace why this shape beats scattered try/catch for domain failures: every consumer must face the ok field — the compiler narrows the union on the check — so forgetting an error path becomes a type error rather than a production incident discovered by a user.

Combinators compose: map over success, chain steps that may each fail returning the first error, and convert to thrown exceptions only at the outermost boundary where the framework demands them. This is the typed cousin of the functional chapter's Result pipeline and the backend module's error boundaries: expected failures are values with types, unexpected failures remain exceptions. The discriminated ok tag does the same work as kind tags elsewhere — narrowing by literal — so the pattern vocabulary stays small while covering state machines, parsers, validators and service results.

One caution keeps the shape honest: E should carry structured meaning (codes, field errors) rather than raw Error blobs when clients consume it, because a type that erases failure detail to a string has merely relocated the information loss.`,
      },
    ],
    exam: [
      {
        question: "Practice: A browser sends title 42 and priority 'super-admin' to a typed endpoint. What does TypeScript do?",
        answer: `Nothing at runtime — and that is the correct, crucial answer. Types are erased before execution, and the request never passed through your compiler: bytes were parsed into untrusted JavaScript values by the framework. TypeScript protects your own code from constructing such a value; it cannot stop a curl command.

The endpoint must validate at runtime — a schema or hand guard checks that title is a string and priority is one of the allowed literals, producing structured errors otherwise — and only the validated output becomes the typed domain command. Parse-then-trust is the protocol: unknown at the door, evidence by guard, precise type afterwards, server-owned fields added from trusted context rather than echoed from the body. Annotating req.body with your interface and trusting it is the canonical boundary bug this chapter exists to retire.`,
      },
      {
        question: "Practice: Distinguish any, unknown, and never with one legitimate use each.",
        answer: `any opts out of checking: legitimate only quarantined at a boundary lacking library types, behind a local cast with a comment, never as a public return. unknown is the safe top type: everything assigns to it, nothing is usable until narrowing — the honest return of JSON.parse wrappers and catch variables, forcing guards like readId before use. never is the bottom type: no inhabitant exists; legitimate in non-returning functions (throw, infinite loop) and in exhaustive-switch defaults where assigning the leftover to never proves every case handled. The duals: unknown preserves all possibilities until evidence narrows them; never marks the branch where evidence proves none remain. Choosing among them is choosing an honesty posture toward the compiler, and strict settings (noImplicitAny, useUnknownInCatchVariables) exist to keep the honest choices the default ones.`,
      },
      {
        question: "Practice: Why does a discriminated union beat three boolean flags for loading state?",
        answer: `Pairwise booleans — isLoading, isError, isSuccess — permit impossible combinations: loading and successful simultaneously, error with stale data flagged success, and every downstream branch must re-derive consistency by hand. A discriminated union of { status: 'loading' } variants, { status: 'error', error } and { status: 'success', data } makes impossible states unrepresentable: the success variant carries data by construction, the loading variant carries none, and switching on status narrows the whole object per branch. Exhaustiveness via the never default means adding a 'refreshing' variant breaks every switch that forgot it, at compile time.

The same argument covers fetch lifecycles, form wizards, websocket sessions and payment states. Booleans encode observations; tagged unions encode states — and states, not observations, are what branches consume.`,
      },
      {
        question: "Practice: Annotation versus satisfies for a config object — what differs?",
        answer: `const cfg: Config = { retries: 3, mode: 'fast' } checks the object but widens its type to Config, so later code sees mode as the full literal union and loses the exact value 'fast'. const cfg = { retries: 3, mode: 'fast' } satisfies Config checks identically while keeping the inferred literal type — mode stays 'fast', extra precision preserved for downstream narrowing and autocomplete. Use annotation when the variable should be treated purely as the contract type (mutable through the interface, passed where widening is wanted); use satisfies when the literal shape itself is data — configs, route tables, test fixtures — that must both validate and retain identity. Neither performs runtime validation; both are compile-time checks over trusted construction sites, which is why boundary data still needs a validator before satisfies is allowed near it.`,
      },
      {
        question: "Practice: Name five strict-mode flags and the bug class each closes.",
        answer: `strictNullChecks ends null and undefined flowing silently into every type, forcing explicit handling at boundaries. noImplicitAny converts unannotated parameters from silent any into definition-site errors. strictFunctionTypes closes callback parameter-variance holes where a handler accepting a supertype was invoked with subtypes. strictPropertyInitialization requires class fields to be initialised or declared definite, killing undefined-field reads in constructors. useUnknownInCatchVariables types caught values as unknown, forcing instanceof narrowing before reading message or stack. Together with their siblings (strictBindCallApply, noImplicitThis and others) they are the difference between TypeScript as documentation and TypeScript as a checker. Enabling strict on a legacy codebase produces a first wave of errors that is, precisely, the backlog of latent bugs — triage it, do not relax it.`,
      },
      {
        question: "Practice: What is a branded type, and where does the cast live?",
        answer: `A branded type intersects a base type with a marker no plain value satisfies: type UserId = string and { readonly __brand: 'UserId' }. Because typing is structural, the brand makes UserId and TaskId incompatible despite both being strings, so swapping ids between functions becomes a compile error. The single sanctioned cast lives inside the minting validator — asUserId checks format with a regex, casts, and returns the brand or null — one auditable choke point owning the invariant.

Everywhere else, branded values are produced only by mints and parsers that already validated. Runtime ingress still validates before minting; the brand certifies history, not wire truth. Deploy brands where confusion is costly — tenant ids, entity ids crossing services, money units, durations — not as decoration on every string in the program.`,
      },
    ],
    cheat: [
      "Types erase at compile time; runtime validators check untrusted bytes — confusion is the bug.",
      "Parse to unknown, narrow by evidence, trust precisely typed output afterwards.",
      "const keeps literals, let widens; as const freezes, satisfies checks without widening.",
      "Narrow with typeof, instanceof, in, equality tags; predicates teach the compiler.",
      "Discriminated unions plus a never default make forgotten cases compile errors.",
      "Generics carry caller facts in and precise results out; constraints keep bodies honest.",
      "Utility types reshape trusted shapes: Partial, Required, Pick, Omit, Record, ReturnType.",
      "any surrenders checking; unknown demands evidence; never proves the impossible branch.",
      "Branded types make ids and units unswappable; one mint function owns the cast.",
      "Result unions carry expected failures as values; exceptions stay unexpected.",
      "Strict mode is the point: null checks, implicit-any errors, catch unknowns, init checks.",
      "Declaration files label JavaScript libraries; augmentation patches third-party interfaces.",
    ],
    recap: `TypeScript is a proof layer over JavaScript with one honest boundary: inside your code, inference, narrowing, generics, utility types and brands make whole bug classes unrepresentable; at the door, bytes arrive untyped and must earn trust through runtime validation before any annotation may describe them. Read errors as questions about missing evidence, answer with guards and precise types instead of any, and keep strict mode on even when its first wave of complaints feels personal — that wave is the latent bug backlog introducing itself. The compiler is the most tireless reviewer you will ever hire; the craft is learning to ask it the right questions.`,
    code: {
      title: "Exhaustive switch tripwire",
      language: "typescript",
      code: `default: { const exhausted: never = action; throw new Error('unhandled'); }`,
      explanation: `If a union member is added without a case, this line stops compiling and names the switch.`,
    },
    diagram: {
      title: "Narrowing a tagged union",
      caption: "Each branch earns a precise shape; the final never proves nothing was forgotten.",
      mermaid: `flowchart TD
  U[Tagged union] --> C{kind check}
  C -->|case A| A[Shape A only]
  C -->|case B| B[Shape B only]
  C -->|default| N[never check]`,
    },
  },
  "web-dev-javascript-and-typescript-testing-javascript-applications": {
    intro: `Think of a test suite as a flight simulator with a specific moral contract. A simulator that always lands smoothly teaches nothing; a good one is flown deliberately into crosswinds, engine failures and wrong-runway approaches, and it must crash loudly when the pilot errs and stay silent when the flying is right. Trace the smallest honest example in plain node: wrap a doubling function in a spy that records its arguments, call it with 3, and assert both the returned 6 and the recorded call — if either expectation were wrong, the run would stop and say so.

That pair of demands, fail when broken and pass when correct, is the whole subject. Everything else is instrumentation: unit tests that promise-check logic near the code, integration tests that cross real seams such as networks and databases at their boundaries, end-to-end tests that fly the whole application in a browser, fake clocks that make time-dependent code deterministic, spies and stubs that observe collaborators without faking the unit under test, mutation testing that proves your assertions can actually detect breakage, and coverage reports demoted to their proper minor role. This chapter is built around seams — the places where you inject a clock, a fetcher or a collaborator so behaviour becomes observable — because untestable code is almost always code whose effects were baked in where its decisions live.`,
    prereq: `Recall Modern JavaScript, Async JavaScript and the Event Loop, and TypeScript Deep Dive before starting. Carry forward one idea: code under test is a function from inputs and collaborators to observable outputs, so a test can arrange inputs, act once, and assert outputs. If promises or types are unclear, revisit Async JavaScript and the Event Loop or TypeScript Deep Dive; Testing JavaScript Applications assumes those ideas when adding doubles, fake time and network boundaries.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Pure functions | Same input → same output, easiest to test | Extract business logic from UI |
| Async tests | Always \`await\` assertions and clean timers | Forgotten \`await\` causes false passes |
| Arrange-Act-Assert | Structure every test in 3 clear phases | One behavioral assertion theme per test |`,
    foundations: `The test pyramid allocates effort by cost and fidelity: many fast unit tests around pure decisions, fewer integration tests across module and infrastructure seams, rare end-to-end tests simulating complete user journeys in a real browser. Vitest and Jest provide the shared grammar — describe groups, it names behaviours, expect matchers such as toBe, toEqual, toHaveBeenCalledWith, rejects.toThrow — plus lifecycle hooks beforeEach and afterEach for isolation. React Testing Library queries the accessibility tree the way users perceive it, prioritising role, then label, then text, with test ids as last resort, and userEvent dispatches realistic interaction chains.

Test doubles form a spectrum: stubs return canned answers, spies record calls on real collaborators, fakes are working simplified implementations, mocks pre-programme expected interactions — with dependency injection of clocks, fetchers and stores as the seam that makes all of them possible. MSW intercepts HTTP at the network boundary for hermetic integration tests; fake timers freeze clocks and timers for deterministic time logic; property-based libraries generate adversarial cases beyond hand-picked examples. Coverage counts executed lines and branches and proves tests touched code, never that assertions were meaningful; mutation testing inverts faults into the code and counts how many the suite kills, which is the falsifiable quality metric.

Continuous integration runs units on every push, integration on pull requests, and end-to-end suites nightly or per release, with quarantine discipline for flakes.`,
    concepts: [
      {
        title: "Test the promise, not the staircase",
        body: `A unit test asserts what a function promises — output for given input, or an observable effect — never the internal staircase of calls that produced it. Trace the spy example from the introduction: expect the return value 6 and expect the recorded argument list [[3]]; both assertions speak about the contract. Break the implementation's internals while keeping the promise and the test stays green, correctly.

Keep the promise and break an internal step the contract does not mention, and a staircase test fails spuriously, teaching authors to delete tests or loosen them into wallpaper. The oracle forms are few and worth naming: exact equality for scalars and deep equality for structures, thrown-error assertions for synchronous failure, rejection assertions for async failure, recorded interaction assertions for collaborators, invariant checks over many generated inputs, and snapshots reserved for large stable serialisations. Isolation is the supporting discipline: fresh state per test through beforeEach, mocks cleared between tests, no test depending on execution order or another test's leftovers.

Naming is part of the contract too — a describe block naming the unit and it sentences naming behaviours produce failure output that reads like an incident report at 2 a.m. When a test is hard to write, the difficulty is information: the unit's effects are entangled with its decisions, and the cure is a seam — inject the clock, the fetcher, the store — rather than a bigger mock hammer.`,
      },
      {
        title: "Arrange, act, assert — in that visible order",
        body: `Readable tests have a three-beat rhythm a reviewer can scan without executing anything. Arrange: build inputs, doubles and initial state. Act: perform the single behaviour under test, ideally one call or one user gesture sequence. Assert: check the promised outcome exactly once or in a tight cluster.

Trace with the login shape: arrange a form with a spy submit handler; act by typing into labelled fields and clicking the named button; assert the spy received the entered credentials object. The act step contains no poking at component internals, and the assert step speaks only about observable outcomes. Violations announce themselves structurally: multiple acts usually mean multiple tests smuggled into one; assertions about private state mean the contract is missing; setup longer than the test means the fixture wants extracting into a factory or a beforeEach with described intent.

Flakiness has the same anatomy: the act depends on wall-clock time, network timing, shared global state or test order — each is an unarranged input. The fake-clock worked example shows the repair pattern: arrange pins time, act stays identical, assert becomes deterministic in every timezone and machine speed. One behaviour per test is not dogma; it is error localisation.

When a suite fails, the test name should already tell the on-call engineer which promise broke, and the three beats should show exactly where to look.

\`\`\`widget
{"kind":"testinglab","preset":"doubles"}
\`\`\`

**Try it.** Compare an In-Memory Fake Repository against a Strict Mock when refactoring \`saveOrder()\` to see which test stays green on behavior-preserving refactors.`,
      },
      {
        title: "Doubles with honesty: stub, spy, fake, mock",
        body: `Four kinds of stand-ins are routinely confused, and the confusion writes brittle suites. A stub returns canned answers regardless of how it was called — a fetcher stub resolving fixed JSON. A spy wraps a real collaborator and records interactions while preserving behaviour — the manual spy in the introduction wraps the real doubler and records [[3]].

A fake is a working simplified implementation, such as an in-memory store honouring the same contract as the database-backed one. A mock is a pre-programmed stub with built-in expectations about calls, the most brittle and the most useful when the interaction itself is the contract, such as 'exactly one charge attempt'. The selection question is what the test needs to observe: return values suggest stubs, call patterns suggest spies or mocks, whole-workflow behaviour suggests fakes behind the real interface.

Dependency injection is the enabler in every case: the unit receives its clock, fetcher and store as parameters or constructor arguments, so tests substitute at the seam instead of reaching into module internals. The plain-node retry example shows the shape earning its keep: inject a sleep function, count attempts, assert both the eventual success and the attempt count without real waiting. Rule of thumb: mock boundaries, stub neighbours, fake stores, spy on the real where behaviour matters — and write one comment per double naming which kind it is and why the test needs that kind.`,
      },
      {
        title: "Time is a dependency you can fake",
        body: `Time-dependent code fails tests in the worst way: silently in one timezone, loudly in another, and only on Tuesdays. Debounce, throttle, retries with backoff, expiry checks, greeting-by-hour logic — all read clocks baked into globals, making behaviour a function of when the suite runs. The cure is treating time as an injected dependency.

With framework fake timers, vi.useFakeTimers freezes the clock and timers; advanceTimersByTime fires due callbacks deterministically; setSystemTime pins 'now' for date logic; restoring real timers in afterEach prevents leakage into neighbouring tests. The plain-node equivalent demonstrated in verification is a hand-rolled fake scheduler: callbacks queued with due times, advance(ms) firing what is due — a 100-millisecond job stays unrun at 50 and runs at 100, exactly and reproducibly on any machine. Combine fake timers with async code carefully: awaited promises still resolve through microtasks, so flush microtasks after advancing, and never mix real sleeps into a fake-timer test.

Service-side, the same seam appears as an injected clock object returning now(), so production uses the system clock and tests use a settable one. The greeting test that failed at 9 a.m. depending on runner timezone becomes deterministic the moment time is arranged rather than sampled. If a test can fail because of the calendar, the calendar was an un-injected dependency — find it, pin it, and the flake class disappears with the cause named.`,
      },
      {
        title: "Query like a user: roles, labels, real events",
        body: `React Testing Library's discipline is to query the accessibility tree users actually perceive. Priority runs from getByRole — button named 'Sign in' — through getByLabelText for form fields and getByText for visible copy, down to getByTestId as the admitted last resort for elements with no semantic identity. A test that needs a test id is reporting an accessibility gap as much as locating an element.

Interaction realism comes from userEvent: typing dispatches focus, key and input sequences per character respecting disabled states, clicking includes focus and blur — await these calls in current versions, because state updates settle asynchronously and act warnings are the suite telling you a promise was left unobserved. fireEvent remains acceptable for firing one isolated synthetic event, but it skips the chain validation-on-input behaviour depends on. Async appearance uses findBy queries, which retry until timeout, and waitFor for conditions on text or state; assertions confirm what the user sees — text present, button enabled, error announced — never component instance fields or class names. The login worked example shows the full shape: labelled email and password typed, named button clicked, submit spy asserted with the credential object.

Suites written this way survive restyles and refactors that reorder the DOM, because they bind to meaning; suites written with selectors bind to paint, and paint changes weekly.`,
      },
      {
        title: "Fake the network at its boundary: MSW discipline",
        body: `Integration confidence lives or dies at the network seam, and where you fake determines what you prove. Stubbing global fetch per test works and leaks: remnants bleed across tests, handlers drift from real contracts, and every file invents its own shape. MSW — Mock Service Worker — intercepts requests at the network layer with handlers describing responses per route, shared between tests and local development, with lifecycle hooks listening before all, resetting handlers after each, and closing after all.

Per-test overrides use server.use to special-case a 401 or a malformed payload while the default handlers keep the suite hermetic. The assertion then proves the composed behaviour: component requested the real URL through real fetch machinery, received the handler's response, rendered the user's name — no backend required, no code knowing it is tested. The fidelity ladder continues upward: contract tests against recorded provider schemas catch drift MSW handlers would happily hide, and testcontainers run real databases for the seams mocks cannot honour.

Choose by the question: rendering from HTTP shapes is MSW territory; SQL semantics are container territory; provider compatibility is contract-test territory. In all three, the discipline is identical: handlers and fixtures live where reviewers treat them as specifications, reset between tests without exception, and error paths get their own named cases rather than being implied by the absence of data.`,
      },
      {
        title: "Coverage counts touches; mutation counts arrests",
        body: `Coverage instrumentation reports which lines, branches, functions and statements executed during the suite — proof of contact, not of scrutiny. A test can execute a pricing function and assert nothing, or assert a tautology, while the badge glows green at a hundred percent over a suite that would pass with the arithmetic inverted. Mutation testing supplies the missing falsifiability: tools such as Stryker automatically invert operators, flip comparisons, delete returns and perturb constants, then rerun the suite per mutant.

Killed mutants are faults the assertions caught; survived mutants are bugs your tests would wave through — a survived mutant in a reducer is frequently an assertion that checked execution rather than outcome. The operational policy that follows: keep new-code coverage gates strict enough to force tests for untouched branches, treat perfection itself as a prompt to inspect assertions rather than a trophy, and run mutation passes periodically on the modules whose failure is expensive — payments, auth, pricing, reducers, permission checks. When a mutant survives, the fix is a sharper assertion on the promised outcome, which usually means the test was asserting the staircase after all.

Greens that cannot fail are wallpaper; the mutation score is how you find out whether yours can.`,
      },
      {
        title: "Snapshots pin pictures; assertions pin behaviour",
        body: `Snapshot assertions serialise a render or output and compare against a stored file, auto-writing on first run and diffing thereafter. Their sane territory is narrow: large stable structures where the exact serialisation is the specification — generated markup, protocol payloads, configuration dumps — and where a reviewer can read the diff as text and judge it deliberately. Everywhere else they decay into the update-snapshot button ritual, where any change is blessed unread because blessing is faster than thinking, and the suite degenerates into a change-detector with no opinion about correctness.

Prefer explicit assertions — the button shows Pending, the total reads 42 — which state intent in the test file and fail with sentences a human can act on. When snapshots earn their place, keep them small and targeted, consider inline snapshots appearing inside the test for tiny outputs, and set a review norm: a snapshot diff beyond a few lines gets the same scrutiny as a code change, because it is one. Property-based testing complements both by generating adversarial inputs — random strings, boundary numbers, odd shapes — and asserting invariants hold for all of them, catching the cases hand-picked examples flatter themselves into missing.

Pictures confirm appearance; assertions confirm meaning; generators hunt the unconsidered. A suite needs all three judgements exercised, in that order of suspicion.

> **Common traps.** Mocking every internal helper function so tests only verify that your mock called your mock — giving 100% coverage while production breaks on real integration.

**Quick self-check.** Why does testing observable behavior through public inputs/outputs survive refactors better than asserting internal method call counts?`,
      },
    ],
    worked: [
      {
        title: "A hand-built spy catches the contract in plain node",
        body: `Runnable without any framework: function createSpy(fn) { const calls = []; const wrapped = (...args) => { calls.push(args); return fn(...args); }; wrapped.calls = calls; return wrapped; } const spy = createSpy(x => x * 2); spy(3) returns 6 and spy.calls deep-equals [[3]] — both asserted under node in verification. Trace what this bought: the real function ran, its result is checked, and the interaction is recorded for later assertion, which is precisely the spy contract frameworks generalise with mockReturnValue, mockResolvedValue and assertion matchers. The discipline transfers directly: wrap collaborators your unit calls, assert both outcomes and interactions where the contract mentions them, and clear recorded calls between tests so order independence survives.

The failure this prevents is the unobserved collaborator — code that 'works' in the happy path while calling the payment, email or store layer with garbage, discovered in production logs rather than in a red test. Where a plain spy is insufficient — async rejection shapes, call counts, implementation swapping — framework spies add vocabulary without changing the idea. Naming the double kind in a comment, as the concept insists, makes the intent reviewable: this spy exists because the interaction is part of the promise.`,
      },
      {
        title: "Fake scheduler makes a timer test deterministic",
        body: `Plain-node scheduler verified in execution: a factory keeps now and a jobs list; setTimeout(fn, ms) queues { at: now + ms, fn }; advance(ms) increments now and fires due jobs in time order. Trace: schedule a callback at 100 milliseconds, advance 50 — counter still 0; advance 50 more — counter 1. No wall clock, no sleep, no flake, identical on every machine and timezone.

Framework equivalents (vi.useFakeTimers, jest.useFakeTimers) replace the globals themselves, with advanceTimersByTime playing advance, and setSystemTime pinning Date for greeting and expiry logic. The impure test this fixes: expect(greet()).toBe('Good morning') failing according to runner hour — pinned time makes it a logic test forever. Two cautions travel with the tool: async continuations still queue as microtasks, so flush promises after advancing before asserting their effects; and fake timers must be restored in afterEach, because a leaked frozen clock poisons every later test into time-travel mysteries.

Production code cooperates by accepting its scheduler or clock as an injected dependency where feasible, which converts 'the test reached into globals' into 'the test supplied a fake at the seam' — the same injection shape as the retry example, applied to time.`,
      },
      {
        title: "Retry logic with an injected sleeper",
        body: `Shape verified in plain node during composition: async function withRetry(fn, tries) loops attempts, returning the first success and rethrowing the last error after the budget; a flaky function throws twice then returns 'done'; withRetry(flaky, 3) resolves 'done' with attempts exactly 3. In a framework suite the same test gains an injected sleep spy: production sleeps with backoff, the test supplies a sleeper that records requested delays and resolves immediately, and assertions cover the result, the attempt count, and the delay sequence — all the contract, none of the waiting. The seam is the lesson: time and failure both arrive through parameters, so behaviour is arranged rather than sampled from the environment.

Extend the shape to cover the budget-exceeded path (asserts the last error is thrown, attempts equal the budget) and the immediate-success path (one attempt, no sleeps), because retry code's bugs live at boundaries: off-by-one budgets, swallowed final errors, sleeps after the last attempt. This is the decorator pattern from the patterns chapter wearing test clothes — the production wrapper and its test share one injected dependency slot. Suites that sleep in real time to test retries are paying seconds per run to learn nothing the fake cannot teach instantly; seams bought once pay in every run thereafter.`,
      },
      {
        title: "Login form through the user's eyes",
        body: `Framework shape, syntax standard for React Testing Library with user-event: render the form with a spy onSubmit; await userEvent.type(screen.getByLabelText('Email'), 'me@example.com'); await userEvent.type(screen.getByLabelText('Password'), 'secret12'); await userEvent.click(screen.getByRole('button', { name: 'Sign in' })); expect(spy).toHaveBeenCalledWith({ email: 'me@example.com', password: 'secret12' }); Trace the assertions' independence: no class names, no component state, no DOM hierarchy — only labels, roles and the observable callback payload, so restyling the form cannot break the test while a real regression (wrong payload, dead button, missing label) fails it with a sentence naming the missing promise. Async submission states assert through findByRole('status') or waitFor on the success message. The accessibility dividend is real: a button that loses its accessible name fails getByRole with 'unable to find role button with name', turning an a11y regression into a red test before a user reports it. This shape cannot execute in the current workspace (no testing-library installed — recorded honestly in the verification notes), but every API used is the documented current surface, and the underlying logic mirrors the plain-node spy and fake-clock examples that were executed.`,
      },
      {
        title: "MSW handlers as executable specifications",
        body: `Shape: const server = setupServer(http.get('/api/user', () => HttpResponse.json({ id: 7, name: 'Ada' }))); lifecycle listen in beforeAll, resetHandlers in afterEach, close in afterAll; the component test renders and awaits findByText('Ada'), proving the real fetch path composed with the handler response. Override per test: server.use(http.get('/api/user', () => new HttpResponse(null, { status: 401 }))) turns the same component against its rejection path, ideally asserting the signed-out prompt rather than an unhandled rejection. Trace the fidelity: scheduling, headers, status handling and body parsing all run real machinery; only the server is simulated — which is the integration seam clients actually own.

The discipline details that make it work: resetHandlers religiously so per-test overrides cannot bleed; keep handler payloads shaped by the same contracts the API documents, ideally generated from shared schema fixtures so drift fails loudly; and resist stubbing fetch globally inside components, which bypasses the machinery under test. Where the contract is the database, escalate to containers; where it is the provider's promise, escalate to contract tests. MSW occupies the wide middle — network behaviour of your own code — which is most of what integration tests exist to prove.`,
      },
      {
        title: "Mutation drill on a reducer exposes decorative assertions",
        body: `Drill procedure, runnable wherever a mutation runner is installed and described here as the standard Stryker workflow: point the runner at the counter reducer module; it applies small faults one at a time — plus becomes minus, less-than becomes less-or-equal, a return is deleted — and reruns the reducer tests per mutant. Healthy outcome pattern: all three mutants killed, tests went red, assertions were carrying weight. The instructive outcome is a survivor: a mutant passes the whole suite, which is mathematical proof an assertion was decorative — the test executed the changed line and approved anyway, typically because it asserted call counts or snapshots of structure rather than the numeric outcome.

The repair is surgical: strengthen the surviving test's outcome assertion (exact resulting state per action kind, in the exhaustive shape from the TypeScript chapter), rerun, and watch the mutant die. Coverage theatre cannot produce this evidence; coverage still reads a hundred percent over the decorative suite. Operationalise it as a periodic gate on expensive modules — auth checks, pricing, reducers, permission predicates — rather than the whole repo nightly, since mutation runs cost time.

The transferable habit for everyday authoring is cheaper: for every test you write, ask which single-token mutation of the implementation it would catch. If the honest answer is none, the test is wallpaper, whatever its coverage line claims.`,
      },
    ],
    exam: [
      {
        question: "Practice: A test computes the right answer but asserts only that the function was called. What is wrong and what is the fix?",
        answer: `The test verifies the staircase, not the promise: implementation internals could change freely (or break silently) while the interaction assertion stays green, and coverage will still report the lines touched. Mutation terminology names it precisely — inverting the arithmetic would survive this test. The fix asserts outcomes: exact return value or resulting state for arranged inputs, plus interaction assertions only where collaborators are genuinely part of the contract.

Trace the spy example: asserting both the returned 6 and the recorded argument beats asserting the call alone, because the return is the promise and the call is supporting evidence. Review heuristic: rewrite the assertion as a sentence about what callers observe; if the sentence cannot be written, the contract itself is undesired — redesign the seam until it can.`,
      },
      {
        question: "Practice: userEvent versus fireEvent — when does the difference matter?",
        answer: `userEvent dispatches realistic interaction chains: typing fires focus, keydown, keypress, input and keyup per character, respecting disabled states and selection; clicking includes focus and blur choreography. fireEvent sends one synthetic event directly at the target. Validation-on-input, focus-dependent behaviour, controlled-field caret logic and any test asserting intermediate states need userEvent, awaited so async state settles. fireEvent suffices for single isolated events such as one change dispatch in a unit-ish component test. The failure signature of mixing them up is act warnings and assertions racing renders that have not happened yet. Current user-event versions are async by design — forgetting await is the commonest migration bug, and the warnings are the library refusing to let the race stay silent.`,
      },
      {
        question: "Practice: The suite is at 100 percent coverage and production still shipped a wrong total. Explain and name the audit.",
        answer: `Coverage measures execution contact, not assertion strength: the pricing lines ran under tests that may have asserted nothing about the total, or asserted it loosely enough for the inverted arithmetic to pass. The audit is mutation testing: inject faults (flip plus to minus, perturb constants) and count kills versus survivors; survivors locate the decorative assertions with surgical precision. The fix is outcome assertions on the total for arranged carts, boundary cases included, until the relevant mutants die.

Standing policy: coverage gates for new code, periodic mutation runs on money, auth and reducer modules, and treating any survived mutant as a defect in the test, not a curiosity. Green is a claim; mutation is the cross-examination.`,
      },
      {
        question: "Practice: A date-greeting test passes on the author's machine and fails in CI at another hour. Diagnose and fix.",
        answer: `Diagnosis: wall-clock time is an un-injected dependency — the unit reads the system clock, so behaviour varies with runner timezone and hour, and CI simply samples a different truth. Fix by arranging time: framework fake timers with setSystemTime pinning a fixed instant in beforeEach and real timers restored in afterEach, or an injected clock parameter in production code with a fake supplied by the test. The plain-node scheduler verification shows the mechanics: advance only fires what is due, deterministically, on any machine.

After extraction, assertions on greetings, expiries and schedules become pure logic tests. General rule: any test that can fail because of the calendar, the network's mood or execution order has an unarranged input — name it, inject it, pin it.`,
      },
      {
        question: "Practice: Choose the double: network stub, store substitute, interaction recorder, canned answer.",
        answer: `Network: MSW handlers at the HTTP boundary (or containers for real database semantics) so real fetch machinery composes in the test. Store substitute behind the real interface with working semantics: a fake in-memory implementation, not a mock with scripted returns, because workflow tests need behaviour. Interaction recording on a real collaborator: a spy wrapping the genuine function, asserting calls and outcomes — the createSpy shape.

Canned answer regardless of call: a stub fetcher resolving fixed JSON for unit tests of parsing logic. The selection principle is what must be observed: outcomes favour stubs, interactions favour spies and mocks, workflows favour working fakes. Misreading the kind produces the classic symptoms — mocks so elaborate they reimplement the system, spies on stubs asserting theatre, fakes that drift from the real contract unnoticed.`,
      },
      {
        question: "Practice: When is a snapshot the right assertion, and how do you stop snapshot rot?",
        answer: `Snapshots fit large stable serialisations where exact output is the specification: generated payloads, protocol documents, big markup trees whose diff a reviewer can judge as text. They rot when used for behaviour: every failure becomes an occasion to press update without reading, and the suite learns to approve anything. Stopping rot has four parts: prefer explicit outcome assertions for anything behavioural; keep snapshots small and targeted, inline where tiny; review snapshot diffs with code-change scrutiny past a few lines; and delete snapshots for components whose contract is interaction, not appearance. The litmus test: if a snapshot failure does not let you name the exact character that changed its meaning, the snapshot was the wrong oracle — assertions carry intent, snapshots only carry pictures.`,
      },
    ],
    cheat: [
      "Test the promise (outcomes), not the staircase (internal calls).",
      "Arrange pins inputs and doubles; act performs one behaviour; assert observes outcomes.",
      "Stub returns canned answers; spy records real calls; fake works simply; mock scripts calls.",
      "Inject clocks, fetchers and stores — untestable code has effects baked into decisions.",
      "Fake timers pin time: advance deterministically, restore real timers in afterEach.",
      "Query by role and label like a user; test ids are the admitted last resort.",
      "userEvent replays realistic chains and is awaited; fireEvent fires one synthetic event.",
      "findBy and waitFor observe async UI; assert what users see, never internal state.",
      "MSW fakes the network at its boundary; reset handlers after every test without exception.",
      "Coverage proves code was touched; mutation testing proves assertions can fail.",
      "Snapshots pin large stable output; assertions pin behaviour; generators hunt edges.",
      "CI gates: units on push, integration on PR, end-to-end nightly; quarantine flakes openly.",
    ],
    recap: `A test suite earns trust the way a simulator earns a pilot: by failing for the right reasons. Promise-level assertions, arranged determinism through injected clocks and network boundaries, user-shaped queries, honest doubles matched to what must be observed, and mutation audits that expose decorative coverage — together these make red mean broken and green mean probably correct. The seam is the recurring craft move in every worked example: once time, network and collaborators arrive as parameters, the code was testable all along and the suite writes itself at the joints.`,
    code: {
      title: "User-shaped login assertion",
      language: "javascript",
      code: `await userEvent.type(screen.getByLabelText('Email'), 'me@example.com');
await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
expect(onSubmit).toHaveBeenCalledWith({ email: 'me@example.com' });`,
      explanation: `Labels and roles only — the test binds to meaning a user perceives, not to markup structure.`,
    },
    diagram: {
      title: "Test pyramid by cost and fidelity",
      caption: "Many fast unit tests, fewer integration tests, rare end-to-end journeys in a real browser.",
      mermaid: `flowchart TD
  E[End-to-end journeys] --> I[Integration seams]
  I --> U[Unit promises]`,
    },
  },
  "web-dev-javascript-and-typescript-functional-programming-in-javascript": {
    intro: `Think of a pure function as a vending machine with honest wiring: put the same coins in, get the same snack out, every time, and nothing rattles, beeps or phones home on the side. Trace the dishonest version first: a function that prices an order but also reads the current time for a discount and increments a global counter — same input, different evenings, different answers, and an accusation trail nobody can reconstruct. The functional style in JavaScript is mostly the discipline of preferring vending machines: small functions whose outputs depend only on their inputs, collections transformed by named steps instead of mutated by loops with hidden state, specialisation built one argument at a time, and effects expelled to a thin shell at the edges of the program.

Closures do the quiet work underneath — retained environments are what memoisation, currying and hooks all run on. This chapter covers purity and its boundary, immutability with structural sharing, pipelines that read left to right, higher-order functions doing the looping, currying versus partial application, safe memoisation, errors and absence modelled as values, and the pure-core imperative-shell architecture that lets each style do the job it is actually good at. Every claim is backed by code executed under node, because functional patterns are small enough to verify completely and too often taught as vocabulary instead of machinery.`,
    prereq: `Recall Modern JavaScript before starting, especially closures, immutable-style spread updates, and the array methods map, filter and reduce. Carry forward one idea: a pure function returns a new value from its arguments without reading or changing outside state. If spread sharing or closure capture is uncertain, revisit Modern JavaScript; Functional Programming in JavaScript then turns those mechanisms into pipelines, composition and structural sharing rather than introducing the underlying syntax again.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Array methods | Use \`.map\`, \`.filter\`, \`.reduce\` | Know \`.sort()\` mutates unless you use \`.toSorted()\` |
| Immutability | Copy with \`{ ...obj }\` or \`structuredClone\` | Avoid mutating function arguments |
| Closures | Functions returning configured functions | Review Scope and Closures |`,
    foundations: `A pure function returns the same output for the same inputs and produces no observable effect beyond its return — no global reads, no mutation of arguments, no clock, randomness or I/O. Referential transparency follows: any call can be replaced by its result anywhere, which is what makes memoisation, parallel evaluation and equational refactoring sound. Immutability in JavaScript practice means never writing through a received reference: build new arrays with spread and filter, new objects with spread overrides, and share untouched subtrees by reference — structural sharing, where an edit allocates only the path to the changed leaf.

Higher-order functions take or return functions: map projects, filter selects, reduce folds, find and some ask questions, flatMap transforms and flattens one level. Currying rewrites a multi-argument function as a chain of single-argument functions for staged specialisation; partial application fixes a subset of arguments leaving the rest later. Absence and failure become values through Option-like and Result-like discriminated unions — success carrying a value, failure carrying a typed error — composed with map and flatMap instead of exceptions and null checks.

The architecture that holds it together quarantines effects in an imperative shell (I/O, timers, DOM writes) around a pure core (decisions and transforms), so the core is testable by input-output tables and the shell stays thin, mockable and short.`,
    concepts: [
      {
        title: "Pure means same inputs, same output, no peeking",
        body: `Trace two price functions receiving identical orders. The honest one multiplies quantity by unit price and applies a tax rate passed in — same basket in, same total out, on any machine, any day, in any timezone. The peeking one reads the system clock to decide a happy-hour discount and bumps a module counter for analytics.

Tests for the second become weather reports: passing at noon, failing at the discount boundary, depending on how many calls ran before. Purity is not aesthetics; it is the property that makes a function memoizable, parallelizable and testable by tables, because the entire behaviour fits in its argument list. Hidden effects are the usual smugglers: a well-meaning log line makes the function write to the console, an Object.assign onto a parameter mutates the caller's object, a nested object write through a shared reference changes state the signature never mentioned, Date.now and Math.random smuggle the environment in through the walls.

The audit technique is mechanical: list everything the function reads besides its parameters, and everything it writes besides its return. Each item is either eliminated, or lifted into an explicit parameter — clock in, random source in, logger in — which is precisely the dependency-injection seam the testing chapter exploits. Pure at the leaves, honest at the boundaries, effects only where the architecture says so: that sentence is the whole discipline, and every other pattern in this chapter is downstream of it.`,
      },
      {
        title: "Never mutate a borrowed object: structural sharing",
        body: `The immutable update trace uses one verified example: state holds user Ada and a prefs object; next = { ...state, user: { ...state.user, name: 'Bo' } }. Three identity facts result, all assertable: next is not state, next.user is not state.user, and next.prefs strictly equals state.prefs. The edit allocated exactly two new objects — the top and the changed branch — while every untouched subtree is shared.

That sharing is the economics of the style: O(path) allocation per edit regardless of total size, and instant change detection, since untouched branches compare equal by reference, which is the entire basis of memoised rendering and selector systems. The mutation alternative poisons every one of those mechanisms: editing state.user.name in place leaves state and its alias indistinguishable, reference-equality checks report 'nothing changed', and a previous render's snapshot quietly rewrites itself. Two shallow tools need their limits stated beside them.

Spread copies references below the top level, so nested edits still leak unless the path is rebuilt level by level. Object.freeze locks only the level it touches; deep immutability is a convention enforced by discipline, dev-time freezing in tests, or libraries that draft mutations and produce frozen results. The wall rule from earlier drafts holds: functions receiving objects return new objects and never assign through parameters — consumers keep referential truth without snapshots, and the garbage collector reclaims the replaced path when the last alias dies.

\`\`\`widget
{"kind":"eventloop","preset":"closure"}
\`\`\`

**Try it.** Explore how closures capture immutable bindings cleanly, forming the foundation of currying, selectors, and pure data pipelines.`,
      },
      {
        title: "Pipelines read left to right: project, select, fold",
        body: `Collection pipelines turn loop bookkeeping into named stages. Trace the total computation two ways. Imperative: declare total zero, loop orders, branch on paid and not refunded, accumulate. Pipeline: orders.filter(isPaidAndNotRefunded).map(orderTotal).reduce(sum, 0).

Same answer, different cognitive shape: the loop version interleaves selection, extraction and accumulation with a mutable variable whose intermediate values mean nothing; the pipeline version names each transformation and can be logged stage by stage when totals disagree with finance. Stage vocabulary covers most data work: map projects each item to another form, filter selects by predicate, reduce folds to one value with an explicit initial accumulator, find locates the first match, some and every quantify, flatMap transforms into lists and flattens one level — the sequencing engine behind token-to-permission style expansions. Data-last argument order is what makes predicates composable: when the collection is the final argument the functions take, stages slot together point-free-ish without mentioning intermediate values, at some readability cost to balance against debugging needs.

Performance honesty: each stage allocates an intermediate array, which is irrelevant until profiling says otherwise, at which point fusing stages into one reduce loop is a localised, measured change rather than a rewrite. The review question for any loop is now mechanical: which stages are hiding in it, and would naming them make the next reader faster?`,
      },
      {
        title: "Higher-order functions do the looping for you",
        body: `A higher-order function accepts behaviour as a value — a predicate, a projection, a comparator — and applies it uniformly, so the looping policy is written once and the varying decision is supplied per call. Trace the family: a validator that takes a rule function and returns whether a value passes; a sorter supplier that returns comparisons; an array filter receiving isPaid so the three-line loop vanishes into a named predicate a reviewer can read at the call site. This is the Strategy pattern of the next chapter in functional dress, and the reason callbacks, comparators and event handlers feel native in JavaScript: functions are values that travel through the same machinery as numbers.

The design details that matter are arity and order. Predicates conventionally take the item first so Array methods can pass extra arguments harmlessly; utilities designed for pipelines put data last so partial application fixes the policy and leaves the collection for later stages. Closures give higher-order functions their memory: a factory returning a specialised checker captures its configuration privately, which is dependency injection without classes and the substrate hooks later re-dress.

The anti-patterns are equally concrete: anonymous mega-callbacks that re-implement loops inside callbacks, lost this when extracting methods as predicates (arrow wrappers or bind repair it, per the closures chapter), and callback forests where error and success channels tangle — the promise and Result machinery exists to untangle exactly that. Name the small functions; let the combinators loop.`,
      },
      {
        title: "Currying builds specialised tools one argument at a time",
        body: `Currying rewrites a function of two arguments into a chain of one-argument functions: curry2((a, b) => a + b)(2)(3) returns 5, verified by execution. Trace the specialisation payoff with validation: a two-place validator taking rule then value, curried, lets validate(isEmail) produce a ready-made checker awaiting only the value — every field rule in a form becomes a pre-bound specialist from one definition. Partial application is the cousin: fix any subset of arguments (often the policy-leading ones) and receive a function of the remainder; currying fixes exactly one at a time in order, partial fixes chosen positions at once.

Libraries and codebases blur the names, but the selection question is stable: curry when staged, pipeline-friendly specialisation is the point and arguments arrive across time; partial-apply when a known head of arguments is constant for a family of later calls. The costs are real and should be stated: curried forms surprise readers unfamiliar with the style, stack traces lengthen, and arity introspection changes flavour. Reserve the machinery for genuine combinator libraries — validators, query builders, configuration factories — and write plain multi-argument calls at ordinary call sites.

Hooks are the mass-market cousin worth recognising: a memoised callback capturing dependencies is a closure specialised by its captured environment, which is why its rules read like partial-application hygiene. Small language, large leverage, dosage matters.`,
      },
      {
        title: "Memoise pure work; never cache a moving target",
        body: `Memoisation trades memory for recomputation: a Map from arguments to results, consulted before calling the wrapped pure function. The verified ten-line shape stringifies the argument list as key; calling the memoised square twice with 4 computes once — a call counter stays at 1 — and returns 16 both times. Trace the conditions that make this sound: purity.

If the wrapped function reads a clock, a global or a mutable object, the cache memorialises one moment's answer and serves it forever after, a bug class wearing an optimisation's clothes. Key design is the second discipline: JSON.stringify of arguments distinguishes numbers from numeric strings but conflates -0 with 0 and object key orders that differ textually yet mean the same data; production caches key on primitives directly, on stable serialisations, or on object identity via WeakMap when arguments are objects. Cache lifetime is the third: unbounded memo tables are the unbounded-cache leak from the memory chapter — bound the size with eviction, scope it to a request or a component, or accept the leak knowingly with a comment.

Framework memoisation (useMemo and selector libraries) is this same Map keyed by dependency identity rather than argument serialisation, which is why immutable updates matter: fresh references are how dependency changes become visible. Memoise expensive pure computations — parsing, geometry, derived selectors — and let cheap functions run; a cache lookup that costs more than its computation is a pessimisation with better marketing.`,
      },
      {
        title: "Absence and failure as values, not exceptions",
        body: `Exceptions are for the unexpected; absence and expected failure deserve types. The Result union — ok true carrying value, ok false carrying typed error — forces every consumer to face both channels, narrowed by the tag check. The verified constructors and mapper show the mechanics: parseLen returns ok with length or err('empty'); mapResult transforms success and passes failure through untouched.

Trace a two-step pipeline: read config, parse config — each step returns Result; chain with a helper that short-circuits on the first error — errors are values flowing down one channel while successes flow down the other, and the whole composition reads as a single transactional dataflow with no throws anywhere. Option-shaped thinking handles absence the same way: instead of nullable chains peppered through code, a maybe-value with map composes transformations that simply do not run when absent. flatMap is the sequencing glue in both worlds: map transforms inside a wrapper, flatMap transforms and unwraps one level, letting step results feed the next step without wrapper-of-wrapper nesting — the same flattening promises perform for async chains. The honesty requirement: error channels should carry structured meaning — codes, field messages — when clients consume them, because a Result whose error is an opaque blob has relocated the information loss rather than repaired it.

Convert to exceptions only at outermost boundaries whose frameworks demand them.`,
      },
      {
        title: "A pure core inside an imperative shell",
        body: `Mature functional JavaScript is mostly architecture, not acronym density. Draw two zones. The core: pure decisions and transforms — pricing rules, state reducers, validators, layout computations — testable by input-output tables, reusable across shells, safe to memoise and parallelise.

The shell: everything that touches the world — HTTP calls, timers, DOM writes, clock reads, random sources — thin, sequential, short, and mockable at exactly the seams where the core receives injected ports. Trace a checkout: the shell fetches the cart (effect), hands plain data to core pricing (pure), receives a total and a payment intent, then performs the charge (effect) with the result fed back as data. React's render-effect split is this architecture wearing framework clothes: render computes UI from props as a pure function, effects perform subscriptions and fetches at the edges.

The boundary discipline is what fails in the wild: a 'pure' helper secretly reading Date.now, a reducer performing a network call, a validator logging to a global — each smuggler converts testable tables into weather reports and breaks the referential transparency downstream code assumed. Auditing a codebase for the boundary is concrete work: search the core for clock, random, fetch, storage and console; every hit is either moved to the shell or converted to an injected parameter. The payoff compounds: the core migrates between frameworks, ports and runtimes untouched, because plain data in and plain data out is the most portable interface ever invented.

> **Common traps.** Calling \`items.sort()\` directly on React state or a shared array — \`Array.prototype.sort\` mutates in place! Use \`items.toSorted(...)\` or \`[...items].sort(...)\`.

**Quick self-check.** What makes a function "pure", and why are pure functions dramatically easier to memoize, parallelize, and test?`,
      },
    ],
    worked: [
      {
        title: "Loop to pipeline, stage by stage",
        body: `Before: let total = 0; for (const o of orders) { if (o.status === 'paid' && !o.refunded) total += o.total; } After: orders.filter(o => o.status === 'paid' && !o.refunded).map(o => o.total).reduce((s, n) => s + n, 0). Trace the equivalence: filter selects the subsequence the loop's branch kept; map projects each survivor to its total, the value the loop accumulated; reduce folds with initial 0, the loop variable's birth value. Debugging changes character: when finance disputes a total, log after filter to see selection errors, after map to see projection errors — the pipeline localises faults to stages, the loop localises them to line numbers inside a braid.

Performance, honestly stated: two intermediate arrays allocated where the loop allocated none; at reporting scale that is noise, at a million-row hot path it is a profiling conversation ending in a fused reduce — a local change, not a style surrender. The reusable transformation is mechanical: predicate, project, fold. Apply it in reviews as a question — which stage is this loop hiding? — and most imperative accumulation code reveals its pipeline skeleton within a minute.`,
      },
      {
        title: "Curry a validator; partial-apply the rule",
        body: `Code in the verified shape: const curry2 = f => a => b => f(a, b); const add = curry2((x, y) => x + y); add(2)(3) returns 5 under node. Extend the same pattern to validation, the form-library use: const validate = curry2((rule, value) => rule(value) ? null : 'failed'); const isEmail = v => v.includes('@'); const emailOK = validate(isEmail); emailOK('me@example.com') returns null while emailOK('nope') returns the failure string. Trace the specialisation: currying splits rule-fixing from value-checking into two unary steps, so each field's pre-bound checker is a value a form reducer can fold uniformly: rules are data, checking is application.

Partial application differs in granularity: fixing the rule now and a shared options object later is subset-fixing, handy when arguments are not supplied in a natural unary cascade. The readable-code guardrail: name the specialised functions (emailOK, isPaid) at definition sites, because curried plumbing without names at call sites reads as parentheses soup. Form libraries and query builders industrialised exactly this: declared rules, staged application, uniform folding.

When the specialisation is used once, plain two-argument calls beat ceremony; when a family of tools is built from one definition, the curry pays for itself at the second specialist.`,
      },
      {
        title: "Memoised square computes once",
        body: `Code: let calls = 0; const memo = fn => { const cache = new Map(); return (...args) => { const key = JSON.stringify(args); if (!cache.has(key)) { calls++; cache.set(key, fn(...args)); } return cache.get(key); }; }; const sq = memo(x => x * x); sq(4) returns 16, sq(4) returns 16 again, and calls is still 1 — executed and asserted. Trace the hit path: second call serialises [4], finds the entry, and skips the multiplication entirely. Now the caveats as demonstrations: memoise a function reading a mutable counter object and the cached answer freezes the first observation; pass objects whose key order differs textually and JSON keys miss semantically equal arguments; let distinct calls accumulate forever and the Map becomes the memory chapter's unbounded cache.

Production shapes address each: primitive-argument keys directly, identity keys via WeakMap for objects, bounded eviction for long-lived tables, request-scoped caches for server work. Framework equivalents follow the same law with dependency identity as the key, which is why immutable state — fresh references only when inputs change — is the enabling precondition. The one-line verdict for reviews: memoisation is sound exactly where the wrapped function is pure, the key is faithful, and the table has a lifespan.

All three conditions visible in the diff, or the optimisation is a rumour.`,
      },
      {
        title: "Structural sharing proof by identity",
        body: `Code: const state = { user: { name: 'Ada' }, prefs: { theme: 'dark' } }; const next = { ...state, user: { ...state.user, name: 'Bo' } }; Executed assertions under node: next !== state is true; next.user !== state.user is true; next.prefs === state.prefs is true; state.user.name remains 'Ada'. Trace the economics from those facts: two objects allocated to change one leaf; every other branch shared, so a change-detector comparing prefs by reference answers 'unchanged' in O(1); rollback is free because the old tree was never touched. The mutated alternative — state.user.name = 'Bo' — fails all four facts at once: one object, shared identity everywhere, prior snapshots rewritten, detectors blind.

This is also exactly how immutable stores and React memoisation decide what to re-render, returning the pattern to the architecture chapter: fresh references flow only along changed paths. The shallow-copy warning rides along: { ...state } alone would share user too, so the nested rebuild is not decoration, it is the edit. Deep-freeze helpers and draft-based libraries automate the path rebuilding for large trees, but the identity contract they honour is the one demonstrated here line by line.`,
      },
      {
        title: "Result pipeline without a single throw",
        body: `Code: const ok = v => ({ ok: true, value: v }); const err = e => ({ ok: false, error: e }); function parseLen(s) { return s.length > 0 ? ok(s.length) : err('empty'); } Executed: parseLen('abcd') deep-equals { ok: true, value: 4 }; parseLen('') deep-equals { ok: false, error: 'empty' }. Extend mentally to the composition shape: step A returns Result, step B accepts the unwrapped value and returns Result; a chain helper feeds success onward and short-circuits failure, so the first error in sequence becomes the pipeline's error with position implicit in written order. Trace a file-pair reader rendered this way: both reads happen in the shell, their Results enter the core, combination logic is pure and total, and the shell converts the final Result to a thrown error only if its framework boundary demands unwinding.

TypeScript carries the same union with narrowing on ok, as the previous chapter's mapper showed. The discipline contrasts with exception-per-step code in one testable respect: failure cases are ordinary table rows — input, expected Result — writable without expect-throws choreography, and generated by property tests over arbitrary strings. Expected failures belong in the type; reserve throws for violated invariants nobody planned a channel for.`,
      },
      {
        title: "Inject the impurity; keep the function pure",
        body: `Before: function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : 'Good evening'; } — testable only at certain hours, the testing chapter's flake factory. After: function greeting(hour) { return hour < 12 ? 'Good morning' : 'Good evening'; } with the shell reading the clock and passing numbers in. The function became a vending machine: same hour in, same words out, table-testable exhaustively at 0, 11, 12 and 23.

The same surgery applies to randomness (inject a source function), logging (inject a sink), and storage (inject a reader). Trace the architecture that results: the shell owns exactly three effects — clock, dice, world-writes — named at the composition root where production wiring happens; the core contains none, so its tests need no fakes beyond plain arguments, and property generators can hammer every input boundary freely. This is dependency injection's functional form: parameters instead of container magic, explicit at every signature.

Review practice: any core function whose body mentions a global source of truth gets the same treatment on sight — lift the read into a parameter, move the read to the shell, and watch its test suite shrink from mocks to tables. Purity, pursued this locally, stops being a philosophy and becomes a refactoring with a before and after you can diff.`,
      },
    ],
    exam: [
      {
        question: "Practice: What makes an expression referentially transparent, and name two violators.",
        answer: `An expression is referentially transparent when it can be replaced by its value anywhere without changing program behaviour — f(2, 3) may be written as 6 everywhere, forever. Violators are expressions whose value depends on hidden state: Date.now() returns a different answer each evaluation, Math.random() samples an unseen stream, a counter increment changes subsequent readings, and a console.log inside an expression rewrites the world while pretending merely to describe it. Purity is the function-level version of the same property: same inputs, same output, no observable effects.

Its dividends are mechanical — memoisation is sound, tests are tables, parallel evaluation cannot race, and refactoring by substitution is safe. Whenever a supposedly pure helper misbehaves nondeterministically, hunt the smuggled read or write; transparency fails exactly where the audit list has an unlisted item.`,
      },
      {
        question: "Practice: Why is Object.freeze shallow, and what does structural sharing do instead?",
        answer: `freeze locks the top level's properties against reassignment but nested objects remain ordinary mutable objects — state.prefs.theme can still be rewritten through the frozen top. Deep immutability by freezing requires walking the tree to the leaves, which libraries and dev-mode helpers automate. Structural sharing solves the economics differently: never mutate at all, rebuild only the path to each change, and share every untouched subtree by reference.

Verified identities: the changed path gets fresh objects, untouched branches stay strictly equal to the old ones, and the old tree remains intact as a free snapshot. Freeze is a seatbelt for accidental writes; sharing is the drivetrain that makes immutable updates cheap enough to use everywhere. Confusing the two produces the classic bug: a 'copied' object whose nested drawer is still shared and still editable.`,
      },
      {
        question: "Practice: Currying versus partial application — distinguish with the validator example.",
        answer: `Currying transforms f(a, b) into f(a)(b): strictly one argument per call in order, so validate(isEmail) specialises the rule and awaits the value. Partial application fixes any subset of arguments in any positions and returns a function of the remainder — fix the rule and the options now, supply the value and the context later, regardless of order. Both erase arity gradually for pipeline composition; currying is the uniform mathematical transform with data conveniently last for stage-chaining, partial is the pragmatic specialiser.

The library world blurs the names freely; the professional distinction is granularity and order-freedom. Costs are shared: unfamiliar readers, longer traces, arity surprises. Deploy either where a family of specialists is built from one definition; write plain calls where a function is used once at one call site.`,
      },
      {
        question: "Practice: flatMap versus map — what does the extra flatten buy?",
        answer: `map applies a function and preserves nesting: mapping each order to its item ids yields an array of arrays, one per order. flatMap applies the function and flattens one level, yielding one continuous stream of ids — the shape downstream consumers usually want. The generalised principle is monadic sequencing: flatMap is map-plus-join, the operation that lets step results (arrays, promises, Results, options) feed the next step without wrapper-of-wrapper nesting. Promise chains flatten the same way when a reaction returns a promise; Result pipelines flatMap so failures short-circuit instead of nesting inside successes.

Selection rule: if the consumer wants per-item groupings, map; if the consumer wants the merged stream, flatMap. The one-level limit is also the honesty: deeper nesting needs explicit flattening passes, not hope.`,
      },
      {
        question: "Practice: When is memoisation a bug even though the function is deterministic today?",
        answer: `When any of its three preconditions can rot: purity (a future edit adds a clock read or mutates through a shared argument, and the cache begins serving fossil answers), key faithfulness (JSON serialisation conflates values that differ — key order, -0, undefined fields — producing confident wrong hits), or lifespan (an unbounded table in a long-lived process becomes the memory chapter's eternal cache leak). Determinism today is necessary and nowhere near sufficient. Defences: memoise only small pure leaves behind named wrappers; key primitives directly and objects by identity through WeakMap; bound or scope every table; and add a counter assertion in tests proving the wrapped body ran once per distinct input. If any precondition cannot be stated in the review thread, the cache is technical debt with a speed bonus.`,
      },
      {
        question: "Practice: Sketch the pure core and shell for a stock-price alert feature.",
        answer: `Shell: fetch quotes on a schedule (network effect), read the clock, deliver notifications, persist alert history — sequential, effectful, thin. Core: given a quote and thresholds as plain data, decide fired-or-not and compose the message text — pure, table-testable over boundary prices, time injected as a number parameter rather than read. The seam: the shell passes { symbol, price, minute } in; the core returns decisions as data; the shell performs what the decision says.

Tests for the core need no network doubles at all, and a changed threshold policy is a data change, not a refactor. Every smuggler found by audit — a Date read inside the decision, a console write inside the composer — is lifted to a parameter or expelled to the shell. That boundary, maintained deliberately, is the entire functional architecture claim in production clothing.`,
      },
    ],
    cheat: [
      "Pure: same inputs, same output, no observable effect — memoizable, parallel, table-testable.",
      "Referential transparency: replaceable by its value anywhere, behavior unchanged.",
      "Never write through received references; audit every read and write beside params and return.",
      "Immutable updates rebuild only the changed path; untouched branches shared by reference.",
      "Spread and freeze are shallow; deep safety is path rebuilding or draft libraries.",
      "Pipelines: filter selects, map projects, reduce folds from an explicit initial value.",
      "flatMap transforms and flattens one level — the sequencing operation for wrappers.",
      "Curry stages one argument at a time; partial fixes a subset in chosen positions.",
      "Memoise only pure functions with faithful keys and bounded lifespans.",
      "Options and Results carry absence and expected failure as typed values.",
      "Inject clocks, dice, loggers and readers as parameters; expel the rest to the shell.",
      "Pure core decides, imperative shell performs: test the core, mock the boundary.",
    ],
    recap: `Functional programming in JavaScript is a set of small, verifiable disciplines rather than a imported church: functions whose behaviour fits in their arguments, updates that rebuild only the changed path, pipelines that name their stages, specialisation staged by currying and partial application, caches that respect purity and lifespan, failures carried as typed values, and effects quarantined in a shell around a core that needs no mocks. The language permits every impurity while rewarding this restraint immediately — in tests that become tables, refactors that become substitutions, and bugs that lose their hiding places. Choose purity locally, at the leaves and boundaries first, and the architecture follows.`,
    code: {
      title: "Pipeline in one line",
      language: "javascript",
      code: `const total = orders.filter(o => o.status === 'paid').map(o => o.total).reduce((s, n) => s + n, 0);
console.log(total);`,
      explanation: `Select, project, fold — three named stages replace a loop and its mutable accumulator.`,
    },
    diagram: {
      title: "Pure core, imperative shell",
      caption: "The shell touches the world; the core only transforms data — tests live at the seam.",
      mermaid: `flowchart LR
  S[Shell fetches and writes] --> C[Pure core decides]
  C --> S`,
    },
  },
  "web-dev-javascript-and-typescript-design-patterns-in-javascript": {
    intro: `Think of design patterns as named dance steps for problems partners keep reenacting. Nobody needs the names to move, but a named step — this pause is a waltz dip, that lift is a tango throw — lets two dancers coordinate a complicated move in three syllables, and lets an audience recognise the shape the second time it appears. JavaScript rewore the classic steps in its own fabric over three decades: the module pattern became closures and ES modules guarding private state, the observer became every event emitter and hook on the platform, strategy became lookup tables replacing if-ladders, decorators became wrapper functions composing retries and memoisation, and proxies gave the language trapdoors under every property access.

Trace one now: a counter factory returns an object whose increment function closes over a private count — module, factory and closure in a single gesture, which is why pattern literacy in this language begins with recognising how few mechanisms everything reuses. This chapter teaches the steps by their forces, not their costumes: when a shape resolves competing pressures, what it costs, and which anti-patterns are born when the step is performed on every beat regardless of the music. Each pattern is executed in plain node so its behaviour is verified fact rather than vocabulary — a pattern you can run is a pattern you actually own.`,
    prereq: `Recall Modern JavaScript and Functional Programming in JavaScript before starting. Carry forward one idea: a factory is a function whose returned object or closure hides construction choices behind a small interface. If closure rooms or per-instance state are unclear, revisit Modern JavaScript; if pure transformations help you separate core logic from effects, revisit Functional Programming in JavaScript. Design Patterns in JavaScript names recurring arrangements of those parts in working code.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| First-class functions | Pass callbacks and strategies directly | JS rarely needs 5-class Java wrappers |
| Modules | ES modules are natural singletons | Prefer dependency injection for testability |
| Events | Understand pub/sub (\`EventTarget\`, \`EventEmitter\`) | Always unsubscribe listeners |`,
    foundations: `Patterns compress experience: a name that bundles a recurring force and its proven resolution into one discussable unit. Creational patterns govern object birth — the module pattern for private state behind a small public surface, factories that choose implementations by argument, constructors and classes wiring fields and prototype methods, and singletons where one instance is genuinely the requirement rather than a habit. Structural patterns compose objects — decorators wrapping behaviour behind the same interface, proxies intercepting access, adapters translating foreign interfaces at boundaries, facades simplifying subsystems.

Behavioural patterns distribute decisions — observers notifying subscribers without coupling, commands packaging actions as objects with undo, strategies swapping algorithms behind a table lookup, state machines declaring legal transitions between finite modes, chains and mediators routing work. In JavaScript the functional equivalents overlap heavily: higher-order functions absorb much of Command and Strategy, closures absorb module privacy, promises absorb observer coordination, and Proxy absorbs reactive observation. The anti-pattern ledger is as important as the catalogue: global event buses used as trash cans, observer chains where one click wakes forty handlers, inheritance ladders where composition belonged, singletons that imprison test isolation, and pattern-shaped ceremony applied where a plain function would do.

Names exist to start precise conversations; the moment a name ends thought instead of starting it, the pattern has curdled into cargo cult.`,
    concepts: [
      {
        title: "The module pattern: private state behind a small door",
        body: `The module pattern's force is encapsulation without ceremony: some state must exist, change, and yet be unreachable except through sanctioned operations. The JavaScript resolution is the closure from earlier chapters: an immediately-invoked factory or an ES module declares let n = 0 interior, then exports only inc () and get() returning a fresh object. Trace the privacy: no property path reaches n, destructuring the object yields functions only, and two instances tick independently because each factory call mints a new room.

This single shape underwrites counters, id generators, per-instance caches, configuration holders and sanitised state containers — pre-class JavaScript built entire libraries this way, and ES modules simply made the shop official. The cost accounting is honest: private state is invisible to debuggers inspecting the returned object (the shelves are not on the counter), and serialisation carries only what methods expose. When identity-based registries are needed alongside, WeakMap keyed by the public object restores a private side-table.

Choose the module pattern when invariants live in the state — a balance that may never go negative, a counter that must be monotonic — because the exported operations are the only doors, and doors can validate. Choose plain exported objects when the data is genuinely public record-keeping; privacy theatre on open data only adds fog.`,
      },
      {
        title: "Factories decide which object you get",
        body: `A factory centralises the choice every caller would otherwise repeat: given a kind argument, return the right implementation behind one interface. Trace the smallest honest version: makeLogger(level) returns a logger object whose output methods honour that level — console in one case, silent in another, queued in a third — while callers simply invoke log.info without branching. The force being resolved is variation with stable usage: creation knowledge (which class, which wiring, which defaults) lives in one place, and every call site stays ignorant of it.

Dependency-injection containers are factories with registries: resolve(token) consults a map of builders, so tests substitute fakes by registering different builders instead of rewriting constructors. The anti-force is sprawl: a factory per trivial object turns construction into a scavenger hunt, and factories returning unrelated shapes destroy the interface promise that justified them. Healthy factory signatures return one interface, accept the discriminating kind and genuine configuration, and keep their own branching in a table rather than a ladder where the kind set is open.

Singleton is the factory's limiting case — a lazy cached instance behind getInstance — legitimate for connection pools and configuration, hazardous wherever tests need fresh state per case; the cure is injection of the singleton through a factory-shaped seam so tests can substitute freely. Birth is a design decision; factories make it once, visibly.

\`\`\`widget
{"kind":"middlewarepipe","preset":"onion"}
\`\`\`

**Try it.** Step through the Chain-of-Responsibility / Middleware pattern and inject a failure at any layer to see clean short-circuiting in action.`,
      },
      {
        title: "Observer: tell everyone, and clean up after",
        body: `Observer resolves one-to-many notification without compile-time coupling: the subject maintains subscribers, subscribers register callbacks, and events fan out without the subject knowing who listens. The verified emitter in the worked examples implements the contract in twelve lines: a Map from event names to handler sets, on() returning an unsubscribe closure, emit() invoking the current set. Trace its lifecycle: subscribe to 'ping', emit 1 — recorded; unsubscribe; emit 2 — ignored.

That paired-off discipline is the pattern's whole moral, because every failure mode is a lifecycle failure. Unbounded accumulation pins closures and their captured component graphs (the memory chapter's listener leak), synchronous cascades turn one event into fifty re-entrant handlers, and cyclic emission loops a handler into itself. Node EventEmitters, DOM addEventListener, framework stores and reactive hooks are all this shape at industrial scale, with the same rules.

Production hardening follows mechanically: every on pairs with an off in a cleanup path, delivery semantics are chosen deliberately (immediate for tight feedback, queued or microtask-batched for cross-component storms), handler errors are isolated so one bad subscriber cannot silence the rest, and listener counts get monitored where unbounded growth is possible. The pattern enables the platform; the unsubscribe contract keeps it from becoming the leak. Any subscription without a teardown path is a bug filed in advance.`,
      },
      {
        title: "Strategy tables replace if-ladders",
        body: `The strategy pattern moves a decision out of branching code into a lookup: kind in, behaviour out. Trace the quota ladder from the worked examples: if plan is free then 5, else if pro then 50, else if team then 500 — replaced by a QUOTAS table keyed by plan with a default for the unknown. Adding a business plan becomes adding a row, never editing the function; the exhaustiveness question becomes a data question a reviewer can audit in one screen.

Sorting by named choice, pricing by customer segment, rendering by platform, validation by schema kind — all are strategy tables whose keys enumerate the domain. TypeScript sharpens the pattern: keying the table by a union type makes a missing entry a compile error, closing the ladder's classic 'forgot the new branch' wound. The contrast with the state pattern matters for examinations and design alike: strategy is chosen by the caller and stays fixed for the operation; state transitions itself per event.

Costs are mostly naming discipline — table keys become public vocabulary — and the temptation to table-ise two-branch trivia into premature abstraction. The tell that a ladder wants to become a table is edit pressure: when the same if-chain gains its third branch from a third feature request, the branches were data all along. Higher-order functions are strategy's functional dialect; a comparator passed to sort is a strategy chosen at the call site.`,
      },
      {
        title: "State machines declare the only legal moves",
        body: `A state machine replaces boolean soup with a transition table: a finite set of named states, and for each state the events it accepts and the state each event reaches. Trace the fetch lifecycle: idle accepts run going to loading; loading accepts success to done and failure to error; done accepts run back to loading or reset to idle; error accepts retry to loading or reset. A lookup fetcher[state][event] either yields the next state or — the pattern's teeth — throws on the unlisted move, converting 'stuck spinner forever' bugs into loud errors at the illegal transition.

The deeper win is representational: modelling UI or protocol state as tagged unions or table rows makes impossible combinations unrepresentable, where isLoading-plus-isError-plus-isSuccess flag triples permit nonsense the machine forbids by construction. Every multi-modal system — media players, form wizards, websocket sessions, payment flows, order fulfilment — is finite-state whether its code admits it or not; the pattern merely writes the truth table down where reviewers can audit completeness. Costs: transitions that cross-cut states (logging, analytics) need side channels, and genuinely unbounded state (a document's content) belongs in data, not in the machine's state set.

The design ritual is completeness: enumerate states, enumerate events, fill every cell including the rejections, and let the table — not scattered ifs — be the specification the tests assert against.`,
      },
      {
        title: "Decorators wrap behaviour without changing the face",
        body: `A decorator keeps the interface and changes the behaviour: memoisation, logging, retry, timeout, tracing — each wraps a function and returns a function of the same shape, so callers never learn anything happened. Trace the retry wrapper verified in execution: withRetry(fn, tries) awaits fn, catches, retries up to budget, rethrows the last error; a flaky function failing twice then succeeding resolves on the third attempt with the counter proving exactly three calls. Composition order is policy in disguise: retry outside auth means fresh credentials per attempt generator, retry inside exposes one auth context across attempts — the stacking order encodes a decision a reviewer must be able to read.

Memoisation is the same shape pointed at pure functions (the functional chapter's cache, re-dressed), and tracing decorators explain why middleware pipelines feel like pattern incantations: each layer is a decorator on the next handler. The hazards are opacity and multiplication: five invisible wrappers turn a stack trace into archaeology, and decorators that alter argument or return shapes break the same-interface promise that justified them. Discipline: one named wrapper per concern, canonical stacking order documented at the composition root, and errors annotated (attempt count, original cause) rather than swallowed.

When a behaviour must apply to many functions uniformly, decorate; when it belongs to one function's meaning, write it inside that function where readers actually look.`,
      },
      {
        title: "Proxy intercepts the doorway itself",
        body: `Proxy (ES2015) interposes a handler between code and a target object: traps for get and set fire on every property crossing. The verified validation proxy wraps a person object; setting age to 31 passes through the trap and stores; setting age to -1 throws a TypeError from the trap before the target is touched. Trace the leverage: validation at assignment time rather than at use time, lazy materialisation on first read, observability of every access for reactive systems — Vue, MobX and friends built reactivity on exactly this trapdoor once engines made it fast enough.

The same machinery answers needs plain objects cannot: dictionaries that invent defaults, objects that forbid unknown keys, capability wrappers that revoke access by disabling traps. Costs are real and should be priced: identity becomes surprising (proxy !== target yet behaves alike), enumeration and serialisation follow the target with trap-mediated quirks, and proxy-of-proxy stacking multiplies latency and confusion. Revocable proxies add the lifecycle tool — revoke() permanently disables the doorway, the pattern behind capability systems and test doubles that must die on schedule.

The selection rule: reach for Proxy when per-access behaviour is the requirement — validation, reactivity, lazy virtualisation — and keep plain objects for data that merely sits there being read. Every trap is code executing on someone else's property access; earn it case by case.`,
      },
      {
        title: "Commands package actions; adapters translate at borders",
        body: `Two structural patterns share a boundary theme. Command packages an action as an object — execute, undo, description — so gestures become uniform entries on a stack: do pushes and executes, undo pops and reverses, redo re-pushes. Editors, drawing tools, bulk operations and macro systems are command stacks with persistence; the alternative, undo fields scattered through components, fails the first atomic multi-field revert.

Snapshot-based undo (store the prior state) trades memory for simplicity; inverse-operation undo trades correctness risk for compactness — choose by the cost of the state. Adapter answers the interface version of the same problem: translate a foreign shape once at the border so domain code never sees it. The verified translation converts a legacy record { dt, mins } into the domain { date, durationMinutes } in one function; gRPC-to-REST bridges, date-library swaps and legacy XML consumers are the same move at larger scale.

The pairing principle: commands make behaviour manipulable as data inside the system; adapters make foreign data presentable as native at the edge. Both fail by sprawl when misapplied — command objects for every function call is ceremony, and adapters sprinkled per call site instead of one border translation is leakage with extra steps. One stack, one border: the discipline is placement, not enthusiasm.

> **Common traps.** Over-engineering simple functions into AbstractFactoryBean hierarchies. In JavaScript/TypeScript, a plain record of functions (\`Record<Mode, Handler>\`) is already a clean Strategy pattern.

**Quick self-check.** How does replacing a 200-line \`switch\` statement with a typed Strategy map (\`Record<Provider, PayFn>\`) make adding a new payment provider safer?`,
      },
    ],
    worked: [
      {
        title: "Private counter through the module pattern",
        body: `Code: const Counter = (() => { let n = 0; return { inc() { return ++n; }, get() { return n; } }; })(); const c = Counter; c.inc(); c.inc(); Running this shape under node returns get() === 2, and no expression in the language reads the private n from outside: c.n is undefined, Object.keys(c) lists only inc and get. Trace the mechanism: the IIFE's scope is the shop; the returned object is the counter staff; n is a shelf with no door except the two functions closing over it. Two calls to the factory produce independent counters — the factory pattern nested inside the module pattern, as the concepts promised.

ES modules write the same shop declaratively: a module-scope let with exported operations, which is where modern codebases put it. The testable consequence: invariants are enforceable because every mutation passes through inc — add bounds, audit logging or persistence inside inc and encapsulation holds everywhere at once. When reviewers ask where the count lives, the honest answer is 'inside the closure', which is a complete answer rather than an apology: lifetime follows the returned object, dies with it, and leaks only if subscribers pin the object — the lifecycle rules from the observer concept apply unchanged.`,
      },
      {
        title: "Emitter with paired unsubscribe",
        body: `Code shape executed and asserted under node: class Emitter with a Map of sets; on(ev, fn) creates the set if needed, adds fn, and returns () => set.delete(fn); emit(ev, ...args) iterates the current set. Trace: const off = em.on('ping', v => seen.push(v)); em.emit('ping', 1) records [1]; off(); em.emit('ping', 2) leaves seen at [1] — the unsubscribe closure is the whole teardown contract in one returned function. Production hardening adds error isolation (wrap each handler so one thrower cannot silence later subscribers), count visibility (warn past a listener threshold instead of discovering the leak in a heap snapshot), and queued delivery options when cascades threaten.

Framework bindings express the identical contract: effect cleanups unsubscribe, AbortSignal listeners remove themselves on abort, and store subscriptions return their removers. The worked trace's second emission being ignored is not a detail; it is the pattern's acceptance test. Any emitter integration whose cleanup path cannot demonstrate a silenced post-teardown emission is an unfinished subscription.

Names for the parts aid reviews: subject owns the registry, subscribers own their unsubscribe handles, and the composition root owns calling them deterministically at teardown.`,
      },
      {
        title: "Quota table and sort strategies",
        body: `Before: function quotaFor(plan) chains if free then 5, pro then 50, team then 500, with a silent fall-through for anything else. After: const QUOTAS = { free: 5, pro: 50, team: 500 }; const quota = QUOTAS[plan] ?? 5; Trace the improvement across three audits: adding business at 5000 is one row; typo safety is a data review (the table is the specification); the unknown-plan default is an explicit policy at the lookup rather than an accidental fall-through. Sorting uses the same shape: const strategies = { byName: (a, b) => a.name.localeCompare(b.name), byTotal: (a, b) => b.total - a.total }; rows.sort(strategies[choice]) — the choice is validated or typed at the boundary, and the sort call never learns which algorithm ran.

TypeScript keys such tables by union types so a missing member fails compilation; in plain JavaScript a registry checked at startup (every declared plan has a quota) plays the same sentinel role. The exam-grade distinction from the concepts: strategy is selected once by the caller for an operation, unlike state which transitions per event. When the third branch arrives for the third feature, the ladder was a table all along — perform the refactor while the branches are still parallel in the diff, where the transformation reads as obviously semantics-preserving.`,
      },
      {
        title: "Fetch state machine rejects illegal moves",
        body: `Code: const fetcher = { idle: { run: 'loading' }, loading: { success: 'done', failure: 'error' }, done: { run: 'loading', reset: 'idle' }, error: { retry: 'loading', reset: 'idle' } }; const next = (s, e) => { const t = fetcher[s]?.[e]; if (!t) throw new Error(s + ' cannot ' + e); return t; }; Trace legal flow: next('idle','run') is 'loading', next('loading','success') is 'done'. Trace the saved incident: next('idle','success') throws instead of rendering a success screen with no data — the exact stuck-spinner class the table exists to kill. The pattern's audit value is completeness made visible: every state row lists its events, every missing cell is a decision (throw) rather than an oversight, and tests can iterate the table itself asserting the documented transitions.

Extensions compose without disturbing the core: transition side effects (analytics on entry) attach at the machine level, guards (only retry if attempts remain) consult context before lookup, and tagged-union typing (done carries its data) makes invalid payloads unrepresentable alongside invalid moves. Finite does not mean small: order lifecycles and protocol sessions scale the same table idiom to dozens of cells. What matters is that legality lives in one auditable artefact instead of ifs distributed across components that each invented a partial truth.`,
      },
      {
        title: "Retry decorator against a flaky function",
        body: `Code executed under node: async function withRetry(fn, tries) { let last; for (let i = 0; i < tries; i++) { try { return await fn(); } catch (e) { last = e; } } throw last; } let attempts = 0; const flaky = async () => { attempts++; if (attempts < 3) throw new Error('no'); return 'done'; }; await withRetry(flaky, 3) resolves 'done' and attempts is exactly 3. Trace the contract: success short-circuits returning immediately; failure records the error and loops while budget remains; exhaustion rethrows the last error, preserving its identity for the caller's handling. Compare the inline version — try/catch woven through business logic — with the decorated one: the caller reads await withRetry(() => charge(...), 3) and the resilience policy is visible, named and reusable across every flaky operation in the system.

Refinements in production: backoff delays injected as a sleeper (the testing chapter's seam), retryability classification so permanent errors fail fast, and attempt annotation on the final throw. Composition order reappears as policy: logging outside retry reports once per operation; logging inside reports per attempt — choose deliberately at the composition root and comment the order. The decorator's elegance is precisely that stacking reads as nesting, and nesting is a policy a reviewer can dispute productively.`,
      },
      {
        title: "Proxy validation and legacy adapter, verified",
        body: `Proxy half: const person = new Proxy({ age: 30 }, { set(t, p, v) { if (p === 'age' && v < 0) throw new TypeError('age must be >= 0'); t[p] = v; return true; } }); person.age = 31 stores 31; person.age = -1 throws TypeError — both executed under node. Trace the trap's moment: the assignment expression reaches the handler before the target, the guard v<0 vetoes by throwing, and legal writes pass through returning true to confirm the assignment. Validation thereby lives at the mutation doorway for every writer, present and future, instead of being re-audited at every reader.

Adapter half: function adaptLegacy(r) { return { date: r.dt, durationMinutes: r.mins }; } converts { dt: '2026-12-06', mins: 90 } into the domain shape, asserted deep-equal in verification. Trace the border discipline: the legacy field names dt and mins appear in exactly one function; every consumer beyond it speaks date and durationMinutes, so retiring the legacy source later touches one seam. Pairing the two halves makes the structural theme concrete: Proxy governs behaviour at the edge of an object; Adapter governs translation at the edge of a system.

Both are border instruments, and borders — not middles — are where both belong.`,
      },
    ],
    exam: [
      {
        question: "Practice: Which pattern guarantees a single instance, and how do tests survive it?",
        answer: `Singleton: a module-level instance or a lazily cached static, guaranteeing one shared object per process — correct for connection pools, configuration and registries whose identity is the requirement. Test survival requires the seam, not hope: inject the singleton through factories or parameters so tests substitute fresh fakes, or provide an explicit reset the suite calls in setup. The failure mode without the seam is order-dependent tests poisoned by shared state, the process-level version of the closure leak.

Modern module systems already make the module itself a singleton per process, so most 'singleton' code is module-level state with honest naming. The exam point is the caveat: the pattern's guarantee is about identity, and identity is exactly what test isolation must be able to suspend — design the injection when you adopt the guarantee.`,
      },
      {
        question: "Practice: What does Observer enable, and what is its principal hazard?",
        answer: `Observer enables one-to-many notification with zero compile-time coupling between subject and subscribers: the subject maintains a registry, subscribers register handlers, and events fan out to whoever is listening — the platform's event systems, stores and hooks are this shape. The principal hazard is lifecycle: subscriptions without teardown accumulate closures, pin component graphs and cascade re-entrantly, converting a communication pattern into the memory chapter's leak taxonomy. Mitigations are mechanical: paired on/off contracts exercised in cleanup, listener-count visibility, error isolation per handler, and queued delivery where synchronous cascades threaten.

The acceptance test from the worked example distils it: after unsubscribe, emissions must be provably ignored. Enablement without the paired contract is a leak filed in advance.`,
      },
      {
        question: "Practice: How do State and Strategy differ?",
        answer: `Both substitute behaviour behind an interface, but along different axes. Strategy is chosen once by the caller for an operation and remains fixed while it runs: sort algorithm by input size, pricing policy by plan, renderer by platform — a table keyed at the call site. State is entered and exited per event under the machine's own transition table: a fetcher moves idle to loading to done, a wizard advances steps, a socket reconnects — the current state determines which events are legal and what happens next.

The one-liner examiners love: strategy answers 'which algorithm shall I use', state answers 'what am I allowed to do now'. Misapplying either produces the signature bugs: strategy tables growing transition logic, or state machines re-selected per call like algorithms. Name the axis first; the pattern follows.`,
      },
      {
        question: "Practice: What problem does Adapter solve that a finder-replace at call sites does not?",
        answer: `Adapter concentrates interface translation at one border: the foreign shape (legacy field names, a gRPC payload, another date library's objects) is converted once into the domain's native shape, and every consumer beyond the border speaks only domain language. Scattered call-site conversions leak the foreign vocabulary into the whole codebase, so retiring the legacy source becomes a migration instead of a one-function edit — the verified { dt, mins } to { date, durationMinutes } translation exists exactly once. Adapters also own the validation and defaults of the incoming shape, making the border the audited checkpoint.

The principle generalises: translate at boundaries or drown in leaky abstractions. One seam, tested directly, beats twenty small conversions nobody owns.`,
      },
      {
        question: "Practice: Two decorators — retry and logging — can stack two ways. Why does order matter?",
        answer: `Order is observable policy. Logging outside retry emits one entry per logical operation, with final outcome; logging inside retry emits one entry per attempt, flooding logs but exposing transient failure patterns. Retry outside a timeout wrapper restarts the clock per attempt; timeout outside retry bounds total elapsed including retries.

Neither order is universally correct — the composition root must choose per operation semantics and comment the stacking, because decorators are invisible at call sites unless the stack itself is documented as code. The same Interface-preserving property that makes decorators composable makes their order easy to overlook; treat the composition site as a design artefact in review, with the same scrutiny as a state table's cells.`,
      },
      {
        question: "Practice: Undo via snapshots versus inverse operations — choose per what?",
        answer: `Snapshots (memento-flavoured commands storing prior state) cost memory proportional to state size per entry but are trivially correct for arbitrary mutations — the safe default for documents and complex forms. Inverse operations (each command knows its reverse: insert-text undoes delete-text) cost memory proportional to the change but demand a correct inverse per operation, where a flawed inverse corrupts history silently. Choose by state size, mutation complexity and history depth: small documents and infrequent undo favour snapshots; streaming text editors with long histories favour inverses with compaction.

Hybrid systems snapshot periodically and invert between them. The command pattern itself — action as object with execute and undo — is orthogonal: it buys uniformly stackable, replayable, serialisable gestures, which is the precondition for either undo arithmetic to work at all.`,
      },
    ],
    cheat: [
      "Module pattern: closure or ESM exports guard private state behind validated operations.",
      "Factory centralises creation choice; callers see one interface, tests substitute builders.",
      "Singleton guarantees identity; inject it or reset it or tests share poisoned state.",
      "Observer: every on pairs with an off; post-teardown emissions must be provably ignored.",
      "Strategy: caller-chosen algorithm behind a table keyed by kind; add rows, not branches.",
      "State: machine-chosen moves; the transition table is the spec and throws on illegal events.",
      "Decorator: same interface, wrapped behaviour; stacking order is policy — document it.",
      "Proxy traps get and set at the doorway: validation, reactivity, lazy access live there.",
      "Command packages execute and undo as data on a stack; snapshots vs inverses by cost.",
      "Adapter translates foreign shapes once at the border; domain code never learns them.",
      "Higher-order functions absorb much of Command and Strategy in functional dress.",
      "Pattern names start conversations; ceremony without a force is cargo cult.",
    ],
    recap: `JavaScript patterns are few mechanisms in many costumes: closures guarding private rooms, tables replacing ladders, registries fanning out events, wrappers stacking policies, trapdoors intercepting access, stacks packaging actions, and borders translating dialects. Learn each step by the force it resolves and the lifecycle it demands — above all the unsubscribe, the transition table's illegal cells, and the decorator stack's order — and the catalogue stops being memorisation. The anti-patterns then recognise themselves: subscriptions without teardowns, singletons without seams, ladders that were tables, and names recited where a plain function was the honest answer.`,
    code: {
      title: "Strategy table in TypeScript",
      language: "typescript",
      code: `const strategies = {
  byName: (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name),
  byTotal: (a: { total: number }, b: { total: number }) => b.total - a.total,
};
rows.sort(strategies[choice]);`,
      explanation: `A key selects the algorithm; adding a strategy adds a row, never edits the sort call.`,
    },
    diagram: {
      title: "Strategy substitution at the call site",
      caption: "One interface, interchangeable algorithms — selected by key, fixed for the operation.",
      mermaid: `flowchart LR
  C[Caller picks key] --> T[Strategy table]
  T --> A[Algorithm A]
  T --> B[Algorithm B]`,
    },
  },
  "web-dev-javascript-and-typescript-javascript-memory-and-garbage-collection": {
    intro: `Picture the heap as a very large hotel whose rooms are objects, and the garbage collector as a night clerk who only empties rooms nobody is currently registered as occupying. Trace one ghost story: a modal dialog is removed from the page — lights off, furniture gone — yet the hotel still bills for its rooms, because a global event registry kept the guest's name on its clipboard in a closure. The room was never vacated from the clerk's point of view; reachability, not visibility, is the lease.

Every memory leak in JavaScript is some version of that story: a listener nobody unsubscribed, a cache that only grows, a timer still ticking for a screen that no longer exists, a closure holding a megabyte array because it needed a length. This chapter teaches the clerk's actual rules — generational scavenging for the young, mark-and-sweep for the tenured, reachability roots at globals, stacks and live closures — then the seven stubborn leak classes with their retainer-path hunts, the weak collections that let keys die on schedule, and the profiling rituals (snapshot diffs, allocation timelines, Node's heap-versus-RSS ledger) that turn 'the tab grows' into a named function holding a named reference. Memory work has the best payoff curve in performance engineering: leaks read as pauses and stutters long before they read as crashes, and every ghost found is a frame budget refunded forever.`,
    prereq: `Recall Modern JavaScript, Async JavaScript and the Event Loop, and Design Patterns in JavaScript before starting. Carry forward one idea: a value stays alive while any reachable name, closure, timer or listener still points to it. If closure capture is shaky, revisit Modern JavaScript; if pending callbacks seem puzzling, revisit Async JavaScript and the Event Loop. JavaScript Memory and Garbage Collection turns that reachability idea into leak hunting with snapshots and bounded caches.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| References | Objects live on the heap; variables hold references | GC frees unreachable objects |
| Closures | Closures keep referenced outer variables alive | Release timers and listeners on unmount |
| WeakMap | Weak keys do not prevent garbage collection | Great for per-object metadata caches |`,
    foundations: `V8 manages the heap generationally: a young generation where most objects are born and die quickly, cleared by cheap copying scavenges in roughly a millisecond; survivors promote to an old generation reclaimed by mark-sweep-compact passes that trace reachability from roots — globals, the current call stack, live closure environments, native handles. Anything unreachable from every root is garbage; anything reachable, however invisible on screen, is alive by definition. Large objects and array buffers live in their own spaces, and Node adds ledgers beyond the JavaScript heap: RSS counts the whole process residency, external counts native and Buffer memory outside V8's heap, arrayBuffers counts off-heap typed storage.

WeakMap and WeakSet hold keys weakly — entries evaporate when the key object becomes otherwise unreachable — and are deliberately non-enumerable. Leak classes recur with metronomic regularity: detached DOM retained by JavaScript references, accidental closure capture of large structures, unbounded caches, listeners never removed, interval and timeout chains never cleared, detached methods pinning their receiver, and module-level registries that only append. DevTools Memory tooling — heap snapshots with shallow and retained sizes, comparison views, allocation timelines — plus Node diagnostics (process.memoryUsage, inspector heap snapshots, diagnostic reports, event-loop delay monitors) provide the evidence trail.

The governing law: the engine decides when collection happens; your code decides what is reachable, and therefore what survives.`,
    concepts: [
      {
        title: "Reachable means alive: roots are the lease registry",
        body: `Garbage collection begins from roots: the global object, every frame on the current stack, every closure environment a live function references, and native structures such as pending timers and listeners. From roots, the collector traces references transitively — a root pointing at a component points at its fields, its DOM subtree, its caches, everything those touch. Trace the hotel story in reference terms: window is a root; window's event registry holds a handler closure; the closure's environment holds the modal object; the modal holds its detached subtree.

Remove the modal from the document and nothing in the trace changed, because the document was never the lease — the registry chain is. Cutting any single link — unsubscribe the handler, delete the registry entry — makes the whole subgraph unreachable and collectable at the next pass. This model has a liberating corollary: you never manage freeing, only reachability.

Assigning null, removing listeners, bounding caches and clearing timers are all the same act viewed from different angles: shortening root paths. The debugging corollary is equally direct: every leak has a retainer path from a root, and the heap snapshot's Retainers panel prints exactly that path. Ask not 'why is this alive' in the abstract; ask 'which root, through which closures, through which fields' — the answer is always enumerable, and the fix is always severing the link you own.`,
      },
      {
        title: "Young objects die cheap; survivors earn scrutiny",
        body: `Generational collection exploits one empirical law: most objects die young. New allocations land in the young generation; a scavenge copies the handful of survivors into semi-spaces — microseconds-to-millisecond work — and abandons the rest wholesale. Objects surviving repeated scavenges promote to the old generation, where mark-sweep-compact eventually traces the whole tenured set: more thorough, more expensive, and the source of the pauses users feel when old-gen growth outruns the frame budget.

Large arrays and buffers bypass promotion into dedicated spaces. The cost model your code controls is allocation rate and survival intent. Every temporary from a map inside a render loop, every closure minted per mousemove, every string concatenated in a hot path is a young object whose fate depends on whether anything references it at the next scavenge.

Short-lived is fine and cheap; the pathologies are mass promotion (a cache quietly admitting everything to old generation) and churn spikes that force collections inside interaction handlers. You cannot invoke a full collection from portable code — deliberately, since stop-the-world buttons would be wielded against users; debug flags expose it for profiling only. The engineering levers are therefore preventive: allocate less in hot paths, drop references early, reuse buffers where identity allows, and keep long-lived structures deliberately bounded.

Heap-versus-process accounting in Node completes the picture: a healthy V8 heap inside a growing RSS usually means native or Buffer memory — external and arrayBuffers in memoryUsage — not a JavaScript leak at all.

\`\`\`widget
{"kind":"tsnarrowing","preset":"gc"}
\`\`\`

**Try it.** Toggle between a forgotten \`window.addEventListener\` and proper \`AbortController\` cleanup to see how a single GC root pins a 4 MB detached DOM tree.`,
      },
      {
        title: "A closure keeps its whole neighbourhood",
        body: `The accidental-capture trace is the chapter's canonical ghost: a factory loads a megabyte array, returns a closure that reads only its length, and now the array lives exactly as long as the returned function — which may be a listener registered for the application's lifetime. The closure's contract is to its whole birth environment, not to the variables it textually mentions; engines optimise dead variables away in favourable cases, but captured-and-referenced neighbourhoods survive intact. Generalise the trace: an event handler closing over a component pins the component, its props, its DOM subtree and everything they reference; a promise chain capturing a request scope pins it past response; a debounce timer captures the search screen that spawned it.

The fix is scope hygiene, not fear: copy the primitive you need out of the large structure before closing (const n = data.length; return () => n), narrow handler captures to the fields actually used, and give every long-lived closure a teardown that releases its registry entry. Detection leans on the snapshot retainer path again: a huge array whose retainer is a small innocent closure is the leak's signature, readable at a glance once you know to look. WeakMap keyed by the component object is the disciplined alternative for side-data: metadata attaches to identity and evaporates with it, requiring no manual severing.

Closures are the language's finest tool for lifetime control — every tool that controls lifetime can also misplace it, and capture scope is where the misplacement hides.`,
      },
      {
        title: "Detached DOM is alive while JavaScript remembers it",
        body: `Detached means removed from the document tree, not removed from memory. Trace the classic: a node is appended, listeners and application objects attach through closures referencing the node and its parent chain, then the node is removed from its parent — the tree forgets it, but every JavaScript reference remains a lease. Heap snapshots filter these survivors by the Detached classification, often with startling retained sizes: a modal, a chart canvas, a whole routed screen.

The retainer walk then names the holder — the global registry from the introduction, a timer closure, a cache keyed by the node — and the fix severs that specific link: unsubscribe in the component's unmount cleanup, delete the cache entry keyed by the node, clear the interval whose callback captured the subtree. Frameworks automate fragments of this (effect cleanups, router teardown), and the residual leaks are almost always at the seams frameworks cannot see: manual addEventListener calls, third-party widgets registering global handlers, imperative caches beside the declarative tree. Node has its own detached-node dialect — registry objects, WeakMap misuse and virtual-tree zombies surviving as retained subtrees.

The ritual endures across runtimes: snapshot, drill the UI action that grows memory, snapshot again, filter Detached, walk retainers to your function, sever, re-snapshot to prove zero growth. A leak claim without the before-and-after snapshot pair is a hypothesis; with the pair it is a closed incident.`,
      },
      {
        title: "Caches need an eviction promise or they are leaks",
        body: `An unbounded cache is a leak with good intentions: every key ever loaded is retained forever, and production dutifully serves terabytes until the process dies. The fix taxonomy is finite and worth choosing deliberately per cache. Bounded LRU keeps the hottest N entries: Map insertion order doubles as recency order — get() deletes and re-sets to refresh, set() at capacity evicts the eldest key — a fifteen-line class verified by execution in the worked examples.

TTL expiry stamps entries and sweeps lazily or periodically, fitting price lists and session data with natural lifetimes. WeakMap keyed on target objects auto-evicts when the target dies, fitting per-object metadata with no enumeration needs. Periodic flush on route change or deploy fits caches whose correctness window is a session.

Bounded keyspaces (a fixed prefix set, flattened string keys from enumerated domains) prevent growth structurally. The review questions are always the same two: what is the eviction policy, and who chose the size? Silence to either is the bug, however delightful the hit rate.

Sizing arithmetic belongs to the domain: hot-key working sets, memory budgets per replica multiplied across the fleet, and hit-rate curves usually flatten well before intuition's favourite round number. A cache is a promise to forget; write the forgetting mechanism before the remembering one, and the hit rate becomes a tuning knob instead of a countdown to out-of-memory.`,
      },
      {
        title: "Timers and listeners pin whatever they touch",
        body: `Every setInterval, pending setTimeout and addEventListener is a root with a callback attached, and the callback's closure drags its whole environment behind it. Trace the poller: an interval fires every five seconds capturing the current route's data loader; navigation happens without clearInterval; now two pollers run, then three, each pinning its screen's graph — memory climbs stair-step with every visit, and network traffic multiplies in parallel. The Node dialect is worse: live intervals and sockets are active handles keeping the process itself alive, so a forgotten poller converts graceful shutdown into a hang and a health check into a liar.

The discipline is pairing, taught everywhere and honoured unevenly: every subscription returns or registers a teardown — clearInterval in effect cleanup, removeEventListener with the identical function reference, AbortController.abort() for fetch listeners — executed at unmount, route change and shutdown. Recursive setTimeout polling needs its kill switch carried in the chain (a cancelled flag or controller checked each round), because the next tick is scheduled from inside the closure that must be stopped. Browser throttling softens but does not save: hidden tabs slow timers to roughly once a second, reconciling nothing while closures accumulate.

The heap-snapshot signature is consistent — timer and listener retainers above component graphs. Pair creation with destruction at birth, in the same scope, with the handle variable named: the pattern is boring precisely because it works.`,
      },
      {
        title: "Weak collections let keys die on schedule",
        body: `WeakMap and WeakSet invert the retention contract: entries are held weakly, so when a key object becomes unreachable everywhere else, the entry vanishes at the next collection with no code executing. Trace the verified shape: set a metadata object under a key, get it back by identity, delete returns true — the map behaves normally until the key dies, at which point the entry evaporates silently. Non-enumerability is the price and the point: you cannot list keys you do not independently hold, which structurally prevents the leak-by-registry pattern.

The canonical uses follow: private per-object data (the modern replacement for expando properties), cache metadata keyed by DOM nodes or request objects, emoji-to-handler registries in compilers, memo tables keyed by object arguments. FinalizationRegistry extends the idea for native resources: register an object with a cleanup callback that runs when the object is collected, for releasing handles the collector does not know about — with the understanding that timing is eventual and the callback must not resurrect the dead. The discipline is choosing weakness deliberately: if entries must outlive independent references to keys, WeakMap is the wrong tool and an explicit eviction policy is the honest one; if lifetime should track the key's, weakness removes the entire cleanup obligation.

Reachability cuts both ways, and weak collections are how you sign the lease in disappearing ink.`,
      },
      {
        title: "Profile before you blame: snapshots, timelines, ledgers",
        body: `Memory diagnosis is an evidence discipline with three instruments. Heap snapshots freeze the reachable graph: filter by Detached for DOM ghosts, sort by retained size for the largest anchored subtrees, and walk Retainers from any suspect back to a root — the path is the diagnosis. Comparison snapshots (baseline, drill the suspect action N times, snapshot again) turn growth into a diff with the delta objects named, converting 'the tab leaks' into 'the modal registry grew by 24MB across forty opens'.

Allocation timelines show which function allocated during the drill, catching churn that snapshots after the fact forgive. Node adds its process ledgers: heapUsed tracks the V8 heap, rss the total residency, external the native and Buffer memory outside it, arrayBuffers the off-heap typed storage — a growing heapUsed with flat external is a JavaScript retention story, while flat heapUsed with growing external points at Buffers, sockets or native addons. Event-loop delay monitors (patched timers measuring callback lateness) connect memory pressure to user-visible pauses, since GC and blocking allocations announce themselves as latency.

Production caution applies: heap snapshots pause and bloat, so capture deliberately in staging or on suspicion with size awareness, never as ambient telemetry. The reframed law from the Node chapter rides along: module-level state is per-process, pools multiply across replicas, and a leak's blast radius is fleet size times per-process growth — memory arithmetic is capacity arithmetic. No profile, no blame: the retainer path or the ledger decides.

> **Common traps.** Caching unbounded objects in a module-level \`Map\` or forgetting to clear \`setInterval\` / \`window\` listeners on component unmount — causing steady heap growth until the tab or Node process crashes with OOM.

**Quick self-check.** If an object is no longer visible on screen, why might V8's Mark-and-Sweep garbage collector still refuse to free it?`,
      },
    ],
    worked: [
      {
        title: "LRU in fifteen lines, eviction verified",
        body: `Code: class LRU { constructor(cap) { this.max = cap; this.map = new Map(); } get(k) { if (!this.map.has(k)) return undefined; const v = this.map.get(k); this.map.delete(k); this.map.set(k, v); return v; } set(k, v) { if (this.map.has(k)) this.map.delete(k); else if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value); this.map.set(k, v); } } Executed trace with capacity 2: set a, set b, get a (refreshing it to newest), set c — b, now eldest, is evicted; get('b') is undefined while get('a') and get('c') return their values. Map's insertion order is doing the bookkeeping: delete-plus-set moves a key to the tail, and keys().next() names the head for eviction. Every cache in a codebase can adopt this exact class — parsed queries, image derivatives, exchange rates — resolving the eviction-policy review question structurally.

Sizing guidance from the concept: measure the hot working set, set capacity at the knee of the hit-rate curve, and multiply by replica count before admiring the per-process number. TTL variants add a timestamp to values and sweep on access. The unbounded alternative needs no code shown: it is the default Map the moment eviction is forgotten, and production uptime is its trigger condition.`,
      },
      {
        title: "WeakMap metadata that frees itself",
        body: `Code: const wm = new WeakMap(); const key = { id: 1 }; wm.set(key, { label: 'x' }); wm.get(key).label is 'x', wm.has(key) is true, wm.delete(key) is true, wm.has(key) is false — executed under node. Trace the lifecycle that matters: while key is referenced, metadata is reachable by identity; when the last strong reference to key drops, the entry becomes collectable with no cleanup code anywhere, which is the entire advantage over a Map whose entries persist until manually deleted. Canonical deployment: attach parsed ASTs, DOM measurements, permission caches or per-request context to objects whose lifetime you do not control, and let reachability schedule the forgetting.

The deliberate blindnesses must be designed around: no keys() iteration, no size, no enumeration for metrics — if you need counts, keep a separate bounded counter or a strong registry with its own eviction policy instead. FinalizationRegistry complements the shape for native handles: register the key with a cleanup token, receive the callback when collection occurs, and release the foreign resource then; never resurrect the finalized object inside its own callback. Review test for any WeakMap proposal: state whose lifetime the entry should track.

If the answer is 'the key object's', weakness is correct by construction; any other answer is a normal Map wearing camouflage.`,
      },
      {
        title: "Snapshot diff finds the 24MB ghost",
        body: `Ritual trace with the numbers from a representative incident: baseline heap snapshot 9MB; drill the modal open-close cycle forty times; snapshot 33MB. Filter by Detached: 24MB retained, dominated by one subtree class. Select the largest detached node, open its Retainers: window registry, holding a handler closure, holding the modal's full component graph — the introduction's hotel story with names attached.

The handler was registered at mount by a global dismiss-listener and never removed; the component's own cleanup removed its DOM node but not the registry subscription. Fix: paired removal in the same cleanup that removes the node (registry.off with the identical handler reference), then repeat the drill: snapshot delta zero, detached filter empty. Every element of the ritual transfers: baseline before the drill, repetition to amplify signal above allocator noise, the Detached filter for DOM-side ghosts, the retainer walk to a named function, the surgical sever, and the confirmatory re-snapshot.

Skipping the final proof leaves the incident at hypothesis level, however satisfying the story. The same ritual with allocation timelines instead of snapshots catches churn-only problems (memory flat between drills but GC-heavy during them) — two instruments, one discipline: measure, name the holder, sever, re-measure.`,
      },
      {
        title: "Copy the primitive out; free the neighbourhood",
        body: `Before: function makeLength(factory) { const huge = factory(); return () => huge.length; } — the returned closure retains huge, megabytes and all, for as long as the returned function lives, because the environment it closes over includes the array. Execution returns the right length while the retention hides offstage. After: function makeLength(factory) { const n = factory().length; return () => n; } — only the number survives in the closure; the array, now referenced by nothing, becomes collectable at the next scavenge.

Trace the general surgery: wherever a long-lived closure needs one field of a large structure, extract that field (or the narrow slice) into a local binding before closing, and let the structure die on schedule. The pattern recurs in event handlers (capture the id, not the row object), promise continuations (capture the computed total, not the response), and memoised selectors (capture primitives, not state trees). Verification in the small: both versions return identical answers, so the refactor is behaviour-preserving and reviewable as a pure retention change.

WeakMap offers the alternative when identity-based lookup is genuinely needed: keep the structure keyed weakly by its owner and let the owner's death schedule the rest. Either way the principle is one sentence: closures retain environments, so author environments worth retaining — narrow, primitive where possible, and tied to lifetimes you chose on purpose.`,
      },
      {
        title: "Listener and interval pairing, demonstrated",
        body: `Shape in framework clothing: useEffect(() => { const onResize = () => layout(); window.addEventListener('resize', onResize); const id = setInterval(poll, 5000); return () => { window.removeEventListener('resize', onResize); clearInterval(id); }; }, [route]); Trace the teardown: route change runs the cleanup first — identical function reference removed, interval cleared — then the effect re-arms against the new route with exactly one poller alive. The plain-node emitter verification from the patterns chapter proves the mechanical core: unsubscribe returned by on() silences subsequent emissions, asserted by execution. Failure arithmetic without pairing: each navigation adds a poller and a listener set, memory and network calls climb a staircase per visit, and heap snapshots show timer retainers above screen graphs.

Two subtleties deserve naming. removeEventListener requires the identical function object, so anonymous inline handlers cannot be removed — named bindings at registration are a lifecycle requirement, not style. And intervals in Node are process handles: an unreaped poller prevents natural exit, so shutdown handlers must clear handles or unref() the ones allowed to die with the process. Pairing at birth, in the same scope, with named handles, converts leak classes one and five from recurring incidents into a code-review checklist item.`,
      },
      {
        title: "Read the Node ledgers before accusing the heap",
        body: `Runnable probe: const m = process.memoryUsage(); console.log(Object.keys(m)); Output verified in this environment: rss, heapTotal, heapUsed, external, arrayBuffers. Trace the diagnostic conversation those five numbers conduct. heapUsed is V8's live JavaScript heap — the retention story lives here when it is JavaScript at all. heapTotal is capacity reserved against that heap, so a high total with modest used is headroom, not leakage. rss is the whole process residency the operating system sees: sustained rss growth with flat heapUsed indicts native allocations, page retention by the allocator, or fragmentation — a different investigation with different owners. external counts Buffer and native memory beyond V8's heap, and arrayBuffers isolates off-heap typed arrays; file uploads, image pipelines and crypto buffers inflate these legitimately or leakily depending on release discipline. The triage sequence: snapshot heapUsed under load, drill representative traffic, re-read all five; classify by which ledger moved; only then choose the instrument (heap snapshot for heapUsed, buffer/handle audits for external, event-loop delay for pause correlation).

Fleet arithmetic closes the loop: per-replica growth multiplied by replica count and pool sizes is the capacity plan the leak will eventually present as an outage schedule. Numbers first, narratives second — the ledgers rarely lie, but they happily let storytellers improvise.`,
      },
    ],
    exam: [
      {
        question: "Practice: Name three leak classes DevTools finds and the exact snapshot move for each.",
        answer: `Detached DOM retained by JavaScript: snapshot, filter Detached, read the largest node's Retainers back to the holding closure or registry. Forgotten subscriptions: comparison snapshots across a mount-unmount drill show handler or closure counts that never return to baseline; the retainer walk names the registration site missing its teardown. Unbounded caches: retained-size sorting surfaces one Map class dominating growth across drills; retainers show module scope, and the fix is an eviction policy (the verified LRU shape), not a bigger heap.

The shared method matters more than the taxonomy: baseline, amplify with repetition, diff, walk retainers to a named function, sever the owned link, re-snapshot to prove zero delta. Taxonomies memorise; rituals close incidents.`,
      },
      {
        question: "Practice: Why is there no portable force-garbage-collection API?",
        answer: `Collection timing is the engine's prerogative by design: a stop-the-world button exposed to page code would be wielded against users — every script could freeze every other script's frame budget by invoking it in a loop. The contract instead partitions control: engines decide when to collect; programmers decide what remains reachable. Debug-only flags expose forced collection for profiling snapshots, where pausing the world is the point.

The practical consequence is that leak fixes are reachability edits — unsubscribe, bound, clear, narrow the capture — never timing tricks. Any proposal whose mechanism is 'collect now' has misunderstood which variable the programmer owns. Shorten lifetimes at the roots you control and the collector becomes a prompt, silent ally rather than a scheduler you lobby.`,
      },
      {
        question: "Practice: WeakMap versus Map for per-component metadata — which, and why does iteration not appear?",
        answer: `WeakMap: entries keyed weakly by the component object, evaporating when the component becomes unreachable, with zero cleanup obligations — the lifetime-tracking answer by construction. Map retains keys and values forever until deleted, converting the metadata store into the unbounded-cache leak unless an eviction policy is bolted on. Iteration is absent from WeakMap deliberately: you cannot enumerate keys the runtime may drop at any collection, and enumerability would resurrect the retention the weakness exists to prevent.

If metrics need counts, maintain a separate bounded counter or a strong registry with explicit eviction. The selection test: state whose lifetime the entry should track; 'the key's' means weak, anything else means strong with a forgetting policy written down.`,
      },
      {
        question: "Practice: A closure returns only huge.length, yet the array survives for hours. Explain, then fix two ways.",
        answer: `The returned function closes over its birth environment, and retention follows the environment, not the textual variables the body mentions optimistically — the array binding lives in the factory scope the closure ticket references, so huge stays reachable while the closure does. Fix one, scope surgery: extract the primitive before closing (const n = huge.length) so the environment worth retaining is a number. Fix two, identity-keyed weakness: store the array in a WeakMap keyed by its owner object, so retention tracks the owner's decision rather than the closure's.

Both preserve observable behaviour while changing lifetime — the reviewable signature of a memory fix. The general audit: list what each long-lived closure's environment can reach, and narrow it until the list is what the function truly needs.`,
      },
      {
        question: "Practice: heapUsed is flat but RSS climbs steadily on a Node service. What are the suspects?",
        answer: `The JavaScript heap is innocent in this pattern; look beyond it. external memory — Buffers, sockets, native addon allocations — growing while heapUsed stays flat points at unreleased native or Buffer retention: uploads, streams, crypto contexts. arrayBuffers growth isolates off-heap typed arrays specifically. RSS-only growth with everything flat suggests allocator retention or fragmentation: freed pages the allocator hoards and reuses slowly, often under churn-heavy allocation patterns. Triage reads all of process.memoryUsage before and after representative load, then audits by ledger: buffer lifecycles for external, handle counts for sockets, allocation churn for fragmentation. Accusing application objects when the heap ledger is flat wastes the incident on the wrong five numbers.`,
      },
      {
        question: "Practice: Distinguish a leak from high legitimate usage, and name the proof.",
        answer: `Legitimate high usage reaches a plateau tied to working-set size and stays there under repeated equivalent load; a leak grows without bound across identical repetitions — the staircase that never levels. The proof is the drill: baseline snapshot, repeat the same user action N times, re-snapshot; flat is usage, linear growth is retention. Supporting evidence: retainer paths converge on one registration site or cache, and severing that link flattens the curve on retest.

Production correlates: sawtooth memory that resets on restart and climbs with uptime, per-replica growth multiplied across the fleet. Remediation follows classification: size and bound legitimate structures (pools, caches with eviction), sever retainers for leaks. Restart-based healing is neither; it is the leak introducing itself on a schedule.`,
      },
    ],
    cheat: [
      "Reachability is the lease: roots are globals, stacks, closures and native handles.",
      "Young generation scavenges cheap; survivors promote; old gen pays mark-sweep-compact.",
      "Closures retain whole environments — copy primitives out before closing over giants.",
      "Detached DOM lives while JavaScript remembers it: filter Detached, walk retainers.",
      "Every cache needs an eviction policy and a chosen size, or it is a leak in waiting.",
      "LRU via Map order: refresh on get, evict the eldest key at capacity.",
      "Pair every listener and interval with its teardown at birth, same scope, named handle.",
      "WeakMap keys die with their objects; non-enumerability is the price and the point.",
      "Cannot force collection portably — shorten reachability and let the clerk work.",
      "Snapshot ritual: baseline, drill, diff, retainers, sever, re-snapshot to zero delta.",
      "Node ledgers: heapUsed is JavaScript; rss, external, arrayBuffers tell the rest.",
      "Flat under repetition is usage; stair-step growth is a leak — prove it with the drill.",
    ],
    recap: `Memory management in JavaScript is reachability bookkeeping performed by the programmer and audited by profiles: roots hold leases, closures drag neighbourhoods, caches and timers accumulate tenants, and the collector empties only what nobody registers as occupying. The craft is procedural — bound every cache, pair every subscription with teardown, narrow every capture, prefer weak keys where lifetimes should track identity, and prove each suspicion with a snapshot diff whose retainer path names the holder. Engines own the timing; engineers own the graph. Keep the graph honest and the night clerk handles the rest.`,
    code: {
      title: "Read the five Node memory ledgers",
      language: "javascript",
      code: `const m = process.memoryUsage();
console.log('heapUsed', m.heapUsed, 'rss', m.rss, 'external', m.external);
console.log('keys', Object.keys(m).join(','));`,
      explanation: `heapUsed is the JavaScript heap; rss, external and arrayBuffers account for everything beyond it.`,
    },
    diagram: {
      title: "Every leak is a retainer chain",
      caption: "Root to closure to object graph to ghost — sever any owned link and the subgraph empties.",
      mermaid: `flowchart LR
  R[Root: global or registry] --> C[Closure environment]
  C --> O[Captured object graph]
  O --> G[Detached ghost]`,
    },
  },
  "web-dev-javascript-and-typescript-scope-closures-and-lexical-environments-in-depth": {
    intro: `Picture nested notebooks on a desk. An inner notebook may copy a name from the notebook beneath it, but the outer notebook cannot see names written later on inner pages. JavaScript name lookup follows that picture: code written inside a block can read bindings declared in enclosing blocks, while code outside cannot reach names declared inside.

The pain this prevents is familiar. A counter shared by accident between two widgets, a loop callback reading the final value instead of its own iteration, or a private variable leaking into global scope all come from misunderstanding which notebook a name lives in and how long that notebook survives. This deep dive turns the picture into a drawable model: lexical environments as records with an outer link, bindings as cells separate from their current values, hoisting and the temporal dead zone as entry-time setup, and closures as functions carrying their birth environment.

By the end you should be able to draw the lookup chain for any small program, predict what loop closures print, explain private state, and say precisely what a closure retains and for how long.`,
    prereq: `Recall Modern JavaScript before starting, especially its sections on block scope, let and const versus var, and closures keeping a birth room alive. Carry forward one idea: a name is found by searching the lexical rooms written around the code, moving outward until the name is found or the search fails. If that search is shaky, revisit Modern JavaScript; if retention after escape is shaky, revisit JavaScript Memory and Garbage Collection, which explains how live closures keep environments reachable.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Lexical scope | Inner functions see outer variables by code position | Scope is fixed at write time, not call time |
| TDZ | Accessing \`let\`/\`const\` before declaration throws \`ReferenceError\` | Temporal Dead Zone |
| Callbacks | Functions passed to timers or React handlers | Beware stale captured values |`,
    foundations: `A lexical environment is a record that maps names to bindings, plus a link named outer that points to the enclosing environment or ends at null. A binding is not the value itself: it is a named cell inside an environment, and assignment writes a new value into that cell. Scope is the textual region where a name is visible.

Extent is the lifetime during which the binding cell exists, which may be longer than the block that created it when a closure escapes. Current code resolves an identifier by searching its current environment, then outer, then outer again, until a match or null. A function object carries a hidden internal slot, written [[Environment]], holding the environment where the function value was created; that link is the closure.

On entry to a block or function, the engine creates its environment and installs declarations before statements run. var names are created with value undefined. let and const names are created uninitialised, and the span from entry until the declaration line executes is the temporal dead zone, where reading or writing throws ReferenceError. Function declarations are created initialised with their function value at entry, so they may be called earlier in the same scope. Modules and strict code make these rules consistent; legacy sloppy code adds exceptions through direct eval and with, which this lesson avoids in new code.

A call creates a fresh function environment whose outer link is the callee birth environment, never the caller environment.`,
    concepts: [
      {
        title: "Lookup walks lexical rooms outward and never enters the caller rooms",
        body: `Mental model first: notebooks stacked by where code was written. Formal rule: identifier resolution starts from the environment attached to the currently executing code and follows outer links to the global environment, where an unresolved name raises ReferenceError. Derivation: a function value stores its birth environment in [[Environment]] at creation, so when the function later runs, its outer chain is rebuilt from that stored link.

The caller chain is never consulted, because execution frames for name lookup come from the definition site rather than the call site. Trace the trap: let label hold a module value, define show to return label, then define run with its own label and call show from run. The answer is the module value, because the show birth chain bypasses run entirely.

The common misconception is dynamic scope, the rule some older languages used, where the caller chain would win. JavaScript is lexical: move the definition of show inside run and the answer changes, while merely moving its call changes nothing. Debugging habit: when a name has a surprising value, list the environments textually enclosing the definition, from inside outward, and stop at the first matching binding.`,
      },
      {
        title: "A binding is a cell, so closures share changes rather than snapshots",
        body: `Mental model: a labelled pigeonhole that can hold successive letters. Formal rule: assigning to a name writes into the binding cell found by lexical lookup; it does not create a private copy for the function performing the assignment. Derivation: two functions created in one factory call close over that call environment, so both see the same cells.

Trace a counter factory with let n starting at 0 and an increment function returning ++n: calling increment twice through either returned handle advances the one shared cell, and a sibling reader returns the current cell value. If closures captured snapshots, the reader would keep returning the birth value and increments would be invisible outside the increment function. They are not snapshots.

The related distinction is between writing the cell and repointing a local parameter: inside a function, assigning to a parameter writes the parameter cell of that call environment, so callers never observe it. Primitives passed to a function therefore behave as copies at entry, because entry copies the value into a fresh parameter cell. Object values behave differently because the copied value is an address, and editing fields through that address reaches one shared object.

Keep cell, value and address as three separate nouns and closure surprises largely disappear.

\`\`\`widget
{"kind":"eventloop","preset":"closure"}
\`\`\`

**Try it.** Switch \`let\` vs \`var\` in the loop to watch how lexical binding cells change what asynchronous callbacks print.`,
      },
      {
        title: "Entering a scope builds its bindings before any statement in it runs",
        body: `Mental model: rooms are furnished before the talk begins. Formal rule: scope entry creates the environment and instantiates declarations; statement execution then initialises let and const bindings in textual order. Derivation from the three declaration kinds explains the classic traces.

A var declaration is instantiated at function or module entry with undefined, so reading it before its line yields undefined. A let declaration is instantiated uninitialised, so reading it before its line touches an existing but empty cell and throws ReferenceError: the temporal dead zone. A function declaration is instantiated with a finished function value, so a call placed before the declaration line still finds a callable binding.

The trap follows: typeof also throws inside the temporal dead zone, even though typeof an entirely undeclared name returns undefined without throwing. Guarding a const arrow function with typeof before its declaration therefore fails for the opposite reason from the guarding intent. Block-scoped function declarations in strict code and modules follow block entry rules like other block bindings; sloppy legacy code historically leaked some block functions to the enclosing function, one more reason modern code runs strict or as a module.

Practical rule: declare before first use unless deliberately using a hoisted function declaration, and treat dead-zone errors as signposts pointing at statement order.`,
      },
      {
        title: "Each call and each let iteration mints a fresh environment",
        body: `Mental model: every invocation gets a new notebook, and every let loop round gets a new page. Formal rule: calling a function creates a new environment for parameters and local declarations, with outer set to the function [[Environment]]. For a for loop with let or const in the header, the language creates a fresh binding per iteration, initialised from the previous iteration value before the body runs.

Derivation: callbacks created in different iterations close over different cells, so each remembers its own round value. Contrast var, which belongs to the enclosing function or module and creates one binding for the whole loop; three callbacks then share the final cell value. Recursion is the same minting rule without a loop: each recursive call has its own parameter cells, which is why a recursive factorial can unwind through distinct pending values.

The trap is expecting one shared loop variable across callbacks, or expecting recursive calls to overwrite one another state. When state must be shared, the sharing must be built deliberately through an outer cell both closures reference. When state must be separate, fresh environments are the mechanism, and let is usually the keyword that requests them per iteration.`,
      },
      {
        title: "A closure outlives its birth block only while it remains reachable",
        body: `Mental model: a notebook survives while someone still holds its key. Formal rule: an environment is retained while any reachable function references it through [[Environment]], and it becomes collectable when mutations to reachability cut the last path from roots such as globals, stacks and live registrations. Derivation: a factory returns a function, the factory frame returns, yet the environment must stay alive because the returned function points at it; that is private state without a keyword.

Change the story by dropping every reference to the returned function, and the same environment is now unreachable and eligible for garbage collection. Escape alone is therefore not a permanent leak. The trap is the long-lived holder: an event listener, timer or cache entry holds the closure for months, so the whole birth environment, including large objects the closure shares the room with, stays retained.

The remedy is reachability hygiene: remove registrations, bound caches, and copy narrow primitives out of large structures before closing when only the primitive is needed. Closures are a lifetime tool, and reviewing what a long-lived closure can reach is reviewing how long memory will live.

> **Common traps.** Capturing a stale state variable inside a long-lived \`setInterval\` or event handler closure. Either read from a ref, use a functional state updater \`setCount(c => c + 1)\`, or re-register the listener cleanly.

**Quick self-check.** Does a closure copy the *value* of an outer variable at creation time, or hold a live reference to its lexical binding cell?`,
      },
    ],
    worked: [
      {
        title: "Shadowing resolved outward, mutation written inward cell",
        body: `Programme: let x hold the string global at module level. function outer declares let x holding outer, defines function inner that assigns x to x concatenated with a hyphen and inner, returns x, and outer returns inner. const f receives outer(). Trace: f is inner, and inner [[Environment]] is the outer call environment. Calling f searches inner own scope, misses, then finds outer x cell and writes it, returning outer-inner.

Calling f again searches the same surviving outer environment and returns outer-inner-inner, because the cell persisted and kept its changed value. Reading module x afterwards still gives global, because the write landed in the inner cell found first. The shadowing lesson and the persistence lesson appear in one trace: inner lookup stops at the nearest matching binding, and that binding lives exactly as long as a reachable closure references its environment.

If inner had been defined at module level, its chain would skip the outer cell and read or write the module cell instead, with different results from identical body text.`,
      },
      {
        title: "Two closures share one cell; a second factory mints another",
        body: `Programme: function makeCounter(start) declares let n with start, returns an object whose inc adds one to n and returns n, and whose value returns n. const a receives makeCounter(10), const b receives makeCounter(10). Trace a: a.inc() writes the a-environment cell from 10 to 11, a second a.inc() writes it to 12, and a.value() reads 12. Trace b: b.inc() writes the separate b-environment cell to 11.

Final answers: a.value() is 12 and b.value() is 11. inc and value share one cell inside each factory call, while the two factory calls share nothing. That pair of facts is the whole design space for stateful objects built from closures: siblings share by closing over one environment, instances are independent by invoking the factory again. Replacing let n with an object field would also work, but privacy would depend on nobody exposing the object; the closure version keeps n reachable only through the two returned functions.`,
      },
      {
        title: "Loop callbacks remember iterations under let, one cell under var",
        body: `Programme one: const fns starts empty; for (let i = 0; i < 3; i++) pushes a function returning i into fns. Calling every stored function afterwards collects [0, 1, 2]. Trace: the loop header uses let, so scope entry for each iteration mints a fresh i binding initialised from the prior value; each pushed function closes over its own iteration environment.

Programme two: the same programme with var collects [3, 3, 3]. Trace: var i belongs to the enclosing function or module, so one cell is incremented 0, 1, 2, 3 and every callback reads that final cell when eventually called. The callback bodies are identical; only binding creation differs.

Historical code imitated the let behaviour by calling an immediately-invoked function with i as a parameter, manufacturing one call environment per round. Prefer let or const in loop headers today, and when reviewing callback code ask the diagnostic question: how many binding cells were created, and which cell does each surviving function reference?`,
      },
    ],
    exam: [
      {
        question: "Practice: run returns label from its own scope, yet show reads the caller label value. Why, and what definition move would change the answer?",
        answer: `Solution: let label is module at module level; function show returns label; function run declares let label holding caller and returns show(). run() yields module. show was defined at module level, so show [[Environment]] is the module environment and run environment is absent from its lookup chain. The plausible wrong approach assumes dynamic scope, where the nearest caller binding wins; moving only the call of show cannot change its birth chain. Defining show inside run would change the answer to caller, because the new [[Environment]] would be the run call environment. Full execution confirms module for the original placement and caller for the moved definition; definition site, not call site, decides every name except the deliberately dynamic this covered in the Objects chapter.`,
      },
      {
        question: "Practice: A vault has deposit and balance functions. Why must they share one balance cell, and what breaks if each copies balance at creation?",
        answer: `Solution: the factory declares let balance, returns deposit which adds to balance and balance reader which returns balance. Both returned functions close over the one factory environment, so a deposit through one handle is visible through the other. The copy-at-creation proposal gives each closure a snapshot value: deposit would update its private snapshot while the reader kept returning the opening amount, so the pair would disagree after the first operation.

Snapshots would suit immutable facts such as a birth date printed on receipts, never mutable account state. The design test is one sentence: closures that must observe each other changes must share a binding cell; closures that must stay independent must be created in separate environments, normally by separate factory calls.`,
      },
      {
        question: "Practice: typeof ping throws before const ping is declared, although the same guard is safe for an undeclared name. Explain and fix three ways.",
        answer: `Solution: the block or module environment is created at entry with ping instantiated uninitialised. typeof hits that existing dead-zone binding and throws ReferenceError, whereas typeof a name with no binding anywhere returns undefined. Fix one: move the const declaration above its first use, the default in modern code. Fix two: use a function declaration for ping when early calls are intentional, because declarations are initialised at entry.

Fix three: split initialisation from use by declaring later in the same scope but performing the guarded call after the declaration line executes. The wrong approaches are wrapping typeof in wider guards, which cannot help because the throw happens at the typeof itself, and substituting var, which trades a loud error for silent undefined behaviour plus function-wide scope leakage.`,
      },
    ],
    cheat: [
      "Lookup starts at the birth environment and walks outer links to the global environment.",
      "Caller scope is invisible to a callee: definitions decide name chains, calls decide this.",
      "A binding is a cell: closures sharing an environment share changes, never snapshots.",
      "Entry installs bindings; declaration lines initialise let and const from the dead zone.",
      "var enters as undefined; let and const enter uninitialised; function declarations enter callable.",
      "Each call mints fresh parameter and local cells with outer pointing at the birth environment.",
      "let in a loop header mints one binding per iteration; var reuses one function-wide cell.",
      "Shadowing stops lookup at the nearest matching cell; outer cells stay untouched.",
      "Environments live while reachable closures reference them, then become collectable.",
    ],
    recap: `Lexical environments turn scope from a slogan into a drawable machine: each environment is a name-to-cell record with an outer link, identifier lookup walks that chain from the definition site, scope entry installs bindings with declaration-specific initialisation, and function objects retain their birth environment as closure state. Fresh cells per call and per let iteration explain independence, shared cells explain cooperation, and reachability explains lifetime. Draw the chain and the cell before predicting any tricky program.`,
    code: {
      title: "Private counter state in two closures",
      language: "javascript",
      code: `function makeCounter(start) {
  let n = start;
  return {
    inc() { n += 1; return n; },
    value() { return n; }
  };
}
const a = makeCounter(10);
const b = makeCounter(10);
a.inc();
a.inc();
b.inc();
console.log(a.value(), b.value()); // 12 11`,
      explanation: `Each factory call mints a separate environment; inc and value in one pair share its n cell.`,
    },
    diagram: {
      title: "Lexical environment chain and closure cells",
      caption: "Inner functions hold live links to outer lexical binding cells.",
      mermaid: `flowchart BT
  Inner[Inner Callback Env] --> Outer[Outer Function Env: count cell]
  Outer --> Global[Module / Global Env]`,
    },
  },
  "web-dev-javascript-and-typescript-objects-prototypes-and-the-this-keyword-in-depth": {
    intro: `Picture a family recipe book shared by a whole household. One shared page says how to greet guests, while each cook writes a private name on a personal card. When a cook greets, the private card supplies the name and the shared page supplies the method. JavaScript objects follow that split: data usually lives on each instance, behaviour usually lives once on a shared prototype, and lookup walks from the instance toward shared pages until it finds an answer or reaches the end.

The familiar pain is equally split. A method extracted into a callback arrives without its cook, a prototype edit changes every household at once, and a class looks like new machinery until the shared pages underneath become visible. This chapter makes the machinery explicit: the prototype link, own versus inherited properties, the receiver that becomes this, getters that run with the receiving object, and classes as tidy wiring over the same chain.

By the end you should be able to trace any property read to the object that answers it, predict this at every call shape, and choose between prototype methods, bound functions and arrow fields with reasons you can defend in review.`,
    prereq: `Recall Modern JavaScript and Scope, Closures and Lexical Environments in Depth before starting. Carry forward one idea: a missing property is not an immediate failure, because lookup continues outward through linked records until an answer or the end of the chain appears. If object addresses, scope rooms or closure cells are shaky, revisit Modern JavaScript and then Scope, Closures and Lexical Environments in Depth; Objects, Prototypes and the this Keyword in Depth builds the property chain and call-site rules on that foundation.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Objects | Key-value maps with prototype fallback \`[[Prototype]]\` | Classes are syntactic sugar over prototypes |
| Strict mode | Detached \`this\` is \`undefined\`, not \`window\` | Active automatically in ES modules |
| Arrow functions | No own \`this\` — inherits enclosing lexical \`this\` | Cannot be used with \`new\` |`,
    foundations: `An object is a dictionary from property keys to values, plus a hidden link called [[Prototype]] pointing to another object or to null. Reading obj.prop searches own properties first, then the [[Prototype]] object, then that object prototype, continuing until null, where the answer is undefined. Object.getPrototypeOf(obj) exposes the current link for a chosen object, and Object.create(proto) builds an object with a supplied link and no own properties.

A function used as a constructor has an ordinary own property named prototype; when new F() runs, the fresh instance [[Prototype]] is set from F.prototype at construction time. The two links differ: Object.getPrototypeOf(F) describes F as an object, while F.prototype describes future instances of F. The receiver is the object at the base of a method call, in obj.m() or obj[key]().

Inside the invoked method, this is bound to that receiver; an accessor getter or setter found on a prototype also receives the descendant receiver. this rules in modules and strict code: new gives the fresh instance, method calls give the receiver, plain calls give undefined, and arrow functions capture the this of the nearest enclosing non-arrow context. Class methods live non-enumerably on the class prototype, class fields are installed per instance during construction, extends links the subclass prototype chain to the superclass chain, and super calls start lookup at the parent prototype with the current receiver preserved. Reading a property on null or undefined throws TypeError; reading one on a number or string briefly wraps the primitive and usually yields undefined for unknown names.`,
    concepts: [
      {
        title: "Property lookup walks own properties, then prototypes, until null ends the search",
        body: `Mental model: personal card first, shared recipe pages after that. Formal rule: a read checks own properties, then follows [[Prototype]] links until a match or null. Derivation: the chain is a linked list of dictionaries, so the first match wins, which is why assigning an own property shadows an inherited one and deleting that own property reveals the inherited answer again.

Trace a dog instance with own name and a bark method on Dog.prototype: reading name stops at the instance, reading bark misses locally and answers from the prototype. hasOwnProperty tells the two cases apart honestly: true for name, false for bark. Writing obj.missing does not walk the chain to create anything; assignment creates or updates an own property on the receiver. Reading a truly absent key at the end of the chain yields undefined rather than throwing, except when the base itself is null or undefined.

The trap is assuming every visible property is stored on the object: methods and defaults are often shared answers one or more links away. Debugging habit: for any surprising value, ask which object in the chain answered, then verify with Object.getPrototypeOf and hasOwnProperty before changing code.`,
      },
      {
        title: "The call shape decides this, and the definition site stays silent",
        body: `Mental model: introductions depend on who is introduced at the door. Formal rule: this is bound from the call expression each time a non-arrow function runs. Derivation: the engine evaluates the base object before the dot for method calls and passes it as the receiver; remove the base and no receiver travels with the function text.

Trace account.spend(3) returning a reduced balance, then const spend receives account.spend, then spend(3) throwing in strict code, because the plain call supplies undefined as this. Function definitions are portable values; receivers are call-time facts. Constructor calls are the remaining positive case: new Account(...) binds this to the fresh instance under construction.

Plain function calls in modules, which are strict, bind undefined; legacy sloppy plain calls substitute the global object, hiding bugs that strict code exposes loudly. The trap is believing a method remembers its home object because it was defined there. It does not.

Event systems, timers and array methods extract and re-call functions, so detached methods must be repaired deliberately with bind, an arrow wrapper that performs a method call, or a library thisArg parameter where offered.

\`\`\`widget
{"kind":"eventloop","preset":"proto"}
\`\`\`

**Try it.** Click \`user.greet()\`, detached \`const f = user.greet; f()\`, \`.bind(user)\`, and arrow \`() => this.name\` to see \`this\` resolve at call time.`,
      },
      {
        title: "Shared behaviour receives per-instance data through the descendant receiver",
        body: `Mental model: one recipe page, many cooks, each cook ingredient card. Formal rule: when lookup finds a method or accessor on a prototype, invocation still binds this to the original receiver, the descendant that started the read. Derivation: the property search returns the function value, while the call separately remembers the receiver from the call expression; location of the function and identity of this travel on separate channels.

Trace a getter named label defined on a prototype returning the receiver name: a child created with Object.create(prototype) and given its own name reads label from the prototype yet computes with the child name. The same rule lets one Dog.prototype.sound serve every dog while each answer uses that dog name field. This split is the economic heart of prototypes: behaviour is stored once, data is stored per instance, and receiver binding joins them at call time.

The trap is expecting the prototype object to become this because the method lives there. Code that relies on the holder object mutating itself will corrupt shared state or read shared fields. Review shared methods by asking which fields they touch; every field read through this is a per-receiver field by design.`,
      },
      {
        title: "Classes wire prototypes and fields explicitly without replacing the chain",
        body: `Mental model: a labelled binder for shared pages, plus a per-cook card printed at hiring time. Formal rule: a class body declares a constructor function whose prototype receives the methods, fields are installed on each instance during construction, and extends sets both the instance prototype chain and the subclass constructor chain. Derivation: class Dog extends Animal makes Dog.prototype [[Prototype]] point at Animal.prototype, so a missing Dog method continues to Animal, while rex own fields live on rex.

A super method call starts its search at the superclass prototype but keeps rex as this. Static members follow the constructor chain: Dog inherits Animal static helpers through Dog [[Prototype]], a distinct link from instances. The trap is picturing classes as copied method sets stamped into every instance.

Inspecting rex hasOwnProperty for sound returns false for a prototype method, true for a class field. Writing methods in the class body shares them; writing arrow-function fields creates one function object per instance and captures the instance this lexically. Choose prototype methods for shared behaviour, fields for per-instance data or deliberate per-instance binding, and super when the parent implementation should run with the child receiver.`,
      },
      {
        title: "Arrows capture this lexically while bind fixes a receiver permanently",
        body: `Mental model: an arrow is a pre-addressed envelope, while bind stamps an address that cannot be changed later. Formal rule: arrow functions have no own this binding; each arrow reads this from the nearest enclosing non-arrow execution context, fixed where the arrow was created. Bound functions wrap a target with a chosen thisArg and any preset arguments, and later call shapes cannot override that chosen receiver.

Derivation: a method returning an arrow that reads this.owner hands out a function aimed forever at the captured object, even when the caller invokes it as a plain function. Conversely, account.spend.bind(account) manufactures a new function permanently aimed at account, ready for timers and listeners. The trap is trying to assign this directly, which the language forbids because this is a binding supplied by invocation, not a writable variable.

Another trap is nesting arrows inside arrows and expecting the innermost writer intent to win; the capture always resolves to the nearest non-arrow context. Choose arrow wrappers when extra behaviour around the call is wanted, choose bind when the function itself is the parcel being handed to foreign machinery, and choose a method call at the use site when no detachment is needed at all.`,
      },
      {
        title: "A mutable shared prototype changes every inheritor at once",
        body: `Mental model: editing the shared recipe page changes dinner in every kitchen tomorrow. Formal rule: prototype objects are ordinary mutable objects, and lookup reads their current properties on each access. Derivation: instances hold links, not frozen copies of inherited answers, so replacing Dog.prototype.sound changes the answer for existing instances on the next read.

Utility and hazard share that mechanism. A deliberate patch can supply a missing helper across a codebase; an accidental write through untrusted keys can pollute Object.prototype, after which nearly every plain object inherits attacker-chosen values. The defences follow from the model: validate merge keys and reject __proto__, constructor and prototype where they act as property paths; use Object.create(null) dictionaries for untrusted key spaces so no chain exists to pollute; and treat global prototype patching as a library-level decision with tests.

The related trap is assigning through an instance expecting to change the prototype for everyone: assignment creates an own shadow on that instance instead. To change inheritance for all, write to the prototype object; to change one receiver, write to the receiver. Naming the target object in the assignment is the difference between a local variation and a household-wide edit.

> **Common traps.** Passing \`button.addEventListener("click", counter.increment)\` directly without binding — \`increment\` loses its \`counter\` receiver and throws \`Cannot read properties of undefined\`.

**Quick self-check.** Why does \`const fn = obj.method; fn()\` lose \`this\`, and what are two clean ways to fix it?`,
      },
    ],
    worked: [
      {
        title: "Class chain traced from own field to shared method and back",
        body: `Programme: class Animal declares constructor(name) assigning this.name, and sound() returning this.name with the phrase makes a sound. class Dog extends Animal overrides sound() to return this.name with the phrase barks. const rex receives new Dog with Rex. Trace rex.sound(): rex owns only name, so lookup moves to Dog.prototype and finds the Dog sound, returning Rex barks. Object.getPrototypeOf(rex) equals Dog.prototype, and rex.hasOwnProperty for sound is false while hasOwnProperty for name is true.

Assign rex.sound a function returning silent, then rex.sound() answers silent from the own property. Delete rex.sound and the next read reveals Dog.prototype.sound again, while an Animal instance that is not a Dog continues past Dog.prototype absence to Animal.prototype.sound. The trace shows three storage locations with distinct lifetimes: per-instance fields, per-class prototype methods, and inherited fallback methods.

Classes did not introduce a new lookup rule; the binder syntax assembled the same chain that constructors and Object.create assemble by hand.`,
      },
      {
        title: "Detached spend loses the account until bind or a wrapper restores it",
        body: `Programme: const account holds owner Ada and balance 10, with spend(n) subtracting n from this.balance and returning it. account.spend(3) returns 7, because the receiver before the dot binds this to account. const spend receives account.spend and a plain spend(3) call now throws TypeError in a module, because the plain call binds undefined and the method reads a field on undefined. Repair one: const bound receives spend.bind(account); bound(3) returns 7 and stays aimed at account when passed to a timer. Repair two: const wrapped is an arrow calling account.spend(n); every wrapped call performs a fresh method call, so the receiver is supplied then.

A listener that needs preset arguments can use bind with arguments after the receiver. The identical method text produced opposite outcomes under different call shapes, proving that receivers travel with calls rather than residing in definitions. Debugging sentence: find the call, name the object before the dot, and if no object stands there, expect undefined unless bind, an arrow capture, new, or a library thisArg supplied a receiver.`,
      },
    ],
    exam: [
      {
        question: "Practice: Taking a prototype getter through a child gives the child name. Where did the getter run, and why is the holder not this?",
        answer: `Solution: const proto defines get label() returning a prefix plus this.name. const child receives Object.create(proto), then child.name receives Ada, then child.label is read. The getter function lives on proto, lookup misses on child and finds label there, and invocation binds this to child, the receiver that started the read, given the answer prefix with Ada. Object.getPrototypeOf(child) is proto and child.hasOwnProperty for name is true, while label is absent as an own property.

The wrong model expects this to be the object holding the getter, which would read proto.name and produce undefined text. Separating lookup location from receiver identity explains shared methods over per-instance data across the whole chapter. The same separation lets one prototype method serve a fleet while every call uses its own receiver fields.`,
      },
      {
        question: "Practice: A detached method is passed to a timer. Which repairs work, and which plausible repairs fail?",
        answer: `Solution: const account defines describe() returning this.owner. setTimeout(account.describe, 0) calls describe as a plain function; in strict code this is undefined and reading owner throws. Repair with setTimeout(account.describe.bind(account), 0), which fixes the receiver permanently. Repair with setTimeout(() => account.describe(), 0), whose arrow performs a method call each firing.

Repair with a thisArg only where the scheduling API accepts one, as some array methods do. Failing approaches include assigning this.owner inside describe, because this is not an assignable variable; moving describe text near account, because definition location never supplied receivers; and wrapping the extraction line in a block, because scope affects lexical names, not the call-time receiver channel. The successful repairs all restore a receiver by one of the legal channels: bound thisArg, lexical arrow capture, method call shape, or new.`,
      },
      {
        question: "Practice: Patching a prototype changes an old instance, while one assigned method changes only its instance. Explain both directions.",
        answer: `Solution: two dogs are constructed with sound on Dog.prototype. Replacing Dog.prototype.sound with a new function changes both dogs on the next read, because instances delegate to the same live prototype object rather than holding copies made at construction. Assigning rex.sound creates an own property on rex that shadows the prototype answer for rex alone; fido still delegates.

Deleting rex.sound removes the shadow and restores delegation. The wrong approach of assigning through one instance to redesign behaviour for the fleet fails because assignment targets the receiver own properties. The dangerous mirror is writing untrusted keys onto Object.prototype during a merge: every inheritor then sees polluted answers.

State the target object before every behavioural edit: receiver for one object, prototype for all inheritors, or null-prototype dictionary when no inheritance is wanted.`,
      },
    ],
    cheat: [
      "Read order: own properties, then each [[Prototype]] link, then null gives undefined.",
      "Assignment creates an own property; deletion of an own shadow reveals the prototype answer.",
      "Method location and receiver are separate channels: lookup finds code, the call supplies this.",
      "Getters and setters found on prototypes still run with the descendant receiver as this.",
      "this follows the call: receiver, new instance, bound target, arrow capture, or undefined.",
      "Detached methods lose their receiver; repair with bind, an arrow method call, or thisArg.",
      "Class methods live shared on the prototype; class fields live per instance on the object.",
      "extends links prototype chains, and super keeps the current receiver while searching upward.",
      "Prototype edits affect every inheritor live; validate untrusted keys against pollution paths.",
      "Object.create(null) removes the chain for dictionaries that want no inherited answers.",
    ],
    recap: `Objects answer property questions by walking a live chain from own fields through shared prototypes to null, while methods execute with a receiver chosen by the call shape rather than by their definition site. That separation lets behaviour be stored once and data remain per instance, lets getters on prototypes read descendant fields, and explains detached-method failures plus their bind and arrow repairs. Classes assemble the same chain with clearer declaration syntax. Name the answering object and the receiver at every step and inheritance stops being mysterious.`,
    code: {
      title: "A shared method, a detached call, and a bound repair",
      language: "javascript",
      code: `class Counter {
  constructor(name) { this.name = name; this.n = 0; }
  bump() { this.n += 1; return this.name + ':' + this.n; }
}
const c = new Counter('hits');
const detached = c.bump;
const bound = detached.bind(c);
console.log(bound(), bound()); // hits:1 hits:2`,
      explanation: `bump lives once on Counter.prototype, runs with c as this when bound, and the bound form survives detachment.`,
    },
    diagram: {
      title: "Prototype lookup chain and this binding",
      caption: "Property reads walk [[Prototype]] upward; this resolves at call site.",
      mermaid: `flowchart LR
  I[instance: own props] --> P[Class.prototype: methods]
  P --> O[Object.prototype]
  O --> N[null]`,
    },
  },
  "web-dev-javascript-and-typescript-regular-expressions-from-zero-to-confident": {
    intro: `Picture a stencil held over a line of typed text. The stencil has holes for some letters, a wild hole for any one character, and marks showing which holes may repeat. Slide the stencil along the line and it overturns the page only when every hole lands on a matching character.

A regular expression is that stencil as a written pattern: it describes a family of strings sharing a shape, such as invoice codes, dates in one format, or quoted fields, without listing every member. The need appears whenever fixed string searches fail: extracting every code from a report, pulling fields out of a log line, or rejecting input whose shape is wrong while still accepting every valid variation. This chapter builds the stencil language from atoms upward: single-character choices, repetition with greedy and lazy lengths, groups that capture and scope, alternation that prefers its left branch, anchors that pin position, and flags that change case, line and Unicode behaviour.

By the end you should be able to write a validation pattern, extract named fields, predict what a quantifier will consume, and recognise patterns that can stall on hostile input.`,
    prereq: `Recall Modern JavaScript before starting, especially primitive strings, string methods such as slice, split and indexOf, and returning new values from array methods. Carry forward one idea: a string is a sequence of characters, and pattern matching is a search for a subsequence whose characters satisfy a stated shape. If string indexing or method results are shaky, revisit Modern JavaScript; Regular Expressions from Zero to Confident then replaces one-off searches with reusable patterns and explains exactly where the matching starts.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Anchors | Know \`^\` start and \`$\` end of string | Always anchor validation regexes |
| Quantifiers | \`*\` (0+), \`+\` (1+), \`?\` (0–1), \`{m,n}\` | Greedy by default |
| Flags | \`g\` global, \`i\` case-insensitive, \`u\` Unicode | Beware stateful \`lastIndex\` with \`/g\` |`,
    foundations: `A regular expression is a pattern object describing a set of strings; in source it appears between slash delimiters with optional flags. A RegExp constructor builds the same pattern from a string when the pattern itself arrives as data, which demands escaping because user text must not become pattern syntax accidentally. Matching searches for the leftmost match: the engine tries a start position, attempts the pattern there, then advances one position at a time unless an anchor restricts starts.

Notation, symbol by symbol: ^ asserts start of text or line with the m flag; $ asserts end of text or line; . matches one character except line terminators unless s flag sets dotAll. Inside brackets, [abc] matches one character from a set, [a-z] a range, and [^...] with leading caret the complement. Escapes name sets: \\d is digits 0 to 9, \\s whitespace, \\w word characters A to Z, a to z, digits and underscore, and \\b is a zero-width word boundary.

Quantifiers *, + and ? repeat the preceding atom zero or more, one or more, or zero or one times; {m,n} bounds the count. A trailing ? makes a quantifier lazy. ( ... ) groups atoms and captures the matched substring; (?: ... ) groups without capturing; | separates alternatives; (?= ... ) is a zero-width lookahead. Flags: i folds case, g advances lastIndex across repeated searches, y pins matching at lastIndex, m splits anchors by lines, s extends dot, u enables Unicode code point handling and \\p classes, and d reports match indices.

A literal special character such as dot, plus or parentheses is escaped with a backslash; in JavaScript string source for a RegExp constructor, that backslash itself is escaped.`,
    concepts: [
      {
        title: "The engine scans start positions from the left, and anchors pin the scan",
        body: `Mental model: slide the stencil one character at a time from the left edge. Formal rule: without anchors, a pattern matches the first substring, at the earliest start position, that the pattern can satisfy. Derivation: at each candidate start the engine tries the pattern, preferring earlier alternatives and longer greedy repetitions as later concepts detail; failure advances the start by one character.

Trace pattern digit-plus against letters then 42 then more letters: attempts at the letters fail, the attempt at 4 succeeds consuming 42, and the search stops there. The ^ anchor asserts position zero of the text, or of a line under flag m, so ^\\d+ can only begin at those pinned positions. The $ anchor asserts the end position, whether or not preceding characters were consumed by the scan.

The trap is forgetting that test() searches rather than covers: a pattern without both anchors accepts text where a matching island sits inside invalid surroundings. Validation patterns therefore usually carry ^ at the start and $ at the end, turning a search into a whole-string claim. Extraction patterns usually omit anchors deliberately, because the wanted substring may sit anywhere in a longer line.`,
      },
      {
        title: "A bracket class chooses exactly one character from a stated set",
        body: `Mental model: a pot with labelled compartments, from which one character is drawn. Formal rule: [ ... ] consumes exactly one character whose identity belongs to the listed literals, ranges and escape classes, and a leading ^ inside the brackets negates the set. Derivation: ranges name intervals by endpoint order, so [0-9] is the same set as \\d, [A-Za-z] covers both ASCII letter ranges, and [^0-9] accepts any single non-digit including punctuation and, in a class, line terminators that dot would refuse.

Position details matter: a caret negates only as the first character, a hyphen at either end is literal, and a closing bracket placed first is literal although clearer to escape awkward members. Escape classes compose freely, so [\\p{L}\\p{N}_] under flag u means one Unicode letter, one Unicode number or underscore. The trap is reading [abc]+ as one of a, b or c followed by a mandatory c; the quantifier outside the class repeats the whole one-character choice.

A second trap is expecting \\w to cover accented letters: by definition \\w remains ASCII letters, digits and underscore even with flag u. Choose the narrowest class that expresses the domain, because wider classes silently donate acceptance to characters nobody intended.

\`\`\`widget
{"kind":"tsnarrowing","preset":"regex"}
\`\`\`

**Try it.** Toggle greedy \`.*\` vs lazy \`.*?\` on \`<b>one</b> and <b>two</b>\` to see why greedy quantifiers over-capture and how nested quantifiers trigger ReDoS.`,
      },
      {
        title: "Quantifiers repeat the preceding atom, greedily first and then by backtracking",
        body: `Mental model: a hungry mouth at a buffet that gives food back when the rest of the meal cannot be served. Formal rule: *, +, ? and {m,n} apply to the single preceding atom or group, and without a lazy marker they first consume as many repetitions as possible. Derivation: after maximal consumption the engine attempts the remainder of the pattern; on failure it surrenders one repetition at a time, called backtracking, until the remainder matches or the count falls below its minimum.

Trace dot-star between angle brackets on text holding two bracketed fields: the greedy star consumes through the second closing bracket, the remainder is empty, and the whole match spans both fields. Add a lazy marker, dot-star-question, and the engine tries the fewest repetitions that let the closing bracket match, yielding the first field. {2,4} states a minimum and maximum, and {4} states both. The traps are two.

First, a quantifier binds to one atom, so ab+ repeats b, while (ab)+ repeats the pair. Second, greedy is not wrong by itself; it is wrong when the following pattern could also match characters the quantifier swallowed. Predict matches by simulating maximal take, remainder test, then surrender.`,
      },
      {
        title: "Groups scope repetition and alternation while numbered slots remember substrings",
        body: `Mental model: parentheses draw a fence around a team so repetition and choice treat the team as one player. Formal rule: ( ... ) matches its contents as a unit and stores the consumed substring in a numbered capture slot, counted by opening parenthesis order from 1. Derivation: (ab)+ repeats the pair, (cat|dog) applies alternation to the whole team, and after a match the substrings are read from the result array indices or from named groups declared as (?<name> ... ).

A backreference \\1 in the pattern asserts that the same text captured earlier appears again. Non-capturing groups (?: ... ) fence the team without spending a slot, which keeps later numbering stable when only some parts need extraction. Trace a record pattern with three capturing groups for name, age and mail: result[1], result[2] and result[3] hold the fields, while a non-capturing wrapper around a comma-and-spaces separator adds no result entry.

Named groups trade positional reading for labelled reading through result.groups. The trap is counting groups by visual order after adding decorative parentheses: every capturing opening parenthesis increments the numbering, including nested ones. Prefer non-capturing fences unless the substring will be read or referenced.`,
      },
      {
        title: "Alternation prefers its left branch over the longest overall match",
        body: `Mental model: a queue at a ticket window, served in listed order rather than by party size. Formal rule: a|b tries branch a at the current start position and accepts it when the remainder of the pattern can match, without checking whether branch b would match longer. Derivation: matching is preference-ordered search, not a contest scored by length, so pattern cat|caterpillar against caterpillar returns cat.

Reordering to caterpillar|cat returns the longer word, because the preferred branch is now the longer one. Fencing matters here: ab|cd means team ab or team cd, while a(b|c)d fences the variable middle. The same preference explains date patterns where a two-digit alternative placed after a one-digit alternative still wins on two-digit input only if the remainder permits; with an end anchor, failure of the short branch lets the engine try the long branch.

The trap is assuming the engine selects the longest match the way some other tools advertise. It selects the first complete path through the preference order. When branches overlap, list the branch you want preferred first, fence alternatives intended as units, and add anchors when an island match would wrongly satisfy validation.`,
      },
      {
        title: "Nested quantifiers over ambiguous text can stall matching for a very long time",
        body: `Mental model: splitting one large pizza among guests in every possible way before checking each split at the door. Formal rule: repetition of a group that itself contains repetition creates many partitions of the same character run, and backtracking may explore them combinatorially when the final required character is absent. Derivation: pattern (a+)+$ against a long run of a characters followed by an exclamation mark can partition the a run between outer repetitions in an enormous number of ways, each failing at the end anchor, so time grows explosively with run length.

This failure class, catastrophic backtracking, is a denial-of-service risk when patterns run over attacker-controlled text. The defences are structural. Prefer one flat quantifier such as [a-z]+ when the language allows it. Bound input length before matching. Avoid adjacent quantifiers whose character sets overlap.

Test patterns against the longest valid input and against near-valid input with a wrong final character. A timeout makes the stall visible but does not repair the pattern. JavaScript has no atomic-group syntax in the form some engines offer, so deterministic single-pass classes and anchors are the portable tools.

Simpler patterns here are not a style preference; they remove the partition search entirely.

> **Common traps.** Using nested quantifiers like \`/^(a+)+$/\` on untrusted user input — a single 30-character mismatch causes exponential backtracking (ReDoS) and freezes the entire Node.js event loop.

**Quick self-check.** Why can reusing a \`/g\` regex with \`.test()\` across two calls unexpectedly return \`false\` on the second identical string?`,
      },
    ],
    worked: [
      {
        title: "Extract invoice codes with a bounded character class",
        body: `Text: Invoices AB-1234 and CD-2049 closed; draft XY-99 stays open. Pattern: [A-Z]{2}-\\d{4} with flag g. Trace the scan: positions inside Invoices fail because two capitals followed by a hyphen never align; at A the class takes AB, the hyphen matches, and \\d{4} takes exactly 1234.

The global search resumes after that match and finds CD-2049 the same way. Draft XY-99 fails because only two digits follow the hyphen and the class demands four before any acceptable end, with no other start position rescuing it. Collecting with matchAll and reading index 0 from each result yields AB-1234 then CD-2049 in text order.

The {2} and {4} bounds are the domain contract: exactly two capitals, a hyphen, exactly four digits. Removing the g flag would return only the first code from match or exec, because the search stops after one success. The exercise generalises: classes state the alphabet, bounds state the length, and the g flag states harvest every occurrence rather than the first.`,
      },
      {
        title: "Greedy star swallows the second field; lazy star stops at the first",
        body: `Text: report <one> between <two> end. Pattern one: <.*> with no flags. Trace: the opening bracket matches the first less-than sign, dot requires a non-line-terminator character and star consumes greedily to the end of the line, then the closing bracket matches the last greater-than sign.

The single match is therefore the whole span <one> between <two>, which surprises readers expecting two fields. Pattern two: <(.*?)> with flag g. The lazy star-question asks for the fewest characters that let the closing bracket match, so the first match captures one; global search resumes after it and captures two from the second field. matchAll then yields one and two in order.

The lesson is mechanical: greed decides how much a quantifier tries to keep, laziness decides how little, and the following closing bracket is the referee that accepts or rejects each attempt through backtracking. When fields are delimited by a character that cannot occur inside them, a negated class such as [^>]* is even clearer than either star form, because the alphabet itself forbids crossing the boundary.`,
      },
      {
        title: "Parse one record into named fields with a single anchored pattern",
        body: `Input: Ada Lovelace, 36, ada@example.com. Pattern: ^(?<name>[^,]+),\\s*(?<age>\\d{1,3}),\\s*(?<email>\\S+@\\S+)$ . Trace match at position zero: the name group takes [^,]+, one or more non-comma characters, stopping before Ada comma boundary; the literal comma matches; \\s* takes the single space; the age group takes 36; the next comma and space are consumed; the mail group takes the non-space run containing at; and $ asserts the end, confirming nothing trails.

Reading result.groups gives name Ada Lovelace, age the string 36, and email ada@example.com. Convert age with Number before arithmetic, because captures are strings. The anchors make the pattern a whole-record parser rather than an island search: extra trailing fields cause failure instead of silent partial success.

Using [^,]+ for the name is deliberate domain knowledge, since commas are the field delimiter and therefore cannot appear inside it. Named groups keep field meaning attached when the pattern later gains a non-capturing separator group.`,
      },
    ],
    exam: [
      {
        question: "Practice: A username is 3 to 16 characters, starts with a letter, then letters digits or underscore. Give the pattern and explain two wrong versions.",
        answer: `Solution: ^[A-Za-z][A-Za-z0-9_]{2,15}$ . The anchors make test judge the whole string. The first class consumes the required leading letter, and the bounded class consumes 2 to 15 further allowed characters, giving total length 3 to 16. Wrong version one omits anchors: [A-Za-z][A-Za-z0-9_]{2,15} searches for an island, so the string with exclamation marks around validname passes by matching the island.

Wrong version two uses \\w everywhere after an arbitrary first character, so a leading digit or underscore passes although the domain demands a letter first. A third failure is writing {2,15} on the first letter as well, silently permitting 2-character names. Validation discipline: anchors for whole-string claims, classes for each position rule, and bounds translated from total lengths by subtracting fixed positions.`,
      },
      {
        question: "Practice: Extract hashtags containing accented letters such as café. Why does a word-character class fail, and what pattern succeeds?",
        answer: `Solution: use /#[\\p{L}\\p{N}_]+/gu and read matchAll results in order. \\p{L} under flag u means a Unicode letter from any script, \\p{N} a Unicode number, and the underscore stays literal inside the class. The hash matches literally, plus consumes the run, and g harvests every hashtag. The plausible wrong pattern #[\\w]+ fails on café because \\w is defined as ASCII letters, digits and underscore; the accented final letter is outside that set, so the match stops before it and returns a truncated hashtag.

Dropping flag u makes \\p an ordinary p letter escape rather than a Unicode property class, another distinct failure. Matching stays a search here, so no anchors belong in the pattern; anchoring would reject valid hashtags embedded in sentences, which are exactly the extraction target.`,
      },
      {
        question: "Practice: Pattern ^([a-z]+)+$ stalls on a long lowercase run ending in an exclamation mark. Diagnose and repair.",
        answer: `Solution: the outer plus repeats a capturing group whose inner plus can consume the same lowercase run in enormously many partitions between successive outer repetitions. The trailing exclamation mark can never satisfy the end anchor after a lowercase-only run, so backtracking explores partitions hunting for a success that the alphabet forbids, and time explodes with run length. This is catastrophic backtracking.

Repair one: ^[a-z]+$ accepts exactly the same whole-string language with one deterministic quantifier and no partition search. Repair two where grouping is truly needed: bound the run with {1,64} and keep inner character sets disjoint from following quantified sets where possible. Wrong approaches include raising a timeout, which budgets the stall without removing it, and adding a lazy marker to the outer quantifier, which changes partition order while leaving the combinatorial space intact for failing input.`,
      },
    ],
    cheat: [
      "Search tries starts left to right; ^ and $ pin starts and ends for whole-string validation.",
      "Dot takes one non-line-terminator character; bracket classes take one character from a set.",
      "Ranges list intervals, leading caret negates, and \\d \\s \\w are ASCII-centred set escapes.",
      "Quantifiers repeat the preceding atom: * none-or-more, + one-or-more, ? optional, {m,n} bounded.",
      "Greedy consumes most then backtracks; a lazy ? suffix asks for the fewest that satisfy the rest.",
      "Parentheses fence teams and capture numbered slots; (?: ) fences without a slot.",
      "Alternation prefers the left branch; order overlapping branches by the winner you want.",
      "Flag g harvests all matches and advances lastIndex; flag u unlocks Unicode \\p classes.",
      "test and exec with g or y are stateful through lastIndex; matchAll iterates safely.",
      "Nested quantifiers over ambiguous runs risk catastrophic backtracking; prefer flat bounded classes.",
    ],
    recap: `A regular expression is a preference-ordered search program over string positions: classes choose one character at a time, quantifiers repeat atoms with greedy or lazy appetite and backtrack until the remainder matches, groups fence teams and capture fields, alternation tries branches left to right, anchors turn searches into whole-string claims, and flags adjust case, lines, iteration and Unicode behaviour. Write patterns from the domain alphabet and length contract, then test both valid input and near-valid failures. The stencil becomes predictable once its moving parts are named.`,
    code: {
      title: "Harvest every complete invoice code",
      language: "javascript",
      code: `const text = 'Invoices AB-1234 and CD-2049; draft XY-99 is incomplete.';
const found = [...text.matchAll(/[A-Z]{2}-\\d{4}/g)].map((m) => m[0]);
console.log(found.join(',')); // AB-1234,CD-2049`,
      explanation: `Two capitals, a hyphen and exactly four digits form each code; flag g lets matchAll harvest both complete codes.`,
    },
    diagram: {
      title: "Safe regex matching vs catastrophic backtracking",
      caption: "Prefer negated classes and anchored linear patterns over nested quantifiers.",
      mermaid: `flowchart LR
  In[Untrusted Input] --> A[Anchored Linear Pattern]
  A --> Ok[O n match time]
  In --> B[Nested Quantifiers a+ +]
  B --> Boom[Exponential ReDoS freeze]`,
    },
  },
  "web-dev-javascript-and-typescript-errors-in-javascript-types-throwing-and-recovery-patterns": {
    intro: `Picture a warehouse alarm panel. A sensor trips, a labelled lamp lights, and the nearest responder reads the label before deciding whether to evacuate, reset one shelf, or call a specialist. JavaScript errors work through the same panel: a failure throws a labelled signal, the signal unwinds outward past code that cannot handle it, and a handler that recognises the label decides the recovery.

The production pain this prevents is mislabelled recovery. A validation mistake retried five times, a stack trace shown to a customer, or a rejected promise nobody catches because the try block ended before the failure arrived all come from treating every failure as the same noise. This chapter teaches the panel end to end: the built-in error types and what each label means, throw and catch as stack unwinding, finally as guaranteed cleanup, rejection as an asynchronous throw, custom errors with stable codes, and boundary translation that keeps causes for operators while giving users safe messages.

By the end you should be able to classify a failure, place handlers where temporal scope actually covers the work, clean up on every path, and defend a retry decision without reading message text.`,
    prereq: `Recall Modern JavaScript and Async JavaScript and the Event Loop before starting. Carry forward one idea: synchronous failure unwinds the call stack to a handler, while a promise rejection delivers the same kind of failure later at the await point. If closures, stack frames or promise settlement are shaky, revisit Modern JavaScript and Async JavaScript and the Event Loop respectively; Errors in JavaScript: Types, Throwing and Recovery Patterns then adds classification, cleanup placement and user-facing translation over those mechanisms.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Error objects | Always throw \`new Error(msg, { cause })\` | Never throw bare strings |
| Async errors | \`try/catch\` only catches awaited Promises | Unawaited rejections crash Node |
| Boundaries | Catch at the boundary, not inside every helper | Log full cause; return safe message |`,
    foundations: `An exception is a signal that suspends normal execution in the current scope. Throwing any value with the throw statement creates that signal; throwing an Error object is the professional norm because Error instances carry name, a human-readable message, and usually a stack property holding a formatted trace of creation frames, whose exact format engines choose. Unwinding means the runtime abandons active frames one by one, searching each enclosing try block for a handler, running finally blocks on the way past.

If no handler exists, the failure reaches the environment boundary: a synchronous failure crashes the current script or task, and an unhandled rejection is reported and, in Node defaults, terminates the process. Built-in labels: ReferenceError for an unresolved name or dead-zone access; TypeError for an invalid operation such as reading a property of null or calling a non-function; RangeError for a value outside the permitted range, including invalid lengths and call-stack exhaustion from unbounded recursion; SyntaxError for text that fails to parse, reported at parse time rather than catchable around ordinary later code; URIError for malformed escape sequences passed to URI decoding functions; AggregateError holding multiple reasons, produced by Promise.any when every input rejects. A custom error class extends Error, sets name to a stable value, and may add a documented code field (a short machine-readable string) plus the standard cause option, written new Error(message, { cause: original }), which stores the underlying failure for logging while the new message adds context.

The catch binding may be omitted where the reason is truly unused. Finally runs after try and catch on every completion path that passes through it, including return, break and continue, unless the process itself stops first.`,
    concepts: [
      {
        title: "Throwing unwinds the stack outward until a handler recognises the failure",
        body: `Mental model: an alarm handed from responder to responder until someone owns that shelf. Formal rule: throw suspends the current execution path, abandons frames without a matching handler, and transfers control to the nearest enclosing catch whose try block contains the failing operation. Derivation: nested calls form the stack, so a throw three calls deep can be handled by a try block surrounding the outermost call; intermediate functions without handlers exit by the same unwinding, running their finally blocks during exit.

The value that arrives at catch is whatever was thrown, conventionally an Error carrying name, message and stack. Rethrowing with throw error continues the same signal with the same object after local inspection or logging. The trap is expecting failure to return through the normal return-value channel: after a throw, statements following the failing call in that frame never run.

Cleanup that must happen on the way out therefore belongs in finally blocks, not after the risky call. Debugging habit: read the message and top frames, classify the label, then walk outward asking at each try block whether this layer owns recovery or merely passes the signal upward with added context.`,
      },
      {
        title: "A catch guards only failures that arise while its try block is executing",
        body: `Mental model: a safety net stretched over a stage is useless after the performer has left the theatre. Formal rule: a try block covers synchronous execution of its statements and the synchronous portions of functions they call, for exactly as long as that execution remains on the stack. Derivation: when a statement registers a timer callback and returns, the try block finishes and its frame leaves the stack; the callback runs later under a new task with no path back to the finished try.

The same boundary applies to promise reactions awaited outside the block and to event handlers invoked by later user actions. Trace try { setTimeout(fail, 0); } catch { ... }: registration succeeds, the try completes, and the thrown error seconds later is uncaught at task level. The plausible wrong fix enlarges the try block around registration, hoping temporal proximity substitutes for stack presence; it cannot, because coverage is structural, not chronological.

Correct placements put the handler inside the later-running callback, await the promise inside the try, or install an environment-level handler for last-resort reporting. This temporal scope rule is the single most common placement bug in production error handling.

\`\`\`widget
{"kind":"tsnarrowing","preset":"narrowing"}
\`\`\`

**Try it.** Use the discriminated union (\`ok\` | \`err\`) to see how explicit Result types make expected domain failures impossible to forget, reserving \`throw\` for unexpected faults.`,
      },
      {
        title: "Finally runs on every path through, and an abrupt finally replaces the outcome",
        body: `Mental model: the lights-out routine runs whether the show ended in applause, silence or a fire alarm. Formal rule: after try, and after catch when one runs, the finally block executes before control leaves the statement for any reason: completion, return, break, continue or throw. Derivation: finally is positioned on every exit path of the protected region, which makes it the correct home for releasing locks, closing handles, clearing timers and restoring flags.

Order matters for reading traces: on a throw caught locally, catch runs first and finally runs second; on an uncaught throw, finally runs during unwinding before outer handlers see the signal. The trap is abrupt completion inside finally. A return inside finally discards a pending throw and overrides the try result; a fresh throw inside finally replaces the original reason, so cleanup failure masks the real cause.

A third trap is placing essential recovery, rather than cleanup, in finally, because finally receives no error value. Discipline: finally performs narrow, preferably non-throwing cleanup; wrap a risky close operation in its own try and log its failure without displacing the primary outcome.`,
      },
      {
        title: "A rejection surfaces at await as a throw at that exact line",
        body: `Mental model: a delayed alarm delivered to whichever desk is waiting at the hour it rings. Formal rule: await on a rejected promise throws the rejection reason at the await expression, inside whatever try block surrounds that await in the async function. Derivation: async functions convert promise plumbing into sequential-looking code, so the temporal coverage rule applies through settlement time: the frame is suspended, not finished, while awaiting, and resumption as a microtask re-enters the same try scope.

Trace a try block awaiting a rejecting operation: the catch receives the reason exactly as if the awaited call had thrown synchronously, and finally still runs. Combinators shape delivery: Promise.all rejects with the first reason while siblings keep running unobserved, Promise.allSettled never rejects and reports per-item outcomes, and Promise.any rejects with an AggregateError whose errors array holds every reason. The trap is wrapping only the creation of a promise in try, believing the block stays open while settlement is pending in the background; without await or a reaction handler inside the scope, the rejection travels elsewhere.

Every promise created owes a consumer: await it under a handler, attach catch, return it to a caller who does, or settle it through a combinator whose policy matches the product requirement.`,
      },
      {
        title: "Error type and stable code drive recovery; message text is for humans only",
        body: `Mental model: triage tags colour-coded by injury type, with a written note describing this patient. Formal rule: recovery decisions branch on instanceof checks against Error subclasses and on documented code fields, never on parsing message prose. Derivation: messages are diagnostic sentences engines and libraries may reword between versions, while classes and codes form the maintained contract.

A validation failure carrying code VALIDATION should fail fast with user correction guidance. A transient network failure carrying code TRANSIENT may retry with bounded attempts and increasing delays, often called backoff. A TypeError from a null payload signals a contract breach to fix in code, not to retry.

Custom classes make the branches readable: class ValidationError extends Error sets name and code in the constructor. The trap is string matching such as checking whether message contains the word timeout; a wording change silently routes real outages down the success path. A second trap is retrying every failure because retries sometimes help, which converts deterministic bugs into slow, load-amplifying loops.

Classify at the boundary where the failure is created, preserve that classification through translation layers, and branch on it explicitly.`,
      },
      {
        title: "Boundaries keep the cause for operators and safe text for users",
        body: `Mental model: the incident report filed internally can name the burst pipe, while the note on the door says water service is paused and where to ask for updates. Formal rule: internal layers throw or log rich Error objects preserving cause chains, while the outermost boundary translates them into user-facing messages free of stack traces, file paths, SQL text and secrets. Derivation: the stack property captures frame descriptions useful to engineers and leaking to attackers when displayed, because paths and internal names aid further intrusion; the cause option lets a translated error retain the underlying reason for server logs without exposing it in the message.

A configuration boundary example: JSON parsing throws SyntaxError, the loader wraps it in an Error saying configuration is invalid with cause set to the SyntaxError, operators log message plus cause chain, and the user sees a generic start-up failure with a support reference. The trap is twofold: showing raw messages to users, and discarding causes internally so incidents become undebuggable. Structured logging at the boundary should record the error name, code, message, cause chain and a correlation identifier the user can quote.

Translation is a deliberate final step, never an accident of rendering whatever was thrown.

> **Common traps.** Swallowing errors in an empty \`catch (e) {}\` block or discarding the original stack trace instead of passing \`{ cause: err }\` when re-throwing a domain error.

**Quick self-check.** Why does \`try { fetch(url); } catch (e) {}\` fail to catch a network error if \`await\` is missing?`,
      },
    ],
    worked: [
      {
        title: "Wrap a JSON SyntaxError with context while preserving the cause",
        body: `Programme: function loadConfig(text) places return JSON.parse(text) inside try; the catch checks error instanceof SyntaxError, and on a match throws a new Error with message Config must be valid JSON and an options object whose cause property is the caught error; otherwise it rethrows the original error unchanged. Trace loadConfig with the text {bad}: JSON.parse throws SyntaxError from the parser, the catch recognises the class, and the caller receives the wrapper Error. Reading wrapper.message gives the context sentence; reading wrapper.cause.name gives SyntaxError; wrapper.cause is the original object with its own stack for operator logs.

Trace a different internal fault, such as a TypeError raised by future refactors inside the try: the instanceof test fails and throw error propagates the untouched signal, preserving its label for outer classification. The pattern gives each layer one job: parsing owns syntax detection, the loader adds domain context, and the boundary later decides user text. Rethrowing unchanged in the non-matching branch matters, because wrapping every failure into one class would erase distinctions recovery policy depends on.`,
      },
      {
        title: "Await inside try turns a rejection into a catchable throw",
        body: `Programme: async function fetchProfile() places return await Promise.reject(new TypeError with message profile payload was null) inside try; the catch returns an object with fallback true and reason set to error.name. Trace execution: calling fetchProfile starts synchronously until await suspends the frame with the try scope intact. The rejected promise schedules resumption; the microtask checkpoint resumes the function by throwing the TypeError at the await line; catch receives it and returns the fallback object, so the outer promise fulfils with reason TypeError.

Contrast the placement variant where the promise is created inside try but awaited after the block: creation succeeds, the try exits, and the rejection later has no handler in that scope, surfacing as an unhandled rejection instead. The contrast is the lesson in one pair of placements. Finally still runs in the first shape after catch, so resource release written there executes on both success and fallback paths.

Rule of thumb: any await whose rejection needs handling must sit textually inside the handling try block, because suspension preserves scope while registration alone does not.`,
      },
      {
        title: "Catch runs before finally, and both run before the caller continues",
        body: `Programme: const events starts empty. A try block pushes open, then throws new Error with message boom. The catch pushes caught. The finally pushes closed. A statement after the whole construct pushes after. Trace step by step: open is recorded; the throw unwinds to the matching catch; caught is recorded; finally records closed because error handling is a path through the statement, not an exit from it; control then reaches the statement after the construct and records after.

Final events order: open, caught, closed, after. Remove the catch and the order becomes open, closed, then outward propagation, with after skipped in that frame as unwinding continues. Replace the throw with return value 7 inside try and finally still records closed before the caller receives 7.

The trace exposes two review tools. First, cleanup code in finally cannot consult the error; if cleanup needs the reason, the catch must store it in an outer variable first. Second, any throw placed in finally during this trace would replace boom as the travelling signal, which is why close operations that might throw need their own inner try when the primary outcome must survive.`,
      },
    ],
    exam: [
      {
        question: "Practice: A try block registers a setTimeout callback that throws. The catch never runs. Explain why enlarging the try fails and give two correct placements.",
        answer: `Solution: try { setTimeout(fail, 0); } catch { handle(); } registers fail successfully and exits; the callback runs in a later task after the try frame is gone, so its throw unwinds to the task boundary, not to the finished catch. Enlarging the try around registration cannot help because coverage follows the live stack, not clock time. Correct placement one: put try and catch inside the callback body around the risky work.

Correct placement two: install an environment-level last-resort handler, such as a window error listener in browsers or process-level handling in Node services, for reporting while local handlers own prevention. The wrong approaches are widening the original try, adding a delayed re-check after registration, and catching at creation time for a promise that has not settled. Async boundaries move the handler to where execution actually occurs; await preserves a suspended frame, timers and events create fresh tasks that need their own nets.`,
      },
      {
        question: "Practice: A payment client retries validation failures and shows raw stack text to users. Redesign the recovery and the boundary.",
        answer: `Solution: classify failures at creation with stable codes. ValidationError with code VALIDATION is deterministic: no retry, return a correction message naming the invalid field in user words. A network timeout with code TRANSIENT may retry a bounded number of times with backoff, meaning increasing delays between attempts, only when the operation is safe to repeat or carries an idempotency key (a client-supplied identifier letting the server recognise a repeated submission).

A TypeError signalling a null payload is a contract bug: fail fast, alert operators, do not retry. At the boundary, log name, code, message, cause chain and a correlation identifier; render a safe sentence plus the reference. Wrong approaches here include matching message substrings to detect timeouts, because wording is unstable; retrying all errors, because deterministic failures become slow load; and rendering error.message or stack directly, because internal paths aid attackers and confuse users.

Classification first, retry policy second, translation last.`,
      },
      {
        question: "Practice: Cleanup in finally throws and masks the original database error. Diagnose and repair without losing either signal.",
        answer: `Solution: when try throws the database error and finally then throws from a close operation, the finally abrupt completion replaces the travelling signal; outer handlers receive only the cleanup error, and the root cause vanishes from logs unless separately recorded. Repair by guarding cleanup: inside finally, run the close operation in its own try block whose catch logs the cleanup failure with the primary context, then lets the original outcome continue. Where the primary path is a return value, the same guard prevents cleanup from discarding it by throwing.

A return statement inside finally is the sibling bug: it suppresses a pending throw entirely and should be treated as a review-flagged antipattern. Wrong approaches include swallowing cleanup errors silently, which hides resource leaks, and wrapping the whole construct in catch that rethrows only the newest error. Preserve the primary signal, record the secondary one, and keep finally narrow enough that its guard is a few lines.`,
      },
    ],
    cheat: [
      "Throw unwinds frames outward; statements after the failing call in those frames never run.",
      "Catch receives whatever was thrown; Error objects carry name, message and a creation stack.",
      "A try covers live synchronous execution, not later timers, events or unawaited promises.",
      "Await inside try turns rejection into a throw at the await line, still covered by catch.",
      "Finally runs after catch on return, break, continue and throw paths; use it for cleanup only.",
      "An abrupt finally, throw or return inside it, replaces or suppresses the primary outcome.",
      "Branch recovery on error class and stable code fields, never on message wording.",
      "Retry only classified transient failures, with bounds, backoff and repeat-safe operations.",
      "Preserve cause chains in operator logs; translate to safe user text at the outermost boundary.",
      "Unhandled synchronous throws and unhandled rejections reach the environment boundary loudly.",
    ],
    recap: `Errors are labelled unwind signals: throw abandons frames until a handler on the live stack recognises the failure, catch covers only execution temporally inside its try block, finally guarantees cleanup on every path while risking replacement if it completes abruptly, and await converts rejections back into throws at the await point. Professional handling classifies by type and stable code, retries only transient and repeat-safe failures, preserves causes for operators, and translates to safe user messages at the boundary. Place handlers where execution lives and the alarm panel becomes trustworthy.`,
    code: {
      title: "Preserve the parse cause under a domain message",
      language: "javascript",
      code: `function loadConfig(text) {
  try { return JSON.parse(text); }
  catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Config must be valid JSON', { cause: error });
    }
    throw error;
  }
}
try { loadConfig('{bad'); }
catch (error) {
  console.log(error.message);
  console.log(error.cause.name);
}`,
      explanation: `The wrapper adds domain context while cause retains the original SyntaxError for operator logging.`,
    },
    diagram: {
      title: "Error propagation and boundary recovery",
      caption: "Return typed Results for expected domain outcomes; catch unexpected faults at boundaries.",
      mermaid: `flowchart LR
  Fn[Service Call] --> E{Expected domain failure?}
  E -- Yes --> R[Return ok: false Result]
  E -- No --> T[Throw Error with cause]
  T --> B[Route / UI Boundary logs + safe message]`,
    },
  },
  "web-dev-javascript-and-typescript-dates-numbers-and-intl-timezones-without-tears": {
    intro: `Picture a photograph of a lighthouse taken at one instant, printed with captions in several cities. The photograph is a single moment; each caption converts that moment into the local clock reading where it is read. Dates in JavaScript carry the same split. A stored instant is one point on a shared timeline, while a wall-clock reading such as 9 in the morning depends on the city and the season, because daylight saving shifts the offset twice a year in many places.

The production pain is caption confusion: a booking stored as floating local text, parsed on a server in another zone, then displayed shifted by hours; a recurring meeting drifting by an hour after a clock change; money totals drifting because decimal fractions cannot live exactly in binary. This chapter separates the photograph from the captions: epoch milliseconds as the stored instant, UTC and offset parsing rules, calendar-day arithmetic versus elapsed-day arithmetic, Intl formatting with explicit locale and time zone, and integer minor units for money. You will learn to store one instant safely, render it anywhere honestly, add calendar days without wall-clock drift, and format numbers for a reader locale without corrupting the underlying values.`,
    prereq: `Recall Modern JavaScript and Errors in JavaScript: Types, Throwing and Recovery Patterns before starting. Carry forward one idea: conversion between numbers, strings and dates is an explicit operation whose result must be validated, because invalid results such as NaN or an invalid date otherwise travel silently. If binary floating point, strict equality or integer limits are shaky, revisit Modern JavaScript; if invalid results need labelled handling, revisit Errors in JavaScript: Types, Throwing and Recovery Patterns. Dates, Numbers and Intl: Timezones without Tears assumes both habits.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| IEEE-754 floats | Know \`0.1 + 0.2 !== 0.3\` | Store money as integer paise/cents! |
| Epoch ms | \`Date.now()\` is UTC milliseconds since 1970 | Independent of local timezone |
| Intl API | Use \`Intl.DateTimeFormat\` and \`Intl.NumberFormat\` | Zero-bundle native localization |`,
    foundations: `An instant is a point on the universal timeline. JavaScript Date values store a time value: integer milliseconds elapsed since the epoch, defined as 1 January 1970 at 00:00:00 UTC, in the range the specification permits (about plus or minus 100 million days, a magnitude of 8.64e15 milliseconds); values outside valid construction become an invalid date whose time value is NaN. UTC, coordinated universal time, has no daylight saving transitions.

A time zone is a named rule set, identified by IANA names such as America/New_York, mapping instants to local wall readings with a UTC offset that may change over the year; daylight saving time is the seasonal one-hour offset shift used by many zones. ISO 8601 text writes YYYY-MM-DD for a calendar date and optionally T plus HH:mm:ss for wall time, suffixed by Z for UTC or by an offset such as +05:30 meaning wall time runs ahead of UTC by five hours thirty minutes. Parsing rules: a date-only string is read as UTC midnight; a date-time with Z or an offset is absolute with that stated offset; a date-time with no zone designator is read in the runtime local zone; non-ISO formats are implementation-defined and must not be relied upon.

JavaScript counts each modelled UTC day as 86400000 milliseconds and does not represent leap seconds. Intl formatters render an existing instant or number for a locale (a language-and-region tag such as en-US or en-IN) and an explicit timeZone option; formatting never changes the stored value. Number values are IEEE 754 doubles: integers are exact only up to 9007199254740991, fractional decimals such as 0.1 are inexact in binary, and Number.MAX_SAFE_INTEGER names that exact-integer ceiling.`,
    concepts: [
      {
        title: "An instant and a local wall reading are different kinds of data",
        body: `Mental model: the lighthouse photograph versus the city caption printed under it. Formal rule: the stored value is epoch milliseconds identifying one instant; a wall reading is derived by applying a named zone rule set valid at that instant. Derivation: zones define offset as a function of date, so one instant yields 07:00 in New York winter time and 17:30 in Kolkata on the same day, with neither reading more true than the other.

Daylight saving makes the offset itself seasonal: New York is offset minus five hours in winter and minus four in summer, so the mapping from instant to wall reading must consult the calendar date, not a fixed constant. Storage discipline follows: persist instants in UTC (epoch milliseconds or ISO text ending in Z or with an offset), and persist the IANA zone name separately when a recurring wall time such as 09:00 every Tuesday must survive travel and clock changes. The trap is storing bare wall text like 2024-06-01 19:00 and parsing it on a machine with a different zone, which manufactures a different instant silently.

Floating local text records what a clock displayed, not when anything happened.`,
      },
      {
        title: "One Date holds one time value while UTC and local getters read different fields",
        body: `Mental model: one photograph, two caption printers attached to the same machine. Formal rule: every Date stores a single time value in milliseconds; getUTC methods and toISOString read UTC fields, while getHours, getDate, getDay and their siblings read fields in the runtime local zone. Derivation: because storage is zone-free, both printers can describe the same instant without either mutating it; calling setHours changes the time value by interpreting the intended reading in the local zone, which is a conversion, not a storage change of kind.

Trace Date.UTC(2024, 0, 15, 12, 0, 0) on a machine set to New York: getUTCHours gives 12, getHours gives 7 in winter, and toISOString gives 2024-01-15T12:00:00.000Z regardless of machine zone, because the Z suffix declares the UTC reading. Invalid dates report NaN from getters, so validate with Number.isNaN(date.getTime()) after parsing untrusted text. The trap is mixing printers in one calculation, such as comparing a local getHours reading from one machine with a UTC reading from a server and treating the mismatch as morning-versus-evening data.

Name which printer produced every field before comparing fields across systems.

\`\`\`widget
{"kind":"tsnarrowing","preset":"tz"}
\`\`\`

**Try it.** Review the 3-rule timezone contract (UTC instants vs Wall-time + IANA zone vs \`Intl.DateTimeFormat\`) so DST transitions never double-bill or shift user meetings.`,
      },
      {
        title: "Parsing assigns the zone before any Date exists, so the suffix decides the instant",
        body: `Mental model: the caption is printed on the envelope at posting time, and no later handling can guess it. Formal rule: ISO parsing applies three cases: date-only text means UTC midnight at the start of that calendar date; date-time with Z or a numeric offset means the absolute instant that wall reading denotes under that stated offset; date-time with no designator means the runtime local zone at that wall reading. Derivation for offset: an offset +05:30 declares wall equals UTC plus five hours thirty minutes, so midnight at that offset is 18:30 UTC on the previous day.

Implementation-defined formats outside ISO, such as slashes with reordered fields, may parse on one engine and fail or swap fields on another, so portable code accepts ISO text from wires and databases. The traps are famous. A stored birth date parsed across zones can shift calendar days because UTC midnight is still the previous evening in western zones.

A naive datetime parsed on a UTC server anchors the sender wall time to the wrong meridian by exactly the zone difference plus any seasonal shift. Fix at the boundary: require Z or an offset for instants, treat date-only values as calendar dates in a named zone context, and reject text whose format the contract did not specify.`,
      },
      {
        title: "Calendar days and elapsed days part company across clock changes",
        body: `Mental model: seven sleeps on a wall calendar versus 168 hours on a stopwatch. Formal rule: adding 86400000 milliseconds adds elapsed duration; adding calendar days through local date fields preserves the wall reading and lets elapsed duration be 23, 24 or 25 hours per day around daylight transitions. Derivation: on the spring-forward day in New York, clocks jump from 02:00 to 03:00, so the calendar day contains 23 elapsed hours; adding 48 elapsed hours to Saturday 09:00 lands Monday 10:00 wall time, while setting the date field forward two days lands Monday 09:00 after 47 elapsed hours.

Fall-back reverses the arithmetic with a 25-hour day and a repeated hour, where wall readings occur twice and disambiguation needs the offset. The trap is implementing recurring 09:00 schedules, hotel nights and age calculations with fixed millisecond day multiples in local terms. Millisecond addition remains correct for durations such as timeouts and retry delays, which are elapsed quantities.

Choose the arithmetic by the noun in the requirement: duration means milliseconds on the timeline; weekday, date or same-wall-time recurrence means calendar fields in the named zone. JavaScript Date calendar methods operate in the runtime zone, so per-user zones on a server need zone-aware formatting and arithmetic at the boundary or a dedicated library.`,
      },
      {
        title: "Intl renders the same stored value per locale and zone without mutating it",
        body: `Mental model: one photograph, many caption printers, each taking a locale and city instruction slip. Formal rule: Intl.DateTimeFormat(locale, options) with a timeZone option renders an instant as wall fields for that zone in that locale conventions; Intl.NumberFormat(locale, options) renders numbers with locale grouping, decimal and currency conventions. Derivation: because formatters read the stored time value and consult zone rules for the requested name, a server in UTC can render a Berlin wall reading for a Berlin user and a Kolkata reading for a Kolkata user from one stored instant, with no storage conversion and no server zone dependence.

Passing locale and timeZone explicitly makes output a contract rather than a machine accident; omitting them silently adopts runtime defaults that differ between developer laptops and production containers. Numeric formatting follows the same reading discipline: en-IN grouping places commas differently from en-US, and currency options render minor-unit-derived major amounts with the correct symbol and fraction digits. The trap is formatting once at storage time and persisting the resulting text as though it were the value.

Persist the instant and the zone name; format at presentation for the current reader.`,
      },
      {
        title: "Money rides in integer minor units while binary fractions stay inexact",
        body: `Mental model: counting coins in a till, where every coin is whole, versus weighing water that never quite settles. Formal rule: JavaScript numbers are binary doubles, so 0.1 and 0.2 have no exact representation and 0.1 plus 0.2 prints 0.30000000000000004; integers up to 9007199254740991 are exact. Derivation: decimal fractions repeat in binary the way one third repeats in decimal, so most cent values stored as major-unit floats already carry tiny errors before any addition.

Accounting stores minor units as integers, such as 1999 for nineteen ninety-nine major units when the currency has hundredths, adds and compares exactly, and converts to major units only at presentation, where Intl currency formatting rounds for display. Currency exponent varies by currency, so derive minor-per-major from the currency rather than assuming every unit divides by one hundred; zero-decimal currencies are the standard counterexample. Large identifiers beyond the safe-integer ceiling travel as strings or BigInt values, never as JSON numbers that round silently.

The trap is letting formatter rounding hide accounting drift: display rounding is presentation, while ledger equality must already hold in integers. Validate parsed amounts back to integer minor units at every boundary.

> **Common traps.** Storing prices as floating-point rupees/dollars (\`19.99\`) or computing "tomorrow" by adding \`86_400_000\` ms across a Daylight Saving Time boundary (which is 23 or 25 hours long).

**Quick self-check.** Why should an invoice timestamp be stored in UTC, while a recurring "9:00 AM daily alarm" must be stored as local wall time plus an IANA timezone name?`,
      },
    ],
    worked: [
      {
        title: "One January noon instant rendered in three zones",
        body: `Programme: const at receives new Date(Date.UTC(2024, 0, 15, 12, 0, 0)). Note the month argument is zero-based in this constructor form, so 0 means January, and Date.UTC returns epoch milliseconds for 12:00 UTC on 15 January 2024. Three Intl.DateTimeFormat values for en-US are built with timeZone options UTC, America/New_York and Asia/Kolkata, each requesting numeric hour and two-digit minute with hour12 true.

Trace: the UTC formatter renders the stored reading as 12:00 PM. New York in January observes standard time at offset minus five hours, so the same instant renders 7:00 AM. Kolkata observes offset plus five hours thirty minutes year round, so rendering gives 5:30 PM.

The stored value never changed; only the instruction slip named a zone. at.toISOString() would give 2024-01-15T12:00:00.000Z on any machine, which is why that string is the storage and transport form. The half-hour Kolkata offset is the memorable part: whole-hour assumptions break on real zones, and explicit zone names move that knowledge into maintained platform data instead of application constants.`,
      },
      {
        title: "Offset and date-only parsing pinned to UTC results",
        body: `Trace one: new Date with text 2024-01-15T00:00:00+05:30. The offset declares wall time ahead of UTC by five hours thirty minutes, so midnight wall time equals 18:30 UTC on the previous day. toISOString therefore gives 2024-01-14T18:30:00.000Z on every machine. Trace two: new Date with date-only text 2024-01-15.

The specification reads date-only ISO text as UTC midnight, so toISOString gives 2024-01-15T00:00:00.000Z on every machine, even though a New York reader sees that instant as the previous evening. Trace three: the same wall text with a Z suffix, 2024-01-15T00:00:00Z, denotes the identical instant as trace two by a different route. Contrast item: naive datetime text without any designator is read in the runtime zone, so its UTC result legitimately varies between machines and must never cross a wire without a zone agreement.

Boundary rule from the traces: instants arrive with Z or an offset; calendar dates travel with a named zone context; naive text is rejected or interpreted by an explicit documented rule at ingestion.`,
      },
      {
        title: "Two calendar days across spring forward cost 47 elapsed hours",
        body: `Setting: a machine whose local zone is America/New_York. Start value: local 9 March 2024 at 09:00, constructed from local fields. Path one, elapsed arithmetic: add 2 multiplied by 86400000 milliseconds. On 10 March 2024 New York springs forward, clocks jumping 02:00 to 03:00, so that calendar day holds 23 elapsed hours.

Forty-eight elapsed hours after Saturday 09:00 standard time lands at Monday 10:00 daylight time: the wall reading moved by one hour. Path two, calendar arithmetic: copy the date, increase the day-of-month field by 2 with setDate, and the result is Monday 11 March 2024 at 09:00 daylight time. Elapsed time between the start and this result is 24 plus 23, which is 47 hours.

Neither path is an engine error; each answers a different requirement noun. A medication interval of 48 hours is path one. A 09:00 class meeting two calendar days later is path two. The worked contrast is why recurring schedules store wall time plus IANA zone name, while intervals store durations, and why converting either into the other without naming the choice manufactures hour-scale bugs twice a year.`,
      },
    ],
    exam: [
      {
        question: "Practice: A Berlin booking at 19:00 on 1 June 2024 is stored as bare wall text and parsed on a UTC server. Show the shift and the correct storage.",
        answer: `Solution: Berlin in June observes daylight time at offset plus two hours, so 19:00 Berlin wall time is 17:00 UTC. Storing bare text 2024-06-01 19:00 and parsing it as UTC on the server manufactures the instant 19:00 UTC, two hours late, and every downstream rendering inherits the error. Correct storage: persist the instant as ISO text with designator, 2024-06-01T17:00:00Z (or with the +02:00 offset form denoting the same instant), alongside the IANA zone name Europe/Berlin when recurrence or local-date meaning must be preserved.

Rendering then uses an Intl formatter with timeZone Europe/Berlin for Berlin readers and other zones for other readers, all from one stored instant. Wrong approaches: setting the server zone to Berlin, which breaks every non-Berlin user and still fails when the user travels; and appending Z to local text without conversion, which relabels rather than converts. Conversion happens once at ingestion; labelling happens at presentation.`,
      },
      {
        question: "Practice: A job must run at 09:00 local every day across the autumn clock change. Why does millisecond stepping drift, and what must the job store?",
        answer: `Solution: on the fall-back day the local day holds 25 elapsed hours and the 01:00 hour repeats. Adding fixed 86400000 millisecond steps preserves elapsed spacing, so after the transition the job fires at 08:00 wall time, then stays shifted until the next transition shifts it again. Correct storage: the wall reading 09:00 plus the IANA zone name for the job, with scheduling computed by calendar fields in that zone for each occurrence, then converted to the instant that fires.

JavaScript Date local methods use the runtime zone, so a multi-zone server either runs each job under its zone context through a zone-aware library or computes occurrences with Intl parts plus offset rules deliberately. Wrong approaches include storing only an epoch start and stepping by days in milliseconds, which answers a duration requirement nobody asked; and storing an offset number, which freezes a seasonal rule that the zone will change under the job within months.`,
      },
      {
        question: "Practice: Invoice lines 10.10 and 20.20 must total exactly, and a 19-digit account id must survive JSON transport. Give the storage rules.",
        answer: `Solution: convert each price to integer minor units at ingestion, 1010 and 2020 for a hundredths currency, add as integers to get 3030, and format 30.30 at presentation through Intl.NumberFormat with style currency and the currency code. Integer addition in doubles is exact well below the safe ceiling, so ledger equality holds before display rounding ever applies. The 19-digit identifier exceeds 9007199254740991, the largest exactly representable integer, so transport it as a JSON string (or use BigInt in internal APIs with string serialisation at the wire) and never parse it through Number, which would round away low-order digits. Wrong approaches: summing 10.10 plus 20.20 as floats and hoping binary errors cancel, which they do here by luck and fail on other pairs; using Intl formatting as the accounting mechanism, which rounds only what the user sees while stored values keep drifting; and reading the id with Number then formatting, which destroys digits no formatter can restore.`,
      },
    ],
    cheat: [
      "Store instants as epoch milliseconds or ISO UTC text; store wall readings only with a zone name.",
      "Date holds one time value; UTC getters and local getters are two printers over that value.",
      "Date-only ISO parses as UTC midnight; Z or offset forms are absolute; naive datetime is runtime-local.",
      "toISOString always renders UTC with the Z designator, regardless of machine zone.",
      "Elapsed arithmetic adds milliseconds; calendar arithmetic preserves wall time across DST days.",
      "Spring-forward days hold 23 elapsed hours and fall-back days hold 25 in affected zones.",
      "Intl.DateTimeFormat with explicit locale and timeZone renders without mutating the instant.",
      "Persist the instant plus IANA zone when needed; format per reader at presentation time.",
      "Money arithmetic belongs in integer minor units; convert to major units only for display.",
      "Integers are exact to 9007199254740991; larger ids travel as strings, never JSON numbers.",
    ],
    recap: `Dates become manageable once instant and caption are kept apart: the time value in epoch milliseconds is the single stored truth, zone rules convert it to wall readings, ISO suffixes decide which instant parsed text denotes, calendar arithmetic answers date questions while millisecond arithmetic answers duration questions, and Intl renders stored values per reader without mutating them. Numbers obey the same separation discipline, with integer minor units for money and string transport past the safe-integer ceiling. Name the zone, name the arithmetic kind, and the twice-yearly hour bugs disappear.`,
    code: {
      title: "One instant, three zone readings",
      language: "javascript",
      code: `const at = new Date(Date.UTC(2024, 0, 15, 12, 0, 0));
const opts = { hour: 'numeric', minute: '2-digit', hour12: true };
const utc = new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' });
const ny = new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'America/New_York' });
const kol = new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'Asia/Kolkata' });
console.log(utc.format(at), ny.format(at), kol.format(at));
console.log(at.toISOString());`,
      explanation: `The same stored instant renders as 12:00 PM, 7:00 AM and 5:30 PM; toISOString always shows the UTC form.`,
    },
    diagram: {
      title: "Timestamp storage vs localized display",
      caption: "Store UTC instants for past events; wall time + IANA zone for future schedules.",
      mermaid: `flowchart LR
  Past[Past Event] --> UTC[Store UTC ISO / Epoch ms]
  Future[Future Meeting] --> Wall[Store Wall Time + IANA TZ]
  UTC --> Intl[Format at edge with Intl.DateTimeFormat]
  Wall --> Intl`,
    },
  },
};
