import type { TopicLesson } from "../topicLessons.js";

/**
 * React Ecosystem — 11 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const reactEcosystem: Record<string, TopicLesson> = {
  "web-dev-react-ecosystem-react-fundamentals": {
    intro: `Picture a kitchen ticket rail. A cook never edits a finished plate; instead a new ticket is printed, the plate is rebuilt from scratch in the cook's head, and only the items that actually differ are swapped on the pass. That is a React render in miniature. A counter sits at zero.

You click once. The component function runs again with the new state, returns a fresh description of the screen, React compares that description with the previous one, and exactly one text node changes from zero to one. Everything else — the button, the layout, the listeners — stays put.

This chapter builds that picture into a usable mental model: the render as a pure function of props and state, the split between props flowing down and events flowing up, the hook machinery that tracks state by call order, effects as the bridge to the outside world, keys as identity across reorderings, and the memoization tools that React 19 increasingly automates. Each idea opens with a tiny trace you can run in your head, then earns its formal name. Version note, stated once here and flagged again where it matters: the modern baseline is React 19, and claims that changed at 19 — the use hook, useActionState, ref as a normal prop, and the React Compiler — are marked as version-sensitive, so check your installed major before copying an API into a React 18 codebase.`,
    prereq: `This is the first lesson in React Ecosystem, so recall Modern JavaScript, Scope, Closures and Lexical Environments in Depth, and Async JavaScript and the Event Loop from the JavaScript and TypeScript module. The single idea to carry forward is that a function closes over the variables of the call that created it, while scheduled or asynchronous work runs later. If that recall is missing, revisit Modern JavaScript first, then the closures and event loop chapters named here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| UI = f(state) | Render functions must be pure and deterministic | Never mutate state objects directly |
| Keys in lists | Use stable unique IDs, never array indices on dynamic lists | Keys preserve component identity |
| Controlled inputs | Single source of truth for form values | Sync \`value\` + \`onChange\` |`,
    foundations: `React answers one question repeatedly: given the current props and state, what should the screen look like now, and what is the smallest set of DOM changes that gets it there? A component is a function that returns an element tree — a plain description, not DOM yet. React keeps the previous tree, walks the new tree against it in a phase called reconciliation, and commits only the differences.

Same element type at the same position means the existing instance survives and receives new props; a different type means the old subtree unmounts and a new one mounts, taking its local state with it. Lists are matched by key, and the key is therefore identity: whatever carries the same key keeps its state even when its position moves. Hooks are the sanctioned way to give a function component memory and side effects. useState creates a state slot, useRef creates a mutable box that survives renders without causing them, and useEffect synchronizes with systems outside React — subscriptions, timers, network calls, manual DOM work.

Hook state is stored per component instance in call order, which is why the rules of hooks exist: call hooks only at the top level of a component or custom hook, never conditionally, never in loops, never after an early return, because reordering calls would silently reassign every slot below the change. Renders must be pure — no network, no timers, no writes to outer variables — because React is allowed to render a component more than once, pause it, discard it, or replay it. Mutations belong in event handlers and effects, at the moment the outside world actually changes.

StrictMode double-invokes renders and effects in development builds only, which is a feature: it surfaces impure code before production does. Finally, two scope boundaries for this chapter. Data fetching in effects is covered here as a legacy pattern to recognize, but the supported modern answer — a server cache library or a server component — gets its own chapters.

And memoization is taught first as a manual skill, then re-examined under the React Compiler, which automates the same comparisons at build time when it can prove them safe.`,
    concepts: [
      {
        title: "Start with a tiny render trace, not with syntax.",
        body: `Trace the counter before you memorize any API. Initial render: state holds zero, the function returns a heading showing zero and a button labelled increment. Click handler runs: it asks React to change the state to one. React schedules a render, not an immediate one.

The function runs again, now reading one, and returns a new tree. Reconciliation compares old and new: the heading text differs, everything else matches. Commit: one text node updates. Three lessons hide in that trace. First, your component function is a pure reader of state — it never touches the screen itself.

Second, asking for a state change and seeing the result are separated by a scheduled render, so the value inside the current handler is still the old snapshot. Third, React discards most of the new tree and applies a minimal edit, which is why declarative UI scales: you describe the whole screen every time, and the diffing keeps the work proportional to what changed. Every React bug you will later debug is a violation of one of those three sentences, usually the second one misunderstood as instant mutation.`,
      },
      {
        title: "Props flow down, events flow up, and nothing flows sideways.",
        body: `A parent passes data to a child through props, and those props are read-only for the child — the child may display them, transform its rendering from them, but never assign to them. When the child needs to tell the parent something happened, it calls a callback prop the parent handed down: the favourite-toggle child does not reach into the parent's list, it invokes onToggle with an id, and the parent — the owner of that state — updates it and re-renders. This one-way street is what makes a tree debuggable: to find who owns a value, walk up until you find the component whose state declaration holds it.

Shared state between siblings therefore lifts to their nearest common ancestor, which passes the value down to one sibling and the setter down to the other. Lifted too far and unrelated branches re-render together; lifted not far enough and the same fact gets stored twice, in two places that can disagree. The corollary for events: a handler receives fresh values from the browser event itself, and it closes over the props and state of the render that created it.

Closures capturing render snapshots explain stale-value bugs more often than any framework quirk does, and the cure is usually to let the state system, not a captured variable, hold the latest value.

\`\`\`widget
{"kind":"reactrender","preset":"reconcile"}
\`\`\`

**Try it.** Click Parent \`setState\` to watch how React re-renders the subtree top-down, then toggle \`React.memo\` and stable props.`,
      },
      {
        title: "useState: snapshots, queues, and why batching is your friend.",
        body: `Calling a state setter does not change the variable you are reading. It enqueues an update, and React applies the queue when it next renders, producing a new snapshot for the next render pass. Within a single event handler, three setter calls cost one render, because React batches every update made before the browser paints again — and since React 18 that batching applies inside timers, promises, and native handlers too, not only inside React's own event system.

The classic trap pairs a stale snapshot with itself: incrementing by reading the current value twice inside one handler yields plus one, not plus two, because both reads see the same frozen snapshot. The updater form fixes this honestly: hand React a function from previous value to next value, and each queued updater receives the output of the one before it. A small executed model of exactly this queue gives one for the snapshot version and two for the updater version — same two clicks, different arithmetic, decided entirely by which form you wrote.

Prefer updaters whenever the new state derives from the old, and prefer a single state object or reducer when several fields always change together, so the batch becomes one coherent transition instead of three coupled setters.`,
      },
      {
        title: "useRef is memory that does not schedule renders.",
        body: `State is for values that should change the screen. A ref is for values that must merely survive renders: a DOM node you need to focus or measure, the previous prop you compare against, an interval identifier you need to clear, a sequence number that stamps async responses. Writing to a ref never triggers a render, which makes refs the correct tool for bookkeeping and the wrong tool for anything the user sees — if the screen must reflect it, it belongs in state.

The subtlety is that refs are also the sanctioned escape hatch out of the declarative model: reading a DOM node's size or calling focus is imperative work React cannot do for you, and keeping that in a ref confines the non-declarative edge to one named place. Two ref habits prevent most production incidents. First, never read or write a ref during render except for one-time lazy initialization guarded by a null check, because renders may be replayed or discarded.

Second, pair every ref that acquires a resource — a timer, an observer, a socket — with the effect cleanup that releases it, so unmounting cannot leak the resource through a forgotten identifier. A ref holding the previous value is the canonical example: update it inside an effect after commit, compare during the next render, and you get change detection without an extra state variable that would itself cause renders.`,
      },
      {
        title: "Effects synchronize with the outside world, in a strict order.",
        body: `An effect is a scheduled conversation with something React does not own: a subscription, a timer, a fetch, a browser API. The function you pass runs after the commit, never during render. It may return a cleanup function, and React guarantees the ordering: on dependency change, the old cleanup runs first, then the new effect; on unmount, the cleanup runs once.

That ordering is the whole contract — subscriptions swap atomically, timers cannot double-fire from a stale closure, and sockets close before their replacements open. Dependencies are the trigger list, compared element-by-element with Object.is, and every reactive value the effect reads belongs in it; the exhaustive-deps lint rule exists because a missing dependency produces the most confusing bug class in React, code that worked on Tuesday serving week-old data on Friday. Two disciplines follow.

Effects are not the place for derived state: if a value can be computed from props and state during render, compute it there, because an effect that copies one state into another costs an extra render and a visible flicker. And effects are not event handlers: work that should happen because the user clicked belongs in the click handler, where it runs once synchronously, whereas an effect re-runs whenever its dependencies churn. When you find yourself writing an effect whose only job is to react to a state change you yourself just made, stop — the handler that made the change was the right home.`,
      },
      {
        title: "Keys are identity, and identity is where state lives.",
        body: `When a list re-renders, React must decide which old row is which new row. Without keys it matches by position; with keys it matches by identity, and the component instance — including its local state, its DOM node, its input focus — travels with the key. The executed model for this chapter is blunt: two rows hold text typed into their inputs, the list reverses, and keyed reconciliation carries each typed value with its row, while index-based reconciliation leaves the typed values behind in positions, so after reversal each row displays the other row's text.

That is not a metaphor for the bug; it is the bug, reproduced in twelve lines. The fix is a rule with one narrow exception: key by a stable identifier from the data itself, never by array index, except for lists that are truly static — never reordered, filtered, or prepended to — which describes almost no real product list. Duplicate keys are worse than missing ones because React keeps whichever duplicate it met first and corrupts the rest silently in development it warns, in production it misbehaves.

Keys have a second legitimate use as a reset switch: render a subtree under a key derived from the entity it edits, and changing the entity unmounts the old subtree and mounts a fresh one with clean state, which is the honest way to reset a form when the record changes underneath it.`,
      },
      {
        title: "Memoize by evidence: memo, useMemo, useCallback, and the compiler.",
        body: `React skips work when references are stable. A memoized component re-renders only when a prop reference changes; a memoized value recomputes only when a dependency reference changes; a memoized callback keeps one identity until its dependencies change. Those three tools — the memo wrapper, useMemo, and useCallback — are therefore one tool viewed from three angles: they ask React to compare references instead of redoing work.

Each has a cost, a comparison and a stored slot, so each earns its place only when the skipped work is measurably expensive or when a stable reference is itself the requirement, as it is when a memoized child or an effect dependency list needs an unchanging prop. The React Compiler, the build-time tool now documented by the React team, automates exactly this analysis: it infers which components and hooks can be safely memoized and applies the equivalent optimization without the manual ceremony, and it preserves your manual memo calls rather than deleting them, on the assumption you had a reason. Practical guidance follows.

In a codebase without the compiler, profile first, memoize the named hot spots, and stabilize the props above them. In a codebase with the compiler, write plain code, keep it pure and rules-of-hooks clean so the compiler can analyze it, and keep manual memo only around genuinely external boundaries — expensive third-party children, values crossing into libraries that compare references themselves. Version caveat: compiler availability, configuration flags, and framework integration points differ between React 19-era releases and Next.js versions, so verify against your installed toolchain rather than assuming the switch exists.`,
      },
      {
        title: "The use hook and derived state: reading promises and context conditionally.",
        body: `React 19 adds one hook that breaks the old ceremony: use. Where every other hook must run unconditionally at the top level, use may be called inside conditions and loops, because it does not occupy an ordered state slot — it reads a resource. Its two documented jobs are reading context without a separate hook call and unwrapping a promise or a temporary resource created by a server component, handing the value to a Suspense boundary while it is pending.

The practical pattern is a client component receiving a promise from its server parent: the client calls use on that promise, React suspends to the nearest boundary until it resolves, and the component body afterwards reads it like ordinary data. Two cautions keep it honest. First, use is for promises created by framework machinery — server components, transitions, caches — because a promise minted fresh during render re-mints on every render, suspends forever, and loops.

Second, a component that can suspend must always sit under a boundary that defines its loading and error presentation, or the suspension propagates to the root and blanks the screen. The companion discipline in this chapter is derived state: values computable from props and state during render are computed during render, full stop. Copying them into state through an effect buys a stale frame and an extra render, and it is the single most common refactor a senior reviewer performs on junior code.

React 19's stable baseline also includes ref as an ordinary prop for function components and context usable directly as a provider; both are version-sensitive — supported in 19, absent or differently spelled earlier — so treat any sample using them as gated on the installed major.

> **Common traps.** Using array index (\`key={i}\`) on a list where users can insert, delete, or reorder items — React reuses the wrong DOM inputs and mixes up typed state across rows.

**Quick self-check.** If you mutate \`items.push(x)\` and call \`setItems(items)\`, why does React skip re-rendering?`,
      },
    ],
    worked: [
      {
        title: "Predict the counter: snapshot reads versus queued updaters.",
        body: `Setup: a counter at zero whose button handler reads the current value and adds one, twice, within the same click. Question: what does the screen show after one click? Trace it with the snapshot rule: the handler closure captured zero from the render that created it, both reads return zero, both writes enqueue the value one, and the batch commits once — the screen shows one.

Now rewrite the handler in updater form, each call receiving the previous queued result: the first updater turns zero into one, the second turns one into two, screen shows two. This was executed as a plain queue model stripped of React itself: the snapshot version returned 1 and the updater version returned 2 from the same starting value, matching the framework semantics because the model implements exactly the queue discipline React documents. The transferable habit: whenever two updates in one handler derive from the same state, the second must be an updater, and a code reviewer can spot violations by looking for a setter call whose argument reads the very variable that setter owns.`,
      },
      {
        title: "Trace an effect lifecycle across a prop change and an unmount.",
        body: `Setup: a feed component whose effect subscribes using the current feed id and returns a cleanup that unsubscribes. Mount with id one: the effect runs after commit, subscription opens for id one. The parent navigates to id two: commit happens with the new prop, React runs the old cleanup first — subscription one closes — then runs the effect again, subscription two opens.

Execute that ordering as an event log and it reads: effect for id one, cleanup for id one, effect for id two, cleanup for id two on unmount. Two failure modes hide in the trace. Omit the id from the dependency list and step two never happens: the screen keeps showing feed one's subscription while claiming to show feed two, the stale-dashboard bug.

Omit the cleanup and both subscriptions stay alive, each believing it owns the screen, and whichever emits last wins — a race that looks nondeterministic because it is. The executed log is the review tool: when an effect misbehaves, writing down mount, change, cleanup, unmount as four ordered events and checking which are missing finds the bug faster than rereading the code.`,
      },
      {
        title: "Reorder a list and watch where the typed text goes.",
        body: `Setup: two rows, each an input holding local text — the first row reads typed-in-a, the second typed-in-b. The parent sorts the list so the rows swap positions. With keys taken from the row ids, reconciliation matches by identity: the executed model returns the swapped order with each text value travelling beside its own row, typed-in-b first and typed-in-a second, attached to the correct items.

Rerun the identical model with position as identity and the output inverts the meaning: the first row now claims to be item b while still holding typed-in-a — text has leaked across rows, and if the first row held keyboard focus, focus dies or lands on the wrong field. This is why the index-as-key habit survives only in static demo lists: the moment a list is sorted, filtered, or prepended to, position identity manufactures corrupted rows that no amount of careful rendering code can repair downstream, because the state itself now belongs to the wrong entity. The review question is one line long: does this list ever reorder, and if yes, where is the stable id?`,
      },
      {
        title: "Compute derived data during render instead of copying it in an effect.",
        body: `Setup: a product list with a query string in state and a filtered array on screen. The novice pattern stores the filtered array in a second state variable and recomputes it in an effect keyed by the query. Trace the cost: keystroke updates the query, commit paints the list filtered by the previous query, effect runs, second state updates, second render paints the correct list.

The user sees one frame of wrong results per keystroke, and a profiler shows two renders where one suffices. The render-time pattern deletes the second state entirely: the filtered array is a local const computed from query and products in the component body, using ordinary array filtering. Executed against a fixture list, the render-time version returns the correctly filtered result in the same pass that reads the query, with exactly one render per keystroke and no effect at all.

The rule generalizes: if a value can be written as a function of props and state already in the component, it is not state — it is derivation, and derivation belongs in the body, optionally memoized under the evidence rule from the concepts. State is reserved for facts that cannot be recomputed because they record history: what the user typed, what the server answered, what the timer started at.`,
      },
      {
        title: "Track the previous value with a ref, without adding a render.",
        body: `Setup: a settings panel that must announce when the locale prop changes from English to French, without storing the previous locale in state — storing it would render twice per change, once for the prop and once for the copy. The ref pattern: initialize a ref with the first locale, compare prop against ref during render to decide whether to show an announcement, and update the ref inside an effect that runs after commit with the locale as its dependency. Trace the sequence across three renders: render one, prop English, ref English, no announcement; the commit effect writes English into the ref, a no-op.

Render two after the parent switches the prop: prop French, ref still English, comparison detects the change, announcement renders; the effect then writes French into the ref. Render three: both French, announcement clears. The executed trace of this pattern is a five-step log — compare, announce, commit-write — repeated cleanly, with zero additional state variables and zero extra renders, because ref writes never schedule work.

The boundary condition matters: the ref is written only after commit, never during render, so a discarded concurrent render cannot poison the memory with a value the user never saw.`,
      },
      {
        title: "Reset a form honestly by keying the subtree on the record id.",
        body: `Setup: an edit form component holds its fields in local state initialized from a record prop. The user opens record A, types edits, then picks record B from a list without closing the form. Naive result: the form still shows the half-edited A values under B's heading, because React reused the mounted instance and its state — the classic wrong-record bug.

The honest reset costs one prop: the parent renders the form under a key built from the record id. When the id changes from A to B, identity changes, React unmounts the A instance including its dirty state, mounts a fresh instance whose initial state reads B, and the fields are correct by construction. The executed identity model from the keyed-reconciliation example proves the mechanism: identity follows the key, so changing the key is changing the entity, and fresh state is the automatic consequence rather than code you must remember to write.

Contrast the alternatives: an effect that watches the id and manually resets every field will eventually miss one field, and a conditional early return recreates nothing because the instance survives on the other side of the branch. Key-as-reset is the rare case where less code is also more correct, and it should be the first tool reached for whenever a component's state is secretly per-entity.`,
      },
    ],
    exam: [
      {
        question: "Practice: A handler calls the counter setter twice with the current snapshot value plus one. What shows after one click, and what changes the answer?",
        answer: `It shows one, because both calls read the same frozen snapshot from the render that created the handler and both enqueue the value one; batching commits that once. Switching both calls to updater form, each receiving the previous queued result, shows two. The executed queue model returned 1 for the snapshot version and 2 for the updater version from the same start.`,
      },
      {
        question: "Practice: Why must hooks run unconditionally at the top level, and what breaks mechanically when one is skipped?",
        answer: `React associates hook state with call position in a per-instance list, not with names or arguments. Skipping or reordering a call shifts every later slot, so state created for one purpose is read back as another — silent corruption rather than an error. The lint rules are therefore not style preferences; they protect the indexing scheme itself. The exception is the React 19 use hook, which reads a resource rather than occupying a slot and may run conditionally.`,
      },
      {
        question: "Practice: An effect copies a prop into state and a second effect reacts to that state. Name two defects in this chain.",
        answer: `First, staleness: the copy lags one commit, so the screen paints with the old value for a frame before the effect repairs it. Second, waste: the chain costs extra renders per change and obscures ownership, since the true source is the prop two hops away. The fix is to derive during render when the value is computable from existing props and state, reserving state for historical facts like user input.`,
      },
      {
        question: "Practice: A filtered list loses input focus and shows typed text under the wrong rows after sorting. Diagnose in one sentence, then fix it.",
        answer: `Rows are keyed by position, so React matched new rows to old instances by index and let each instance's state leak into whichever item landed in its slot. Fix: key each row by the item's stable id from the data, so identity — and with it state and focus — travels with the item. The executed reorder model showed text following the key correctly and following the index incorrectly.`,
      },
      {
        question: "Practice: When does manual memoization still earn its keep in a codebase using the React Compiler?",
        answer: `The compiler infers and applies automatic memoization for components and hooks it can analyze, and it preserves manual calls instead of removing them. Manual memo still earns its keep at boundaries the compiler cannot see through — expensive third-party children whose props must be reference-stable, and values handed to external libraries that compare references themselves. Everywhere else, plain pure code plus the compiler is the cleaner default; verify compiler support against your installed React 19-era toolchain, since integration flags vary by version.`,
      },
      {
        question: "Practice: A component awaits a promise handed down from its server parent. Which hook reads it, and what must surround the component?",
        answer: `The React 19 use hook unwraps the promise, suspending to the nearest Suspense boundary while pending and returning the value once resolved — and unlike ordered hooks it may be called conditionally. The component must sit under a boundary that defines loading and error presentation, and the promise must come from framework machinery such as a server component, never minted fresh during render, which would re-suspend forever.`,
      },
    ],
    cheat: [
      "Render = pure function of props plus state; the diff commits only what changed.",
      "Props down, events up: the owner of state is the nearest common ancestor.",
      "Setters enqueue; updaters receive the previous queued value — snapshots never do.",
      "Batching: many setters in one event cost one render, in handlers, timers and promises.",
      "Hooks are indexed by call order: top level only, or slots silently shift.",
      "Refs hold memory without renders: DOM nodes, previous values, timers, sequence stamps.",
      "Effects run after commit; cleanup precedes re-run and runs on unmount.",
      "Every reactive value an effect reads belongs in its dependency list.",
      "Derived values are computed during render — never copied into state by an effect.",
      "Keys are identity: stable data ids, never indexes on reorderable lists.",
      "Key the subtree on the entity id to reset per-record state for free.",
      "Compiler automates memoization where analyzable; manual memo stays for opaque boundaries.",
    ],
    recap: `React's whole model is one accountable loop: own state in one named place, render purely from it, let reconciliation apply the minimal edit, and reach for effects, refs, and keys only at their documented borders. Batching, snapshot semantics, call-order hook slots, and identity-by-key are not trivia around the model — they are the model, and the compiler now automates the comparison half of it while leaving ownership exactly where it always was: with the developer who declared the state.`,
    code: {
      title: "Batched updater plus a cleaned-up subscription",
      language: "tsx",
      code: `import { useEffect, useState } from 'react';

export function Counter({ step }: { step: number }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setCount((prev) => prev + step), 1000);
    return () => clearInterval(timer);
  }, [step]);
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => { setCount((prev) => prev + 1); setCount((prev) => prev + 1); }}>Twice</button>
    </div>
  );
}`,
      explanation: `The button enqueues two updaters, so one click adds two under batching. The effect owns a timer; its cleanup clears that timer before every re-run and on unmount, and step is listed as a dependency because the effect reads it.`,
    },
    diagram: {
      title: "The render loop with an event",
      caption: "An event enqueues state; React re-renders purely, reconciles against the previous tree, and commits only the differences.",
      mermaid: `flowchart LR
  E[Event handler] --> Q[Queued update]
  Q --> R[Pure render]
  R --> D[Reconcile vs previous tree]
  D --> C[Commit DOM edits]
  C --> E`,
    },
  },
  "web-dev-react-ecosystem-react-architecture": {
    intro: `Picture an apartment building. Each flat is self-contained — its own rooms, its own wiring — and the building rules say flats may share the corridors, the water riser, and the lobby desk, but nobody knocks through a neighbour's wall to borrow a socket. A request's journey shows the same zoning: a page composes features, a feature calls its own hook, the hook calls the feature's data functions, and the data functions are the only code allowed to know the endpoint URLs.

Trace one concrete request — a shopper clicks checkout — and you can walk it flat by flat: route renders the checkout feature, checkout calls its cart hook, the hook asks the cart service for the current order, the service fetches and returns typed data, and the view re-renders. Nobody in that chain imported a sibling's interior. This chapter teaches the zoning rules that keep that walk short at team scale: feature-first folders with one public door per feature, dependencies that point in one direction and never cycle, custom hooks as the unit where behaviour lives, a data layer that quarantines the network, and the server-client boundary that decides which code ships to the browser at all.

The architecture is not the folder drawing; it is the set of promises the folders make, enforced by the import graph and the linter rather than by good intentions.`,
    prereq: `Recall React Fundamentals: a render is a pure function of props and state, props flow down while events flow up, and the owner of a fact is the nearest common ancestor of its readers. Effects run after commit with cleanup, and keys identify list rows across reorderings. If the owner-of-state idea is shaky, revisit the props-down-events-up and state-placement sections of React Fundamentals before drawing feature boundaries, because a badly placed owner creates the sideways dependencies this lesson removes.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| React basics | Props, state, effects, and keys | Review React Fundamentals |
| State ownership | Keep state as low as possible; lift only when shared | Server state ≠ UI state |
| Error boundaries | Isolate crashes so one broken widget never whitescreens the app | Wrap route/feature islands |`,
    foundations: `Organize by feature, not by file type. A feature folder — checkout, catalogue, account — holds its components, its hooks, its data functions, its fixtures, and its tests together, and exports exactly one public surface from its index file. Other features, and the app's routes, import only through that door; importing a sibling feature's internals is a structural violation a boundary rule can reject in review.

The design system and shared utilities sit below every feature as leaves that features may import but that import nothing feature-shaped back, keeping the dependency graph a directed acyclic graph: cycles are not a style issue, they are runtime landmines involving partially initialized modules, and they duplicate bundle weight. Inside a feature, separate the view from the behaviour: presentational components receive typed data and callbacks and render purely, while custom hooks own state, effects, subscriptions, and calls to the data layer. Server components form the outer shell in the App Router — they fetch data, compose layout, and ship no JavaScript for their own subtree — while client components are small interactive islands placed at the leaves where input, browser APIs, or state actually live.

Only serializable values may cross from server to client: plain data, strings, numbers, dates the framework supports, and element trees passed as children; functions, class instances, and secrets may not cross, and module-level code imported by a client component ships to the browser, which is why secrets belong in server-only modules. The data layer completes the picture: endpoints, payload shaping, retries, and error normalization live in one service module per feature, so components consume typed results and never see a URL. Testing follows the same seams — components by behavior, hooks in isolation, services against a stubbed transport, and a thin end-to-end layer over the composed page — because every architectural boundary described here is also a test boundary, and a codebase whose seams are honest tests cheaply.`,
    concepts: [
      {
        title: "Feature folders give locality; type folders give resemblance.",
        body: `A type-first tree groups files by shape: every button variant in one folder, every hook in another, every utility in a third. It optimizes for finding things that look alike. A feature-first tree groups files by meaning: everything checkout needs — its page fragment, its cart hook, its order service, its test fixtures — lives under one directory, so deleting the feature is deleting a folder and moving it is moving a folder.

The crossover arrives surprisingly early, somewhere past a few dozen components, when nobody can say which of six subtly different submit buttons belongs to checkout without reading its imports. Locality compounds: a change to checkout pricing touches checkout files, its tests sit beside them, and a new hire learns one neighbourhood at a time. The honest cost is duplication pressure — two features each growing a local debounce hook — which is precisely what the shared leaf layer exists to absorb: when the second feature needs the same primitive, it graduates to the design system or utilities folder, deliberately, instead of by copy-paste.`,
      },
      {
        title: "The index file is a public door, enforced by the linter.",
        body: `Each feature publishes an index file naming the components, hooks, and types other code may import — typically a page component, one or two hooks, and the shared types. Everything else in the folder is private by convention made mechanical: boundary lint rules or path-mapping conventions reject deep imports into a sibling feature, so the door is the only way in. The payoff is freedom with a fence: the feature's author may restructure internals aggressively — rename files, split components, swap a state library — secure that no consumer breaks, because consumers were never allowed to depend on the internals.

It is the package-manager model applied inside one repository: features are packages, the index is the package exports field, and a pull request that changes the public surface is a breaking-change conversation, while one that only rearranges internals is not. The app's route files act as the composition root, the single place where features meet each other and the design system, which keeps cross-feature coordination visible in one obvious location instead of smeared across the tree.

\`\`\`widget
{"kind":"reactrender","preset":"reconcile"}
\`\`\`

**Try it.** See why pushing state down to leaf components or passing JSX via \`children\` prevents whole-tree re-renders without sprinkling \`React.memo\` everywhere.`,
      },
      {
        title: "Custom hooks extract behaviour; components extract view.",
        body: `The moment logic involving state, effects, or subscriptions appears twice, it graduates into a hook named for the job: useDebouncedSearch, useOnlineStatus, useLocalStorageValue. A hook is a plain function that calls other hooks, which is the entire inheritance replacement in React — behaviour composes by calling, not by extending. Hooks test in isolation with a renderHook helper, independent of any markup, which is why extracting early pays twice: once in reuse, once in testability.

The boundary test is simple. If a function returns JSX, it is a component and should be shaped like one. If it returns data, derived values, and callbacks while owning effects internally, it is a hook. Hooks that need configuration take a typed options object rather than a fan of positional arguments, and every hook documents its dependency contract because an undocumented hook is a future stale closure.

Cap the nesting: a hook calling a hook calling a hook beyond two or three levels becomes a black box whose render behaviour nobody can trace, at which point the fix is to flatten the ownership back into the component or make the intermediate layer a real component with a visible boundary.`,
      },
      {
        title: "Presentational components stay pure; containers own the fetching.",
        body: `Split every screen along one seam: presentational components receive typed data and event callbacks as props and render deterministically — same props, same pixels, no effects, no network, no store reads. Container components and their hooks do the IO-adjacent work: fetching, subscribing, timing, persisting, and handing results down. The split looks like ceremony on a three-line component and pays for itself everywhere else: the presentational half can be storybooked, screenshot-tested, and restyled without mocking a server; the container half can be tested against a stub transport without rendering anything.

It also localizes change: when the backend renames a field, the service maps it once and containers pass view-shaped types down, so forty presentational components never learn the API's vocabulary. The anti-pattern to refuse is the component that fetches in its effect, formats numbers inline, reads three stores, and renders — every concern fused, every test needing the whole world stood up. When you cannot describe a component's data source in one sentence, the split is overdue.`,
      },
      {
        title: "Server components are the shell; client components are islands.",
        body: `In the App Router every component is a server component by default: it runs on the server, may read databases and secrets, may await data directly, and ships HTML plus its rendered client descendants — zero JavaScript for its own subtree. A client component is marked with a directive at the top of its file and everything it imports becomes browser code: state, effects, event handlers, and browser APIs live there. Composing the two is the everyday skill: a server shell fetches and lays out, then renders small client islands for the toggle, the form field, the drag handle.

The expensive mistake is marking a whole page client because one button needs state; the fix is the boundary leaf, a tiny client component wrapping just the interactive fragment while siblings stay server-rendered. Serialization is the boundary's physics: props crossing from server to client must be plain serializable values or element trees passed as children, which is why the common composition passes already-rendered server markup into a client wrapper via the children prop rather than making the wrapper reimplement it. Version-sensitive note: the exact serialization rules and the list of supported value types are framework-version territory — in Next.js 15 they are stable documented behaviour, and later majors have been actively revising caching and rendering semantics, so confirm against your installed version before relying on an edge case.`,
      },
      {
        title: "One data layer per feature, one query-key factory per domain.",
        body: `Endpoints are an implementation detail with a blast radius, so confine them. Each feature owns a service module whose functions — getCurrentOrder, listInvoices — hide URLs, headers, payload shaping, retry policy, and error normalization behind typed returns. Components and hooks call services and receive view-ready types; when the backend changes a field name, one mapping function changes, not forty call sites.

For cache libraries the same discipline produces a query-key factory: one module that builds keys like order-by-id with the id appended, invoice-list with its filter object, so invalidation after a mutation names the exact prefix to refresh and never guesses. Keys built ad hoc at call sites drift — one site keys by string concatenation, another by array — and invalidation misses become the stale-screen bug people chase for days. The executed extracts in this chapter's lineage include a key-hashing replica showing two structurally equal filter objects producing one cache identity; the production version of that guarantee is what factories plus the library's own hashing provide.

Centralizing keys also makes cache behaviour auditable: grep the factory and you can enumerate every remote fact the client believes in.`,
      },
      {
        title: "Dependencies point one way, and cycles are defects.",
        body: `Healthy graphs flow inward: routes compose features, features compose their hooks and presentational components, and everything depends downward on the design system and utilities leaves, which depend on nothing feature-shaped. An executed depth-first cycle check over a three-node sample graph — checkout depending on cart, cart depending back on checkout — returns the cycle path checkout, cart, checkout, while the acyclic version of the same graph returns empty; that five-line replica is the miniature of the cycle-detection tooling large repos run in CI. Cycles hurt twice: at runtime, a module can be observed half-initialized depending on import order, producing undefined-at-import bugs that vanish under some bundlers and not others; at build time, cyclic features share chunks awkwardly and defeat tree-shaking.

The cures are architectural, not syntactic: extract the shared concern both sides need into the leaf layer, invert one direction behind a callback prop, or move the shared state up to the composition root. If two features genuinely need each other's behaviour, that is a signal the boundary between them is drawn in the wrong place — redraw it so the shared concept becomes its own feature with both as consumers.`,
      },
      {
        title: "Colocate state at the lowest owner that satisfies all readers.",
        body: `State placement is an architecture decision repeated daily, and the ordering heuristic is greedy: keep state in the component that needs it; lift it to the nearest common ancestor only when a sibling must agree; promote it to context only when many distant descendants need it as ambient dependency; promote it to a client store only when it must outlive the tree or cross routes; and put remote facts in the server cache, never in client stores at all. Each promotion widens the re-render blast radius, so the discipline is to promote reluctantly and document why. The same heuristic governs files: a hook used by one component lives beside it, a hook used across a feature lives in the feature's hooks folder, and only a hook used across features graduates to the shared leaf. Architecture, in this chapter's sense, is nothing more mystical than these placement decisions made consistently and enforced mechanically — folders, doors, layers, and boundaries are how a team makes the right placement the easy placement, so that the hundredth component is as legible as the first.

> **Common traps.** Dumping every global value (theme, user, search text, mouse coordinates) into one giant React Context — every keystroke re-renders every consumer in the entire app.

**Quick self-check.** Why does \`<Layout><HeavyChart /></Layout>\` avoid re-rendering \`<HeavyChart />\` when \`<Layout>\` updates its own local state?`,
      },
    ],
    worked: [
      {
        title: "Move a flat components folder into features, step by step.",
        body: `Before: one components folder holding roughly a hundred and forty files mixing checkout buttons, catalogue cards, account forms, and shared primitives, with hooks in a parallel flat folder — every feature's code scattered by shape. Step one: sort the files by the question they answer — which product capability breaks if this file is deleted — and create checkout, catalogue, and account folders to receive them. Step two: move the genuinely shared stranded items — the button, input, and modal primitives — into a design-system folder that every feature may import.

Step three: write each feature's index door exporting only its page component, its public hooks, and its shared types. Step four: rewrite cross-feature imports to pass through doors, then enable the boundary lint so deep imports fail in continuous integration. Step five: place routes in the app folder importing doors only.

The executed check that closes the refactor is the cycle detector from the concepts: run it over the new import graph and it must return empty, proving features now depend downward on leaves and never sideways into each other.`,
      },
      {
        title: "Extract a debounced search hook and verify the timing with a manual clock.",
        body: `Before: a page holds the query in state, an effect sets a timer on each keystroke, clears the previous timer, and fetches when the timer survives. That logic is correct and unreusable — the next search page would copy it. After extraction, the hook owns the query state, the timer, the fetched result, and a cleanup that clears the pending timer, returning only the query, its setter, and the data.

The timing claim was executed with a manual-clock replica: keystrokes landing at times zero, eighty, one-sixty, and two-forty milliseconds with a three-hundred-millisecond quiet window produce exactly one firing, at five-forty — the last keystroke plus the window — because each earlier schedule is cancelled before it matures. That single number is the whole debounce contract: N rapid keystrokes cost one request, delayed by the window after the final keystroke. The page collapses to calling the hook and rendering its return values, and the second search screen in the product inherits the verified behaviour by importing one function instead of re-deriving a timer bug.`,
      },
      {
        title: "Write a feature door and watch a deep import get rejected.",
        body: `The checkout feature's door exports three names: the checkout page component, the useCheckout hook, and the Order type. An account screen that needs the order summary imports the type from the door — legal, visible, reviewed. The same screen's attempt to import a totals-formatting helper from inside checkout's internals fails the boundary rule in the pull-request check, with the message naming the door as the only entry.

That failure is the architecture working: the helper is now either promoted into the export list deliberately — a reviewed API change — or moved to the shared leaf if both features truly need it. Compare before-and-after blast radius using the executed cycle replica's logic: with doors enforced, the graph edges from account point only at the checkout door node, so restructuring checkout internals changes edges inside one folder and zero edges outside it. Refactors that once required auditing a hundred import sites become local edits, which is the measurable dividend of the door discipline.`,
      },
      {
        title: "Decide the server-client split for a product page, line by line.",
        body: `Walk a product page top to bottom assigning each fragment an owner. The header and breadcrumb need only the product name and price: server components, fetched beside the database call, zero shipped JavaScript. The image gallery needs hover state and keyboard handling: a client island receiving the image list as a serializable prop.

The buy button needs cart state and a click handler: a client island receiving the product id and price as serializable props, calling a server action on submit. The reviews section is a long async list: a server component wrapped in a Suspense boundary so it streams in without blocking the shell. The rule that produced this split: interactivity requirements push a fragment client-ward, data-proximity and secrecy pull it server-ward, and the boundary is drawn at the smallest fragment that contains all the interactivity.

The shipped-JavaScript consequence is arithmetic: every fragment left server-side contributes HTML only, while the whole-page-client version of the same page ships the page logic as a bundle — in a worked budget for a page like this, the island version typically keeps a few tens of kilobytes of page-specific code where the client version ships the page plus its data layer. Validate serialization at each crossing: ids and prices cross fine; the database client object never does.`,
      },
      {
        title: "Centralize remote access behind one service and one key factory.",
        body: `Before: six components each fetch order data through hand-built URLs, each inventing its own cache key spelling, each formatting the response fields inline. After: the checkout service exposes one function returning a typed order view, and the key factory builds the order key from the id in one place. Executed replica first: a cache keyed by structurally hashed filter objects deduplicates two subscribers asking for the same logical query into one network fetch, while a differently spelled key for the same data fetches again — which is why spelling discipline is correctness, not tidiness.

Then the refactor is mechanical: replace component fetches with service calls returning the typed view, replace ad hoc keys with factory keys, and route every invalidation through the factory's prefixes. The verification is a grep audit: after the change, exactly one module contains the orders endpoint string, and exactly one module knows how order keys are built. When the backend next renames a field, the diff touches the service mapping and nothing else — the architecture dividend, measured in files not touched.`,
      },
      {
        title: "Run the cycle check and repair the one cycle it finds.",
        body: `Setup: a guard script builds the import graph for three areas — checkout depends on cart pricing, cart depends on checkout's analytics event, the design system depends on nothing. The executed depth-first replica returns the path checkout, cart, checkout: a two-node cycle. Diagnosis comes before code: pricing totals and analytics events are not each other's business; both features merely need the order-submitted event shape.

Repair option one: extract the event type and its emitter into the shared leaf, so both features depend downward on it and the cycle's backward edge disappears. Repair option two: invert — checkout passes an onOrderSubmitted callback down to cart as a prop, removing cart's knowledge of checkout entirely. Option two is preferred here because the event is checkout's output, owned by checkout, while the leaf option would leak a feature concept into shared territory.

Rerun the replica on the repaired graph and it returns empty. The habit generalizes: run the check in continuous integration, and treat a new cycle the way you would treat a failing test — a defect signal about boundary placement, fixed by redrawing ownership rather than by suppressing the detector.`,
      },
    ],
    exam: [
      {
        question: "Practice: A teammate proposes a components folder for all buttons, a hooks folder for all hooks, and a utils folder. What does the codebase gain, what does it lose, and when does the trade flip?",
        answer: `It gains resemblance grouping — similar-shaped files sit together, easy for a first-week hire hunting a list component. It loses locality: everything a feature needs is scattered across three folders, deleting a feature has no single home, and cross-feature imports of internals are structurally invisible. The trade flips once the component count makes ownership-by-folder ambiguous, roughly past a few dozen components, after which feature folders with a public door scale and type folders do not.`,
      },
      {
        question: "Practice: Two features each need a debounce hook. Where does it live, and what decides?",
        answer: `It starts beside its first consumer inside that feature. When the second feature needs it, it graduates to the shared utilities leaf — because the deciding question is who imports it, and cross-feature reach is exactly what the leaf layer is for. Copying it into the second feature duplicates a timer bug surface; importing the first feature's internals breaches the door. The leaf is the third option the folder design exists to provide.`,
      },
      {
        question: "Practice: A page is marked client-wide because one button toggles local state. Repair the boundary and state the serialization rule you relied on.",
        answer: `Shrink the client directive to a leaf component wrapping the button alone; the page and its data fetching stay server components. Server-to-client props must be serializable values or element trees passed as children — the product id and price cross fine — while the database handle and any function values stay server-side. The gain is concrete: the page subtree stops shipping as JavaScript.`,
      },
      {
        question: "Practice: The import graph contains checkout to cart and cart back to checkout. Name the runtime risk and two structural repairs.",
        answer: `Runtime risk: a module can be loaded while its cycle partner is still initializing, so imported values arrive undefined depending on entry order — bugs that appear under one bundler's ordering and vanish under another. Repairs: extract the shared concept both sides need into the shared leaf so both depend downward, or invert one edge behind a callback prop so the owned direction flows one way. Suppressing the cycle detector is not a repair.`,
      },
      {
        question: "Practice: Six components fetch the same order endpoint with three different cache-key spellings. What architecture change ends the resulting stale-screen bugs?",
        answer: `Route all access through the feature's service module returning one typed view, and build every key from a single key factory for that domain, so invalidation names exact prefixes. The executed cache replica showed structurally equal queries deduping to one fetch while a differently spelled key fetched anew — divergent spellings are divergent caches. Centralization makes the audit a single grep.`,
      },
      {
        question: "Practice: A hook calls a hook that calls a hook that subscribes to a socket. Where is the architectural smell, and what are the two honest fixes?",
        answer: `The smell is depth: three unlabelled layers between the component and the resource make render behaviour untraceable and the dependency contract invisible. Fix one: flatten ownership so the component-facing hook directly owns the subscription, with helpers taking plain arguments instead of hooks. Fix two: promote the middle layer to a real component with a visible boundary, so the tree — not a call chain — shows where behaviour lives.`,
      },
    ],
    cheat: [
      "Feature folders own their components, hooks, services, fixtures and tests.",
      "One public door per feature: its index exports; everything else is private.",
      "Routes compose features; features never import sibling internals.",
      "Dependencies flow downward to design-system and utility leaves; never sideways.",
      "Cycles are defects: extract the shared concept or invert with a callback.",
      "Hooks own behaviour, components own view; hooks-of-hooks beyond two levels rot.",
      "Presentational components are pure; containers and hooks own IO and subscriptions.",
      "Server components are the default shell; client directives mark small islands.",
      "Only serializable values cross server to client; secrets stay server-only.",
      "One service module per feature hides URLs, shaping, retries and errors.",
      "One key factory per domain builds cache keys; invalidation uses its prefixes.",
      "Colocate state low; lift, context, and stores are promotions to justify.",
    ],
    recap: `React architecture at team scale is dependency management made visible: features behind public doors, leaves below them, routes composing on top, server shells with client islands at the leaves, and a data layer that quarantines the network behind typed services and factory-built keys. The folder tree is the easy part. The load-bearing part is that the import graph, checked mechanically, proves the promises the tree makes — acyclic, door-respecting, serializable at the boundary — so the hundredth feature inherits the first feature's discipline instead of reinventing it.`,
    code: {
      title: "A debounced search hook, extracted and owned",
      language: "tsx",
      code: `import { useEffect, useState } from 'react';

type Fetcher = (query: string) => Promise<string[]>;

export function useDebouncedSearch(fetcher: Fetcher, delayMs: number = 300) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    setPending(true);
    const timer = setTimeout(() => {
      fetcher(query).then((data) => { setResults(data); setPending(false); });
    }, delayMs);
    return () => clearTimeout(timer);
  }, [query, delayMs, fetcher]);
  return { query, setQuery, results, pending };
}`,
      explanation: `The hook owns the query, the timer, the fetch and the pending flag; the page renders only. Cleanup clears the pending timer on every keystroke, so rapid typing fires one request after the quiet window — the manual-clock replica fired once at last-keystroke plus the window.`,
    },
    diagram: {
      title: "Dependency direction and the server-client boundary",
      caption: "Routes compose feature doors; features depend downward on leaves and never sideways. Server shells surround small client islands.",
      mermaid: `flowchart TD
  R[Routes / app] --> F[Feature doors]
  F --> U[UI system]
  F --> L[Utility leaves]
  S[Server shell] --> I[Client island]
  I --> L`,
    },
  },
  "web-dev-react-ecosystem-react-forms-and-validation-libraries": {
    intro: `Picture a customs counter. You fill one field at a time; the officer checks each field as you leave it, stamps the page, and only at the end decides whether the payload as a whole may proceed — a mismatch between two fields, both individually plausible, still stops the parcel. A form in React is the same counter with better lighting.

Trace one signup field: you type an email, tab away, and a validation message appears beside the field — not on every keystroke, because shouting at people mid-word is terrible design. You submit with a password that is long enough but a confirmation that differs, and now the cross-field rule fires and names the confirmation field. You submit clean, the server disagrees about uniqueness, and that refusal must land back on the email field as a sentence the user can act on, with everything they typed still intact.

This chapter builds the counter properly: controlled versus uncontrolled inputs and what each costs per keystroke, React Hook Form as the bridge that reads like controlled and performs like uncontrolled, Zod schemas as the single source of validation truth shared with the server, validation timing that respects the user, race-proof async checks, server errors mapped back to fields, and the accessibility wiring that makes errors audible to a screen reader. Version note: examples target React Hook Form with its Zod resolver and Zod's current major-line APIs; Zod version four renamed some helpers, which is flagged where it matters.`,
    prereq: `Recall React Fundamentals for controlled inputs, snapshot semantics, batching, and effects with dependencies and cleanup, and recall React Architecture for the split between presentational components and containers that own behaviour in hooks. The single idea here is ownership of a field value: React state, the DOM, or a form library subscription. If controlled-versus-uncontrolled ownership is unclear, revisit React Fundamentals first; if hook extraction is unclear, revisit the custom-hooks section of React Architecture before registering fields.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTML forms | Labels, \`aria-invalid\`, \`aria-describedby\` | Review Forms Validation & UX |
| TypeScript | Infer form types directly from Zod schemas | \`z.infer<typeof schema>\` |
| Controlled vs uncontrolled | Uncontrolled refs avoid re-rendering 40 fields per keystroke | Use \`register()\` |`,
    foundations: `A controlled input stores its value in React state: every keystroke flows through a state update and a re-render, giving total predictability at a per-keystroke cost that grows with form size. An uncontrolled input lets the DOM own the value; React reads it on demand, so typing is free and derived logic like live cross-field rules becomes awkward. React Hook Form bridges the two: fields register with the library, the library subscribes per field and re-renders only what changed, and you keep controlled semantics — watch a field, set its value, read its errors — without paying a whole-form render per character.

Validation is layered. Scalar rules live in the schema: types, minimums, formats, coercions. Cross-field and business-shaped rules live in refinements and transforms. Timing is a policy choice — on submit, on blur, on change, or on submit-then-revalidate-after-first-error — and the sane default for most products is validate on blur with revalidation on change once a field has an error.

The schema is written once in Zod, fed to the client through the resolver adapter, and re-run on the server with the same object, so the two authorities can never drift apart; client validation exists purely for kindness, because anything the client checks can be bypassed with a hand-built request, which is why the server parse is the only enforcement that counts. Errors are first-class output with a protocol: each field error renders beside its field, is associated through the accessibility attributes, and a summary at the top collects them for screen-reader announcement and jump links. Async checks — username availability, coupon validity — are debounced and sequence-guarded so a slow answer to an earlier question never overwrites a fresh one.

Long forms become steppers: each step validates before advancing, drafts autosave with a time-to-live, and submission is a single atomic act that clears or preserves the draft depending on outcome. React 19's action machinery is the neighbouring modern pattern for server-owned forms and appears in this chapter where it genuinely fits, while client-heavy product forms remain the hook-form library's home ground.`,
    concepts: [
      {
        title: "Controlled inputs buy predictability and bill you per keystroke.",
        body: `In a controlled input the component state is the value; the DOM merely displays it. The benefit is absolute knowledge: at any instant you can read every field, derive logic from it, and render dependent UI — the password strength meter, the conditional extra field, the live total. The bill arrives as renders: each keystroke re-renders the form subtree, and a forty-field application form with derived totals can turn typing into visible lag on modest hardware, especially when nested field arrays re-map on every pass.

Uncontrolled inputs invert the trade: the DOM owns the value, typing costs nothing, native browser behaviours like autofill cooperate naturally, and you read values at submit or subscribe selectively when you need them. Neither is virtuous in the abstract; the question is whether the form needs live derived behaviour mid-typing. A login form: uncontrolled, read at submit.

A loan quote with a live premium estimate: controlled or library-subscribed, because the estimate is the product. Most real forms are mixtures, which is exactly the gap the next concept fills.`,
      },
      {
        title: "React Hook Form: controlled semantics, uncontrolled rendering cost.",
        body: `Registering a field with the library wires its ref, change, and blur events into a per-field subscription store. Typing updates only that field's subscribers — cross-field watchers and the form-state flags — not the whole form, so the render cost tracks the smallest interested subtree. You still get the controlled vocabulary: watch one field or several, set a field's value programmatically, read errors and the submitting flag, and drive the whole lifecycle from handleSubmit, which validates, blocks invalid submission, and hands your callback parsed values only when clean.

Two usage rules prevent the classic self-inflicted wounds. First, subscribe narrowly: watching the entire form object re-renders the watcher on every keystroke, silently restoring the controlled cost you adopted the library to escape — watch the named fields you render from. Second, choose timing deliberately: the default submit-only mode leaves users alone until the end, onBlur catches mistakes as fields complete, onChange is reserved for meters and availability checks, and reValidateMode onChange-after-first-error is the combination most products settle on.

The library's other dividend is structural: arrays of fields, nested objects, and conditional fields have first-class append, remove, and mount-unmount semantics, where hand-rolled controlled state grows error-prone fast.

\`\`\`widget
{"kind":"csslayout","preset":"a11y"}
\`\`\`

**Try it.** Verify accessible control semantics alongside schema-first Zod + React Hook Form uncontrolled registration so typing stays zero-rerender fast.`,
      },
      {
        title: "One Zod schema, parsed at both ends, with transforms stated honestly.",
        body: `The schema is the contract: field types, string minimums and formats, numeric coercions, and — critically — transforms such as trimming whitespace and lowercasing an email before it is stored. The same schema object feeds the client through the resolver adapter and the server through a direct parse, so a rule changed in one place changes everywhere; drift between client and server validation, a perennial source of impossible-to-reproduce bugs, becomes structurally unlikely. Transforms deserve one careful paragraph, because they split a field's type in two: the input type the user produces and the output type the server consumes differ once a trim, coercion, or default enters the pipeline, and TypeScript types for the form must use the input side while the API trusts the output side.

Zod's type helpers expose both sides, and confusing them produces two failure flavours: the form refusing values the schema would happily transform, or server code trusting a type the client parse never guaranteed. Version caveat, flagged rather than buried: Zod's fourth major line introduced top-level format helpers such as a direct email constructor and adjusted some deprecated spellings, while the long-standing chained string validations continue to work; pin the spelling to the major you actually installed, because mixing examples across majors is the most common copy-paste failure in this stack.`,
      },
      {
        title: "Cross-field rules belong in refinements with an explicit field path.",
        body: `Individual field rules cannot express password-equals-confirmation, end-date-after-start-date, or discount-requires-a-code. Refinements attach those rules to the whole object and — the part everyone forgets — name the field path the error belongs to, so the message appears beside the confirmation field rather than floating over the form. Without a path, the error is a root-level orphan: visible in a summary maybe, anchored nowhere, and the user hunts for the offending field.

The executed replica in this chapter pairs a twelve-character password minimum with a confirmation refinement, and the bad-input run returns both errors keyed by field — password for length, confirm for mismatch — while the good run returns an empty error set and the transformed lowercase email. Note the ordering subtlety the replica makes visible: when the password is both too short and mismatched, both messages appear, which is correct behaviour for a signup counter — the user fixes everything in one round trip instead of discovering failures serially. For multi-rule objects, collect all field errors, attach each to its path, and reserve root errors for genuinely form-level facts, rendered in the summary with the same announcement protocol as field errors.`,
      },
      {
        title: "Validation timing is a user-respect policy, not a default.",
        body: `Validate on every keystroke and the form screams at a half-typed email address; validate only at submit and the user fills forty fields to learn field two was wrong. The mature policy stages feedback: silence while the user is mid-field, judgement when the field completes, and instant re-checking thereafter for fields already marked wrong. That translates to the library's modes — blur validation with change-revalidation after the first error — with two deliberate exceptions: live meters whose entire purpose is per-keystroke feedback, like password strength, and async availability checks, which belong on a debounce after typing pauses rather than on the blur event alone.

Submission state is part of the same policy: the submit button disables while a request is in flight to kill double-submits, and its label acknowledges the wait. What disabled must never do is hide the reason for invalidity: a permanently disabled button with no explanation is unfocusable, unannounced, and unlearnable, which is why validation lives in messages attached to fields and remains reachable by keyboard. Every timing choice should be defensible in one sentence to a usability reviewer; if it cannot, it is an accident rather than a policy.`,
      },
      {
        title: "Async checks need debounce plus a sequence guard, always.",
        body: `Username availability is the canonical async validation, and its canonical bug is a race: the user types a taken name, then a free one; the earlier request is slow, the later request is fast, and the slow taken answer lands last, painting an error over a perfectly good name. The executed replica reproduces both halves: the naive version finishes displaying the stale taken verdict, while the sequence-guarded version — each request stamped with an incrementing number, only the newest stamp allowed to commit — finishes on the fresh free verdict. Debounce is the second half of the cure: wait a few hundred milliseconds of quiet before firing at all, which the manual-clock replica shows collapsing four keystrokes into one request fired at last-keystroke plus the window.

Guard and debounce are independent mechanisms solving independent problems — debounce reduces request count, the guard makes out-of-order arrival harmless — and production code needs both, plus a pending indicator so the interim state reads as checking rather than as silence. The server re-runs the same check at submit as final authority, because availability at blur time is a hint and availability at commit time is a fact; a name taken between the two must produce the field-mapped conflict error of the next concept, not a generic failure banner.`,
      },
      {
        title: "Server rejections are form state: map conflicts to fields, preserve input.",
        body: `The server's refusals arrive in shapes the form must translate: a uniqueness conflict names the email field, a stale-version refusal names the whole record, a rule violation names its field in the machine-readable error body. The mapping protocol is mechanical: field-named errors attach to those fields with the same announcement wiring as client errors; form-level errors go to the summary region; and through every path the user's typed values survive — the form re-renders with errors, not with amnesia. Discarding input on failure is the single most destructive sentence a form can speak, the reason long applications get abandoned at minute nine.

Practically: keep the parsed client values as the form's values, merge server field errors into the same error store the resolver populates, focus the summary, and let the user correct and resubmit without retyping a thing. On success, the form transitions once — clear any draft, announce completion, navigate or confirm — and double-submit protection ensures the success path executes exactly once even under an impatient double-click. The draft discipline pairs here: autosave debounced to local storage with a timestamp and expiry, restore with a visible notice on return, and delete the draft only on confirmed success, because a draft that outlives its success resurrects ghost data on the next visit.`,
      },
      {
        title: "Accessible errors: association, announcement, and a summary that jumps.",
        body: `A red border is not an error message to a screen reader; it is a decoration. The protocol that makes errors real has three moving parts. Association: the input carries an invalid-state attribute while wrong, and its described-by attribute points at the error element's id, so focusing the field announces field name, invalid state, and the message.

Announcement: a failed submit moves focus to an error summary with an alert role, which the screen reader speaks immediately — the count of problems and their list — instead of leaving the user to discover them field by field. Navigation: each summary item is a link to its field, so correction is a jump, not a scroll hunt. The persistent companions: every field has a visible label that never disappears into placeholder text, required-ness is stated in text and not by asterisk alone, and contrast for error text meets the same ratios as body text.

These are not polish items appended after the form works; in regulated products they are release gates, and for the substantial minority of users navigating by keyboard or screen reader they are the difference between a form and a wall. Build the wiring into the field component once — label, association attributes, error slot — and every form using the component inherits correctness by construction.

> **Common traps.** Duplicating validation rules in three places (React state, TypeScript interface, Express route) until they drift apart. Share one Zod schema across client and server.

**Quick self-check.** Why does React Hook Form stay fast on a 60-field enterprise form compared to binding \`useState\` to every input?`,
      },
    ],
    worked: [
      {
        title: "Validate a signup with a schema replica, bad input versus good.",
        body: `Setup: the schema demands a plausible email, a password of at least twelve characters, and a confirmation equal to the password; the email is trimmed and lowercased on the way through. Bad input: email with spaces and capitals, password short, confirmation different. The executed replica returns not-ok with a password length error and a confirmation mismatch error, each keyed to its field, and — notably — no email error, because the trimmed lowercase value passes the format check: transforms run before format rules in the pipeline the replica encodes.

Good input: the same messy email, a twelve-plus-character password, matching confirmation. The replica returns ok, an empty error object, and the normalized email bob-at-x-dot-io form, ready for the server to store. Two lessons transfer directly to the real stack.

First, multiple errors surface together by design — the user repairs the whole form in one pass. Second, normalization is a schema responsibility, so the client probe, the server parse, and the stored value all agree without each layer remembering to trim. The production version swaps the replica for the Zod schema plus resolver, but every assertion above survives unchanged, which is the point of executing the logic core before wiring the library.`,
      },
      {
        title: "Kill the availability race with a sequence guard.",
        body: `Setup: a username field checks availability as the user types. Request one, for a taken name, takes thirty milliseconds; request two, for a free name typed moments later, takes five. The executed replica wires both patterns against the same timings. Naive wiring — each response writes straight to screen state — ends displaying the taken verdict, because the slow first response lands after the fast second and overwrites it: the user is told their fine new name is unavailable.

Guarded wiring stamps each request with a sequence number at fire time and lets a response commit only if its stamp is still the newest; the stale taken response arrives, fails the stamp check, and is discarded, leaving the free verdict standing. Pair the guard with the debounce arithmetic from the manual-clock replica — keystrokes at zero, eighty, one-sixty, and two-forty with a three-hundred-millisecond window fire exactly once — and the field makes one request per typing burst, immune to arrival order. The server still re-checks at submit, where a name snatched in the interim returns the mapped conflict error.`,
      },
      {
        title: "Choose validation timing for a forty-field application form.",
        body: `The form has identity fields, address fields, employment fields, and document uploads. Policy decision, stated as a sentence a reviewer could accept: fields stay silent while being edited, validate on blur, revalidate on change once an error exists, and the step cannot advance with errors outstanding. Concretely that is the library's onBlur mode with onChange revalidation, plus a submit handler that revalidates everything and focuses the summary on failure.

Trace one field: the applicant types a postcode, tabs away, the format rule fires, the message appears beside the field and in the summary count; they correct the field, and because an error now exists, the correction revalidates on change and the message clears mid-typing — feedback precisely when it is welcome. The upload fields break the pattern deliberately: type and size are checked on selection, since waiting for blur on a file input is meaningless. Nothing in this policy validates mid-word, nothing waits for the final submit to reveal field two, and the stepper gating reuses the same error store, so a step with outstanding errors simply refuses to advance and says why.`,
      },
      {
        title: "Map a server uniqueness conflict back onto the email field.",
        body: `Trace: client validation passes clean. The submit request returns a conflict response whose error body names the email field as already registered. The form's response handler does four things in order. It merges that server error into the same error display the client validation feeds, so the message renders beside the email field with the association attributes set.

It preserves every typed value — the form state is untouched, only errors changed. It moves focus to the summary, which now announces one problem with a jump link to the email field. And it leaves the submit button enabled for a corrected retry while re-arming the in-flight guard per attempt.

The user changes the address, resubmits, and the second attempt's parse — client and server both — passes. Contrast the failure this prevents: a generic banner saying submission failed, with the form cleared, forcing the user to retype forty fields and guess at the cause. The conflict-to-field mapping is a protocol decided once in the service layer — error bodies normalized into field errors by name — so every form inherits it instead of each form inventing its own translation.`,
      },
      {
        title: "Autosave a long-form draft with debounce, expiry, and a restore notice.",
        body: `Setup: the forty-field application from the timing example, now with draft persistence. The autosave uses the same debounce arithmetic validated earlier: edits schedule a write a few hundred milliseconds out, each new edit cancels the pending write, and the manual-clock replica's one-firing-per-burst behaviour means steady typing produces a trickle of writes rather than one per keystroke. Each write stores the values with a timestamp.

On mount, the form reads the draft; if its timestamp is within the expiry window, it restores the values and shows a dismissible notice that work was recovered, naming when it was saved; if expired, it discards and starts clean. On successful submit, the draft key deletes — the ghost-resurrection bug is a draft that survives its own success. The notice copy matters more than it looks: restored silently, users distrust mysteriously prefilled forms; restored with a timestamp, the behaviour reads as care.

The executed replica for the debounce half fires once at five-forty for the four-keystroke burst, and the expiry half is a single timestamp comparison — together they are the entire mechanism under the library-version surface, portable across whichever form library hosts it.`,
      },
      {
        title: "Wire one accessible field and reuse it everywhere.",
        body: `The field component bundles four obligations. A persistent label element tied to the input by its for attribute. An invalid-state attribute present exactly while an error exists. A described-by attribute pointing at the error slot's id when — and only when — that slot has content, so the association never dangles to an empty node.

And the error element itself, rendered beside the field, carrying the message from the schema. Worked trace with the signup schema: submit with a short password; the schema error for the password field flows into the component's error prop; the input gains its invalid state, its described-by resolves to the message element, and a keyboard user tabbing to the field hears the label, the invalid state, and at least twelve characters in one announcement. The summary on submit failure lists the same message with a jump link, generated from the same error store, so the two presentations can never disagree.

Building this once as the standard field wrapper is the highest-leverage accessibility move in a form-heavy product: every subsequent form inherits association, announcement, and navigation by construction, and audits stop finding the same three defects in forty places.`,
      },
    ],
    exam: [
      {
        question: "Practice: A forty-field form re-renders wholly on every keystroke and typing lags. Name the ownership problem and two structural fixes.",
        answer: `Every keystroke propagates through whole-form state, so render cost scales with form size instead of with the edited field. Fixes: adopt uncontrolled inputs read at submit where live derivation is unneeded, or use React Hook Form registration so subscriptions re-render only the edited field and its watchers. The executed debounce and subscription logic shows the target: cost per keystroke stays local and constant as the form grows.`,
      },
      {
        question: "Practice: Client validation is perfect. Why must the server parse the same schema anyway, and what breaks if the two drift?",
        answer: `Client checks run on the user's machine and can be bypassed by a hand-built request, so they are courtesy, not enforcement; uniqueness, integrity, and authorization facts exist only server-side. If the client and server schemas drift — different minimums, different transforms — users hit inexplicable refusals or, worse, stored values the server would have rejected. Sharing one schema object between the resolver and the server parse removes the drift class entirely.`,
      },
      {
        question: "Practice: A confirmation mismatch error appears at the top of the form with no field attached. What schema detail was omitted?",
        answer: `The refinement lacked an explicit field path naming the confirmation field, so the error attached to the object root instead of beside the field the user must fix. Pathless root errors belong only to genuinely form-level facts. With the path set, the message renders next to the confirmation input, joins the summary's jump list, and is announced on focus via the association attributes.`,
      },
      {
        question: "Practice: The availability check shows taken for a name the user just corrected to a free one. Diagnose with timings and give the two-part cure.",
        answer: `A slow earlier response landed after a fast later one and overwrote it — the executed replica ended on the stale taken verdict under naive wiring. Cure part one: debounce so typing bursts fire one request. Cure part two: stamp each request with a sequence number and commit only the newest stamp, which the replica showed ending on the fresh free verdict. The server re-check at submit remains the final authority.`,
      },
      {
        question: "Practice: Transforms make the email type differ between form and API. Where does confusion hurt, and how do the type helpers prevent it?",
        answer: `The form produces the input type — untrimmed, mixed-case — while the API receives the output type after trim and lowercase normalization. Coding the API client against the input type accepts values the schema would transform; coding the form against the output type fights the user mid-typing. The schema library's separate input and output type exports let each side name the exact shape it handles. Version caveat: helper names and some syntax shifted at the fourth major line, so pin examples to the installed major.`,
      },
      {
        question: "Practice: A submit fails server-side and the form clears everything, showing a generic banner. List the protocol violations.",
        answer: `Three: user input was discarded on error, the most destructive form behaviour; the server's field-named refusal was not mapped onto its field, forcing guesswork; and no summary announcement or focus move told a keyboard or screen-reader user anything at all. The repair merges server field errors into the same error store, preserves values, focuses the summary with jump links, and keeps the retry path one correction away.`,
      },
    ],
    cheat: [
      "Controlled buys live derivation, bills a render per keystroke — choose per form.",
      "Hook Form registration: per-field subscriptions, watch narrowly, never the whole object.",
      "Timing policy: silent while typing, validate on blur, revalidate changed fields on change.",
      "One Zod schema parsed by the resolver on the client and directly on the server.",
      "Transforms split input and output types — name each side explicitly.",
      "Refinements carry a field path, or the error floats unattached at the root.",
      "Async checks: debounce for request count, sequence guard for arrival order.",
      "The server re-check at submit is the authority; client checks are advice.",
      "Server conflicts map to named fields; user input is never discarded on error.",
      "Error protocol: invalid state plus described-by on the input, summary on submit.",
      "Persistent labels always; placeholder text is never a label.",
      "Drafts: debounced autosave, timestamped restore with notice, expiry, delete on success.",
    ],
    recap: `A production form is a small protocol machine: fields register cheaply, a single schema judges them identically on both ends, timing respects the person typing, races are stamped and discarded, server refusals land on named fields with the user's work intact, and the whole error surface is wired for assistive technology by construction. Libraries supply the machinery — registration, resolvers, subscriptions — but the protocol decisions are the developer's, and they are exactly what the completion rate measures.`,
    code: {
      title: "One validated field, wired end to end",
      language: "tsx",
      code: `import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const schema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email'),
  password: z.string().min(12, 'At least 12 characters'),
  confirm: z.string(),
}).refine((d) => d.password === d.confirm, { message: 'Passwords must match', path: ['confirm'] });

type Values = z.infer<typeof schema>;

export function SignupForm() {
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
  });
  const errors = formState.errors;
  const onSubmit = handleSubmit(async (values) => {
    const res = await fetch('/api/signup', { method: 'POST', body: JSON.stringify(values) });
    if (res.status === 409) setError('email', { message: 'Already registered' });
  });
  return (
    <form onSubmit={onSubmit}>
      <label htmlFor='email'>Email</label>
      <input id='email' {...register('email')} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />
      {errors.email ? <p id='email-error' role='alert'>{errors.email.message}</p> : null}
      <button type='submit' disabled={formState.isSubmitting}>Create account</button>
    </form>
  );
}`,
      explanation: `The schema trims and lowercases, enforces length, and attaches the mismatch error to the confirmation path. The resolver feeds the same schema to the form; a 409 conflict maps back onto the email field with setError, values preserved. Note the Zod version caveat in the prose: spelling of format helpers differs across majors.`,
    },
    diagram: {
      title: "Validation pipeline, client and server",
      caption: "Blur or submit triggers the shared schema on the client; the server parses the same schema as the only real authority, and its field errors flow back into the same display.",
      mermaid: `flowchart LR
  I[Input event] --> B[Blur / submit policy]
  B --> C[Shared schema client parse]
  C --> E[Field errors + ARIA wiring]
  C --> S[Server parse: authority]
  S --> E`,
    },
  },
  "web-dev-react-ecosystem-next-js": {
    intro: `Picture a hotel concierge desk. The lobby, the room-service menu, and the floor plan are printed once and identical for every guest — shipping copies of those to each arrival would be absurd. What differs per guest — the bill, the messages waiting, the room assignments — gets fetched on demand and never printed into the lobby materials.

A Next.js App Router page is zoned the same way: the static shell is built once, per-user and per-request content streams into holes in that shell, and only the interactive fragments ship JavaScript to the browser. Trace one product-page request: the edge answers instantly with the shell, the product facts that were built ahead stream in, then a slow reviews branch resolves and replaces its placeholder — the shopper reads the price while reviews are still loading. This chapter teaches that zoning as a set of decisions: which files exist and what each controls, where the server-client boundary falls and what may cross it, which rendering mode each route earns from its data's freshness, how the four cache layers compose, why the framework flipped its fetch-caching default at version fifteen, and where server actions versus route handlers belong.

Version caveat, flagged now and repeated where it bites: caching defaults and the newer cache-components model are the fastest-moving surface in this framework, so every cache claim here names the version regime it describes.`,
    prereq: `Recall React Fundamentals for props flowing down and events calling handlers upward, and recall React Architecture for server components as the default shell, client components as small interactive islands, and serializable values crossing the boundary. The single idea to keep is that a client directive makes a file and its imports browser code. If that boundary is fuzzy, revisit React Architecture, especially its server-client and composition sections, before adding routes, layouts, caches, or server actions.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| React architecture | Components, layouts, and data flow | Review React Architecture |
| HTTP caching | Understand static, dynamic, and revalidated responses | Review HTTP Caching |
| Server vs Client | Know what can run in Node vs Browser | DB secrets stay server-only |`,
    foundations: `The filesystem is the router: page files render routes, layout files wrap them in shared shells, loading files provide instant placeholders, error files catch boundary failures, not-found files own the missing case, and route handler files expose HTTP endpoints. Parallel and intercepting route conventions exist for modal-style layouts and are worth knowing by name. Every component is a server component by default — it runs on the server, may await data sources directly, may touch databases and secrets, and ships zero JavaScript for its own subtree — while a client directive at the top of a file flips that file and its imports into browser code capable of state, effects, and event handling.

Props crossing from server to client must be serializable values or element trees passed as children; functions, class instances, and secret-bearing modules do not cross. Rendering modes describe when HTML is produced: static generation at build time, incremental regeneration where stale HTML serves instantly while the next request refreshes it in the background, dynamic rendering per request when request-bound data is read, streaming where Suspense boundaries flush the shell immediately and slow branches replace their placeholders as they resolve, and partial prerendering where a static shell carries dynamic holes. Caching exists in layers with different scopes and lifetimes: the per-fetch data cache on the server, the full-route cache of rendered output, the client router cache between navigations, and request memoization within a single render pass.

The version-sensitive fault line runs through the fetch layer: through the fourteenth major line, fetch responses were cached by default and opting out was the deliberate act, while from the fifteenth line onward fetch is uncached by default and caching is the explicit opt-in — code samples, blog posts, and upgrade guides from different eras therefore state opposite defaults, and both are right about their own version. Server actions are async server functions invoked from client forms and buttons with progressive enhancement intact; route handlers are plain HTTP endpoints for webhooks, public APIs, and integration traffic. Images, fonts, and metadata have framework components and exports whose defaults protect the Core Web Vitals budget, and using them is cheaper than auditing their absence later.`,
    concepts: [
      {
        title: "Files are routes, layouts are shells, boundaries are promises.",
        body: `Each special file kind owns one promise. The page file promises the route's content. The layout promises the shared chrome that survives navigation — including, critically, state that must persist across route changes, which is why a music player lives in a layout rather than a page.

The loading file promises an instant placeholder at exactly the segment it covers, so navigation feedback never waits on data. The error file promises that a failure in the segment renders a recovery surface instead of crashing the app, and it receives a reset capability to retry the segment. The not-found file promises the dignified missing case.

Nesting composes these promises by directory depth: a loading file deeper in the tree replaces only its segment's placeholder. The discipline this creates is legibility: to understand a route, read its folder; to find who owns a piece of chrome, find the layout that renders it; to find why a segment shows a skeleton, find its loading file. Teams that fight the filesystem router — cramming everything into one page file with manual view switching — surrender all five promises at once and re-implement routing badly inside the component tree.`,
      },
      {
        title: "The boundary directive is a one-way valve for JavaScript.",
        body: `Marking a file as a client component makes that file and everything it imports browser code. The consequence is total and mechanical: data-fetching libraries, secret-reading modules, and heavy dependencies imported beneath the boundary ship to the client, and anything above the boundary that the client file needs must cross as serialized props. Composition usually runs the other way — a server component renders a client island and hands it serializable props plus already-rendered children for the parts that must stay server-side, such as a long formatted article passed into a client reading-progress wrapper.

The cardinal sin remains marking the page client because one widget needs a click handler; the repair is always the boundary leaf, and the dividend is measurable in shipped bytes because the page's data layer stops travelling to the browser. Two serialization facts guard the boundary: functions cannot cross except server actions, which the framework specially supports with encrypted references; and non-plain values cannot cross at all, which is why database rows are mapped to plain view objects on the server before handoff. A useful review ritual: for every client file, ask what it imports that the browser truly needs, because the import graph below the directive is the shipping manifest.

\`\`\`widget
{"kind":"reactrender","preset":"rsc"}
\`\`\`

**Try it.** Compare placing \`"use client"\` at the page root (184 KB JS) vs pushing it down to the interactive leaf (14 KB JS) while fetching DB data directly on the server.`,
      },
      {
        title: "Choose the rendering mode from data freshness, per route.",
        body: `Static generation fits facts that change rarely and are identical for everyone — documentation, marketing pages, product catalogue bases. The HTML is built once, served from the edge, and costs no origin work per view. Incremental regeneration fits facts that change on a schedule: the page serves its cached HTML instantly, and once the revalidation window lapses, the next request triggers a background rebuild while visitors keep seeing the slightly stale copy — the executed timeline replica shows a thirty-second window serving the stale version at thirty-five seconds while revalidating, then the fresh version at forty.

Dynamic rendering fits per-request facts: the viewer's own orders, anything reading cookies or request headers or query parameters that change the answer. Streaming is orthogonal and composes with all three: Suspense boundaries let the shell and fast branches flush immediately while slow branches stream behind placeholders. Partial prerendering carries the idea furthest — a static shell with dynamic holes that stream per request — and its availability is framework-version territory, flagged in the cache concept below.

The decision procedure is per route, never per app: list each route's data, ask how stale a visitor may tolerate, and let the answer pick the mode; most real apps end up running all of them simultaneously, correctly.`,
      },
      {
        title: "Waterfalls are a fetching-order bug with a known arithmetic.",
        body: `A waterfall loads things serially that the data does not force to be serial: the user query waits for nothing, yet the code awaits it, then awaits posts, then awaits comments, while only the comments genuinely need the posts. The executed arithmetic replica prices the difference with three durations — user at one-twenty, posts at three-hundred, comments at two-hundred milliseconds. Sequential awaiting sums to six-hundred-twenty.

Honest parallelism floors at the longest single leg, three-hundred, because independent legs overlap. The floor is not marketing: it is the maximum, and real requests approximate it once dependencies are genuinely only those the data imposes. Three structural fixes produce it.

Fire independent fetches together and await them jointly. Lift fetching into the server components that own each branch and let Suspense stream each at its own pace, so a slow comments branch no longer blocks the page shell — time-to-first-byte collapses to the shell's cost. And start promises early in a layout even when rendering happens deeper, the preload pattern, when a child genuinely needs a parent's leg to have started.

The diagnostic ritual: instrument the request's legs, draw their start and end times, and any white space where a leg waited for an unrelated leg is the bug made visible.`,
      },
      {
        title: "Four cache layers, and the version-fifteen default flip.",
        body: `Request memoization deduplicates identical fetches within one render pass — the same URL fetched by three components costs one network leg. The data cache persists fetch results across requests on the server, keyed by URL and options, and is where explicit caching now lives. The full-route cache stores rendered static output.

The router cache holds recently visited route payloads in the browser for instant back-and-forth navigation, with staleness windows the framework tunes per route kind. Invalidation names layers precisely: revalidating by tag discards tagged data-cache entries server-side; revalidating by path discards that route's cached output; a router refresh re-asks the server for the current route payload after a mutation. The version fault line must be stated plainly because it inverts the meaning of identical code.

Through major version fourteen, a plain fetch was cached in the data cache by default and no-store was the opt-out. From major version fifteen, fetch requests and GET route handlers are uncached by default, client router caching of page payloads is correspondingly reduced, and caching becomes the explicit opt-in via cache options or revalidation windows. A team upgrading across that line without reading the change sees sudden origin-load spikes framed as a mystery; a team reading older samples on a new version writes explicit cache options for no reason.

Newer majors introduce a cache-components model with per-function cache directives and lifecycle helpers that restructure these knobs again; treat that model as rapidly version-sensitive and verify against your installed major before designing around it.`,
      },
      {
        title: "Server actions own UI writes; route handlers own integration writes.",
        body: `A server action is an async function defined in a server-only module and handed to a form or button on the client. The framework serializes the call, runs the function with full server privileges — session, database, secrets — and streams the result back, including updated UI state when paired with the form-state hook. Progressive enhancement comes free: with JavaScript disabled, the form still posts and the action still runs, because the action is a real endpoint wearing a function signature.

Authentication and authorization live inside the action, beside the mutation, where they cannot be skipped by a client that simply declines to call a guard. Route handlers serve the other write shapes: webhooks from payment providers that must verify signatures and return precise status codes, public or partner APIs speaking JSON with pagination, and anything a non-browser client consumes. The boundary test is the caller: if a form the user sees caused it, it is an action; if an external system or a fetch-speaking client caused it, it is a handler.

Both kinds end mutations the same way — invalidate the affected tags or paths so the next reads are fresh — because a write that skips revalidation leaves every visitor reading the pre-write world until some TTL expires, the stale-price incident in its purest form.`,
      },
      {
        title: "Images, fonts, and metadata are defaults you either keep or pay for.",
        body: `The framework's image component exists to make the Core Web Vitals budget the path of least resistance: it serves responsive sizes in modern formats, lazy-loads below-fold images, accepts a priority flag for the largest contentful paint candidate so that image preloads instead of discovering late, and reserves layout space from explicit dimensions so content does not shift as bytes arrive. The font helper self-hosts font files with the same reserve-the-space promise and no third-party font request delaying first paint. The metadata export declares title, description, and social cards per route in the same file that renders the route, so search and share previews are artefacts of the code rather than an afterthought checklist.

Each of these is a small API surface replacing a manual audit: the team that uses them inherits zero-layout-shift images and preload-correct heroes as a default, while the team that rolls its own discovers the same requirements one Lighthouse report at a time. The honest boundary: these helpers optimize delivery, not art direction — undersized source images and uncompressed originals still waste bytes, so the discipline is right-sized assets plus the framework defaults, compounding rather than substituting.`,
      },
      {
        title: "Streaming turns slow branches into placeholders, not page delays.",
        body: `Without boundaries, a route's time-to-first-byte equals its slowest data dependency: the shell waits for the reviews query, the recommendations query, and the inventory query in series of suffering. With Suspense boundaries placed around each slow branch, the server flushes the shell and every fast branch immediately, sends placeholders for the slow ones over the same streamed response, and patches each branch in as its data resolves. The user's perception changes categorically — layout, navigation, and the majority of content arrive in the first flush, and the remaining branches settle in place.

The design questions move accordingly: where do boundaries fall so that placeholders are honest about final height, avoiding layout shift when content lands; which branches are genuinely above the fold and deserve priority ordering; and what does the error boundary inside each branch show when its query fails, independently of its siblings. Streaming also disciplines data ownership: a boundary around a branch implies that branch's component owns its fetching, since that is what makes it independently suspendable. The waterfall concept's arithmetic is the quantitative face of the same idea — streaming plus parallel legs converts the sum of durations into the maximum, and the page shell in the best case costs only its own fast legs.

Partial prerendering extends the placeholder idea into the static shell itself, subject to the version caveats already flagged.

> **Common traps.** Marking \`layout.tsx\` or \`page.tsx\` with \`"use client"\` just to use one small state hook, pulling the entire page tree and all its libraries into the client JavaScript bundle.

**Quick self-check.** Can a Client Component render a Server Component passed to it via \`children\` prop? Why does that work?`,
      },
    ],
    worked: [
      {
        title: "Read an ISR timeline and predict what each visitor sees.",
        body: `Setup: a product route with a thirty-second revalidation window; the catalogue version in the cache starts at version one, and the CMS updates to version two at ten seconds. The executed timeline replica walks four requests. At time zero the request serves cached version one, age zero.

At ten seconds — during which the CMS already holds version two — the route still serves cached version one, because the window has not lapsed; this is the stale-while-revalidate promise working as designed, not a bug. At thirty-five seconds the window has lapsed: the visitor is served the stale version one immediately while a background revalidation rebuilds, and the replica logs the cache reaching version two moments later. At forty seconds the next visitor receives version two at five seconds of age.

The operational translations: no visitor ever waits for regeneration, freshness lags writes by at most the window plus one request, and writes that need faster visibility must revalidate explicitly by tag or path instead of waiting out the clock. When a stakeholder reports the stale-price incident, this timeline is the first artefact to draw: it converts a mystery into a window, a webhook-shaped fix, and a number.`,
      },
      {
        title: "Price a request waterfall and remove it with parallel legs plus streaming.",
        body: `Setup: a dashboard awaits the user leg at one-twenty milliseconds, then the posts leg at three-hundred, then the comments leg at two-hundred, all in one async component. Sequential total from the executed arithmetic: six-hundred-twenty milliseconds before the first byte of content. Restructure: the user and posts legs are independent, so they start together; comments genuinely needs posts, so it chains only behind posts.

As parallel legs the floor is the longest chain — posts plus comments in the worst ordering, or three-hundred if comments consumes posts' ids already in flight — and the replica's parallel floor reads three-hundred for fully independent legs. Then place a Suspense boundary around the comments branch: time-to-first-byte becomes the shell and fast branches only, while comments stream into their placeholder. The before and after ledger: six-hundred-twenty serial, three-hundred parallel floor, shell-time streaming for first paint.

The review habit that prevents recurrence is the leg-timeline drawing from the concepts: whenever a component awaits twice in sequence, demand the dependency sentence — this leg needs that leg's result because — and delete every wait that lacks one.`,
      },
      {
        title: "Convert a client-heavy page to a server shell with one island.",
        body: `Before: the whole product page is a client component — it fetches product data in an effect, renders the gallery, the price block, the description, the buy button, and a reviews list, shipping its entire data layer and page logic as JavaScript. Conversion, step by step. The page becomes a server component that awaits the product query directly and renders the price block and description server-side; the reviews list becomes its own server component behind a Suspense boundary.

The gallery, which needs hover and keyboard state, becomes a client island receiving the plain image array as a serializable prop. The buy button becomes a client island receiving the product id and calling a server action. What crossed the boundary is deliberately boring: strings, numbers, and an array of image descriptors.

The shipped-JavaScript ledger for a page of this shape moves from the whole page bundle to the two islands plus the shared runtime — in worked budgets for pages like this, page-specific client code drops by roughly an order of magnitude, and the first paint no longer waits on a client-side fetch waterfall because the shell arrives as HTML. The verification ritual is the network panel on first load: every request that returned JavaScript is now accounted for by a named island.`,
      },
      {
        title: "Wire a server action with inline authorization and tag invalidation.",
        body: `Setup: adding an item to the viewer's cart from a button. The action lives in a server-only module: it resolves the session, refuses when there is none, upserts the cart row keyed by the user id, invalidates the cart tag, and returns a small acknowledgement object the client renders as confirmation. Trace the trust boundaries: the client supplies only the product id, which the action treats as untrusted input and validates against the catalogue; identity comes from the session, never from a client-supplied user id, because a client-supplied identity is a suggestion, not a fact.

The invalidation is the step novices omit: without it, the cart badge on the next navigation reads the router-cached payload and shows the pre-add count, and the user concludes the click failed and clicks again — the duplicate-submit incident manufactured by a missing tag. The double protection is therefore mechanical: per-attempt in-flight disabling on the button, and tag invalidation on the server, so retries read truth and duplicates collapse. Progressive enhancement closes the trace: with scripting off, the same form posts to the action endpoint and the server still enforces every rule, which no client-side guard can promise.`,
      },
      {
        title: "Fix the stale catalogue page with a revalidation webhook.",
        body: `Incident: merchandising updates prices in the CMS; storefront visitors keep seeing old prices for up to an hour. Diagnosis with the timeline tool: the routes use a long revalidation window for origin relief, and no code path invalidates it on write — the window is doing exactly what it was told. Fix, in two pieces.

Piece one: a route handler receives the CMS's signed webhook on publish events and invalidates by path for the affected product and by tag for the listing, after verifying the signature; a handler, not an action, because the caller is an external system. Piece two: every first-party write path — the admin edit screen's server action — performs the same invalidation beside its mutation, so human edits and webhook edits share the freshness contract. Verification: publish a test price change, request the product page, and confirm the new price appears on the first request after the webhook rather than after the window.

The regression guard is a checklist entry enforced in review — every mutation names its invalidations — because the framework cannot guess which cached artefacts a given write affects; that knowledge lives in the application and must be spoken at the write site.`,
      },
      {
        title: "Decide cache options under the version-fifteen regime.",
        body: `Setup: a team upgrades from the fourteenth to the fifteenth major line and the origin's load graph jumps overnight. The decision table from the foundations explains it before any code changes: under the old regime the plain fetch was data-cached by default across requests; under the new regime identical code fetches fresh every time, so three components that used to share one cached leg now issue three origin legs per request until request memoization dedups within the pass. The repair is a deliberate per-fetch policy, chosen by data character.

Reference data that changes daily gains an explicit cache with a revalidation window. Per-user data stays uncached and gains a tag only if some mutation must invalidate it. Search-driven and already-private data stays no-store in spirit — reached by simply not opting in under the new defaults.

The executed ISR timeline supplies the mental model for each window chosen, and the upgrade audit is mechanical: list every fetch, name its freshness tolerance in seconds, and encode exactly that as options. The compounding lesson is the flagged one: caching defaults flipped across this boundary, and newer majors are restructuring the knobs again with cache components, so the audit procedure — enumerate fetches, name tolerances, pin to the installed major's documented regime — is the durable skill, longer-lived than any single default.`,
      },
    ],
    exam: [
      {
        question: "Practice: A route reads search parameters to render results. Which rendering family applies, and what does streaming buy it?",
        answer: `Request-bound parameters make the answer per-request, so the route renders dynamically rather than being built once for everyone. Streaming still applies orthogonally: the shell and fast branches flush immediately behind Suspense boundaries while the results branch resolves, so first paint does not wait on the slowest leg. The executed waterfall arithmetic — six-hundred-twenty serial versus a three-hundred parallel floor — prices what the restructuring recovers.`,
      },
      {
        question: "Practice: The same fetch code was cached across requests before an upgrade and is not cached after. Explain without invoking a bug.",
        answer: `The framework flipped its default across the major-version boundary: through version fourteen fetch responses entered the data cache unless opted out, while from version fifteen fetch is uncached unless caching is opted in explicitly. Identical code therefore changed behaviour by design. The audit response is per-fetch policy — enumerate fetches, name each one's freshness tolerance, encode it — and pin the reasoning to the installed major, since newer regimes restructure the knobs again.`,
      },
      {
        question: "Practice: A CMS price edit is invisible storefront-wide for an hour. The revalidation window is sixty seconds. Reconcile the numbers and name the missing mechanism.",
        answer: `The visible staleness exceeds the window, so something beyond TTL is holding old output — router-cached payloads, a full-route cache entry, or simply no invalidation path from the write at all, leaving the window to be the only freshness mechanism while other layers pile on. The missing mechanism is explicit invalidation at the write: revalidate by tag for the data and by path for the route, fired both from first-party actions and from a signed CMS webhook handler. The timeline replica shows the intended behaviour: stale served briefly, revalidation on the next request after the trigger.`,
      },
      {
        question: "Practice: A page is client-rendered end to end because its buy button needs state. Rebuild the boundary and list what may cross it.",
        answer: `Demote the page to a server component that fetches and renders the static majority, and shrink the client directive to a leaf wrapping the button, with the gallery as a second island if it needs interaction. Crossing server-to-client may go serializable values — ids, prices, image descriptor arrays — and element trees passed as children. Database handles, secret-bearing modules, and ordinary functions stay server-side; only server actions cross as callable references. The dividend is that the page subtree stops shipping as JavaScript.`,
      },
      {
        question: "Practice: Time-to-first-byte equals the slowest query on the page. Which two restructuring moves attack it, and what does each cost?",
        answer: `Parallelize independent legs so total instead of sum bounds the wait — the arithmetic floor is the longest leg — and stream behind Suspense boundaries so the shell flushes while slow branches resolve into placeholders shaped to their final height. Costs: parallel legs require honest dependency analysis so genuinely dependent legs still chain, and streaming placeholders must reserve their final layout or they trade latency for layout shift.`,
      },
      {
        question: "Practice: A form must work with scripting disabled, including its authorization checks. Which write mechanism qualifies, and why does its sibling not?",
        answer: `A server action qualifies: it is a real endpoint behind a function signature, so a no-script form post still reaches it and its inline session checks still run. A route handler also technically works as an endpoint, but it speaks raw request-response plumbing the form cannot use directly without a client-side fetch layer — which is precisely what disabled scripting removes. Actions for UI-caused writes, handlers for external-system writes: the caller decides.`,
      },
    ],
    cheat: [
      "Filesystem is the router: page, layout, loading, error, not-found, route handler.",
      "Server components by default; the client directive flips a subtree to browser code.",
      "Only serializable props and children cross server to client; functions do not.",
      "Mode per route by freshness tolerance: static, ISR window, dynamic, streaming, PPR.",
      "Waterfall fix: parallel legs floor at the longest; order awaits by real dependency.",
      "Streaming flushes the shell; slow branches patch into sized placeholders.",
      "Cache layers: memoization, data cache, route cache, router cache — name yours.",
      "Version 15 flipped fetch to uncached by default; version 14 cached by default.",
      "Invalidate at the write: revalidateTag or revalidatePath, always beside the mutation.",
      "Actions for UI writes with inline auth; handlers for webhooks and public APIs.",
      "Image priority flags the LCP candidate; fonts self-host; metadata per route.",
      "Newer cache-components regimes are version-sensitive: pin policy to your major.",
    ],
    recap: `Next.js turns rendering placement into per-route economics: the filesystem declares the shells, server components keep data and secrets server-side for free, client islands shrink to the interactive minimum, and each route buys exactly the freshness its data tolerates from the cache layers — with the caveat, written into every era's upgrade guides, that the defaults underneath those layers changed at version fifteen and are changing again. The durable skill is the audit: enumerate fetches, name tolerances, draw leg timelines, and invalidate at the write.`,
    code: {
      title: "Streaming product page shell with a slow branch",
      language: "tsx",
      code: `import { Suspense } from 'react';

async function getProduct(slug: string) {
  const res = await fetch('https://api.example.com/products/' + slug, { next: { revalidate: 60 } });
  return res.json();
}

async function Reviews({ slug }: { slug: string }) {
  const res = await fetch('https://api.example.com/reviews/' + slug, { cache: 'no-store' });
  const reviews = await res.json();
  return <p>{reviews.length} reviews loaded</p>;
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  return (
    <main>
      <h1>{product.name}</h1>
      <p>Price: {product.price}</p>
      <Suspense fallback={<p>Loading reviews…</p>}>
        <Reviews slug={slug} />
      </Suspense>
    </main>
  );
}`,
      explanation: `The shell awaits only the product leg, with an explicit sixty-second revalidation window under the post-version-15 opt-in regime. The reviews branch suspends behind its boundary, so the heading and price flush first and reviews patch in when ready. URL building uses concatenation, matching the lesson-wide sample style.`,
    },
    diagram: {
      title: "Server shell, streamed branches, client islands",
      caption: "The static shell flushes first; slow server branches stream into placeholders; small client islands receive only serializable props.",
      mermaid: `flowchart TD
  S[Server shell flush] --> F[Fast branches]
  S --> P[Placeholder]
  P --> B[Slow branch streams in]
  S --> I[Client island: serializable props only]`,
    },
  },
  "web-dev-react-ecosystem-state-and-data-libraries": {
    intro: `Picture a well-run library front desk with four labelled shelves. The returns shelf holds facts owned by the outside world — what other branches report — and the desk keeps a dated copy, dedupes identical questions, and re-checks the source when the copy's date expires. The reading-room shelf holds the visitor's own belongings — a coat-check ticket, a reservation card — that must survive moving between rooms but belong to nobody else.

The catalogue card drawer holds the filters the visitor set for this visit, written on the request slip so a colleague can reproduce the exact search. The sticky notes on the desk itself are this-minute trivia: a door prop, a mug's ring mark. State in a React app sorts onto the same four shelves, and most architecture arguments are really arguments about which shelf a fact belongs on.

Trace one shopping page: the product list comes from the server and belongs on the returns shelf with a freshness date; the cart draft follows the shopper between pages and sits on the reading-room shelf; the current filter, sort, and page go on the request slip, in the URL, so the link is shareable; the open/closed state of the filter panel is a sticky note. This chapter names the four shelves precisely, then the tools that staff each one: a server-cache library in the TanStack Query version-five idiom, a minimal client store in the Zustand idiom, a heavier governed store in the Redux Toolkit idiom, and the URL as the most underused store of all.`,
    prereq: `Recall React Fundamentals for snapshot updates, batching, updater functions, and effects that synchronize after commit, and recall React Architecture for placing state at its lowest owner, routing network access through a feature service, and building cache keys in one factory. The single idea is shelf ownership: server truth, browser session state, URL view state, or momentary local state. If placement feels uncertain, revisit React Architecture first, then the state and effect sections of React Fundamentals.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| 4 state buckets | Server cache · URL state · Local UI · Global client | Pick the simplest bucket first |
| URL as state | Filters, pagination, and tabs belong in search params | Shareable & Back-button friendly |
| Optimistic UI | Snapshot cache → apply optimistic → rollback on error | Invalidate on settle |`,
    foundations: `Server state — facts the server owns, fetched over the network, shared across components, and prone to going stale — belongs in a server cache, never duplicated into component state or client stores. The cache library deduplicates identical requests by query key, tracks freshness with a staleTime window distinct from the garbage-collection time that evicts inactive entries, refetches on mount, focus, and reconnect according to flags you control, retries failures with backoff, and invalidates whole key prefixes after mutations. TanStack Query version five speaks one object-shaped API, exposes suspense variants whose data is non-undefined by type, and replaces the old keep-previous-data boolean with a placeholder-data option; those spellings are version-sensitive and worth pinning to your installed major.

Client session state — cross-page facts the browser owns, like a cart draft or wizard progress — belongs in a small store: Zustand for a hook-native single store with selectors and no provider ceremony, Redux Toolkit where action discipline, middleware, and time-travel debugging justify slices, immer-backed reducers, and generated actions. URL state — filters, pagination, tabs, selected ids — belongs in search parameters, where refresh, back-button, sharing, and test bookmarking all work for free; typed helpers in the nuqs style make that ergonomic. Ephemeral UI state — a panel toggle, a hovered row, an open menu — stays in useState or useReducer beside its only reader.

Mutations follow their own protocol in every regime: snapshot optimistically when instant feedback matters, roll back on error, and invalidate on settle so server truth repaints. The taxonomy is the decision procedure: ask who owns the fact, who else reads it, and how long it must live, and the shelf — and therefore the tool — is determined before any library is chosen.`,
    concepts: [
      {
        title: "Ask who owns the fact; the shelf follows.",
        body: `Four questions sort any piece of state. Does the server own it and can it change under you? Server cache. Must it survive navigation but is it the browser's own fact? Client store. Must the view be reproducible from a link — refresh-safe, back-button-honest? URL. Does exactly one component care, briefly?

Local state. Run the shopping page through the questions: product list, server-owned, shared by grid and filters — cache. Cart draft, browser-owned across routes — store. Filter, sort, and page, link-reproducible — URL. Filter panel open, one component, momentary — local.

The failure mode this prevents is shelf confusion, the most expensive category error in frontend architecture: server facts copied into a client store go stale invisibly and need hand-built sync forever after; cart drafts parked in the server cache fight a tool designed for somebody else's truth; filters in useState vanish on refresh and the bug report reads as user error. Teams rarely pick the wrong library; they pick no shelf at all, let facts accrete wherever the first component needed them, and pay interest on every subsequent feature. The taxonomy conversation takes ten minutes per fact and ends the argument permanently, which is why senior engineers ask the ownership question before opening any library's documentation.`,
      },
      {
        title: "TanStack Query v5: one cache, keyed, dated, deduplicated.",
        body: `The v5 object-shaped subscription names a query key and a query function, and returns a state machine worth reading carefully: a pending flag for the first load with no data, a fetching flag for any in-flight request including background refreshes, data possibly undefined until first success, and error once retries exhaust. Pending-is-fetching only at first load is the distinction beginners collapse, and collapsing it produces spinners that flash over perfectly good cached content on every refetch — render the skeleton on pending, keep content during fetching. Freshness is staleTime: inside the window, mounts and focus events reuse the cached value silently; past it, they serve the stale value and refetch behind it, the stale-while-revalidate behaviour the executes replica models below.

Eviction is gcTime — five minutes by default in v5 — after which an unobserved entry is dropped entirely, so returning later costs a cold fetch; the old cacheTime spelling died at the v5 boundary and code carrying it is a reliable fossil marker. Defaults worth knowing cold: staleTime zero, so data is stale immediately and mount-refetch is normal; retries three times with backoff; refetch on mount, window focus, and reconnect all on, each individually switchable. Suspense variants trade the flag soup for boundaries — data guaranteed present by type — at the cost of forfeiting placeholder behaviours, a trade the patterns chapter revisits.

\`\`\`widget
{"kind":"reactrender","preset":"query"}
\`\`\`

**Try it.** Inspect how server-state caches (\`staleTime\`, background refetch, optimistic updates with rollback) replace hundreds of lines of brittle \`useEffect\` fetch boilerplate.`,
      },
      {
        title: "Query keys are cache identity; build them in one factory.",
        body: `The key decides identity absolutely: two subscriptions with structurally equal keys share one entry and one network request; two keys differing in any element are different facts as far as the cache is concerned. Keys are hashed structurally by the library, so a filter object built fresh each render still matches, provided its fields and values match — the executed replica below keys its miniature cache the same way and shows two subscribers collapsing into one fetch, then a refetch after the stale window producing the second fetch and the updated value. The factory pattern turns this physics into discipline: one module per domain exporting builders such as user-by-id taking the id, order-list taking its filter object, and prefix helpers for invalidation, so keys are spelled exactly once and invalidation after a mutation names a prefix every list and detail query shares.

Ad hoc keys at call sites drift in spelling — string here, array there, two orderings of the same fields — and each drift silently forks the cache: the mutation invalidates one spelling while a component reads the other, and the stale screen survives. Factory keys plus prefix invalidation convert that bug class into a grep. The same factory is the audit surface: it enumerates every remote fact the application believes in, in one readable list.`,
      },
      {
        title: "Mutations: optimistic first impression, rollback on failure, truth on settle.",
        body: `A mutation's protocol has three beats. On mutate, optionally snapshot the affected cache entries and apply the predicted result — the like count rises now, the cart row appears now — because waiting half a second for the server to confirm a click feels broken even when it is correct. On error, restore the snapshot; the executed replica shows the failure path returning the exact prior object, likes at ten and liked false, while the success path keeps the predicted eleven and true.

On settle — success or failure — invalidate the affected prefixes so the server's truth replaces the prediction and any drift between them is repaired from the authority. The beats are separable policies: pessimistic mutations skip the snapshot and simply invalidate, which suits irreversible or server-priced operations like checkout totals; optimistic mutations suit toggles, likes, and reorderings where the prediction is almost always the truth. The double-click incident belongs to this concept too: mutation state exposes an in-flight flag, the button disables against it, and the server dedupes on its own idempotency keys, because client disabling alone is a courtesy.

Invalidation breadth is a deliberate dial: prefix invalidation refreshes every list mentioning the entity, which costs requests and guarantees consistency; narrower keys save requests and risk the forked-cache stale screen. Choose per entity, name the choice at the mutation site.`,
      },
      {
        title: "Infinite and paginated queries are cursor arithmetic plus cache policy.",
        body: `Lists that grow pull their shape from the query rather than from scroll handlers. The infinite-query variant accumulates pages keyed by page parameters: the first fetch asks for the initial cursor, each next-page fetch asks with the cursor the previous page returned, and the cache stores the ordered page list as one query value. The executed replica walks twenty-five items at page size ten and produces page sizes ten, ten, and five, terminating exactly when the next cursor arrives null — the termination condition is the server saying so, never a client-side guess from counts.

Cursor-parameterized pages beat offset arithmetic under concurrent inserts, where offsets shift beneath the reader and rows repeat or vanish; offsets remain fine for admin tables where the dataset is quiet and page numbers are the interface. Placeholder behaviour matters during page transitions: keep-previous-data in older spellings, placeholder-data now, lets a paginated table show the prior page greyed rather than flashing a skeleton on every page turn, at the price of one render where old data briefly wears new parameters. The architectural point is that pagination shape — offset, cursor, infinite — is an API contract decided with the backend, and the cache library merely executes it faithfully; teams that skip the contract conversation inherit whichever shape the first endpoint happened to expose.`,
      },
      {
        title: "Zustand: a hook-shaped store with selector subscriptions.",
        body: `Zustand collapses the store to one creation call: an initial state object plus setter actions, exposed as a hook, subscribable per slice through selectors — a component selecting the cart count re-renders when the count changes and ignores unrelated fields changing, because equality runs on the selected slice. No provider wrapper is required, middleware for persistence and devtools bolts on modularly, and the whole store fits in one module a junior can read in a minute. The discipline it demands is self-imposed: without generated actions or slice conventions, a fast-growing store sprawls into a junk drawer where every feature appends fields and nobody owns the shape.

Mitigations are conventional rather than structural — one store per domain, actions named as verbs beside the state they touch, selectors exported so components never reach into raw shape. Choose Zustand when the client-owned facts are a handful of domains with straightforward transitions: carts, drafts, player state, filter-adjacent UI that outlives a page. Its honesty is its limit: there is no enforced event log, no middleware police, so teams needing audit trails or cross-slice orchestration outgrow it into the next concept rather than abusing it.`,
      },
      {
        title: "Redux Toolkit: ceremony that buys governance at scale.",
        body: `Toolkit answers Zustand's anarchy with structure: state is organized into slices, each slice owns reducers written in a draft-mutating style the library converts to immutable updates, actions are generated from reducer names, and the store is wrapped by a middleware pipeline where logging, persistence, or saga-style orchestration plug in explicitly. The built-in data companion covers server caching inside the same governance model, which lets a large organization standardize on one store idiom for both shelves. Time-travel debugging — replaying the exact action sequence that produced a corrupted state — is the feature teams cite after the first impossible bug, and the disciplined action log doubles as an audit trail for regulated surfaces.

The costs are real and should be stated without flinching: more files per feature, more ceremony per field, and a learning curve where beginners fight the library's opinions instead of learning state. The selection rule is organizational, not technical: a small team with three client domains gains little from the governance and pays the ceremony on every sprint; a forty-person organization with compliance observers and cross-feature slice interactions pays the ceremony once for predictability forever. Migrating between the two is a known one-sprint refactor per store, so the choice is reversible — which itself argues for starting minimal.`,
      },
      {
        title: "URL state is the cheapest store and the most forgotten.",
        body: `Anything a user might bookmark, share, refresh into, or navigate back through belongs in the search parameters: filters, sort order, page number, active tab, selected entity. The browser then provides, free, the behaviours teams otherwise hand-build badly — refresh restores the view, the back button walks the filter history, a pasted link reproduces the exact screen for a colleague or a support engineer, and end-to-end tests can drive straight to a deep state by URL. The server reads the same parameters on the first render, so shareable links arrive pre-filtered without a client-side fetch-and-flash.

Typed helpers in the nuqs style wrap the raw parameter API with parsers, defaults, and debounced setters, turning twelve ad hoc useState filter variables into two declarative bindings; the untyped core lesson is identical either way. The boundary conditions are equally clear: secrets, large payloads, and high-frequency transient values do not belong in URLs — a token in a query string leaks into logs and history, and a keystroke-driven value thrashes browser history unless debounced through the replace mode. The review heuristic: whenever a component holds filter-like state in useState and a bug report begins with the words after refreshing, the fact was shelved wrong.

> **Common traps.** Copying fetched API data into Redux/Zustand via \`useEffect\`, then manually reinventing caching, deduplication, stale invalidation, and race-condition cancellation poorly.

**Quick self-check.** Why should search filters and page numbers live in the URL query string instead of a Zustand store?`,
      },
    ],
    worked: [
      {
        title: "Deduplicate two subscribers and watch the stale window expire.",
        body: `Setup: two components on one screen both need the current user, so under hand-rolled fetching each fires its own request in its own effect. The executed cache replica models the library behaviour: both subscribers call the cache with the same key in the same tick, the first starts a fetch, the second joins the in-flight promise, and the network counter reads one. A third read at thirty seconds sits inside the sixty-second stale window and returns the cached value with no new fetch.

A fourth read at sixty-one seconds lands outside the window, serves the stale value, and refetches in the background — the counter reaches two and the returned data steps from the first version to the second. Every number in that trace is a configuration consequence: dedup from key identity, silence inside staleTime, background refresh outside it. The hand-rolled version of the same screen costs two requests where one suffices, refetches on every mount within the window, and needs a manually written abort and race guard the cache provides by construction.

This is the entire sales pitch of the server-cache shelf, executed in miniature: identity, timing, and in-flight sharing, administered centrally instead of reinvented per component.`,
      },
      {
        title: "Apply an optimistic like and roll it back on server failure.",
        body: `Setup: a post starts at ten likes, liked false. The user clicks like. Beat one, on mutate: the cache entry is snapshotted, then replaced with the prediction — eleven likes, liked true — and the screen updates instantly. Beat two, the server refuses. The executed replica's failure path restores the snapshot object exactly: ten likes, false, as if the click rolled back through time, with the rolled-back flag set for the trace.

Beat three, on settle: the affected key is invalidated regardless of outcome, so the next read reconciles against server truth even if prediction and reality diverged in some way the rollback did not model. The success-path run of the same replica keeps eleven and true. The craft details live in the seams: cancel in-flight refetches for the key before applying the prediction, so a background refresh cannot overwrite the optimistic value mid-flight; snapshot deeply enough that nested mutations during the request cannot corrupt the restore point; and surface the rollback as a quiet inline state, not a modal — the user sees the count settle back, which reads as honesty rather than error.`,
      },
      {
        title: "Walk a cursor-paginated feed to exhaustion.",
        body: `Setup: twenty-five feed items served ten at a time by cursor. Fetch one: items one through ten, next cursor present. Fetch two: eleven through twenty, next cursor present. Fetch three: twenty-one through twenty-five, five items, next cursor null — stop, because the server has said the feed is exhausted.

The executed replica produces exactly those page sizes, ten, ten, five, driven purely by the returned cursor arithmetic. Now contrast the offset variant under a concurrent insert: while the reader sits on page two, a new item lands at the head of the feed, every offset shifts by one, and page three re-shows the last row of page two or skips a row at the seam depending on timing — duplication and loss that no client-side care can prevent, because the arithmetic itself references a moving list. Cursor pagination references items, not positions, so inserts elsewhere do not disturb the seam.

The infinite-query cache stores the accumulated pages as one value, so scrolling back up re-renders from cache without refetching, and the fetch-next trigger is a sentinel intersection rather than scroll-position arithmetic in a handler.`,
      },
      {
        title: "Build a cart store with per-slice subscription counting.",
        body: `Setup: the reading-room shelf — a cart surviving navigation, persisted across reloads. The store holds an items array and three actions: add, remove, clear. Components subscribe by selector: the header badge selects the item count, the cart page selects the items array.

The render-count consequence is the point of selectors: adding an item re-renders the badge through its count selector and the cart page through its array selector, while a wish-list toggle in another slice re-renders neither, because their selected slices did not change. The executed analogue in this chapter's replica set — identity-checked subscription — shows the same counting logic: stable selected values skip notification entirely, fresh identities notify every time, which is why selector results must be primitives or memoized references rather than fresh objects built inline in the selector. Persistence middleware writes the store to local storage on change with a version key, so a schema change next quarter migrates or discards by version instead of resurrecting corrupt state.

The whole cart — store, badge, page — is one module plus two thin views, and the migration that produced it deleted several hundred lines of prop drilling and context plumbing, the usual shape of this refactor.`,
      },
      {
        title: "Move twelve filter state variables into the URL.",
        body: `Before: a catalogue page holds query, category, price range min and max, sort, page, and view mode in seven separate useState calls, plus derived setter plumbing between the filter panel and the grid. Failure catalogue: refresh loses everything, the back button exits the page instead of stepping back through filter changes, a support engineer cannot be sent a link to the reported broken view, and the server-rendered first paint must fetch unfiltered and flash while the client re-applies state it already lost once. After: the same facts live in search parameters through typed bindings — the query debounced into the parameter, page parsed as an integer with a default of one, in-array history where back-steps are wanted and replace mode where they are not.

The server reads the identical parameters for its first render, so the shared link arrives filtered. Verification is a four-step manual pass: set filters, refresh and confirm persistence; share the URL to a fresh window and confirm reproduction; press back twice and confirm the walk through filter states; disable scripting and confirm the server-rendered grid still reflects the parameters. Each pass fails on the useState version and passes on the URL version, which is the entire argument in one checklist.`,
      },
      {
        title: "Choose the store for three facts on one page.",
        body: `Setup: a checkout page holds a server-priced order summary, a browser-owned delivery-instructions draft, and a steps-wizard progress indicator. Shelf assignment by the ownership questions: the order summary is server-owned and price-bearing — server cache, invalidated by every cart mutation, never copied into the client store where it would silently diverge from the priced truth. The instructions draft is browser-owned across the wizard's steps and possibly across an abandoned-tab return — client store with persistence, or URL-adjacent if the draft must be shareable with support, which usually it must not.

The wizard step is link-reproducible navigation state — URL parameter, so the back button steps the wizard honestly and a refreshed page resumes at the named step with its server-validated prerequisites re-checked. The trace that validates the assignment: refresh the page mid-wizard — step and draft survive, summary refetches fresh; share the URL — the recipient lands on the same step with no draft, by design; complete the order — the draft clears, the summary invalidates, the step parameter is consumed. Each fact arrived at the shelf its ownership dictated, and no fact needed a bespoke synchronization story afterward.`,
      },
    ],
    exam: [
      {
        question: "Practice: Two components mount and both fetch the current user. The network shows one request. Which mechanisms conspired, and which config would double it?",
        answer: `Identical query keys gave both subscribers one cache identity, and in-flight dedup let the second join the first's pending promise instead of issuing its own request; the executed replica showed the network counter at one for two simultaneous subscribers. Raising the cost requires breaking identity — differently spelled keys fork the cache — or disabling the cache for that query. Freshness in the other direction is staleTime: inside the window mounts are silent, outside it they background-refetch.`,
      },
      {
        question: "Practice: Content flashes a skeleton on every window-focus return despite being cached. Which flag pair is misread?",
        answer: `The skeleton is keyed to the pending flag while cached content exists during background refetch, which the fetching flag reports instead. Pending means no data yet; fetching means a request is in flight. Rendering spinners on fetching paints the skeleton over good cached content. The v5 state machine separates them deliberately — skeleton on pending, keep-and-indicate on fetching — and the suspense variants remove the flags entirely.`,
      },
      {
        question: "Practice: A mutation succeeds but the list still shows the old row until reload. Name the missing beat and its breadth dial.",
        answer: `The settle beat: no invalidation ran, so the cached list kept serving its pre-mutation value inside its freshness window and beyond. The fix invalidates the entity's key prefix on settle, success or failure, letting server truth repaint. Breadth is the dial: prefix invalidation refreshes every list mentioning the entity at some request cost; exact-key invalidation is cheaper and risks the fork where a sibling list keeps the stale row.`,
      },
      {
        question: "Practice: An infinite feed shows a duplicated row at a page seam after a new item posts. Diagnose the pagination arithmetic.",
        answer: `Offset pagination numbers positions in a list that just gained a head element, so every offset shifted by one and the seam re-read a row already shown. Cursor pagination names items rather than positions, making seams immune to inserts elsewhere. The executed cursor walk — ten, ten, five over twenty-five items, terminating on a null next cursor — is the shape of the robust contract; the termination signal always belongs to the server.`,
      },
      {
        question: "Practice: A header badge re-renders on every store change although only the cart count matters to it. Fix the subscription and name the trap.",
        answer: `Subscribe through a selector returning the count primitive, so notification runs only when that slice changes. The trap is a selector returning a fresh object or array each call — identity never matches, so the badge re-renders every time despite the optimization; the executed identity model showed stable references skipping notifications entirely while fresh ones notify unconditionally. Selector results must be primitives or memoized references.`,
      },
      {
        question: "Practice: Users report filters vanish on refresh and support cannot reproduce reported views. Which shelf was wrong, and what four passes verify the repair?",
        answer: `Filter, sort, and page facts were shelved in local component state instead of the URL search parameters, where refresh, sharing, and back-button navigation are free. Verification: set filters and refresh to confirm persistence; open the URL in a fresh window to confirm reproduction; step the back button to confirm history walks filter states; disable scripting to confirm the server first render reflects the same parameters. Each pass fails on the local-state version and passes on the URL version.`,
      },
    ],
    cheat: [
      "Four shelves: server cache, client store, URL, local state — ask who owns the fact.",
      "Server facts never enter client stores; they go stale invisibly there.",
      "v5 keys: structural identity; one factory per domain; prefix invalidation.",
      "staleTime decides silence versus background refetch; gcTime decides eviction.",
      "Pending is first load; fetching includes background refresh — do not conflate.",
      "Defaults: stale immediately, retry thrice, refetch on mount, focus, reconnect.",
      "Mutations: snapshot optimistically, roll back on error, invalidate on settle.",
      "Cursor pagination names items; offsets name positions and break under inserts.",
      "Zustand: selectors per slice, one store per domain, self-imposed discipline.",
      "Toolkit: slices, generated actions, middleware, time-travel — governance at scale.",
      "Filters, sort, page, tab, selection belong in the URL search parameters.",
      "Version-five spellings: gcTime and placeholderData; pin samples to your major.",
    ],
    recap: `State architecture is shelf discipline: the server cache owns remote truth with keyed identity and dated freshness, client stores own browser facts across routes, the URL owns every view a link must reproduce, and local state owns the moment. Libraries differ in ceremony, but the taxonomy is invariant — ask who owns the fact, how long it lives, and who must reproduce it, and the tool choice makes itself, leaving engineering effort for the facts rather than for syncing copies of them.`,
    code: {
      title: "Optimistic mutation with rollback, v5 object idiom",
      language: "tsx",
      code: `import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

type Post = { id: string; likes: number; liked: boolean };

async function toggleLike(id: string): Promise<Post> {
  const res = await fetch('/api/posts/' + id + '/like', { method: 'POST' });
  return res.json();
}

export function LikeButton({ id }: { id: string }) {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['post', id], queryFn: () => fetch('/api/posts/' + id).then((r) => r.json()) });
  const mutation = useMutation({
    mutationFn: toggleLike,
    onMutate: async (postId: string) => {
      await qc.cancelQueries({ queryKey: ['post', postId] });
      const prev = qc.getQueryData<Post>(['post', postId]);
      if (prev) qc.setQueryData<Post>(['post', postId], { ...prev, likes: prev.likes + (prev.liked ? -1 : 1), liked: !prev.liked });
      return { prev };
    },
    onError: (_err, postId, ctx) => { if (ctx?.prev) qc.setQueryData(['post', postId], ctx.prev); },
    onSettled: (_data, _err, postId) => qc.invalidateQueries({ queryKey: ['post', postId] }),
  });
  return <button disabled={mutation.isPending} onClick={() => mutation.mutate(id)}>Likes: {data ? data.likes : 0}</button>;
}`,
      explanation: `One object-shaped v5 subscription reads the post; the mutation snapshots and predicts on mutate, restores the snapshot object on error, and invalidates on settle either way. The executed replica showed the failure path restoring ten likes exactly and the success path keeping eleven. URL building uses concatenation.`,
    },
    diagram: {
      title: "Query cache states over time",
      caption: "Pending yields to success; success ages past staleTime into background refetch; mutations invalidate the entry back to truth.",
      mermaid: `flowchart LR
  P[Pending: no data] --> S[Success: fresh]
  S -->|staleTime lapses| B[Stale: serve + refetch]
  B --> S
  S -->|mutation| I[Invalidated]
  I --> B`,
    },
  },
  "web-dev-react-ecosystem-ui-systems-and-design-engineering": {
    intro: `Picture a bag of building bricks with one promise stamped on every stud: any brick snaps to any plate, and the colours mean the same thing in every city built from the bag. A design system in a React codebase is that bag, industrialized. Trace one button across three screens: the checkout submit, the settings save, the destructive delete — each time the same component, the same focus ring, the same disabled labour of waiting — because the decision was made once in the system and inherited everywhere for free.

The alternative is three locally invented grey rectangles with three focus behaviours and one of them forgetting the keyboard entirely. This chapter teaches the bag's manufacturing discipline: token layers that move colour decisions out of components into names, variant APIs that encode intent and size as typed choices instead of class-string folklore, headless primitives that supply the behaviour brains while leaving the skin to you, compound slots for composition, accessibility enforced as a release gate rather than a hope, and the governance — stories, visual regression, versioned releases, codemods — that keeps a shared system trustworthy as the product grows. Version notes are flagged where the ground moves: utility-first styling configuration changed shape between major lines recently, and the behaviour libraries evolve their APIs, so pin every snippet to the majors your lockfile actually resolved.`,
    prereq: `Recall React Architecture for feature public doors, shared leaves below features, presentational components, and dependency direction, with Typography and Color Systems and Design Systems: Component APIs, Variants and Documentation from Design for Engineers as the visual background. The single idea is that a repeated design decision belongs in a named token, variant, or primitive owned below the features. If leaf ownership is unclear, revisit React Architecture before promoting a local component into the system.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Design tokens | Semantic variables for color, space, radius | Review Design Tokens |
| A11y primitives | Dialogs, popovers, and tabs need focus/ARIA contracts | Use Radix / React Aria |
| Composition | Expose clean \`className\` and \`asChild\` / slots | Avoid brittle deep CSS selectors |`,
    foundations: `A design system has four layers, each depending only downward. Tokens come first: primitive values harvested from the design tool — a colour scale, a spacing scale, radii, shadows, type sizes — then semantic aliases that name decisions rather than values, such as surface, text-muted, accent, and danger, which components reference exclusively so a theme swap is an alias change and never a hundred-file hunt. Styling utilities come second: a utility-first CSS approach in the Tailwind idiom, where components compose atomic classes and the variant library cva turns intent-by-size-by-state matrices into typed, defaulted functions instead of hand-spread class strings.

Behaviour comes third and is usually borrowed: headless primitive libraries such as Radix or React Aria supply focus trapping and restoration, roving tabindex, portal mounting, keyboard contracts, and correct ARIA roles and states, while your system supplies the look — the division that makes accessibility a property of the primitive rather than a per-component achievement. Composition comes fourth: compound components with named slots and polymorphic rendering options let consumers assemble layouts without the system reopening its API per screen. Documentation and governance wrap the layers: a story catalogue exercising every variant against dark mode and forced-colors states, automated accessibility checks per story, pixel-diff visual regression in review, semantic versioning with changelogs, and codemods that carry consumers across breaking changes mechanically.

The economic logic underwrites all of it: a decision encoded once in tokens, variants, or primitives is inherited by every consumer, so the system's cost amortizes while ad-hoc components charge full price per screen and drift apart invisibly until the product looks like five products.`,
    concepts: [
      {
        title: "Tokens name decisions; components never name hex values.",
        body: `Primitive tokens record the raw scale — the blue scale's steps, the spacing multiples — and are plumbing, referenced by almost nothing directly. Semantic tokens record intent: surface is whatever sits behind content, accent is the brand's action colour, danger is the destructive signal. Components and utility mappings consume semantic names only, which buys the two operations products perform constantly: theming, where the alias block flips for dark mode or a seasonal brand and zero components change; and retuning, where tightening the accent every screen uses is a one-line alias review instead of a sed across the repo.

The executed resolver replica in this chapter demonstrates the mechanism at miniature scale: one lookup function keyed by theme returns the light accent value in light mode and the dark surface value in dark mode, with components untouched in both cases. Token pipelines generated from the design tool — Style Dictionary being the canonical generator — keep the three-platform truth in one file, so web, native, and docs cannot drift into three interpretations of the same brand. The review rule that enforces the layer is blunt: a pull request containing a raw hex value inside a component is rejected on sight, because it is a decision smuggled past the system.`,
      },
      {
        title: "Variant APIs encode intent and size as typed choices.",
        body: `A button's real API is not its class string; it is tone, size, and state. The cva idiom declares those axes once — intents such as primary, ghost, and danger; sizes such as small, medium, and large; boolean-ish states like loading — with defaults, and returns a typed function merging base classes with the chosen cells of the matrix. Consumers get autocomplete and exhaustiveness: an unknown tone is a compile error, not a silently unstyled button in production.

The executed resolver replica shows the arithmetic of inheritance: the default call composes base, primary tone, and medium size in that order; the danger-small call swaps exactly the tone and size cells and nothing else, so every screen's danger button is identical by construction. Compound variants handle the cells where axes interact — a danger button that is also small gets a specific treatment — without consumer-side conditionals. The anti-patterns this replaces are the hand-spread template of folklore, where each call site concatenates its own conditional classes and the matrix exists nowhere, and the boolean-prop explosion, where a dozen flags produce invalid combinations the type system happily accepts.

Loading and disabled belong in the variant contract from day one, because retrofitting a busy state onto forty buttons is the tax for omitting them.

\`\`\`widget
{"kind":"designtokens","preset":"tokens"}
\`\`\`

**Try it.** Test how headless primitives (Radix) + semantic CSS tokens give you full keyboard accessibility without fighting opinionated framework overrides.`,
      },
      {
        title: "Headless primitives supply behaviour; your system supplies skin.",
        body: `The hardest parts of interactive components are invisible: trapping focus inside a modal and restoring it on close, roving a single tab stop across a tab list with arrow keys, dismissing a menu on Escape and outside press, announcing expanded state to assistive technology, and mounting popovers through portals so clipping ancestors cannot amputate them. Hand-rolling any one of these correctly is a multi-week project with a long tail of edge cases; the headless libraries — Radix in the React idiom, React Aria for maximal specification fidelity — ship those behaviours tested against the platform contracts, leaving styling entirely to you. The composition is one line of mental model: primitive for behaviour, your variant classes for appearance, your slots for content.

The polymorphic escape hatch, covered in depth in the patterns chapter, lets a primitive render as its child element so a styled button can live inside a link-shaped trigger without nested interactive elements — the accessibility-invalid output that hand-rolled markup produces constantly. The selection between the two major libraries is a fidelity-versus-weight judgement: Aria pursues the deepest platform correctness including collection and virtualization support; Radix pursues a lighter compositional surface most products never outgrow. Either beats the third option, which is a junior's focus trap discovered in production by a keyboard user.`,
      },
      {
        title: "Compound slots compose layouts without reopening the API.",
        body: `Some components are families, not singletons: a card has header, title, body, and footer regions; a dialog has trigger, overlay, content, title, and description; tabs have list, trigger, and panel. Exposing those regions as named sub-components hanging off the parent — the compound idiom — lets consumers assemble the exact structure their screen needs while the parent owns shared state through context, per the patterns chapter. The design-system refinement is restraint: slots are offered where the accessibility and layout contracts are genuinely compositional, and the parent enforces invariants the slots cannot — for a dialog, that a title always exists for the labelled-by association; for tabs, that triggers and panels share identifiers.

Prop-drilling alternatives, where the parent accepts twelve optional region props, collapse under the second consumer with unusual needs, and the compound form absorbs that consumer by composition instead of by API widening. The cost is documentation surface: a compound family needs stories showing legitimate assemblies, not just isolated slots, because the contract consumers depend on is the assembly.`,
      },
      {
        title: "Accessibility is a release gate with automated evidence.",
        body: `The gate has four automated limbs. Static checks: accessibility lint rules catch the mechanical sins — interactive elements without roles, images without alternatives, labels unassociated — at authoring time. Story-level audits: an axe-core pass over every story in the catalogue in continuous integration, zero serious violations tolerated without an explicit, reviewed suppression.

Keyboard contracts: every interactive system component is operable end to end by keyboard — reachable by tab, operable by the platform keys, dismissible by Escape where dismissal is the contract — and this is tested as behaviour, ideally against the headless primitive's own guarantees rather than re-asserted per consumer. Visual and motion contracts: text contrast at or above the WCAG AA ratios, focus indicators visible in every theme including forced-colors mode, and reduced-motion preferences honoured by disabling non-essential animation. The reason for gate discipline rather than guidance is arithmetic: a defect in a shared modal primitive ships to every consumer simultaneously, so the system is the highest-leverage place in the entire product to be correct, and the cheapest place, because the fix is written once.

Teams that treat accessibility as a consumer responsibility discover, at audit time, that they outsourced it to nobody.`,
      },
      {
        title: "Stories are the public contract; visual regression is its enforcement.",
        body: `The story catalogue is where the system's promises become inspectable: every variant, size, and state combination rendered, in light and dark, with controls exposing the knobs consumers actually turn. A story matrix is countable — the executed arithmetic in this chapter's lineage multiplies the axes: three tones by three sizes by loading on and off yields eighteen button cells before themes — and the catalogue's job is to make that count visible rather than to sample two cells and hope. Pixel-diff visual regression then runs the matrix per pull request: intended changes re-baseline the screenshots in review, unintended shifts — a radius change, a weight change, a spacing drift in a shared primitive — arrive as red diffs naming the exact story and theme.

The failure mode this prevents is the silent fleet-wide regression, where a well-meaning token tweak moves every screen at once and nobody notices until a customer screenshots it. Governance closes the loop: breaking changes ship behind deprecations with codemods that rewrite consumer call sites mechanically, releases are versioned and changelogged, and the catalogue updates in the same pull request as the component, so the documentation can never describe last quarter's API.`,
      },
      {
        title: "Governance is versioning, deprecation, and codemods — or drift.",
        body: `A design system is a public library whose consumers are your own teams, and it inherits the obligations: semantic versioning where a removed variant is a major bump, a changelog a consumer can diff, and a deprecation window where the old API still works while warning. Codemods — scripted transforms over consumer codebases — are what make breaking changes affordable: renaming a tone across forty repositories is a flagged mechanical pull request per repo, not forty manual greps with forty opportunities for error. Token changes follow the same discipline: primitive additions are minor, semantic alias removals are major, and the alias layer's stability is itself a promised contract.

The organizational failure mode governance prevents is quiet fork-tation: without versioned truth, each team pins whatever it vendored last year, the system becomes a suggestion, and the product re-fragments into per-team buttons — the exact condition the system was built to cure, re-emerging through neglect. The load-bearing habit is reviewing the system's public surface — tokens, variants, slots — with the same seriousness as a published API, because inside the company it is one.`,
      },
      {
        title: "Composition primitives keep spacing and layout honest.",
        body: `Beneath named components sit the unglamorous layout primitives — stack, inline, cluster, box — that encode the spacing scale as behaviour: a stack applies the gap token between children and nothing else, so vertical rhythm across the product is one decision rather than four hundred margin incantations. Their value is negative space in the design-review sense: they remove whole categories of drift. A screen assembled from stacks and clusters carries the token scale in its skeleton, so a spacing retune propagates through alias changes without a single screen being reopened.

The restraint rule matters as much as the rule: primitives encode layout invariants only, never visual identity, because a layout component that also decides colours becomes the thing teams route around with utility soup. Utility-first styling at the component level plus layout primitives at the skeleton level plus tokens beneath both is the full stack, and each layer's narrowness is what lets the layers compose without interfering.

> **Common traps.** Hand-rolling custom dropdowns, comboboxes, and modal focus traps from scratch when battle-tested headless primitives already handle roving tabindex, screen readers, and portal layering.

**Quick self-check.** What does a headless UI library (like Radix) provide, and what does it intentionally leave to your design tokens?`,
      },
    ],
    worked: [
      {
        title: "Resolve a button variant matrix by hand and count its cells.",
        body: `Setup: the button contract declares a base, three tones, three sizes, and a loading state. The executed resolver composes cells in a fixed order — base, tone, size — and the default call returns the base followed by the primary tone classes and the medium size classes, while the danger-small call returns the identical base with the danger tone and small size substituted. No call site computes this; the variant function does, which is the inheritance mechanism.

Now count the contract's surface: three tones times three sizes times two loading states is eighteen cells, and with two themes the story matrix doubles to thirty-six screenshots per button. That arithmetic is the catalogue's table of contents: eighteen cells is reviewable in one sitting, thirty-six pixel diffs is a pull-request check, and an uncounted matrix is where the loading cell that forgets the width reservation lives — the button that jumps when its label swaps for a spinner. The compound-variant extension handles the interacting cells, such as danger-small needing tighter padding than either axis implies alone, declared in the same object rather than in consumer conditionals.`,
      },
      {
        title: "Flip a theme by changing aliases only.",
        body: `Setup: components reference surface, text, and accent aliases; the theme blocks bind those aliases to primitive values per theme. The executed resolver demonstrates both bindings: light mode resolves accent to its light primitive and dark mode resolves surface to its dark primitive, through the identical lookup the components use in both cases. The component-side diff for adding the dark theme is therefore zero files: the alias block gains a dark binding, the toggle writes the theme attribute on the root element, and preference detection seeds the initial value.

Verify the contract the way the catalogue does: render the story matrix in both themes and diff — every text-on-surface pairing must hold contrast in both, which is where alias discipline pays its second dividend, because the contrast audit runs against alias pairs once instead of against every component's private hex choices. The failure this prevents is the familiar one: a dark mode assembled by hunting raw values through forty components, shipping with the three nobody found still glaring light in the dark UI.`,
      },
      {
        title: "Skin a headless dialog without touching its behaviour.",
        body: `Setup: a destructive-action confirmation needs focus trapping, Escape dismissal, an overlay, scroll locking, and correct labelling. The assembly: the headless dialog root carries open state; the trigger renders as its child so the styled system button is the actual focusable element, avoiding nested interactive markup; the portal mounts overlay and content at the body level, immune to clipping ancestors; the content receives the labelled-by and described-by associations from its title and description parts. Styling touches only class names on those parts — overlay dim, content surface token, entrance animation gated on the reduced-motion preference.

Trace the keyboard contract end to end: trigger receives focus by tab; activation opens and focus moves into the dialog and stays trapped; tab cycles inside; Escape closes and focus returns to the trigger; a screen reader announces the title on open because the association was structural. None of that behaviour was authored in this exercise, which is precisely the point: the team's remaining work is the confirm copy and the danger styling, and the three sprints a hand-rolled trap would have cost are spent elsewhere.`,
      },
      {
        title: "Find the matrix hole visual regression exists to catch.",
        body: `Setup: a pull request widens the medium button's horizontal padding by one spacing step, intending a slightly roomier default. The story catalogue renders the full counted matrix — tones by sizes by loading, per theme — and the pixel diff flags every medium cell across tones and themes: the intended change, visibly enumerated. The same diff run also surfaces the unintended passenger: the loading cell of the medium button, whose spinner previously reserved the label's width, now shifts its neighbours because padding changed the arithmetic the reservation assumed.

Without the matrix, that passenger ships and every loading button in the product jiggles on busy states — noticed by users, filed as a mystery, bisected over days because nobody connected a padding tweak to a layout shift three components away. With the matrix, the review conversation is two screenshots and a one-line fix to the reservation cell. The method generalizes beyond buttons: any shared primitive's catalogue is a regression net sized by its own variant arithmetic, and the net is only as honest as the matrix is complete.`,
      },
      {
        title: "Carry a breaking rename across consumers with a codemod plan.",
        body: `Setup: the primary tone's name misleads — it means brand action, not importance — so the system renames it to brand in the next major release. The governance sequence, step by step. The variant axis gains brand alongside primary, marked deprecated, with the changelog entry and the migration note naming the codemod.

The codemod is a mechanical transform: it rewrites the tone prop value in consumer files, and its safety case is proven on a fixture set before it touches a real repository — including the adversarial cases, a tone value computed from a variable, which the codemod must refuse rather than guess at. Consumers run it per repository as its own pull request, revertible independently. A release later, after the deprecation window, primary leaves the axis and the major version bumps.

The executed variant resolver models the interim state safely: unknown or legacy tone values fall back deliberately rather than rendering unstyled, so a consumer that has not yet run the codemod degrades to the primary appearance instead of to naked text. That fallback is a governance decision, not an accident: during migrations, wrong-but-recognizable beats absent.`,
      },
      {
        title: "Audit a story gate for the defects automation cannot yet see.",
        body: `Setup: the catalogue passes its automated limbs — lint clean, axe zero, screenshots baselined. The manual audit then walks the four contracts automation samples poorly. Keyboard: tab through the tab list story and confirm one tab stop, arrow-key roving, activation on the platform keys, and a focus ring visible in both themes; tab through the dialog story and confirm the trap and the Escape return.

Motion: enable the reduced-motion emulation and confirm entrances collapse to fades or instant states. Forced colours: enable the mode and confirm borders and focus outlines survive palette forcing, using system colours rather than disappearing. Zoom: render at double size and confirm no clipped affordance, because users at 200 percent are a release-gate population, not an edge case.

Each check is a one-line catalogue entry with a pass condition, and together they are the difference between a system that passes an automated audit and one that survives contact with its users. The finding pattern from real audits is consistent: the automated limbs catch structure, the manual limbs catch behaviour, and shipping with only the first limb is how a focus ring that vanishes in dark mode reaches production.`,
      },
    ],
    exam: [
      {
        question: "Practice: A rebrand changes the brand blue. With token layers in place, what is the diff surface, and what would it have been without them?",
        answer: `One primitive value changes, every semantic alias referencing it follows, and components diff at zero files — plus regenerated snapshots for review. Without the layers, the diff is a hunt for raw hex values across components, themes, and platforms, with the near-certainty of missing the ones in the quarterly slide deck and the native app. The executed resolver showed the mechanism: components call the lookup, the lookup returns theme-bound primitives, and the rebrand edits the binding table only.`,
      },
      {
        question: "Practice: A consumer hand-builds button classes at each call site and one button renders unstyled in production. Which two system properties failed?",
        answer: `Exhaustiveness and typing: the folklore concatenation admits values no contract recognizes — a mistyped tone silently composes nothing — and nothing at the call site knows the full matrix. The variant-function contract makes unknown cells compile errors and gives autocomplete over the legal surface. The executed resolver's fallback covers migration windows deliberately; in steady state, an unknown cell should be unrepresentable, not defaulted.`,
      },
      {
        question: "Practice: A hand-rolled modal traps focus correctly in the author's browser and fails under Safari. What does the headless-primitive strategy change about this bug class?",
        answer: `It relocates the bug class from your product to a tested library surface: focus trapping, restoration, inertness during modality, and Escape contracts are the primitive's tested guarantees across engines, leaving your team the styling and content. Hand-rolled traps accumulate per-engine edge cases — focus-visible quirks, scrolling locks, iframe boundaries — each discovered by a user. The primitive does not make bugs impossible; it makes them somebody else's already-fixed problem.`,
      },
      {
        question: "Practice: The padding on medium buttons changes and loading buttons jump in production. Which catalogue property would have caught it pre-merge?",
        answer: `Completeness of the counted matrix: tones by sizes by loading state, per theme, pixel-diffed per pull request. The loading cell is the one whose width reservation interacts with padding, and it is precisely the cell ad-hoc sampling omits. The diff would have flagged every medium cell including the loading passenger, turning a multi-day production bisection into a two-screenshot review conversation.`,
      },
      {
        question: "Practice: Renaming a variant across forty consumer repositories is scheduled. Lay out the governance sequence that makes it boring.",
        answer: `Add the new name beside the old, mark the old deprecated with a changelog entry, ship a codemod that rewrites call sites mechanically while refusing computed values it cannot prove, and let each consumer adopt on its own pull request with a graceful fallback in the resolver during the window. Remove the old name in a later major bump after the window closes. Boring is the goal: semver, deprecation window, codemod, removal — announced in that order.`,
      },
      {
        question: "Practice: Automated accessibility checks are green, yet a keyboard user reports an invisible focus ring in dark mode. Which gate limb failed to exist?",
        answer: `The manual behavioural limb: lint and axe verify structure — roles, names, associations, static contrast — but focus visibility per theme, keyboard contracts end to end, forced-colors survival, reduced-motion behaviour, and zoom behaviour are sampled manually or with dedicated emulation passes. The audit checklist in the worked example exists because each of those five has shipped to production behind a green automated dashboard at least once in the industry's collective history.`,
      },
    ],
    cheat: [
      "Primitives hold raw scales; semantics hold decisions; components hold neither hex.",
      "Components reference semantic aliases only — themes flip the alias block.",
      "Variant functions typed intent by size by state; unknown cells are compile errors.",
      "Loading and disabled live in the variant contract from day one.",
      "Headless primitives own focus, keyboard, portal and ARIA behaviour; you own skin.",
      "Polymorphic rendering avoids nested interactive elements from triggers.",
      "Compound slots assemble families; parents enforce title and identifier invariants.",
      "Layout primitives encode the spacing scale as behaviour, nothing visual.",
      "Stories count the matrix: tones times sizes times states times themes.",
      "Visual regression diffs the matrix; intended changes re-baseline in review.",
      "A11y gate: lint, axe per story, keyboard contracts, contrast, motion, forced colours.",
      "Governance: semver, deprecation windows, changelogs, codemods for renames.",
    ],
    recap: `A design system is manufactured trust: tokens move colour decisions into named aliases, variant functions make the legal component surface a typed contract, headless primitives supply the invisible behaviour correctly once, and the catalogue with its counted matrix plus visual regression proves every promise per change. Governance — versioning, deprecation, codemods — is what keeps the trust compounding instead of rotting into per-team forks. The alternative is not freedom; it is paying full price for every button and still drifting apart.`,
    code: {
      title: "A variant-typed button core",
      language: "tsx",
      code: `import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const button = cva('inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none disabled:opacity-50', {
  variants: {
    tone: {
      primary: 'bg-accent text-on-accent hover:bg-accent-strong',
      ghost: 'hover:bg-surface-hover text-text',
      danger: 'bg-danger text-on-danger hover:bg-danger-strong',
    },
    size: {
      sm: 'h-8 px-3 text-sm',
      md: 'h-10 px-4',
      lg: 'h-11 px-5 text-lg',
    },
  },
  defaultVariants: { tone: 'primary', size: 'md' },
});

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button> & { children: ReactNode };

export function Button({ tone, size, className, children, ...rest }: ButtonProps) {
  return <button className={button({ tone, size }) + (className ? ' ' + className : '')} {...rest}>{children}</button>;
}`,
      explanation: `One variant map encodes tone and size with defaults; VariantProps derives the typed consumer API from the same object, so the prop surface cannot drift from the implementation. Class composition uses concatenation, matching the lesson sample style. The executed resolver replica in the prose composes the same cells in the same order.`,
    },
    diagram: {
      title: "Token and variant flow",
      caption: "Design-tool primitives feed semantic aliases; components consume aliases through typed variant functions; themes rebind the aliases only.",
      mermaid: `flowchart LR
  T[Design tool primitives] --> A[Semantic aliases]
  A --> V[Variant functions]
  V --> C[Components]
  Th[Theme] --> A`,
    },
  },
  "web-dev-react-ecosystem-advanced-react-patterns": {
    intro: `Picture a professional kitchen's tool wall. The chef's knife does ninety percent of the work and should stay in the hand; beside it hang the attachments that earn their hooks — the mandoline for uniform slices, the blowtorch for one specific finish, the bench scraper for a job hands do badly. Reaching for the blowtorch to chop an onion is how fingers get lost.

Advanced React patterns are hung on the same wall: compound components for families that assemble, headless hooks for behaviour without skin, polymorphic rendering for the link that must wear a button's face, control objects for inputs of every lineage, portals for overlays trapped by their ancestors, and two legacy tools — render props and higher-order components — that mostly belong in the museum now that hooks exist. Trace one job: a tab strip whose trigger must be a styled button today and an anchor tomorrow, whose selected state lives in the parent, and whose panels stream behind Suspense. Each pattern on the wall claims that job with a different price.

This chapter prices them honestly, with typed examples, the executed miniature that proves each mechanism, and the folder rules for when to reach past the knife. Version note, flagged throughout: React 19 changed how function components receive refs and how context is provided, and both spellings appear in this chapter marked as such, because sampling nineteen-era code into an eighteen-era codebase is a silent break.`,
    prereq: `Recall React Fundamentals for composition through children, props flowing down, events flowing up, keys as identity, and hooks owning state and effects. Recall React Architecture for custom hooks as the behaviour unit and presentational components staying pure while containers own subscriptions and data calls. The single idea is that advanced patterns arrange the same composition substrate differently. If children composition or hook extraction is shaky, revisit React Fundamentals first, then the corresponding sections of React Architecture.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Context | Share implicit state across compound siblings | \`<Tabs><Tabs.List/><Tabs.Panel/></Tabs>\` |
| Portals | Render modals/tooltips at \`document.body\` | React events still bubble through React tree! |
| Generics | Type polymorphic components cleanly in TS | Preserve element prop autocomplete |`,
    foundations: `Composition is the substrate: components are functions returning trees, children and slot props assemble them, and every advanced pattern is a named arrangement of that substrate with a price. Compound components put shared state in a parent and expose named slot children that read it through context, buying free assembly at the cost of a context ceremony and an invariant the parent must enforce. Headless design extracts behaviour into a hook plus unstyled primitives in the Radix idiom, buying accessibility correctness and skin freedom at the cost of a wider API surface to document.

Polymorphic components accept an as prop — or, in the loader idiom, render as their single child — buying semantic flexibility, such as a button-styled anchor, at the cost of generically typed props that must filter invalid attributes per element. Control objects bundle value and onChange into one typed pair so every input-shaped component speaks the same protocol, and the controlled-versus-uncontrolled distinction inside that bundle is the component author's to state and honour. Portals mount a subtree into a DOM node outside its ancestors while remaining in the React tree, buying escape from clipping and stacking traps.

Render props and higher-order components are the previous generation's logic-sharing mechanisms; hooks absorbed their stateful jobs, reserving render-prop inversion for structural slots like virtualized rows, and HOC wrapping survives mainly as legacy to recognize during migrations. Context is the plumbing under compounds and dependency injection alike, and its economics are unforgiving: a fresh value identity per render re-renders every consumer, so values are memoized, split by change frequency, and scoped to the subtree that needs them. React 19 refinements enter here with flags: function components receive ref as an ordinary prop, and a context object itself may be rendered as its provider, while the older forward-ref wrappers and Provider components remain supported for compatibility.`,
    concepts: [
      {
        title: "Compound components: a parent that holds state, children that assemble.",
        body: `The pattern in one picture: the parent owns the selected value and its setter, publishes both through a context created for this family alone, and renders its children inside a provider wrapped in the family's container semantics — a tab list role for tabs, a group for menus. Each slot child consumes the context, computes its own presentation from the shared state — aria-selected by comparing its value against the parent's — and wires its events back to the parent's setter. The consumer's markup reads like the thing it describes, a Tabs element containing Tab slots, with no state plumbing at the call site.

The costs are specific: the context ceremony is boilerplate per family; the children must live under the parent or the context read fails, which the library turns into a loud misuse error by asserting a non-null context; and the parent must enforce family invariants — exactly one panel per trigger, a title present for the accessible name — because slots composed freely can also compose invalidly. Typing is the modern refinement: the context value gets an explicit interface, slot props are declared per slot, and the whole assembly is checked by the compiler. The executed miniature in the worked examples drives the same state transitions — selecting a tab moves the value, only the matching slot reports selected — proving the economics before the ceremony is paid in production.`,
      },
      {
        title: "Headless hooks return behaviour; markup stays the consumer's.",
        body: `Headless design splits a component family into a hook-shaped behaviour core and deliberately absent styling: the hook owns state, keyboard contracts, focus management, and ARIA wiring, returns prop bundles and state flags, and the consumer spreads those bundles onto whatever elements match their design. The Radix primitives are this pattern productized at scale — behaviour from the library, skin from your design system, as the previous chapter established. Authoring your own headless hook follows the same contract: name the returned bundles after the elements they dress, keep every handler labelled by the event it serves, and resist rendering anything.

The dividend is reuse across skins — the same dropdown behaviour powers a toolbar menu and a table row action with zero logic duplication — and the cost is a wider, flatter API that consumers must assemble correctly, which is why documentation shows complete assemblies rather than isolated bundles. The boundary with compound components is a judgement call: compounds optimize the assembly experience for one known shape; headless optimizes behaviour reuse across unknown shapes. Most systems ship both layers — headless primitives below, compounds built on them above — which is exactly the architecture of the libraries professionals reach for.

\`\`\`widget
{"kind":"reactrender","preset":"reconcile"}
\`\`\`

**Try it.** Inspect how inversion-of-control patterns (compound components, slots, portals) keep component trees composable and avoid unnecessary re-renders.`,
      },
      {
        title: "Polymorphic and asChild rendering: one skin, several semantic elements.",
        body: `A polymorphic component accepts an as prop naming the element to render — button by default, anchor when the control navigates, heading when it labels — and forwards the component's styling and behaviour contracts onto that element. The typing is the hard part: anchor props and button props are different shapes, so honest polymorphic APIs use a generic component whose prop type derives from the chosen element, with the fonts of difficulty arriving at the call sites that switch elements conditionally. The executed resolver miniature shows the runtime half: resolve the requested tag or fall back to the default, merge the child's classes with the component's own by concatenation, and chain handlers so both the component's and the child's click logic run.

Radix's asChild idiom inverts the prop: instead of naming an element, the component renders its single child and merges its own props onto it, which sidesteps the generic-typing swamp for the common case — a trigger that should look like the design system's button but be an anchor — at the cost of requiring exactly one element child. The non-negotiables are semantic: never nest interactive elements, carry the routed element's attributes such as href or type correctly, and strip attributes invalid on the chosen element rather than forwarding the whole prop object blindly. Accessibility reviewers treat polymorphism as a headline feature, because a button that navigates is a link wearing a costume, and costumes announced wrongly are usability bugs.`,
      },
      {
        title: "Control objects unify inputs; controlled means the parent owns truth.",
        body: `Every input-shaped component, from a text field to a date picker, can speak one protocol: a value, an onChange, optionally a default value for the uncontrolled mode. Bundling value and handler into a single control object lets form libraries and wrappers pass one typed thing down instead of a fan of props, and lets a Switch and a TextField be driven by identically shaped code at the form level. The semantics inside the bundle are the contract that must be documented: if value is present, the component is controlled — it displays exactly what the parent holds and merely requests changes through onChange, never mutating its own display; if value is absent, defaultValue seeds internal state and the component owns the display thereafter.

The executed resolver miniature proves the display rule both ways: a present controlled value wins over internal state, and an undefined controlled value falls through to internal. Switching modes mid-life — from uncontrolled to controlled when a parent's value arrives late — is the classic corruption, because the component must suddenly surrender ownership it has been exercising; libraries warn in development, and honest APIs either forbid the switch or document the one-way door explicitly. Refining further, read-only and disabled states ride along in the same bundle, and the form library's field registration is this pattern industrialized, which is why RHF from the forms chapter feels familiar here.`,
      },
      {
        title: "Render props survived where inversion is structural, not behavioural.",
        body: `The render-prop pattern hands a component a function as its child or render prop, which the component calls with its internal state so the caller decides the markup. In the decade when hooks did not exist, this was the way to share behaviour — mouse position, data fetching, form state — and the nesting it produced, callback layered inside callback, was the era's signature silhouette. Hooks absorbed the behavioural job completely: a useMouse hook returns the same values without a wrapper component in the tree, composes by ordinary calls, and tests in isolation.

What remains legitimately render-prop-shaped is structural inversion, where the framework genuinely cannot know the per-item markup: a virtualized list calls its row renderer per visible row with the row's index and measured style, a table engine calls its cell renderer per cell, an error boundary accepts a fallback renderer. The distinguishing question is whether the callback receives behaviour-state the caller merely displays — hooks territory now — or whether the callback is the mechanism by which the framework requests caller-owned markup at framework-chosen moments — inversion territory, still render props. Modern APIs often disguise the pattern as a component prop or a plain function argument, which changes nothing about the analysis.

Reaching for a wrapper component to share state in new code is the tell that the hooks chapter should be re-read.`,
      },
      {
        title: "Higher-order components are legacy grammar; read them, do not write them.",
        body: `A higher-order component is a function taking a component and returning a component with injected props — the withAuth wrapper that checks the session and redirects, the withTheme injector of an earlier era. As a sharing mechanism it worked, and its failure modes are now textbook: the wrapper inserts an anonymous layer into the tree, props arrive from a source invisible at the call site, name collisions between injected and own props resolve by accident, and stacking three wrappers produces a debugging trail through files nobody remembers writing. Hooks replaced each job with a call in the component body: the auth hook returns the session and the component decides its redirect inline, visible in one reading.

Composition still has legitimate wrapper uses — a React.memo boundary, a lazy-loading boundary, a Suspense boundary — but those are framework utilities applied at the tree level, not prop-injection factories authored per feature. The migration literacy matters more than the authorship: production codebases carry HOCs by the hundred, and the working skill is recognizing the injected-prop source through the wrapper chain, then flattening one wrapper at a time into a hook as features are touched. Reviews should treat new HOCs the way they treat new class components — permitted where a specific invariant demands it, questioned by default.`,
      },
      {
        title: "Portals escape ancestors while staying in the tree.",
        body: `A portal mounts a subtree into a DOM node outside its logical ancestors — conventionally a container appended to the document body — while the subtree remains, for React's purposes, exactly where it was written: context flows through it, events bubble through it by React's synthetic path, unmounting follows the logical parent, and server rendering hydrates it consistently. The problems it solves are physical, not logical: an overflow-hidden card amputating a dropdown, a transformed ancestor creating a containing block that breaks fixed positioning, a stacking context trapping a modal beneath a sticky header no matter the z-index. The toasts, menus, and dialogs of the previous chapters are portal citizens by default in their headless libraries, which is the right resting place for the mechanism.

Hand-authored portals earn their keep in overlay roots: one designated top-level container, one layering order owned by the system, and every overlay — toast, menu, coach mark — mounted through it so z-index wars end by constitution rather than by escalation. The cautions are hydration-shaped: portal targets must exist identically on server and first client render or the mismatch warns, and content inside portals still needs its logical context ancestors, which portals preserve and naive DOM moves would sever.`,
      },
      {
        title: "Context economics: memoized values, split by change frequency, scoped tight.",
        body: `Context is a re-render broadcast channel: when a provider's value changes identity, every consumer re-renders, whether or not the slice it reads changed. The executed identity miniature prices the discipline: a provider rendering ten times with a stable value identity notifies consumers once, while a fresh object literal per render — the inline value everyone writes by reflex — notifies on every pass, a ten-to-one ratio in the miniature and a flame graph full of innocent bystanders in production. The craft rules follow directly.

Memoize the value object so identity changes only when its contents genuinely change. Split contexts by change frequency — the session that changes on login, the theme that changes on toggle, the cart that changes per click are three providers, not one uber-provider whose every twitch re-renders the tree. Scope providers to the subtree that consumes them; a provider at the root broadcasts to the world.

The React Compiler, per the fundamentals chapter, automates parts of this analysis where it can prove stability, and React 19 permits rendering the context object itself as the provider, a spelling convenience rather than an economic change. The diagnostic ritual when a tree re-renders mysteriously: find the provider above the flame graph's hottest consumers and inspect its value identity first, because that single line explains more production jank than any other in this chapter.

> **Common traps.** Creating a monolithic \`<Modal title subtitle footerLeft footerRight showClose onClosePrimary ... />\` with 30 props instead of compound sub-components (\`Modal.Header\`, \`Modal.Body\`, \`Modal.Footer\`).

**Quick self-check.** If a \`<Modal>\` renders via \`createPortal\` into \`document.body\`, do React \`onClick\` events still bubble up to its React parent component?`,
      },
    ],
    worked: [
      {
        title: "Drive a compound Tabs miniature through its state transitions.",
        body: `Setup: the family context carries the selected value and the change callback. The parent initializes the selection to overview. The executed miniature applies the transitions a consumer would cause: selecting pricing moves the value, the pricing slot now reports itself selected and overview does not, and selecting back restores the first report.

That printed trace — value, selected flags per slot — is the entire compound contract executed: state owned once at the parent, slots deriving presentation purely from context, events flowing slot-to-parent through the callback. The production version adds the tablist semantics, keyboard roving from the headless layer, and identifiers linking triggers to panels, but adds no new state transitions, because the pattern's whole content is this loop. The misuse case is equally mechanical: render a slot outside the parent and the context read returns the family's null sentinel, which the slot converts into a thrown error naming the required parent — a loud failure at authoring time instead of a silently dead tab in production.

Typing the context interface in the production version makes the misuse a compile error where the components are statically related, reserving the runtime assertion for dynamically assembled trees.`,
      },
      {
        title: "Resolve a polymorphic trigger and merge its props onto the child.",
        body: `Setup: a menu trigger must render as the design-system button by default, but as an anchor when it appears inside a navigation list. The executed resolver miniature answers the runtime questions: resolving an absent as yields the button tag, resolving the anchor choice yields the anchor tag, and merging the child's class with the component's own by concatenation preserves both styles in one class list. The production concerns extend the miniature in three named directions.

Handler chaining: if both the component and the child define click handlers, both run — component first for bookkeeping, child second for its own logic — because silently dropping either is a lost-event bug. Attribute discipline: the anchor child receives href and the button receives type, and the forwarding layer strips attributes invalid on the chosen element instead of spraying the whole prop object. Ref forwarding: the chosen element must receive the ref the consumer attached, which under React 19 is an ordinary prop for function components and under earlier majors a forward-ref wrapper — version flag, verified against the installed major before shipping.

The semantic audit closes the example: the anchor-borne trigger must not contain button markup inside it, because nested interactive elements are invalid HTML and a screen-reader riddle.`,
      },
      {
        title: "Honour the controlled-uncontrolled contract in one resolver.",
        body: `Setup: a switch component accepts an optional value, an optional default, and an onChange callback, holding internal state for the uncontrolled mode. The executed miniature resolves display truth both ways from identical inputs. Controlled run: the parent passes its value, the resolver returns the parent's value with source controlled, and the internal state is ignored even though it holds a different value — the parent is truth, and the component's click merely requests a change through onChange, which the parent may refuse, delay, or transform.

Uncontrolled run: the parent passes nothing, the resolver falls through to internal state, seeded by the default at mount and mutated by clicks directly. The corruption case the miniature makes easy to see: the same component instance receiving a value prop midway through life. Its display truth flips source, its internal state becomes a zombie, and the switch appears to ignore the user's next click while the parent decides.

Honest libraries warn on the mode switch in development and document the door as one-way; honest consumers initialize controlled components with a definite value from the first render, using an empty-but-defined value rather than an undefined one during loading.`,
      },
      {
        title: "Count context notifications with stable versus fresh value identity.",
        body: `Setup: a provider subtree renders ten times; below it sit consumers of a two-field value. The executed miniature counts notifications under both disciplines with identical contents. Stable identity — the value object memoized so its reference survives renders whose contents did not change — notifies consumers once across the ten renders.

Fresh identity — a new object literal built during each provider render, the reflex spelling — notifies ten times, re-rendering every consumer on every pass although nothing they read has changed. The ratio is the entire argument, and the production translation is a profiler exercise: open the flame graph on a mysteriously busy tree, find the provider ancestor above the hottest consumers, and check whether its value is an inline literal. The repairs compose: memoize the value, split fast-changing fields into their own context so slow consumers subscribe elsewhere, and scope the provider below the majority of the tree.

The compiler note from the concepts applies with its flag: automatic memoization preserves correctness here where analyzable, but an inline literal handed to a third-party provider is exactly the opaque boundary where manual discipline remains the guarantee.`,
      },
      {
        title: "Mount a toast through a portal and trace what survives the move.",
        body: `Setup: a toast is authored deep inside a card component styled with overflow hidden and a transform — the two ancestor traits that amputate and re-anchor fixed-position overlays. The portal version mounts the toast subtree into the body-level overlay root instead. Trace the preserved properties, each load-bearing: theme context still reaches the toast, because portals remain in the React tree; the click handler on the toast's action button still bubbles to the card's analytics handler through React's event path, because the logical ancestry is unchanged; unmounting the card still removes the toast, because lifecycle follows the logical parent; and server rendering produces the same tree shape for hydration, provided the overlay root exists on both sides.

What changes is only physics: the toast is no longer clipped by the card's overflow, no longer positioned relative to the transformed ancestor, and stacks by the overlay root's ordering rather than by escalation. The system-level version of this worked example is one designated overlay root and one z-order constitution for the whole product, which ends the recurring meeting where two modals fight over whose index is larger.`,
      },
      {
        title: "Retire one HOC into a hook without changing behaviour.",
        body: `Setup: a withAuth wrapper guards a settings page — it reads the session hook inside the wrapper, shows a spinner while loading, redirects the anonymous, and renders the wrapped component otherwise. The migration replaces the wrapper with a hook the page calls itself: the guard hook returns the session status, and the page's first lines branch — loading shows the spinner, anonymous triggers the redirect effect, authenticated falls through to the settings markup. Behaviour parity is checkable line by line: spinner during loading, redirect when anonymous with the return path preserved, content when authenticated, and no new render of the page subtree underneath, which is the wrapper's hidden cost removed — the wrapped component no longer mounts and immediately unmounts behind the guard.

The DevTools tree gains honesty: the page boundary is visible, the guard is a named call in its body, and the next reader owes no pilgrimage through wrapper files. The generalizable migration rule for the hundred wrappers a legacy codebase carries: one at a time, as features are touched, each flattened into a hook call in the component that needed it, with the wrapper deleted when its last consumer migrates.`,
      },
    ],
    exam: [
      {
        question: "Practice: A Tabs slot is rendered outside its parent and appears dead rather than erroring. What two-layer defence makes the misuse loud?",
        answer: `Statically, the typed context and slot props make statically related misuse a compile error. Dynamically, the slot asserts its context is non-null and throws an error naming the required parent, converting a silent dead control into an authoring-time failure. The executed miniature showed the healthy half of the contract — parent-owned value, slot-derived selected flags — and the assertion is that contract's enforcement edge for assembled-at-runtime trees.`,
      },
      {
        question: "Practice: A polymorphic button renders as an anchor but the click handler vanishes and href lands on a button in the default case. Name the three forwarding duties.",
        answer: `Resolve the target element deliberately with the button as the documented default. Chain handlers so both the component's and the child's click logic run rather than one overwriting the other — the executed merge miniature concatenated classes the same way care is taken with handlers. Filter attributes per element so href reaches only anchors and type reaches only buttons, and forward the ref through the mechanism your React major supports: an ordinary prop from version nineteen, a ref wrapper before it.`,
      },
      {
        question: "Practice: A switch controlled by its parent shows its internal state instead. Inspect the resolver logic that produces this, and name the mode-switch hazard.",
        answer: `Display truth resolves to the controlled value whenever one is defined, falling through to internal state only when it is undefined — the executed miniature returned the parent value with source controlled even against a conflicting internal value. Inverting that precedence, or initializing the parent's value as undefined during loading, makes the component uncontrolled-then-controlled mid-life, flipping its truth source under the user. The hazard's cure is a definite value from the first render and a documented one-way door.`,
      },
      {
        question: "Practice: Consumers under a theme provider re-render on every keystroke elsewhere in the page. Diagnose by identity and prescribe two repairs.",
        answer: `The provider's inline value literal mints a fresh identity per provider render, and context compares by identity, so every consumer re-renders although nothing they read changed — the miniature counted ten notifications against one for stable identity. Repairs: memoize the value so identity tracks content, and split the provider by change frequency so fast-changing fields broadcast separately from slow ones. Scoping the provider lower in the tree is the third lever when the subtree allows it.`,
      },
      {
        question: "Practice: A dropdown inside a transformed, overflow-hidden card is clipped and mispositioned despite a huge z-index. Which mechanism fixes the physics, and what does it preserve?",
        answer: `A portal: the dropdown mounts into a body-level overlay root physically outside the clipping ancestor and its containing block, so neither overflow nor transform applies and stacking follows the overlay root's order. Logically the subtree stays exactly where it was authored — context, React event bubbling, unmount lifecycle, and hydration shape all follow the React tree, not the DOM move. Z-index escalation cannot fix a containing block; only relocation can.`,
      },
      {
        question: "Practice: A new feature proposes a withPermissions higher-order component to share logic across six pages. Refuse or accept, with the replacement sketched.",
        answer: `Refuse as written. The wrapper hides its prop source, inserts an anonymous tree layer, and stacks unpredictably with the next wrapper. The replacement is a hook the six pages call in their bodies — returning the permission set and a checker — with each page branching visibly on the result, testable in isolation via render-hook tooling. Accepted exceptions are framework boundaries like memo and Suspense wrappers, which inject no props and hide nothing.`,
      },
    ],
    cheat: [
      "Compound: parent owns state via context; slots derive presentation and fire callbacks.",
      "Slots outside the parent must fail loudly — typed statically, asserted at runtime.",
      "Headless: hooks return prop bundles and flags; consumers own all markup.",
      "Polymorphic as-prop or asChild: semantic element, filtered attrs, chained handlers.",
      "Never nest interactive elements; a navigating control is a link, labelled as one.",
      "Control bundle holds value, default, onChange; defined value means parent-owned.",
      "Mode switches corrupt truth sources — definite value from first render, one-way door.",
      "Render props survive for structural inversion slots: virtual rows, cells, fallbacks.",
      "Behaviour sharing is hooks now; wrapper components for state are the tell.",
      "Portals relocate physics, preserve tree: context, events, lifecycle, hydration.",
      "Context value identity is the broadcast switch: memoize, split, scope tight.",
      "React 19 spellings — ref as prop, context as provider — are version-flagged.",
    ],
    recap: `Advanced patterns are priced arrangements of one substrate: compounds buy assembly with a context ceremony, headless hooks buy behaviour reuse with a wider surface, polymorphism buys semantic flexibility with forwarding discipline, control objects unify inputs behind an ownership contract, and portals buy physical escape while keeping logical home. Render props and HOCs were the previous generation's answers to a question hooks now settle. The professional skill is not collecting patterns but pricing them against the job — and reaching for the knife first.`,
    code: {
      title: "Typed compound tabs with slot children",
      language: "tsx",
      code: `import { createContext, useContext, type ReactNode } from 'react';

type TabsApi = { value: string; onChange: (next: string) => void };
const TabsContext = createContext<TabsApi | null>(null);

function Tabs({ value, onChange, children }: TabsApi & { children: ReactNode }) {
  return <TabsContext.Provider value={{ value, onChange }}><div role='tablist'>{children}</div></TabsContext.Provider>;
}

function Tab({ tabValue, children }: { tabValue: string; children: ReactNode }) {
  const api = useContext(TabsContext);
  if (!api) throw new Error('Tab must be rendered inside Tabs');
  const selected = api.value === tabValue;
  return <button role='tab' aria-selected={selected} onClick={() => api.onChange(tabValue)}>{children}</button>;
}

Tabs.Tab = Tab;
export { Tabs };`,
      explanation: `The parent owns the selection and publishes it through a family-scoped context; each slot derives its selected flag from that context and reports clicks back through onChange. A slot outside the parent throws immediately instead of rendering dead. The executed miniature in the prose drove the identical transitions and printed the selected flags.`,
    },
    diagram: {
      title: "Pattern selection by job shape",
      caption: "Assembly jobs want compounds, behaviour jobs want headless hooks, semantic-flexibility jobs want polymorphism, trapped overlays want portals.",
      mermaid: `flowchart TD
  J[Job shape] -->|Assemble a family| C[Compound slots + context]
  J -->|Reuse behaviour, own skin| H[Headless hook bundles]
  J -->|Change semantic element| P[Polymorphic / asChild]
  J -->|Escape ancestors| O[Portal root]`,
    },
  },
  "web-dev-react-ecosystem-react-performance-optimization": {
    intro: `Picture a restaurant pass at full tilt. Every order ticket that arrives expects one plate; the kitchen's real cost is not cooking, it is the hundred quiet tickets — refires, garnish swaps, a manager re-reading tickets that did not change — that steal the line's attention. A React screen at sixty frames per second is judged the same way: not by whether the big render works, but by how many components re-rendered for a hover, a keystroke, a clock tick that touched almost nothing.

Trace the incident this chapter opens with: a list of three hundred rows, one parent hover state, and every row re-rendering on every pointer move because the handler and style references are reborn per render. The fix is not a faster computer; it is stable identities at the boundary, measured first and applied exactly where the profiler names guilt. This chapter quantifies that discipline: render counts you can reproduce, bundler arithmetic you can audit, windowing math that caps mounted rows at a few dozen regardless of list size, and the measurement rituals — profiler flame graphs, render-reason logging in development, bundle reports — that separate evidence from folklore.

It also reckons honestly with the React Compiler, which automates the identity stabilization this chapter teaches manually, and with what the compiler does not change: code that almost never crosses the network still has to be downloaded, parsed, and executed, and no memoization rescues a bundle that shipped the admin console to the landing page.`,
    prereq: `Recall React Fundamentals for render as a pure function, snapshot batching, keys, and memoization by reference, and recall React Architecture for server shells that ship no JavaScript for their subtree and for state placed at its lowest owner. The single idea here is reference-driven re-rendering: a new object, array, or function prop looks changed even when its contents match. If memoization evidence is unclear, revisit React Fundamentals first, and measure with the profiler habit this lesson teaches.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Measure first | Profile with React DevTools Profiler | Never optimize without a flamegraph |
| Reference identity | \`{} !== {}\` on every render | Memoization fails if props change ref |
| Virtualization | Render only visible rows of a 10,000-row list | TanStack Virtual |`,
    foundations: `Render cost decomposes into three multiplicative terms: how many components re-render, what each one's render function costs, and the commit work of editing the DOM and painting the result. The first term dominates in practice and is governed by identity: React re-renders a subtree when its props change by reference comparison, so a fresh object, array, or arrow function minted during a parent render is, to the comparison, a different prop every time — the single mechanism behind most avoidable re-render storms. The toolkit for the first term is stabilization: a memo wrapper that lets a component skip when its props are reference-equal, memoized values that hold a derived result until its inputs change by reference, and memoized callbacks that keep one identity across renders — each purchased at a comparison cost that only pays when the skipped work exceeds it, which is why the profiler, not intuition, assigns them.

The automatic era arrived with the React Compiler: a build-time analysis that infers memoizable components and hooks and applies the equivalent optimization, preserves manual memo calls it finds rather than deleting them, and offers directive opt-ins and opt-outs for the cases its inference cannot settle — guidance and availability varying by React nineteen-era tooling version, flagged wherever this chapter leans on it. The second term, per-component cost, is attacked by simplifying render bodies and deriving expensive aggregates rarely enough to memoize. The third term, commit and application cost, is attacked structurally: windowing mounts only the visible slice of a long list, with spacer geometry keeping the scrollbar honest; code splitting defers non-critical chunks behind lazy boundaries so they download on first need rather than on first paint; and server components remove whole subtrees from the client bundle entirely, the largest deletion available.

Measurement is the discipline binding all of it: the DevTools profiler ranks components by render duration and records why each rendered, development-mode render logging names the changed prop, bundle analyzers price every chunk before users pay for it, and field metrics — largest contentful paint, interaction latency, layout shift — grade the result on real devices rather than the author's flagship laptop.`,
    concepts: [
      {
        title: "The profiler names the guilty component; memoize nothing on suspicion.",
        body: `The ritual is four steps: reproduce the sluggish interaction, record the profiler through it, sort by render duration, and read the why — which prop or state change each hot component blames. Development render-reason tooling complements the graph by logging the specific prop whose reference changed, turning identity crimes into console evidence. The output is a short, ranked defendant list: usually a leaf list row, a chart cell, a formatting-heavy card — and almost never the whole tree the author feared.

Memoizing everything by reflex inverts the economics: each memo adds comparison cost and dependency bookkeeping to components whose renders cost microseconds, doubles review surface, and — worst — teaches the team that performance is a sprinkling ritual rather than a measurement practice, so real hot spots hide in the noise. The executed simulations in this chapter show the prescribed order of operations: count renders first, stabilize the boundary above the named hot component, recount, and only then celebrate. A corollary for honesty: profiling runs in development builds, whose double rendering under StrictMode and unoptimized code inflate every number.

Rankings transfer; absolute milliseconds do not. Measure comparatively in development, confirm in a production build before claiming a user-facing improvement.`,
      },
      {
        title: "Identity is the whole render-skip mechanism; stabilize at the boundary.",
        body: `React's skip decision is reference equality, prop by prop, so the craft is ensuring the references above a hot subtree survive renders that do not change their meaning. The canonical boundary carries two stabilizations: a handler created once with an empty dependency list, closing over setters and stable callbacks rather than over per-render values; and derived collections — filtered rows, mapped view models, style objects — held in memo slots keyed by the inputs they derive from. The executed simulation prices the boundary in counts: ten parent renders over a three-hundred-row list with stable props cost three hundred row renders total — the initial mount — while the same ten renders with a freshly minted handler cost three thousand, every row, every time.

That ten-to-one ratio with zero logic change is why senior reviewers read prop identities before they read render bodies. The failure gallery is short and worth memorizing: inline arrow handlers at the call site, object literals built during render, arrays mapped fresh above a memoized child, and context values minted inline — each a new identity per render, each silently voiding the memo below it. The compiler automates detection and stabilization where its analysis reaches; the manual skill remains load-bearing at opaque boundaries and in uncompiled codebases, and — equally — as the literacy to read a flame graph intelligently in either world.

\`\`\`widget
{"kind":"reactrender","preset":"reconcile"}
\`\`\`

**Try it.** Toggle \`React.memo\` ON while leaving \`style={{ color }}\` inline — watch \`memo\` get completely defeated until you stabilize the prop reference!`,
      },
      {
        title: "useMemo pays for expensive derivation, never for decoration.",
        body: `A memoized derivation trades storage and a dependency comparison per render against recomputing the derivation per render. The trade wins when the derivation is genuinely expensive — grouping twenty thousand transactions, sorting and filtering a large catalogue, serializing a big structure — and the component re-renders often with unchanged inputs. The executed computation count makes the trade concrete: over sixty renders of a twenty-thousand-row grouping, the unmemoized version computes the grouping sixty times while the memoized version with a stable input reference computes it once, the dependency comparison in between being trivial against twenty thousand row visits.

It loses when the derivation is a string trim or a two-element map, where the comparison apparatus costs more than the work saved and the code gains a dependency array to keep honest — every entry in which is a stale-closure liability if forgotten. The review test is arithmetic stated in the pull request: derivation cost class, render frequency, measured or estimated — if the author cannot fill those three blanks, the memo is decoration and should be deleted, compiler or no compiler, because decorative memo also misleads the next reader about where the hot spots are. Note the compiler-era refinement: where the compiler infers memoization safely, hand-written useMemo for the same job is preserved rather than removed, so existing correct manual memo is never punished — but new decorative memo remains reviewable clutter in every regime.`,
      },
      {
        title: "The React Compiler automates stabilization; it does not repeal arithmetic.",
        body: `The compiler's promise, stated at the precision the documentation supports: it analyzes components and hooks at build time, infers which can be safely memoized, and applies optimizations equivalent to the manual trio — fine-grained skipping where state actually changed — while preserving existing manual memo calls on the assumption they encode intent. Directive comments opt individual functions in or out where inference needs human adjudication, and the accompanying lint rules keep code inside the analyzable subset: pure renders, rules-of-hooks compliance, no mutation of props. What the compiler does not do deserves equal emphasis, because cargo-cult expectations are already forming.

It does not reduce the bytes a lazy feature ships once loaded, does not window a ten-thousand-row list, does not move a server-worthy subtree off the client, and does not make an intrinsically expensive render body cheap — it makes unnecessary re-renders unnecessary, which is a different and bounded claim. Availability and configuration — compiler version, framework integration switch, lint plugin pairing — vary across React nineteen-era releases and framework majors, so the operational guidance is verify-against-your-toolchain: confirm the installed versions support the integration you plan, pilot on one route with profiler before-and-after counts, and roll out behind measurement rather than enthusiasm. The manual skills in this chapter remain the fallback and the audit tool whatever the setting.`,
      },
      {
        title: "Windowing caps mounted rows; the scrollbar is arithmetic.",
        body: `Virtualization mounts only the rows intersecting the viewport plus a small overscan buffer, and reconstructs the rest with spacer geometry: a full-height invisible container implies the total scroll extent, and rows are absolutely positioned at their computed offsets. The executed index math prices it exactly: ten thousand rows at forty pixels each in an eight-hundred-pixel viewport mount twenty-five rows at the top with five rows of overscan, and thirty rows when scrolled a quarter-million pixels in — the mounted count is a function of viewport size, never of list size, while layout, paint, and memory stay constant as the dataset grows without bound. The obligations that come with the win are geometric honesty: variable row heights must be measured or estimated-and-corrected without breaking the scrollbar's truth, keyboard navigation must move through rows that may not be mounted yet, and find-in-page over unmounted content is a real product question to answer deliberately rather than discover.

The threshold heuristic: lists past a few hundred rows that scroll — logs, chat history, admin tables, file pickers — virtualize or degrade; lists under it rarely repay the complexity. Server rendering the full list to HTML is the sibling strategy when the content is static: zero per-row client cost, at the price of shipping the bytes and surrendering live updates. Choose by whether the rows change under the user.`,
      },
      {
        title: "Code splitting prices the initial bundle; lazy boundaries defer the rest.",
        body: `Every route is a natural split point, and every rarely-opened feature — an editor, a charting suite, an admin console — is a deferred chunk waiting for permission to load later. The executed budget arithmetic makes the stakes countable with illustrative parsed weights: a runtime plus home route at roughly one hundred and five kilobytes is the honest initial payload, while eagerly importing the editor, charts, and admin chunks inflates first load to six hundred and twenty-five — over five hundred kilobytes of code most first-session users never execute. Those weights are a worked budget, not a measurement of any specific library; the measurement is the bundle analyzer run on your build, listing each chunk's parsed and transferred size against the route that pays for it.

The mechanisms are lazy imports behind Suspense boundaries at the feature edge — the editor chunk arrives on first open, its loading placeholder shaped to the editor's eventual footprint to avoid layout shift — and route-level splitting the framework performs by default. The interaction budget completes the picture: deferred chunks still cost parse time on first use, so the split decision weighs frequency-of-use against first-paint purity; the admin console used by five percent of sessions is the canonical deferral, the checkout button used by all of them is not. Prefetching on hover or intent is the refinement that hides latency without surrendering the split.`,
      },
      {
        title: "Server components are the largest deletion in the toolkit.",
        body: `Stabilizing identities makes renders cheaper; moving a subtree to the server makes its client cost zero — no JavaScript shipped, no hydration, no client render at all. For static branches — article bodies, catalogue descriptions, marketing sections, long legal text — this is not an optimization to compare against memoization but a category change, and the previous chapters' boundary discipline is its operating manual: fetch and format on the server, hand client islands only serializable props and children. The quantified framing belongs in bundle terms: every component removed from the client graph removes its code and its dependencies' code from the initial payload and its hydration pass from startup, which is why tree-shaking audits and boundary audits are the same audit read from two ends.

The limits are equally concrete: server subtrees cannot hold interactive state, so genuinely interactive regions still ship; streaming and caching semantics then govern freshness, per the Next.js chapter. The performance review sequence that follows: profile renders for the identity term, analyzer for the chunk term, boundary audit for the deletion term — in that order of usual yield, because a subtree that should not ship dwarfs any stabilization achievable on it.`,
      },
      {
        title: "Keep interactions urgent, defer the rest: transitions as a budget tool.",
        body: `Not all renders are equally urgent. The keystroke that updates the search box must repaint now; the filtered result grid recomputing over thousands of rows can trail a beat behind without the user perceiving dishonesty. React's transition mechanism expresses exactly that priority split: urgent state updates render immediately, while the expensive derived surface is marked as a transition that React may interrupt, keep showing the previous result under a pending indicator, and discard entirely if a newer keystroke supersedes it.

The rendering consequence is the difference between a text field that lags by the grid's full compute per character and one that stays at full responsiveness while results settle. The same priority logic governs Suspense reveals and optimistic placeholders elsewhere in this pack: the interface's responsiveness budget is spent on what the user's finger is doing right now, and background correctness catches up within a frame or two. The misuse to avoid is marking everything a transition — a form submit that defers its own confirmation feels broken, because the pending indicator is not the product.

Version note: transition APIs are stable in the React eighteen-to-nineteen line with refinements rather than reinventions across it; confirm the exact surface against your installed major, and expect the priority semantics, not the spelling, to be the durable knowledge.

> **Common traps.** Wrapping everything in \`useMemo\`/\`useCallback\` blindly while passing inline object/array literals (\`style={{ gap: 8 }}\`) to memoized children — paying memo overhead for zero cache hits.

**Quick self-check.** Which fixes a 10,000-row table freeze faster: wrapping each row in \`React.memo\` or windowing/virtualizing the list so only 20 rows mount?`,
      },
    ],
    worked: [
      {
        title: "Price a hover storm in render counts, then stabilize the boundary.",
        body: `Setup: a three-hundred-row list under a parent holding hover state. Pointer moves re-render the parent; each render mints a fresh selection handler and a fresh row style object, so every row's props differ by reference and all three hundred re-render per move. The executed simulation counts the boundary in isolation: ten parent renders with fresh-handler identity cost three thousand row renders; the identical ten renders with a stabilized handler and stable style references cost three hundred — the mount alone — because the memo comparison now skips every untouched row.

The production translation follows the profiler ritual from the concepts: record the hover, confirm the rows top the duration ranking, stabilize the two identities above them, recount on the same recording recipe, and expect the row-render count to collapse to the mounted baseline. The arithmetic honesty note matters: simulation counts are exact for the mechanism modelled, while device milliseconds vary — the claim carried to the pull request is the count ratio and the profiler before-and-after from the same build, not a universal millisecond promise. This pattern — parent micro-state, list-wide blast radius, identity cure — recurs often enough that the review reflex is worth installing: whenever a list feels heavy, inspect the references its parent mints before inspecting the rows themselves.`,
      },
      {
        title: "Memoize a twenty-thousand-row grouping and count the computations.",
        body: `Setup: a ledger table groups twenty thousand transactions by account on every render, and the component re-renders sixty times through a session of filter tweaks. The executed count: grouping produces fifty account buckets from the twenty thousand rows; without memoization the grouping runs sixty times — one per render — while the memoized version keyed on the stable transactions reference runs once, because fifty-nine of the sixty renders find their dependency reference unchanged and reuse the stored result. The dependency array is the contract that makes the count true: omit the transactions reference and the memo serves the first grouping forever, the stale-forever bug wearing a performance costume.

Where the compiler is in play, the same inference can be made automatically for analyzable code, and the manual slot is preserved rather than removed — the version-flagged guidance from the concepts applies, verified against the installed toolchain. The generalizable review artefact is the count itself: derivation runs per render, memo runs per input change, and the three blanks — cost class of the derivation, renders per session, input-change frequency — decide the slot before style arguments begin.`,
      },
      {
        title: "Compute a virtual window and verify the mounted-row cap.",
        body: `Setup: a log viewer with ten thousand entries, forty-pixel rows, an eight-hundred-pixel viewport, and five rows of overscan on each side. The executed index math: at the top, the visible span is eight hundred divided by forty, twenty rows, plus overscan gives twenty-five mounted; scrolled two hundred thousand pixels in, the start index lands at four thousand nine hundred ninety-five and the mounted count is thirty — a viewport-boundary effect, still bounded by geometry rather than by dataset size. The spacer obligations ride along: the scroll container's inner height asserts ten thousand times forty pixels so the scrollbar tells the truth, and each mounted row offsets by its index times forty.

The performance consequence is the constant-cost law: doubling the log to twenty thousand entries changes the spacer height and nothing else — same twenty-five to thirty mounted rows, same layout and paint cost, same memory. The product obligations from the concepts attach here concretely: keyboard navigation must scroll target rows into the mounted window, and browser find needs a deliberate answer — many viewers offer their own filter instead, which is the honest substitute. Measured in the profiler, the win appears as a flat commit cost independent of scroll depth, the signature that the cap is real.`,
      },
      {
        title: "Audit a bundle and defer everything the landing session never touches.",
        body: `Setup: the landing route's analyzer report lists, in the worked budget's illustrative parsed weights, a runtime and home chunk totalling one hundred and five kilobytes — and, eagerly imported beside them, an editor at two hundred and fifty, charts at one hundred and eighty, and an admin console at ninety, for an initial total of six hundred and twenty-five. The audit sequence: price each chunk against the route that ships it; ask of each whether the median first session executes it; defer the editor behind a lazy boundary at its first open, the charts behind the dashboard route that needs them, and admin behind its own route entirely. The resulting initial payload is the one hundred and five — a saving of five hundred and twenty in the budget's arithmetic, with the deferred chunks still available at a placeholder-shaped first-open cost. Two measurement caveats ride along, stated so the budget stays honest: parsed weights are a budgeting proxy, and the analyzer's per-route transferred sizes plus a production-build profile are the evidence filed in the pull request; and deferral shifts cost to first use, so frequency-of-use data decides borderline chunks — a feature opened by most sessions in the first minute earns its eager place back.`,
      },
      {
        title: "Read a profiler flame graph and write the three-line fix.",
        body: `Setup: a checkout summary re-renders heavily while the quantity stepper changes. The recording shows the stepper's own render is trivial, but two children dominate: a price-breakdown panel at the top by duration and a recommendations rail close behind. The why column names the culprits: the panel re-renders on every quantity change because its props include a freshly built totals object and an inline change handler; the rail re-renders because the same handler identity churns its memo.

The three-line fix writes itself from the evidence: memoize the totals object keyed by cart lines and quantities, stabilize the handler with an empty-dependency callback closing over the setter, and leave the rail's own code untouched — its identity environment changed, which was its whole problem. Recount on the same recipe: the panel and rail renders collapse to genuine change events only. The discipline this worked example drills is order-of-operations: the graph chooses the defendant, the why column chooses the weapon, and code reading chooses neither.

It also demonstrates the compiler-era nuance concretely: in a compiled codebase the totals memo may be automatic, and the reviewer's job narrows to verifying the inference actually fired — profiler before-and-after remains the receipt either way.`,
      },
      {
        title: "Split urgent input from expensive results with a transition.",
        body: `Setup: a catalogue search where each keystroke updates the query text and refilters eight thousand products. Without priority splitting, the input's re-render waits behind the full filter computation per character — the field feels sticky on a mid-range phone. The restructure: the query state update is urgent and renders the input immediately; the results grid renders from a deferred copy of the query wrapped in a transition, with a pending indicator dimming the stale results rather than blanking them.

Trace three fast keystrokes: the text field advances on each, the transition render of the latest query supersedes the previous pending work, and React discards the interrupted intermediate grid renders instead of completing them — wasted compute bounded by interruption rather than summed. The measurement receipt is interaction latency on the input itself: the field's paint no longer waits on the grid's arithmetic, verified by recording the same typing recipe before and after. The boundary condition from the concepts applies verbatim: the submit action that leaves this screen is not a transition — its confirmation is the urgent surface, and deferring it would trade correctness-feel for saving nobody asked for.`,
      },
    ],
    exam: [
      {
        question: "Practice: A memoized row re-renders every time its parent does. The row's props look identical in the logs. Diagnose by mechanism and name the two usual mint sites.",
        answer: `Prop comparison is reference equality, so looking identical is irrelevant — a freshly minted object, array, or arrow function is a new prop to the shallow compare however equal its contents. The usual mint sites are inline handlers at the call site and object or array literals built during the parent's render above the memo boundary. The executed simulation priced it: stable identity held a three-hundred-row list at its mount cost across ten parent renders, fresh identity multiplied the count tenfold.`,
      },
      {
        question: "Practice: A colleague adds useMemo around a string trim and around a twenty-thousand-row grouping in one diff. Review each with the three-blank test.",
        answer: `The trim fails all three blanks: trivial cost class, and the comparison overhead exceeds the saved work, so it comes out. The grouping passes: twenty-thousand-row cost class, frequent renders, stable input reference — the executed count showed sixty computations reduced to one across sixty renders. The test is cost class times render frequency against input-change frequency, filled with numbers or estimates in the review, never vibes.`,
      },
      {
        question: "Practice: A ten-thousand-row table scrolls at full speed but its initial mount takes two seconds. Which term of the render-cost equation dominates, and which two structural fixes address it?",
        answer: `The count term at mount: ten thousand components render, lay out, and commit before any scrolling happens. Windowing caps mounted rows at viewport geometry — the executed math mounted twenty-five to thirty rows regardless of depth — and server-rendering the list to HTML removes per-row client cost for static data. Memoization is irrelevant at mount because there is no previous render to skip against; the fix must reduce what mounts, not what re-renders.`,
      },
      {
        question: "Practice: The landing bundle weighs six hundred and twenty-five in the worked budget while the route needs one hundred and five. Produce the audit sequence and the evidence each step files.",
        answer: `Analyzer first: per-chunk parsed and transferred sizes attributed to the route paying for them. Frequency second: session data on which chunks the median first session executes — in the budget, the editor, charts, and admin totalling five hundred and twenty are deferrable. Deferral third: lazy boundaries at first use with footprint-shaped placeholders, route-level splitting for the rest. Evidence filed: the analyzer before-and-after on a production build plus a profiled first load — the budget arithmetic is the hypothesis, the build report is the receipt.`,
      },
      {
        question: "Practice: A team enables the React Compiler and declares performance solved. List what the compiler does and does not buy, with the rollout ritual.",
        answer: `It buys automatic, inference-based memoization equivalent to the manual trio where analysis reaches, preserves hand-written memo, and offers directive opt-outs — reducing unnecessary re-renders in analyzable code. It does not shrink lazy chunks, window long lists, move subtrees server-side, or cheapen an intrinsically expensive render body. Rollout: verify version support in the installed toolchain, pilot one route, file profiler before-and-after render counts, then expand — measurement-gated, because compiler availability and flags are version-sensitive across the nineteen-era line.`,
      },
      {
        question: "Practice: Typing in a search field lags by the full filter cost per character. Which priority mechanism repairs the feel, and what must stay urgent?",
        answer: `A transition: the query text update renders urgently so the field stays responsive, while the expensive grid rendering from the deferred query may be interrupted and superseded by newer keystrokes, showing stale results under a pending indicator meanwhile. The submit or navigation action that consumes the search stays urgent — deferring the confirmation surface itself trades away the correctness-feel the mechanism exists to protect. Version note: transition surfaces vary slightly across majors; the priority semantics are the durable part.`,
      },
    ],
    cheat: [
      "Cost = re-render count times per-render work plus commit — attack the count first.",
      "Profiler first: rank by duration, read the why, memoize only the named hot spots.",
      "Skip decisions are reference equality: stable handlers and objects above hot leaves.",
      "Inline arrows, literals and fresh arrays above a memo void the memo silently.",
      "useMemo for expensive derivations with frequent renders and stable inputs — count it.",
      "Compiler automates analyzable memoization and preserves manual calls; verify your major.",
      "Windowing mounts viewport plus overscan — constant cost at any list size.",
      "Spacer geometry keeps the scrollbar honest; measure variable rows carefully.",
      "Split by route and by first-use; placeholders reserve the final footprint.",
      "Analyzer per chunk against the paying route; frequency decides borderline chunks.",
      "Server subtrees delete client cost entirely — the largest available lever.",
      "Urgent now, deferred later: transitions protect input latency, not confirmations.",
    ],
    recap: `React performance is identity economics plus deletion: re-renders are bought and sold in references, the profiler names exactly where the currency is wasted, stabilization at the boundary stops the leak, windowing and splitting cap the structural terms, and server rendering deletes whole subtrees from the bill. The compiler now automates the stabilization craft where it can prove safety — version-flagged, measurement-gated — while the measuring itself, and the deletions, remain the engineer's job. Count first, stabilize second, delete third, and file the profiler receipt with every claim.`,
    code: {
      title: "Stabilized handler above a memoized row",
      language: "tsx",
      code: `import { memo, useCallback, useState } from 'react';

type RowData = { id: string; label: string };

const Row = memo(function Row({ row, onSelect }: { row: RowData; onSelect: (id: string) => void }) {
  return <button onClick={() => onSelect(row.id)}>{row.label}</button>;
});

export function RowList({ rows }: { rows: RowData[] }) {
  const [selectedId, setSelectedId] = useState('');
  const handleSelect = useCallback((id: string) => setSelectedId(id), []);
  return (
    <div>
      <p>Selected: {selectedId}</p>
      {rows.map((row) => <Row key={row.id} row={row} onSelect={handleSelect} />)}
    </div>
  );
}`,
      explanation: `The handler keeps one identity across renders because its dependency list is empty and it closes only over the stable setter; the memoized row therefore skips renders where its row reference is unchanged. The executed simulation counted three hundred row renders for ten parent renders with stable identity against three thousand with a fresh handler. Row objects must themselves come from state or memoization upstream for the skip to fire — identity discipline composes upward.`,
    },
    diagram: {
      title: "The render-skip ladder at a memoized boundary",
      caption: "Parent renders; the memo compares references; equal props skip the subtree, changed props re-render only what changed.",
      mermaid: `flowchart LR
  P[Parent render] --> M{Memo: props reference-equal?}
  M -->|yes| S[Skip subtree]
  M -->|no| R[Re-render subtree]
  R --> C[Commit minimal edits]`,
    },
  },
  "web-dev-react-ecosystem-hooks-in-depth-rules-custom-hooks-and-pitfalls": {
    intro: `Picture a coat check with numbered tickets. You hand over a coat, receive ticket one, and the attendant later asks for that exact ticket before the matching coat returns. If numbering slips, coats are matched to the wrong owners and the error appears as someone else wearing the wrong coat, not as a loud desk alarm.

Hooks work under the same discipline. A profile component works in a demonstration where its loading branch never appears, then breaks for an anonymous visitor, because a hook placed after an early return is skipped on some renders and every later hook reads the wrong slot. A timer that adds to a counter also fails, because the timer still remembers the first render.

This lesson turns those failures into readable rules: fixed hook order, honest dependency lists, stale closures and their repairs, custom hook extraction, and effects that avoid chasing their own output. By the end you will audit a component for conditional hooks, explain a missing dependency, extract a reusable hook with cleanup, and choose between an updater function, a latest-value ref, and moving work into the event handler.`,
    prereq: `Recall React Fundamentals for the hook rules in brief, snapshot state, batching, effects that run after commit, cleanup functions, dependency lists compared with Object.is, and StrictMode double-invoking effects in development. Recall React Architecture for custom hooks as the unit where behaviour lives and presentational components staying pure while containers own subscriptions. The single idea to carry forward is that hook identity follows call order inside one component instance. If call-order slots or cleanup ordering feel shaky, revisit React Fundamentals before extracting any custom hook here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Rules of Hooks | Call only at top level — never inside \`if\`/loops | React tracks hooks by call index |
| Dependency array | Include every reactive value read inside the effect | Never silence \`exhaustive-deps\` blindly |
| StrictMode double-run | Dev mounts → unmounts → remounts effects | Exposes missing cleanups early |`,
    foundations: `A hook is a function whose name begins with use and which calls React hooks, or other custom hooks, during a component render. Built-in forms include useState, useEffect, and useRef; a custom hook is an ordinary function meeting that naming and calling condition, for example useOnlineStatus calling useState and useEffect internally. React stores hook results for one mounted instance in a sequence.

For one render the calls are h1, h2, up to hn, where hi means the i-th call and n is the count for that render. The next render must produce the same symbols in the same positions, because position i is how a later render finds the stored result from position i earlier. Two rules follow: call hooks at the top level, and call them from React functions only.

Top level means directly in the function body, not inside a condition, loop, nested callback, or after a return. A dependency list such as [userId, query] names reactive values the effect reads; React compares lists element by element with Object.is and reruns the effect after commit when any element differs or length changes. Cleanup is the function an effect may return; React runs it before the next run and on unmount.

Edge cases: the React 19 use hook reads a promise or context and may run conditionally because it claims no ordered slot, and stateful hooks belong in client components in frameworks that split rendering.`,
    concepts: [
      {
        title: "Hook slots are matched by call order, so changing the order changes which state a line reads.",
        body: `Think of the coat-check rack again: ticket number one always hangs by the first hook-shaped peg, ticket two by the second peg, and the attendant never reads the name written on your coat. The formal rule is that every render of one instance must call the same hooks in the same order, with the same count, because React matches results by position rather than by variable name. The derivation is mechanical.

Suppose a component calls useState for a name at position one and useEffect at position two on the first render. On a later render an early return happens before the effect when a loading flag is true. The next render that reaches the effect again has used position two for a different purpose or has shifted a third hook into the slot where the effect result belongs, so a toggle can be read as a subscription handle.

The trap is that the happy path hides the fault: signed-in testers may never trigger the loading branch, while an anonymous visitor triggers it on the first visit. Fix the structure, not the symptom, by moving every hook above every conditional return and by replacing a variable-length loop of hooks with one hook that manages a keyed map.`,
      },
      {
        title: "A dependency list is a promise about every reactive value the effect reads, and breaking it serves stale values.",
        body: `Imagine a recipe card that lists ingredients needed when the dish is cooked fresh. If flour is used in the kitchen but absent from the card, tomorrow's cook follows yesterday's card and produces bread from a memory of flour rather than from flour in the room. A dependency list serves that card role for an effect.

Formally, an effect should list every prop, state value, and variable from the component scope that it reads, and React reruns it after commit when Object.is finds a difference in any listed element. The derivation explains the stale-screen bug: mount with userId equal to one and the effect subscribes for user one. Navigate to user two without listing userId, and React sees no listed change, so the old effect body, still closing over user one, remains in charge while the heading already says user two.

The trap is silencing the exhaustive-deps lint rule by deleting a name, which converts a visible warning into invisible wrong data. The honest repairs are adding the missing name, moving the read into the handler that owns the event, or restructuring so the effect needs fewer inputs, then rerunning the four-event trace of mount, change, cleanup, and unmount.

\`\`\`widget
{"kind":"reactrender","preset":"hooks"}
\`\`\`

**Try it.** Review the Effect Rule and notice why derived values belong in render while external subscriptions belong in \`useEffect\` with cleanup.`,
      },
      {
        title: "Stale closures survive because timers and subscriptions remember the render that created them.",
        body: `A photograph of a noticeboard shows the paper that was pinned on the day the photograph was taken. It does not update when a new paper replaces the old one, however clearly the new paper is visible in the room. A callback created during a render is that photograph: it closes over the props and state values of that render, and a timer, interval, socket listener, or delayed promise continuation may execute long after newer renders have replaced those values.

Formally, the closure captures variables from its creating scope, while React creates new bindings on every render, so an old callback keeps reading the old bindings. The derivation is visible in an interval that increments a counter by reading count plus one: each firing enqueues one more than the frozen starting value, so the screen never climbs. Two repairs respect the model.

An updater function receives the previous queued value from React, so no snapshot is read at all. A ref updated after commit can hold the latest value for a callback that must read current data without resubscribing, although changing that ref never renders anything by itself.`,
      },
      {
        title: "A custom hook earns its prefix by owning state, effects, and cleanup behind a small named return.",
        body: `A good kitchen appliance hides a motor, a blade, and a safety switch behind one handle, so the cook presses one button instead of wiring parts on the counter each morning. A custom hook applies the same packaging to React behaviour. Formally, a custom hook is a function whose name begins with use, which calls hooks in the same unconditional order as a component, and which returns data, derived values, and callbacks while owning its effects and cleanup internally; it returns no JSX, because returning markup would make it a component.

The derivation of a sound extraction is therefore a checklist in prose: name the job after the value or behaviour the caller needs, move the state declaration, the effect, and the cleanup into the hook together, return only what the caller renders from, and document inputs that must stay stable, such as a fetcher identity in a dependency list. The trap is a hook of hooks three levels deep, where render behaviour cannot be traced from the caller to the resource. Flatten ownership, or promote the middle layer to a visible component with a boundary.`,
      },
      {
        title: "Effects that write the state they read create loops, and moving the work often removes the loop.",
        body: `A thermostat that switches the heating on because the room is cold, and switches it off because the heating is on, can cycle all night without the room ever reaching the requested temperature. The fault is a feedback path with no resting condition. In React the same shape appears when an effect reads a state value, writes a related state value, and the write causes a rerender that reruns the effect because a dependency changed.

Formally, an effect is a synchronisation with an external system after commit, not a general reaction to the component's own state changes, so a cycle among internal values usually signals misplaced work. Derivation in a copy chain helps: text state changes, an effect copies text into a second state, a second effect reacts to the copy and writes back into a status derived from the first. Each hop costs a commit and paints stale frames between hops.

The trap is adding a guard flag to stop the cycle while keeping the fragile chain. Prefer deriving during render when a value is computable from props and state, put work in the event handler when the user caused the change, and reserve effects for subscriptions, timers, network synchronisation, and manual DOM work with cleanup.`,
      },
      {
        title: "StrictMode double effects in development expose missing cleanup rather than creating a second bug.",
        body: `A fire drill runs the evacuation procedure twice before lunch, not because the building is broken, but so a blocked exit is found while discovery is cheap. React StrictMode in development performs a related rehearsal: it mounts, unmounts, and remounts effects, and it double-invokes render logic, to surface code that assumes an effect runs exactly once. Formally, an effect setup must be repeatable and its cleanup must release whatever setup acquired, because React guarantees cleanup before a rerun and on unmount but cannot release a resource the code forgot to name.

The derivation is an event log. Setup opens a subscription, cleanup closes it, the rehearsal setup opens a fresh one, and the user sees one subscription throughout. Omit cleanup and the log shows two open subscriptions writing to one screen, whichever emits last winning that frame.

The trap is blaming the rehearsal and removing StrictMode, which hides the leak until production unmounts fast enough to expose it. Write idempotent setup, return cleanup for timers and subscriptions, guard asynchronous completion after unmount, and treat a development double run as a free audit that production will otherwise charge for.

> **Common traps.** Computing \`filteredItems\` inside a \`useEffect\` + \`setFilteredItems\` — causing a double render flicker on every keystroke instead of computing \`const filtered = items.filter(...)\` directly during render.

**Quick self-check.** Why does React StrictMode intentionally run your \`useEffect\` setup and cleanup twice in development?`,
      },
    ],
    worked: [
      {
        title: "Repair a profile component whose hooks hide behind a loading return.",
        body: `Setup: a profile component declares a name state hook, then returns a loading message when a user prop is absent, then declares a subscription effect hook using the user id. Trace the signed-out visit: render one calls the state hook, the early return fires, and the effect hook never runs, so the stored sequence ends at one entry. The visitor signs in without remounting because the component keeps its position and key in the tree.

Render two now calls the state hook and then reaches the effect hook, which React tries to align with stored position two. React reports a hook order change in this situation, and in a subtler variant with a third hook the misalignment can corrupt values silently. Repair in two moves.

Move every hook above the conditional return, so the name state and the effect run on every render, and make the effect body itself tolerate an absent user by returning early inside the effect while its cleanup stays correct. Render result: signed-out renders show loading from the same hook sequence as signed-in renders, and the subscription opens when a user id exists. The transferable audit is to list the hook calls, then ask which branch could skip or repeat one.`,
      },
      {
        title: "Fix a ticking counter whose interval reads a frozen snapshot.",
        body: `Setup: a clock component holds seconds in state and registers an interval in an effect with an empty dependency list. The interval callback reads the seconds value from the render that created it, which is zero, and enqueues zero plus one. Trace three firings: the first stores one, the second still reads the captured zero and stores one again, and the third repeats the same write, so the display sits at one while the interval fires faithfully.

Repair option one uses the updater form, passing a function that receives the previous queued value and returns it plus one; React feeds each firing the output of the earlier queue, so three firings store three. Repair option two keeps a ref holding the latest seconds, updates that ref in an effect after commit, and lets the interval read the ref while also writing state, which helps when the callback needs the latest value for a comparison before deciding to update. Choose the updater when the new state is purely the old state plus a step, and choose the ref when the callback must inspect current values without causing resubscription churn.

Verification trace: mount at zero, fire, fire, fire, and read one, two, three in updater form, with cleanup clearing the interval on unmount.`,
      },
      {
        title: "Extract an online-status hook and read its lifecycle as four events.",
        body: `Setup: two panels each declare online state, register a window online listener and an offline listener in an effect, remove both listeners in cleanup, and render the same sentence. Extraction begins by naming the shared job useOnlineStatus, then moving the state declaration, the listener registration, and the removal into one function, and returning the boolean alone. The caller keeps only the render decision.

Lifecycle trace with the window initially online: mount runs the effect and attaches both listeners with the starting value true. The browser goes offline, the offline listener enqueues false, the component rerenders, and the effect does not rerun because its dependency list is empty and nothing it captured has changed. Going online reverses the boolean through the same attached listeners.

Unmount runs cleanup, both listeners are removed, and a later connectivity change cannot call a setter on a dead instance through this panel. The StrictMode rehearsal adds a cleanup and a second setup in development, and the event log still ends with exactly one active pair of listeners. The lesson travels: any hook extracted for reuse must carry its cleanup with it, or reuse multiplies leaks in proportion to reuse.`,
      },
    ],
    exam: [
      {
        question: "Practice: A component calls useState inside an if block for administrators, and an interviewer asks what breaks when a non-administrator becomes an administrator without remounting. Answer with the slot mechanism and the repair.",
        answer: `Hook results are stored per instance in call order, not under variable names. The non-administrator render stores fewer slots than the administrator render that follows, so the administrator branch attempts to read a slot created for a different purpose or finds the sequence shorter than expected, producing an order error or corrupted values. Moving the hook to the top level so it runs on every render, and gating only the rendered admin controls on the flag, keeps one sequence. An updater or conditional render of markup is safe; a conditional hook is not, because the numbering itself changed.`,
      },
      {
        question: "Practice: In production a dashboard heading shows the new team while its socket still delivers events for the previous team, about a week after a refactor removed a name from a dependency list to silence a lint warning. Diagnose the chain and give the repair with its verification trace.",
        answer: `The lint warning was correct: the effect reads the team identifier, so omitting it from the dependency list means React compares only listed values, finds no change, and never runs cleanup or the new setup. The old closure keeps serving the previous team while the heading renders from the new prop. Repair by listing the team identifier, then trace mount for team one, prop change to team two, cleanup closing the team one subscription, and setup opening team two. Silencing the rule again, or clearing displayed events in a second effect, leaves the wrong subscription alive and fails the trace.`,
      },
      {
        question: "Practice: A chat screen calls a room hook inside a map over room ids, and the room count can change between renders. Explain the failure and redesign the component tree.",
        answer: `The map calls a different number of hooks as rooms are added or removed, so positions after the mapped calls shift and stored results are reassigned to the wrong rooms. A loop with a genuinely fixed count can sometimes satisfy the order rule, but a data-driven count cannot promise that across renders. Redesign by rendering one small room component per id, with the room id as its key, and calling the room hook once unconditionally inside that child. Each child then owns a stable sequence, adding a room mounts a fresh child, and removing a room unmounts its child and runs its cleanup.`,
      },
    ],
    cheat: [
      "Hooks match by call order per instance: same hooks, same order, same count, every render.",
      "Top level only: no conditions, loops with variable counts, nested callbacks, or early returns before hooks.",
      "Exception with a reason: React 19 use reads a resource and may run conditionally; ordered hooks may not.",
      "Dependency list = every reactive value the effect reads; React compares elements with Object.is after commit.",
      "Missing dependency means the old closure keeps running while the screen shows new props.",
      "Stale closure = callback remembering its creating render; timers and sockets outlive that render.",
      "Fix stale reads with updater functions for queued state, or a latest-value ref updated after commit.",
      "Custom hook: name starts with use, calls hooks, returns data and callbacks, owns cleanup, returns no JSX.",
      "Effects synchronize with external systems; derived values belong in render, reactions belong in handlers.",
      "StrictMode rehearses mount, cleanup, and remount in development: setup must be repeatable, cleanup must release.",
    ],
    recap: `Hooks are a numbering discipline wrapped around ordinary functions: React aligns each render's calls with stored slots by position, effects rerun when their listed reactive values change, and callbacks remember the render that created them. Conditional calls, missing dependencies, and stale timers are one family of faults with one audit habit behind the repairs. Extract a custom hook when it can own state, effects, and cleanup together, return a small named result, and pass the lifecycle trace from mount through change to unmount without leaking a subscription.`,
    code: {
      title: "A debounced value hook with correct cleanup",
      language: "tsx",
      code: `import { useEffect, useState } from 'react';

export function useDebouncedValue(value: string, delayMs: number) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}`,
      explanation: `Each keystroke updates the urgent value in the caller and reruns this effect, whose cleanup cancels the previous timer before a new one is set. Rapid typing therefore produces one debounced update, delayMs after the final keystroke, while unmount runs cleanup and cancels any pending timer. Both reactive values the effect reads, value and delayMs, are listed as dependencies.`,
    },
    diagram: {
      title: "Deciding whether you actually need useEffect",
      caption: "Compute derived values in render; reserve useEffect for external systems.",
      mermaid: `flowchart TD
  N[Need to react to data?] --> D{Derivable from props/state?}
  D -- Yes --> R[Compute directly during render]
  D -- No --> E{Triggered by user event?}
  E -- Yes --> H[Run inside event handler]
  E -- No --> U[useEffect + cleanup function]`,
    },
  },
  "web-dev-react-ecosystem-react-server-components-and-server-actions-in-depth": {
    intro: `Picture a restaurant with a kitchen and a dining room. Guests never enter the kitchen, yet every plate begins there, and only finished dishes cross the pass on trays. A waiter carries a plate outward and a spoken order inward, but never carries the recipe book, knife steel, or walk-in inventory into the dining room.

A React page with server components respects the same zoning. Kitchen work is fetching a product from a database, checking a session, and shaping facts the browser should not duplicate. Dining-room work is a gallery responding to a thumb and a buy button reacting to a click.

Trouble starts when zoning collapses: a database client imported into a browser component tries to carry secrets across the pass, a server parent hands a travelling function to a browser child, or a mutation trusts a price typed into a hidden field. This lesson separates the zones precisely. You will draw the smallest client island on a page, pass serializable props or rendered children across the boundary, fetch data where the data lives, and write a server action that validates, authorizes, mutates, and returns an honest result or field errors.`,
    prereq: `Recall React Architecture for server components as the default shell, client components as small islands, and serializable props crossing the boundary. Recall Next.js for the App Router default, layouts and pages as server components, server actions beside route handlers, and cache layers that changed defaults at major fifteen. Recall React Fundamentals for props flowing down and callbacks flowing up to the state owner.

The single idea to carry forward is import direction: a server module imported by a client file becomes browser code. If that direction is fuzzy, revisit React Architecture before writing any directive.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Module graph | \`"use client"\` marks a network boundary, not a file type | Everything imported by a client file is client |
| Serialization | Props crossing Server → Client must be JSON/RSC-serializable | No functions/class instances except Server Actions |
| Security | Server Actions are public POST endpoints! | Always authenticate & authorize inside every action |`,
    foundations: `A server component runs only during rendering on the server. It may await a database or service call, read secrets and server-only modules, and cannot use browser hooks such as useState or useEffect because no browser instance holds them. Its output ships as a described tree plus the client components inside it, with no JavaScript of its own in the browser bundle.

A client component begins a file with the directive "use client": a string-literal statement the bundler reads as an instruction. That directive makes the file and its imports browser code, where state, effects, handlers, and browser APIs are available. A server action is an async function marked "use server" at the start of its body, or at the top of a file whose exports are all actions.

The framework exposes a callable reference a client form can invoke, while the body and its server imports stay server-side. Serializable means a value survives transport and reconstruction as an equal plain value: strings, numbers, booleans, null, arrays, and plain objects qualify, while ordinary functions, class instances, DOM nodes, and secret-bearing clients do not. Rendered element trees passed as children are the sanctioned exception, because the tree already crossed as data and its client leaves carry their own code.

Edge cases: compile-time types may be imported either way, a server action reference may cross because the framework substitutes a remote-call stub, and every action argument is client-controlled until validated.`,
    concepts: [
      {
        title: "The boundary is a bundle and trust line, so one interactive fragment should mark the smallest possible island.",
        body: `The kitchen pass explains the price of bad zoning. If the whole restaurant were reclassified as dining room because one table needs a candleside lighter, the knives and inventory records would have to cross into the guest area, and guests would crowd around equipment meant for cooks. The formal rule follows the import graph: a file with the client directive and everything it imports ships to the browser, while a server component and its server-only imports stay on the server and ship only rendered output plus client descendants.

Derivation turns that rule into a drawing exercise. Mark a page client-wide for one toggle button and the page component, its data-fetching helper, and the database module behind the helper all enter browser code, producing either a bundle leak or a runtime refusal when server code meets browser APIs. The trap is treating the directive as a page-level convenience switch.

Repair by shrinking the directive to a leaf component that owns the toggle, keeping the page and its fetching server-side, and passing the product id and price as serializable props. The interactive fragment grows at the pace of its requirements and not one file beyond them.`,
      },
      {
        title: "Only serializable values cross to the browser, and rendered children let a server shell compose inside a client wrapper.",
        body: `A tray can carry a plated dish and a written ticket, but it cannot carry the act of cooking. A function defined in a server parent is cooking instructions in the wrong hands: the browser receives a description of a value, and function behaviour has no faithful plain-data form to reconstruct. Formally, props travelling from a server component to a client component must survive serialisation into the framework payload and reconstruction on the client, so plain data qualifies and ordinary functions, class instances, and live handles do not.

The derivation yields the standard composition pattern. A client wrapper provides layout, theme, or tab behaviour, and the server parent renders a reviews section itself, then passes that finished element tree through the children prop. The wrapper receives an element description it can place, the reviews subtree keeps its server fetching and ships no page JavaScript of its own, and only the wrapper and its client descendants form the island.

The trap is passing a server-written callback such as onSave into a client child and expecting the function body to travel. Put the handler in the client child, or define a server action, whose framework stub is the one function-shaped value designed to cross.

\`\`\`widget
{"kind":"reactrender","preset":"rsc"}
\`\`\`

**Try it.** Switch the \`"use client"\` boundary from Page Root to Interactive Leaf and compare client JS shipped (184 KB → 14 KB) and direct DB access.`,
      },
      {
        title: "Fetching on the server removes a browser waterfall and keeps data-shaped decisions beside the data.",
        body: `A concierge who telephones the kitchen, waits for the answer, relays it to the dining room, and only then asks about dessert creates a queue of people waiting on one another in sequence. A page that fetches in a browser effect after first painting creates the same queue with network flights: HTML arrives empty, JavaScript downloads, a component mounts, a request leaves, and only then can the real content appear. Formally, a server component may await its data source during the server render, so the response can include the fetched facts in the first described tree and sibling server branches can proceed through their own awaits rather than through a client mount sequence.

Derivation is a timeline comparison. Server fetch: request arrives, server awaits the product, tree describes product and client islands receive plain props, browser paints a populated page. Browser effect fetch: shell paints, bundle loads, effect fires, data returns, a second render paints, and every intermediate frame must be designed as a loading state.

The trap is fetching server-owned facts in the browser because a component already has an effect there, duplicating endpoints and caches. Fetch where the data lives, pass plain results down, and let a client island own only interaction state.`,
      },
      {
        title: "A server action is remotely callable code, so validation and authorization inside it form the real security boundary.",
        body: `A bell on the kitchen pass lets any guest summon a cook, which is convenient for ordering and alarming for inventory if the cook honours every request at face value. A server action presented in a tidy form is exactly such a bell: the framework publishes an endpoint the browser can invoke directly, with or without the form, the disabled button, or the hidden field the designer intended. Formally, the action receives arguments the client can forge, so the function must authenticate the session, authorize ownership of the target record, parse and validate every input against a schema or explicit checks, perform the mutation through server-side code, and return only a minimal serializable result.

Derivation shows why interface checks cannot substitute: a shopper edits a hidden price field, submits, and a naive action persists the forged price, because the server treated a browser-supplied number as a fact about its own catalogue. Recompute price, stock, and ownership from server data keyed by an identifier, then validate that identifier. The trap is hiding a button for non-owners and skipping the ownership check, since direct invocation never renders the button.

Treat the action body as a public server function with a private implementation.`,
      },
      {
        title: "After a mutation the view must be made honest again through revalidation, redirect, or returned action state.",
        body: `When the kitchen sells the last plate, the menu board in the dining room is wrong until someone updates it, even though the kitchen itself knows the truth. A mutation changes server facts, while the browser still displays a tree rendered from earlier facts, so completion of the write and honesty of the view are separate events. Formally, a server action can ask the framework to refresh affected routes or cached entries through the revalidation API of the installed framework major, can redirect to a fresh route whose server components render new data, or can return serializable state that a form hook such as useActionState displays beside fields.

Derivation traces the review form: the action validates and inserts, revalidates the product path, and the next render describes the new review list, while a validation failure returns field errors and leaves the typed text for correction. The trap is mutating the database and assuming a client-held prop will refresh on its own, or returning a whole database object that carries fields the browser should never see. Name the freshness mechanism deliberately at the write site, verify the exact API spelling against your installed Next.js major, and keep returned data minimal.

> **Common traps.** Treating a Server Action as "internal trusted code" and skipping auth/authorization checks — any user can invoke a Server Action directly with crafted arguments.

**Quick self-check.** Why can a Server Component query PostgreSQL directly without exposing database credentials to the browser?`,
      },
    ],
    worked: [
      {
        title: "Split a product page by asking each fragment one zoning question.",
        body: `Walk the page from top to bottom and ask of each fragment whether it needs browser interaction or server proximity. The heading, price, and stock line need only the product record: a server component awaits the product service, renders plain facts, and ships no JavaScript for that subtree. The gallery needs hover and keyboard state: a client island receives the image list as an array of plain strings and owns only pointer and focus state.

The buy fragment needs a click handler and cart state: a client island receives the product id and price as serializable props and invokes a server action to place the hold. The reviews list is slow and read-only: a server component nested inside a client tab wrapper through the children prop, so the wrapper supplies tab behaviour while reviews stay server-fetched. Check every crossing: ids, prices, and strings cross; the database client and the formatting function defined beside it never do.

The bundle consequence follows the drawing. Server fragments contribute described markup, three small islands contribute the interactive JavaScript, and the page logic never enters the browser merely because a button needed state.`,
      },
      {
        title: "Trace a secret leak from a convenient client import to its structural repair.",
        body: `Setup: a client component that renders a discount badge imports a pricing helper from a server module, because the helper reads a catalogue table through a privileged database client configured with a service-role secret. Step one follows the import graph: the client directive at the top of the badge file makes the helper module browser code, so the bundler attempts to include the database client and its configuration in the shipped bundle. Step two exposes the outcomes.

In a strict build the server-only import is refused. In a laxer arrangement the code ships with either an undefined secret, breaking the badge, or a real secret in browser-reachable code, which is a credential disclosure rather than a bug report. Repair by moving the boundary, not by renaming variables.

The pricing helper stays in a server component or a server action, the server computes the discount amount as a number, and the client badge receives that number as a prop and formats it for display. Verification is a grep for the secret module name across client-imported files, which must return no reachable paths, plus a page render that shows the badge from server-computed data.`,
      },
      {
        title: "Build a review submission as a server action with validation, ownership, and field errors.",
        body: `Setup: a signed-in shopper writes a review on a product page, and the form must show a sentence beside the rating field when the rating is missing, while preserving the comment text. The client island renders the form, keeps the text locally for correction, and submits through a server action reference. The action begins by authenticating the session and refusing anonymous calls, then reads the form fields and validates the rating as an integer from one to five and the comment length against a stated limit.

On failure it returns a small serializable object naming the rating field and its message, and the form displays that message without losing the comment. On success it confirms the shopper purchased or may review according to product rules, inserts the review through the data layer with the product id taken from a validated route or hidden value that the server rechecks against its catalogue, revalidates the product path, and returns a success state. Attack trace: a forged request changes the product id to another shopper's item, and the ownership and catalogue checks refuse or constrain it before any insert.

The interface never proved anything; the action body did.`,
      },
    ],
    exam: [
      {
        question: "Practice: A server page passes an onDelete arrow function defined in the page to a client button, and the build refuses the prop. Explain the refusal and give two correct designs.",
        answer: `Props crossing from server to client must serialize into plain data and reconstruct on the client, and an ordinary function body has no such plain form, so the boundary rejects it. Design one keeps the handler in the client island, which receives the record id as a serializable prop and calls a server action that performs the deletion after authorization. Design two defines the deletion as a server action itself and passes that action reference, which the framework turns into a remote-call stub on the client. Passing the id and letting client code own the interaction is the everyday pattern; passing travelling code from the server parent is the failing one.`,
      },
      {
        question: "Practice: A checkout order arrived with a price of one cent after a shopper edited a hidden price field in the browser. The team proposes disabling the field and validating its format in the form. Explain why that proposal fails and state the correct repair.",
        answer: `The browser is not a trusted witness. Any shopper can submit a hand-built request to the action endpoint with any price value, formatted perfectly and priced wrongly, because disabling a field and checking format in the form govern only the honest interface path. The repair moves authority into the server action: accept a catalogue identifier, load the product on the server, recompute the price and tax from server data, validate stock and ownership, and persist the server-computed amounts. Client checks remain welcome as kindness for honest shoppers, and they carry no weight as enforcement.`,
      },
      {
        question: "Practice: A developer marks an entire listening page with the client directive to use one piece of toggle state, and the page now fails around its data-fetching helper while shipping far more JavaScript. Diagnose and repair with the serialization rule named.",
        answer: `The directive converts the page file and every import into browser code, so the server data helper is pulled across the boundary and the page subtree ships as JavaScript it never needed. Repair by moving the directive onto a tiny leaf component that owns the toggle, leaving the page and its fetching as server components, and passing the toggle its starting value and the record id as serializable props. Where a client wrapper must surround server-rendered content, pass the server tree through the children prop instead. The serialization rule doing the work is that only plain values and rendered element trees cross, while neighbouring server modules stay behind.`,
      },
    ],
    cheat: [
      "Server component (default): runs on server, may await data and read secrets, ships no JavaScript for its subtree.",
      "Client directive at file top: that file and its imports become browser code with state, effects, handlers.",
      "Server action: async function marked use server; body stays server-side, client receives a callable stub.",
      "Crossing rule: plain serializable values cross; ordinary functions, class instances, DOM nodes, and secrets do not.",
      "Rendered children exception: a server parent can pass its finished tree into a client wrapper as children.",
      "Smallest island wins: mark the leaf that needs interaction, keep shells and fetching on the server.",
      "Fetch where data lives; browser islands receive plain results and own interaction state only.",
      "Action arguments are forged until proven otherwise: authenticate, authorize ownership, validate, recompute facts server-side.",
      "After a write, choose honesty deliberately: revalidate the affected view, redirect, or return field-error state.",
      "Types erase at compile time and may be shared; values and module side effects may not.",
    ],
    recap: `Server and client are two runtimes joined by a narrow, honest border. The server side fetches, checks sessions, guards secrets, and performs mutations; the browser side holds interaction state and renders plain props and finished element trees. The border forbids travelling function bodies and privileged modules, while permitting exactly the two crossings pages need: serializable data downward and server actions invoked upward. Draw the island at the smallest interactive fragment, validate inside the action as if the form did not exist, and refresh the view deliberately after every write.`,
    code: {
      title: "A server action that validates before it writes",
      language: "tsx",
      code: `import { revalidatePath } from 'next/cache';
import { createReviewRecord } from './review-service';

export async function submitReview(formData: FormData) {
  'use server';
  const rating = Number(formData.get('rating'));
  const comment = String(formData.get('comment') ?? '');
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: 'Choose a rating from 1 to 5.' };
  }
  await createReviewRecord(rating, comment);
  revalidatePath('/reviews');
  return { error: '' };
}`,
      explanation: `The directive sits at the start of the function body, so the framework exposes this async function to a client form while the body and the review service stay server-side. The action validates the rating range before any write, returns a small serializable error object on failure, and revalidates the reviews path after the successful insert so the next server render shows the new record. Authentication and ownership checks belong in this body in a real deployment, before the write, using the session the server reads itself.`,
    },
    diagram: {
      title: "React Server vs Client component boundary",
      caption: "Data fetching and heavy libs stay on the server; only interactive leaves ship JS.",
      mermaid: `flowchart TD
  S[Server Component: DB query + Markdown] --> P[Serialized RSC Payload]
  P --> C[Client Leaf: useState + Click Handler]
  C -- Server Action POST --> A[Auth + Zod + DB Mutation]`,
    },
  },
  "web-dev-react-ecosystem-suspense-concurrent-features-and-transitions-in-depth": {
    intro: `Picture a stage play whose scenery department builds sets behind a curtain while actors keep speaking in front of the previous set. The audience watches a coherent scene, a stagehand raises a hand where the new kitchen will appear, and that doorway opens only when the set is ready. A slow reviews branch blocks a whole shop page in the same way a missing curtain would halt the play: navigation, price, and buy button all wait for the slowest branch, although only reviews needed to wait.

A second scene repeats the problem with motion. A shopper types in a search box, and every keystroke demands a full filter across a long list before the field can echo the letter, so typing feels like speaking through honey. Suspense, the formal name for the curtain boundary, lets one branch pause behind a fallback while siblings continue.

A transition, the formal name for the scenery change, marks the next screen as preparatory work the current screen survives. This lesson places boundaries by what a shopper should see first, keeps promises stable, and separates urgent echoes from expensive results.`,
    prereq: `Recall React Fundamentals for the React 19 use hook reading a promise to the nearest Suspense boundary, for pure renders that React may pause or replay, and for effects running after commit. Recall Next.js for streaming with Suspense boundaries and loading placeholders around slow server branches. Recall React Performance Optimization for render cost, reference identity, and measuring before stabilizing.

The single idea to carry forward is that a boundary catches a pending descendant and shows its fallback instead. If pending-versus-error handling is fuzzy, revisit the use and Suspense sections of React Fundamentals before placing any boundary.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Urgent vs transition | Typing/clicking is urgent; heavy view updates can yield | \`useTransition\` / \`useDeferredValue\` |
| Suspense boundaries | Stream independent slow panels without blocking fast ones | Avoid one giant page-level spinner |
| INP metric | Keep interaction-to-next-paint under 200 ms | Yield to the browser between slices |`,
    foundations: `Concurrent rendering is React's ability to begin rendering work, pause it, discard it, or resume it later without committing a partial result; transitions and suspended branches spend that ability under different rules. Suspense is a boundary written with a fallback prop: it displays the fallback while a descendant is pending, then displays the descendant when its resource resolves. A descendant becomes pending by suspending: client code reading an unresolved promise with the React 19 use hook signals the nearest boundary, and a slow awaited server branch can stream behind the framework boundary.

The fallback replaces the whole subtree it wraps while pending, so it must occupy a sensible place in the layout. A transition is an update scheduled as non-urgent through startTransition, which accepts an update callback, or useTransition, which returns a starter function and an isPending boolean that is true while the update has not committed. React keeps the current screen visible and interactive, and newer urgent input can interrupt the preparation. useDeferredValue takes a value and returns a deferred copy that trails it during urgent renders, then settles to the current value when React renders the expensive subtree; the immediate and deferred values may differ for a few frames by design.

Assumptions: promises handed to use are stable resources from a server parent, a transition, or a cache keyed by query, not minted fresh during render; boundaries handle pending work and not ordinary errors, which belong to error boundaries; and a transition schedules rendering rather than cancelling a fetch already sent.`,
    concepts: [
      {
        title: "A Suspense boundary confines waiting to one branch, so siblings keep showing while the slow branch prepares.",
        body: `The stage curtain for one doorway is the right mental size. The audience still sees the room, the actors, and the lamp; only the kitchen doorway shows a hand declaring that a set is coming. Formally, Suspense wraps a subtree and renders its fallback while any descendant suspends, then swaps in the finished subtree when the pending resource resolves, while ancestors and siblings outside the boundary commit normally.

Derivation is a timeline. Render begins with the shell, the navigation commits, the price branch commits, and the reviews branch suspends on its data, so the boundary shows a reviews-shaped placeholder in the reviews region. When the data resolves, React renders reviews into that same region and removes the placeholder, with no second navigation or full-page reload.

The trap is wrapping the root in one boundary, which converts every slow leaf into a blank page, or wrapping each row of a list, which manufactures dozens of flashing placeholders. Place boundaries around regions a shopper understands as separate: navigation waits for nobody, the critical heading may wait briefly, and long-tail sections stream behind region-shaped fallbacks.`,
      },
      {
        title: "A promise read with use must keep one identity while pending, or every render suspends on fresh work.",
        body: `A library hold slip works because one slip refers to one reserved book. Tearing up the slip and writing a new request each time a reader asks converts a single wait into an endless series of first requests. The formal rule for the React 19 use hook is identity: the hook reads a resource such as a promise, and React suspends to the nearest boundary while that exact promise is pending, then returns its resolved value on later renders.

Derivation exposes the faulty pattern. A client component creates a fetch promise inside its render body and passes it to use in the same render. The component suspends, the promise resolves, React rerenders, the body mints a second promise for the same logical query, and the boundary appears again.

Repeat the cycle and the fallback never settles, although the network answered long ago. The trap is treating use like an effect fetch that naturally refires, because effect bodies are protected by dependency lists while render bodies run on every pass. Mint the promise where its identity is governed: a server parent passes one promise down, a cache library returns the keyed promise for a query, or an event or preload step creates it once and stores it.

Stability of the resource is the feature that makes suspension terminate.

\`\`\`widget
{"kind":"reactrender","preset":"suspense"}
\`\`\`

**Try it.** Compare wrapping a heavy filter update in \`startTransition\` vs an urgent state update to see how keystrokes stay under 16 ms.`,
      },
      {
        title: "Transitions keep the current screen interactive by treating the next screen as interruptible preparation.",
        body: `Scenery crews rebuild the stage during the interval scene, and if a late change to the script arrives, the crew abandons the half-built set and follows the new instruction, while the audience has watched an uninterrupted interval. A transition gives a state update that same status. Formally, startTransition marks updates scheduled inside its callback as non-urgent; React may prepare that render in the background, keep the last committed screen visible and interactive, and discard the preparation if newer urgent input makes it stale. useTransition exposes isPending so the interface can show a quiet progress note without replacing the working screen.

Derivation follows a tab switch over a heavy panel: the click starts a transition, the old panel stays readable, the pending flag rises, and the new panel replaces the old only when prepared. The trap is wrapping the urgent echo of typing in a transition, which defers the very feedback the mechanism exists to protect, or expecting a transition to cancel a fetch already sent, since the transition schedules rendering and the request continues on its own terms. Mark expensive result changes transitional, and let letters, toggles, and confirmations commit urgently.`,
      },
      {
        title: "useDeferredValue lets an expensive subtree render against the previous value while the urgent value moves ahead.",
        body: `A caption writer in a theatre types the spoken line at once, while the scenery description catches up a breath later, and the audience never misses a word because the fast channel and the complete channel serve different needs. useDeferredValue creates that split inside one component. Formally, the hook returns a deferred value that initially equals the current value, trails it while an urgent render is in progress, and settles to the current value in a later render devoted to the deferred subtree. Derivation traces a search field over a long list.

A keystroke updates the query state urgently, so the input echoes on time. The list filters against the deferred query, which during the urgent render still holds the previous text, so the old results remain stable instead of half-filtered. React then renders with the settled deferred query and replaces the list in one coherent pass.

The trap is using the deferred value where freshness is the product, such as the characters in the field itself or a price total the shopper must trust instantly, and mistaking the hook for a timer-based debounce. A deferred value settles as soon as rendering capacity allows, which is the correct contract for protecting input latency rather than delaying answers by a fixed wait.`,
      },
      {
        title: "Boundary placement is a perception decision, because the fallback is what the shopper believes the page is doing.",
        body: `A single raised hand at the kitchen doorway tells the audience that work continues elsewhere. A curtain over the entire stage tells them the play has stopped, even when actors stand ready in costume. Every fallback makes such a claim to the person looking at the screen.

Formally, a boundary replaces its wrapped subtree with the fallback while pending, so the granularity of boundaries decides what disappears during waiting: a root boundary erases the shell, a region boundary erases one section, and a boundary around a whole list erases the list while a boundary around each row fragments progress into flashes. Derivation prices the extremes on a dashboard. One root fallback over navigation, chart, and table yields a blank viewport until the slowest query resolves.

Dozens of per-row boundaries yield a shimmering table whose shape keeps changing. The trap is placing boundaries by code convenience, around whichever component happened to suspend first. Place them by reading order instead: shell and navigation outside any slow boundary, each independently understandable region behind its own boundary, fallbacks shaped like the coming content, and errors routed to a nearby error boundary so a failed region does not masquerade as a loading one.

> **Common traps.** Putting a single \`<Suspense>\` around the entire page so one slow recommendations query hides the fast product header and Buy button.

**Quick self-check.** What is the practical difference between \`useTransition\` and \`useDeferredValue\` when you do vs do not own the \`setState\` call?`,
      },
    ],
    worked: [
      {
        title: "Stream a product page so the shell and price appear before slow reviews.",
        body: `Setup: a product page has instant navigation, a product record that resolves promptly, and a reviews branch that awaits a slow aggregation. Faulty trace with one boundary at the page root: rendering suspends at reviews, the root fallback replaces the entire page, and the shopper stares at a generic spinner while navigation and price, both already available in principle, remain hidden behind the slowest branch. Repaired trace draws three regions.

The shell and navigation sit outside every boundary and commit first. The price branch renders from the promptly resolved product and commits next. The reviews branch sits inside its own Suspense boundary, so its suspension shows a reviews-shaped placeholder, a heading line with reserved height, in the reviews region only.

When the aggregation resolves, React renders the review list into that region and the placeholder leaves, while the heading and buy button never moved. Verification by timeline: the shopper can read the price and start interacting with the gallery during the interval when reviews are pending. The design rule that produced the trace is to wrap the slow region, never the page, and to shape the fallback like the content it stands for.`,
      },
      {
        title: "Keep search typing responsive while a long result list filters in the background.",
        body: `Setup: a search field and a list of catalogue names share one query state in a naive component, and filtering the list costs enough that every keystroke visibly delays the field echo. Step one separates the channels. The input reads and writes the urgent query state directly, so each letter commits on the keystroke that produced it.

Step two derives the visible list from useDeferredValue applied to the query, so during the urgent render the list still filters by the previous query and the old results stay on screen, fully formed. Step three marks the category buttons transitional with useTransition, and the pending flag drives a small note beside the list instead of a spinner that erases results. Trace three rapid keystrokes: the field shows the full typed text immediately, the list holds the prior result set through the first frames, one deferred render then applies the settled query and category together, and any newer keystroke arriving mid-preparation supersedes the stale preparation rather than queueing behind it.

Wrong approaches fail distinctly for the record: a fixed timer debounce delays even the settled answer and still blocks on the filter pass when it fires, while transitioning the query state itself delays the echo that the shopper uses to trust the field.`,
      },
      {
        title: "Diagnose an endless fallback caused by a promise minted during render.",
        body: `Setup: a client component receives an item id, creates a load promise for that id inside its render body, and reads the promise with the use hook under a Suspense boundary with a loading fallback. Trace the sequence as four recorded events. Render one mints promise A and suspends, so the fallback shows.

Promise A resolves through the cache or network, and React rerenders the boundary subtree. Render two executes the same body and mints promise B for the identical logical query instead of reusing promise A, so suspension begins again and the fallback returns. Render three mints promise C, and the cycle repeats with each resolution, which matches the shopper report of a loading panel that never settles while the network tab shows completed requests.

Repair governs identity at the source. A server parent creates the promise once and passes it as a prop, or a cache library keyed by the item id returns one promise per id, and the client component reads that stable resource with use. New trace: render one suspends on the single promise, the promise resolves, later renders read the resolved value from the same resource, and the fallback appears exactly once per id change.`,
      },
    ],
    exam: [
      {
        question: "Practice: A dashboard blanks entirely whenever one slow widget loads, even though the navigation and a fast chart are ready. The team proposes raising the widget timeout. Explain the structural fault and the repair, including where errors belong.",
        answer: `A single boundary near the root replaces every descendant with its fallback while the widget suspends, so ready siblings are hidden by the slowest branch regardless of timeout lengthening, which only reduces how often the blanking is noticed. Repair by moving the boundary to wrap the slow widget alone, with a widget-shaped fallback, leaving navigation and the fast chart outside it to commit on their own schedules. Errors raised by the widget are not pending states and are not caught by that boundary, so an error boundary near the widget presents a failed-widget message while the rest of the dashboard stays usable. Timeout changes treat a symptom measured in seconds; boundary placement removes the mechanism.`,
      },
      {
        question: "Practice: Typing in a search box over ten thousand rows lags on every character in production. A teammate suggests debouncing the input by 500 milliseconds as the record size grows, and another suggests wrapping the keystroke state update in a transition. Evaluate both and give the mechanism that repairs the feel.",
        answer: `Debouncing the input delays the settled query and the echo together, so the field still feels unresponsive about what was typed, and when the timer fires the full filter pass still blocks that frame. Wrapping the keystroke update in a transition defers the input echo itself, which is the urgent surface the repair exists to protect. The repairing split keeps the query state update urgent, filters the list from useDeferredValue of the query so the previous results stay coherent while React prepares the new pass, and marks heavier category changes transitional with a pending indicator. Newer keystrokes supersede stale preparation instead of queueing, and the field never waits for the list.`,
      },
      {
        question: "Practice: An interviewer shows a component that calls use on a promise created in its own render body and asks why the fallback loops. Give the identity explanation and two correct promise sources.",
        answer: `Each render mints a new promise for the same logical work, and use suspends on the exact promise it was handed, so resolution triggers a rerender that manufactures another pending promise and suspends again. The loop ends only when promise identity is governed outside the render body. Correct source one is a server parent component that creates the promise once and passes it to the client as a prop, letting use read it to resolution.

Correct source two is a cache library keyed by the query or id, returning one stable promise per key, with the component suspended under a boundary that also has an error boundary for failures. Creating the fetch inside render under use fails because render bodies repeat by design.`,
      },
    ],
    cheat: [
      "Suspense boundary: shows fallback while a descendant pends, then swaps in the finished subtree; siblings outside continue.",
      "Boundary granularity is perception: never wrap the root for one slow leaf; wrap the understandable region.",
      "use(promise) needs one stable promise identity; a promise minted per render suspends forever.",
      "Stable sources: a server parent prop, or a cache keyed by query or id; errors go to error boundaries, not fallbacks.",
      "Transition: marks the next screen as interruptible preparation; the current screen stays visible and interactive.",
      "useTransition pending flag narrates preparation without erasing the working screen.",
      "Urgent stays urgent: input echo, toggles, and confirmations commit now; expensive results may trail.",
      "useDeferredValue: the expensive subtree renders against the previous value, then settles; it is scheduling, not a timer.",
      "Transitions schedule rendering; they do not cancel fetches already sent, so abort stale work explicitly where needed.",
      "Shape fallbacks like their content and reserve their space; a blank spinner at the root wastes ready siblings.",
    ],
    recap: `Concurrent React separates work that must be seen now from work that may prepare: a Suspense boundary confines waiting to the region that is actually waiting, a stable promise lets that wait finish exactly once, a transition keeps the current screen alive while its replacement prepares, and a deferred value lets expensive subtrees trail urgent input. Errors remain a separate channel handled by error boundaries, and no mechanism here cancels a request already sent. Place boundaries by reading order, keep urgent echoes urgent, and let everything else stream, defer, or prepare behind a fallback that honestly describes the content coming.`,
    code: {
      title: "Urgent typing, deferred filtering, transitional category changes",
      language: "tsx",
      code: `import { useDeferredValue, useState, useTransition } from 'react';

type Item = { name: string; category: string };

export function ItemSearch({ items }: { items: Item[] }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [isPending, startTransition] = useTransition();
  const deferredQuery = useDeferredValue(query);
  const visible = items.filter((item) =>
    (category === 'All' || item.category === category) &&
    item.name.toLowerCase().includes(deferredQuery.toLowerCase()));

  return (
    <div>
      <input value={query} onChange={(event) => setQuery(event.target.value)} />
      <button onClick={() => startTransition(() => setCategory('Tools'))}>Tools</button>
      <p>{isPending ? 'Updating...' : category + ': ' + visible.length + ' results'}</p>
      <ul>{visible.map((item) => <li key={item.name}>{item.name}</li>)}</ul>
    </div>
  );
}`,
      explanation: `Typing updates query urgently, so the input echoes on each keystroke, while the list filters by the deferred query and briefly keeps showing coherent previous results. A category change runs inside startTransition, so the old list stays visible with isPending narrating the preparation instead of a spinner replacing the screen. The settled pass then applies the deferred query and the transitional category together, and the label reports the filtered count for the active category.`,
    },
    diagram: {
      title: "Urgent input vs interruptible transition rendering",
      caption: "Keep typing instant while heavy views stream inside Suspense boundaries.",
      mermaid: `flowchart LR
  K[Keystroke] --> U[Urgent State: Input reflects in < 16ms]
  K --> T[startTransition: Heavy List yields to browser]
  T --> SB[Suspense Boundary streams when ready]`,
    },
  },
};
