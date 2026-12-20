import type { TopicLesson } from "../topicLessons.js";

/**
 * Interview and Career Launch — 5 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const interviewAndCareerLaunch: Record<string, TopicLesson> = {
  "web-dev-interview-and-career-launch-dsa-patterns-for-web-interviews": {
    intro: `Imagine you are asked to sort a pile of delivery notes while customers wait, and a supervisor watches how you organise the pile, not only whether the last note ends up in the right place. That is the experience of a coding interview in many web development processes: the problem is a vehicle, and the organisation of your thinking is part of what is being examined. The formal name for the preparation is data structures and algorithms in interviews.

A data structure is a named way of storing values so that finding, adding, or removing them has a predictable cost. An algorithm is a numbered procedure that transforms input into output. A pattern is a reusable procedure shape, such as sliding a window across an array, that fits many differently worded questions.

In this chapter you will learn to read a prompt for its input shape and its goal verb, state a correct slow method first, recognise when a window, two pointers, a hash map, a breadth-first search, a depth-first search, or a heap removes the main waste, code that method in JavaScript, and test it on empty, duplicate, and boundary inputs while explaining the cost in time and memory.`,
    prereq: `Recall from Modern JavaScript that an array stores indexed values in order and a Map stores key-to-value pairs with fast lookup by key. Recall from Testing JavaScript Applications that a small example worked on paper exposes a wrong rule before code exists. Recall from Scope, Closures and Lexical Environments in Depth that helper functions keep local variables private.

If arrays or Map lookup feel shaky, reread Modern JavaScript first. Carry this idea: every pattern here is a loop with a memory discipline attached.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Big-O fluency | Know O(1), O(log n), O(n), O(n log n), O(n²) | State both time and space |
| Core patterns | HashMap · Two Pointers · Sliding Window · BFS/DFS · Heap | Recognize the pattern before coding |
| Dry-run habit | Trace edge cases (\`[]\`, \`[x]\`, duplicates, negatives) aloud | Before hitting Run |`,
    foundations: `Formal vocabulary, defined once. An array is an ordered list in which position i can be read directly, so reading one element costs constant time while scanning all elements costs time proportional to the length n. Big O notation describes how cost grows as input grows: O(n) means one pass, O(n log n) means each element passes through a halving process such as sorting, O(n squared) means nested work for each pair, and O(1) extra space means memory does not grow with input.

A hash map is a table that turns a key into a bucket, giving average constant-time lookup under the assumption that keys spread evenly across buckets; worst cases degrade when many keys collide in one bucket. A graph is a set of vertices (nodes) joined by edges (connections); adjacency lists store each vertex with its neighbours. A queue is first-in, first-out storage used by breadth-first search (BFS), meaning exploration spreads level by level from a start vertex.

A stack is last-in, first-out storage used by depth-first search (DFS), meaning exploration dives along one path before backtracking. A heap is a tree that always exposes the smallest or largest element at its root, so extracting that extreme repeatedly costs logarithmic time per extraction. Assumptions must be stated aloud in interviews: is the array sorted, are values only positive, can duplicates appear, and is the graph directed?

Edge cases that change the correct pattern are empty input, a single element, all identical values, negative numbers that break a shrinking window, and disconnected graphs whose vertices no path reaches.`,
    concepts: [
      {
        title: "Pattern recognition begins with input shape and goal verb, not with memorised answers.",
        body: `Mental model: a prompt is a delivery label. The input shape tells you what storage you are given, and the goal verb tells you what motion is required. Formal rule: name four things before writing code — the container (array, string, graph, or stream of values), whether it is sorted, whether duplicates are allowed, and whether the answer is a value, a count, a position, or a path.

Derivation: each named fact eliminates whole families. A sorted array invites two pointers moving inward because order lets you discard a side. An unsorted array with a pair target invites a hash map because order cannot be trusted but lookup can replace rescanning.

A grid or network of connections invites BFS or DFS because the problem is reachability across edges. A request for the k largest values invites a heap because you need extremes repeatedly without sorting everything. Trap: memorising a famous solution by its story ('the two-sum problem') fails when the wording changes one fact, such as forbidding extra space or requiring indices instead of values.

Read the label every time and the pattern usually selects itself.`,
      },
      {
        title: "A sliding window turns repeated rescanning into one pass over a contiguous segment.",
        body: `Mental model: a train window of fixed width slides along a row of seats. Formal rule: maintain a left edge and a right edge such that the slice between them always satisfies the condition you care about; advance the right edge to admit each new element once, and move the left edge only when the condition breaks, removing each element at most once. Derivation: a brute-force method examines every starting position and rescans its segment, so elements are read again and again.

The window reads each element twice at most, once entering and once leaving, which is why total work falls from quadratic to linear in the usual fixed-window and positive-number cases. The same motion answers questions phrased as contiguous segment, subarray, substring, at most k distinct values, or sum within a limit. Trap: the shrinking condition must be reversible by removing from the left.

With negative numbers, adding an element can reduce a sum, so a sum limit no longer shrinks monotonically, and a window that assumes it does will skip valid answers. State the positivity or monotonicity assumption before you code, and test a negative case out loud.

\`\`\`widget
{"kind":"interviewlab","preset":"dsa"}
\`\`\`

**Try it.** Click \`Slide Window →\` to watch \`L\` and \`R\` advance in O(n) time by adding the incoming element and subtracting the outgoing element.`,
      },
      {
        title: "Two pointers and hash maps remove nested loops by exploiting order or lookup.",
        body: `Mental model: two pointers are two fingers on a sorted line, and a hash map is a labelled coat check where each ticket finds its coat in one step. Formal rule for two pointers: on a sorted array, place one finger at each end; compare the combined value with the target; if the sum is too small move the left finger inward to raise it, if too large move the right finger inward to lower it. Each move discards an element that cannot participate in any later pair, so the scan is linear.

Formal rule for hashing: store each seen value with its index, then for a new value compute the exact complement needed and look that complement up before inserting the new value. Derivation: order lets a sorted scan discard candidates permanently; hashing lets lookup replace the inner loop of a nested search. Trap: two pointers on unsorted data discard the wrong side and miss answers, while a hash map used for order-dependent questions throws away the very structure that made a linear scan possible.

Match the tool to the stated assumption, and say that match in one sentence.`,
      },
      {
        title: "BFS guarantees shortest steps in unweighted graphs, while DFS spends memory on depth.",
        body: `Mental model: BFS is ripples spreading from a stone dropped in a pond, reaching every nearby point before any far point. DFS is walking a maze corridor to its end, backtracking at dead ends, and only then trying the next corridor. Formal rule for BFS: seed a queue with the start vertex, mark it visited when enqueued, then repeatedly remove the front vertex and enqueue its unvisited neighbours.

Because vertices leave the queue in order of distance from the start, the first time the target is removed its step count is minimal. Formal rule for DFS: use a stack or recursion, mark visited on entry, and explore neighbours one branch at a time until the branch is exhausted. Derivation: level order is the guarantee; no vertex at distance d+1 is processed before distance d is finished, which is a proof by induction on levels.

Trap: marking visited at removal time instead of enqueue time lets the same vertex enter the queue many times through different parents. Also, BFS shortest means fewest edges; if edges carry different weights, a weighted method such as Dijkstra is required and BFS answers a different question.`,
      },
      {
        title: "A heap keeps the extreme element available when a question asks for top k repeatedly.",
        body: `Mental model: a heap is a podium staffed by the current champion. Formal rule: maintain a min-heap of size k (a tree where the smallest stored value sits at the root and each insertion or removal restores that property in logarithmic time). Scan every value once: insert it if the heap is smaller than k; otherwise compare it with the root, and replace the root if the new value belongs among the k largest.

Derivation: sorting all n values costs O(n log n) and answers more ordering than the question asked for. The bounded heap scans once, performs at most one logarithmic replacement per element, and holds only k values, which is the efficient shape for top-k, kth largest, and merging k sorted streams. Trap: a heap gives the extreme at the root, not a fully sorted list.

Interviewers probe this by asking for descending output, so be ready to say that draining the heap yields order at logarithmic cost per extraction, or that a final sort of the k survivors is cheap because k is the small quantity. State which quantity is large and which is small before choosing.`,
      },
      {
        title: "You earn credibility by narrating brute force, pattern, dry run, code, then tests in order.",
        body: `Mental model: an interview answer is a guided tour, and the interviewer is a passenger who needs road signs. Formal rule: restate the input and output with one concrete example, state assumptions and edge cases, describe a correct brute-force method and its cost, name the waste the pattern removes, dry-run the pattern on the example with a small table, code it, then test empty, singleton, duplicate, and boundary cases out loud. Derivation: each stage produces separate evidence.

Restating proves comprehension. Brute force proves correctness is reachable. The pattern statement proves recognition. The dry run exposes off-by-one errors before they become code. Testing proves the code handles the cases the prompt permits. Trap: silent coding followed by a correct final answer hides every stage, so a small arithmetic slip looks like a reasoning failure and there is no partial evidence to stand on.

Narrating the tour also gives the interviewer legal moments to correct a misread requirement early, which rescues more candidates than any memorised trick.

> **Common traps.** Jumping into code in the first 30 seconds before clarifying constraints (\`n ≤ 10^5\`? negative numbers? sorted?) and ending up halfway through an O(n²) approach that times out.

**Quick self-check.** How do you recognize when a contiguous subarray problem can be solved in O(n) with a Sliding Window instead of O(n²) nested loops?`,
      },
    ],
    worked: [
      {
        title: "Sliding window: maximum sum of any three consecutive values in [2, 1, 5, 1, 3, 2].",
        body: `Brute force first: for each start position, add three values; there are four valid starts, each costing three additions. Window method: take the first three values, 2 + 1 + 5 = 8, record 8 as the best. Slide right edge to value 1 at index 3 and left edge past 2: subtract the leaving 2, add the entering 1, giving 1 + 5 + 1 = 7.

Slide again: subtract 1, add 3, giving 5 + 1 + 3 = 9 as the new best. Slide again: subtract 5, add 2, giving 1 + 3 + 2 = 6. End of array, best recorded is 9. Steps visible: one initial sum of three additions, then each slide costs one subtraction and one addition, so seven arithmetic operations replace twelve, and the gap grows quadratically on longer arrays.

Edge check: an array shorter than the window size has no valid segment, so the function returns null or 0 by the stated contract, never a partial sum presented as a full window.`,
      },
      {
        title: "BFS on a friendship graph finds fewest introductions from Ana to Dee.",
        body: `Graph as adjacency lists: Ana connects to Ben and Cara; Ben connects to Ana and Dee; Cara connects to Ana and Eli; Dee connects to Ben; Eli connects to Cara. Goal: fewest edges from Ana to Dee. BFS steps: queue starts as [Ana], distance of Ana is 0. Remove Ana, enqueue Ben and Cara with distance 1.

Remove Ben, enqueue Dee with distance 2 because Ben to Dee is an edge; Ana already visited. Remove Cara, enqueue Eli with distance 2. Remove Dee next in queue order, distance 2 recorded, and the search can stop because level order guarantees no shorter path exists: distance 1 contained only Ben and Cara, neither is Dee.

Path reconstruction follows parent pointers: Ana to Ben to Dee, two edges. Why the queue discipline matters: a stack-based DFS might walk Ana to Cara to Eli first and report nothing about shortest distance even when it eventually finds Dee, because depth-first order carries no distance guarantee. Visited marking at enqueue time prevents Ben from being queued again by Cara later.`,
      },
      {
        title: "Hashing plus a bounded heap: the two most frequent values in [1, 1, 1, 2, 2, 3] with k = 2.",
        body: `Step 1, count with a hash map: scan values, storing 1 with count 3, 2 with count 2, and 3 with count 1. Step 2, keep a min-heap of size 2 keyed by count, holding the current top two. Insert (1, count 3); insert (2, count 2); the root is now the smaller count, 2.

Next entry (3, count 1) does not beat the root, so it is discarded. Result set is {1, 2}. Draining the heap gives 2 then 1 if extracted in ascending order by repeated root removal, so say aloud that the heap yields a set with cheap extremes, and sort the two survivors for display order if the prompt wants descending order.

Contrast with sorting pairs by count: correct here, but it orders every distinct value when only k were needed. Edge cases named before coding: k larger than the number of distinct values returns all distinct values; empty input returns an empty result; ties in count need a stated tie-break rule such as smaller value first, because otherwise two correct programs can return different answers to the same prompt.`,
      },
    ],
    exam: [
      {
        question: "Practice: find the length of the longest substring without repeating characters in the string abcabcbb. Give the window solution and explain why restarting the scan at each character is wasteful.",
        answer: `Practice solution: maintain a window [left, right] and a map from character to its last index. Move right across a, b, c with no repeats, window length 3. At the second a, its previous index 0 is inside the window, so move left to 1 and discard the old a; window is bc a in positions 1 to 3.

Continue with b: previous b at index 1 lies inside, move left to 2. At the second b near the end, move left past the earlier b. The maximum window length seen is 3, matching abc and bca. Restarting at every character rescans the same substrings repeatedly, giving quadratic time on long repetitions; the window reads each character once and moves left at most once per character, giving linear time.

Wrong approach fails because it confuses a correct answer on tiny inputs with an acceptable method on long ones.`,
      },
      {
        question: "Practice: count islands in a grid where land cells marked 1 connect horizontally and vertically. Why does marking visited cells during exploration matter more than the choice between BFS and DFS?",
        answer: `Practice solution: scan every cell; when an unmarked land cell is found, count one island, then explore all connected land by BFS with a queue or DFS with a stack, marking each cell visited as it is enqueued or entered. Marking is the correctness core: without it, neighbours requeue each other forever, or each land cell is counted as a new island. BFS versus DFS changes search order and memory shape — queue memory grows with frontier width, stack memory grows with path depth — but both count the same connected components because both exhaust the component before the outer scan resumes.

A recursion-based DFS can overflow the call stack on very large grids, which is the practical reason to prefer an explicit stack there. Diagonal connection must not be assumed; the prompt defines adjacency, and inventing diagonals changes the answer.`,
      },
      {
        question: "Practice: return the kth largest element of [3, 2, 1, 5, 6, 4] with k = 2, and defend a bounded heap against reading the whole array into a sort.",
        answer: `Practice solution: keep a min-heap of size k holding the k largest seen so far. Insert 3, then 2; root is 2. Value 1 is smaller than the root, so it is skipped. Value 5 replaces root 2, heap now holds 3 and 5 with root 3. Value 6 replaces 3, root becomes 5. Value 4 is smaller than root 5 and is skipped.

Root 5 is the second largest, which matches the sorted order 6, 5, 4, 3, 2, 1. Sorting the whole array is correct but does the work of ordering n elements when only k extremes were requested; on a long stream the heap also bounds memory to k entries while sorting needs storage proportional to n. The heap answer fails if k exceeds the array length, so that boundary is checked and stated, not discovered by a crash.`,
      },
    ],
    cheat: [
      "Read the label first: container, sorted or not, duplicates allowed, value or indices or path.",
      "Sliding window: right edge admits once, left edge removes once; needs a reversible condition.",
      "Two pointers: sorted array only; each move discards a candidate that can never pair later.",
      "Hash map: store value with index, look up the exact complement before inserting the new value.",
      "BFS: queue plus visited-at-enqueue; level order is the shortest-path proof for unweighted edges.",
      "DFS: stack or recursion; explores one branch fully; good for components, silent on distance.",
      "Heap: bounded size k for top-k; root is the extreme; a heap is not a sorted list.",
      "Complexity sentence template: time because each element enters and leaves once; memory because the map holds n entries.",
      "Edge cases to say aloud: empty, single element, duplicates, negatives, disconnected graph, k beyond length.",
      "Tour order: restate, brute force, pattern, dry-run table, code, then boundary tests out loud.",
    ],
    recap: `Interview coding rewards recognition over recall. Name the container and its ordering, state a correct slow method, identify the waste, then choose the pattern whose discipline removes that waste: a window for contiguous segments, pointers for sorted pairs, a hash map for lookup, BFS or DFS for graph reachability, and a bounded heap for repeated extremes. Narrate each stage, dry-run on a tiny case, and test the boundaries the prompt permits.`,
    code: {
      title: "Three patterns, mental-run ready",
      language: "javascript",
      code: `// Pattern 1: sliding window, maximum sum of a fixed-size segment
function maxWindowSum(arr, k) {
  if (k <= 0 || k > arr.length) return null;
  let sum = 0;
  for (let i = 0; i < k; i++) sum += arr[i];
  let best = sum;
  for (let i = k; i < arr.length; i++) {
    sum = sum - arr[i - k] + arr[i];
    if (sum > best) best = sum;
  }
  return best;
}
// Run: maxWindowSum([2, 1, 5, 1, 3, 2], 3) returns 9.

// Pattern 2: hash map two-sum, returns indices or null
function twoSumHash(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return null;
}
// Run: twoSumHash([2, 7, 11, 15], 9) returns [0, 1].

// Pattern 3: BFS shortest steps in an unweighted graph
function bfsSteps(graph, start, target) {
  if (start === target) return 0;
  const visited = new Set([start]);
  const queue = [[start, 0]];
  let head = 0;
  while (head < queue.length) {
    const pair = queue[head];
    head++;
    const node = pair[0];
    const dist = pair[1];
    const neighbours = graph[node] || [];
    for (const next of neighbours) {
      if (visited.has(next)) continue;
      if (next === target) return dist + 1;
      visited.add(next);
      queue.push([next, dist + 1]);
    }
  }
  return -1;
}
// Run: bfsSteps({ Ana: ['Ben', 'Cara'], Ben: ['Ana', 'Dee'], Cara: ['Ana'], Dee: ['Ben'] }, 'Ana', 'Dee') returns 2.`,
      explanation: `The window subtracts the leaving value and adds the entering value, so each slide costs constant work after the first sum. The hash map looks up the complement before inserting, which prevents pairing an element with itself. BFS marks visited at enqueue time and the head index avoids the cost of removing from the front of an array repeatedly. Run each example by hand once before trusting it.`,
    },
    diagram: {
      title: "From prompt to pattern",
      caption: "Read the label, state the slow method, then let the container choose the pattern.",
      mermaid: `flowchart TD
  P[Prompt read aloud] --> S[Slow correct method]
  S --> C{Container and order}
  C -->|contiguous segment| W[Sliding window]
  C -->|sorted pairs| T[Two pointers]
  C -->|lookup needed| H[Hash map]
  C -->|graph reachability| B[BFS or DFS]
  C -->|k extremes| K[Bounded heap]`,
    },
  },
  "web-dev-interview-and-career-launch-take-home-assignments-strategy-and-execution": {
    intro: `Imagine a violinist auditioning: the panel owns the instrument, the printed music, and the grading sheet, yet the performance reveals touch, judgement, and whether the player listens while playing. A take-home assignment plays that panel role for web developers. The employer supplies a brief (the written requirements), a deadline, and often a starter repository, then you work unsupervised and return a small running product plus the record of how you built it.

The formal name is an unsupervised work-sample task, and its purpose is evidence about real working habits: how you scope uncertain requirements, choose a boring or ambitious architecture, handle errors, test your own work, and explain decisions afterward. Strategy means reasoning about what a reviewer can verify from the returned artefact under limited attention, using reasons tied to the brief itself rather than rumours about any particular company. In this chapter you will learn to turn a brief into an ordered plan, build a thin end-to-end slice first, spend polish where the reviewer journey touches it, write a README that teaches, and present choices as tradeoffs with named alternatives.`,
    prereq: `Recall from React Fundamentals that a component renders from state, the data that changes what the user sees. Recall from REST and GraphQL APIs that an API contract defines endpoints and request and response shapes two programs honour. Recall from Git and GitHub Workflow that small commits form a readable decision history.

Recall from Testing JavaScript Applications that a test compares actual output with expected output. If state or contracts feel distant, reread React Fundamentals and REST and GraphQL APIs first. Carry this: a reviewer reads your repository like a user reads your interface, and sequence and clarity decide whether substance gets seen.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Timebox strictly | Ship a rock-solid vertical slice first, then polish | Never submit a half-broken "ambitious" app |
| README craft | 1-command run steps, architecture diagram, tradeoffs, "what I'd do next" | Reviewers read README first |
| Tests & states | Loading/error/empty states + 5 high-signal tests | Proves production habits |`,
    foundations: `Formal vocabulary, defined once. A brief is the written specification: required features, constraints such as time allowance or permitted libraries, and the delivery format, usually a repository link. Scope is the boundary of what you will build, stated as three lists: required (must work), stretch (add order if time remains), and out (named exclusions with a reason).

Architecture is the arrangement of code into parts with responsibilities: presentation components, a data layer that fetches or mimics fetching, and pure logic such as validation helpers. A thin slice, also called a vertical slice, is the smallest route from user action to visible result running through every layer, for example add a task -> stored -> rendered in the list. A README is the repository front page: a text file explaining what the project is, how to run it, and how it is organised.

Assumptions must be written down where the brief is silent, such as whether persistence across reloads is expected. Edge cases in assignments are ambiguous requirements, a broken starter dependency, a deadline shorter than the feature list, and data that your demo environment cannot provide, such as a real payment key. Strategy in this chapter means choosing, with stated reasons, what evidence to produce inside those constraints; no claim is made here about any named employer or about universal hiring behaviour.`,
    concepts: [
      {
        title: "Scoping converts a vague brief into an ordered deliverable before any feature is started.",
        body: `Mental model: a brief is a shopping list written by someone who forgot quantities, and scoping is asking three questions before entering the shop. Formal rule: rewrite the brief as required, stretch, and out lists, each item rewritten as a testable sentence. Required means the reviewer can perform the action and see the stated result; stretch means a named enhancement promised only after required items pass; out means an exclusion you state with its reason, such as no real authentication because no credential store exists in the sandbox.

Derivation: an unordered feature list hides dependencies, so effort flows toward the most interesting item while the core journey remains unwired. Ordered lists expose the dependency chain — data must exist before it can be displayed, displayed before it can be filtered. Trap: quietly dropping a required item without naming it.

Reviewers read silence as either carelessness or concealment, while a named exclusion with reasoning reads as judgement. A second trap is copying the brief back as your plan; restating requirements without converting them into buildable, testable sentences changes nothing about what you will do next hour.`,
      },
      {
        title: "A thin end-to-end slice proves the whole journey works before polish begins.",
        body: `Mental model: lay one complete plank from bank to bank before decorating either shore. Formal rule: choose the single most valuable user journey in the brief, then wire it through every layer with the plainest available technology — a form that submits, a data function that stores in memory or local storage, and a list that renders the result. Only after that plank holds weight do you add the second journey, then styling, then extras.

Derivation: most assignment failures are integration failures, where a beautiful component cannot reach data or a data function returns a shape the interface never expected. A thin slice forces the contract between layers to exist early, when changing it costs minutes instead of hours. It also guarantees that at any interruption point, including a hard deadline, the repository contains a working product rather than disconnected fragments.

Trap: building all screens first because screens are visible and satisfying. Five polished pages connected to no data demonstrate drawing ability, not engineering, and the reviewer must then imagine the missing machinery. Integration first, decoration second, is the reliable order.

\`\`\`widget
{"kind":"interviewlab","preset":"resume"}
\`\`\`

**Try it.** Focus your take-home time on verifiable engineering craft: working core flow, clean tests, error states, and a crisp README explaining tradeoffs.`,
      },
      {
        title: "Architecture choices earn trust when each one is stated as a tradeoff against a named alternative.",
        body: `Mental model: every design decision is a door chosen from a corridor of doors, and a reviewer trusts a guide who can say why this door. Formal rule: for each significant choice, write three short lines in the README or code comments — the decision, the alternative rejected, and the requirement that decided between them. Example shape: local storage instead of a network API, because the brief supplies no backend and persistence across reload is a stated requirement.

Derivation: tradeoffs are the substance of engineering judgement. A choice presented without its alternative looks like a default or a habit; a choice presented against an alternative shows comparison, which is the skill being sampled. The named alternative also proves you saw the option space, so a reviewer who would have chosen differently can still see that you chose deliberately.

Trap: reaching for the heaviest familiar stack — a state library, a design system, a backend framework — when the brief needs three screens. Over-building signals that tools are chosen by nostalgia rather than by requirement, and each extra moving part is another place the demo can fail in the reviewer's hands.`,
      },
      {
        title: "Polish priorities follow the reviewer journey: run it, use it, then inspect it.",
        body: `Mental model: a reviewer arrives with three questions in sequence — does it run, does the core journey work, and does the code show care — and polish should answer them in that order. Formal rule: reserve effort in that sequence. First, setup must succeed from a clean state using only the README steps.

Second, the core journey must work with realistic data, show loading and error states, and survive bad input without a blank screen. Third, code organisation, naming, tests, and accessibility details reward inspection. Derivation: failures in the first two stages end the review before later quality can be seen, the same way a shop with a locked door cannot display its interior.

Conversely, perfect tests behind a setup that fails on the reviewer's machine produce no evidence at all. Trap: spending the final hours on animation and pixel spacing while the empty-data state crashes. Visual polish is real craft, but it sits third in the sequence because the reviewer cannot admire a transition on a screen that never rendered.

Label the priority order in your own plan so the last hour is protected by a decision made earlier.`,
      },
      {
        title: "A README and a short presentation turn working code into readable evidence of judgement.",
        body: `Mental model: code is the shop floor, and the README is the signposted tour pinned at the door. Formal rule: the README carries five sections in order — what this is and which brief it answers, how to run it in numbered steps, how the code is organised, the key decisions with their alternatives, and known limits with planned next steps. A presentation, whether live or written, follows the same order in miniature: journey demonstrated first, decisions narrated second, limits acknowledged third.

Derivation: reviewers allocate limited attention to each submission, so the document that routes that attention toward your strongest evidence multiplies the value of the code itself. Named limits also convert weaknesses into evidence, because a limit you found and recorded proves inspection happened. Trap: a README that repeats the brief or lists technologies without purposes.

Saying a project uses a state library states a fact; saying it keeps server data out of local state because the server owns pricing decisions states reasoning. The second sentence is the one a reviewer can hire from.

> **Common traps.** Spending 80% of the timebox configuring custom Webpack/Docker boilerplate and submitting an app whose core user flow crashes on empty input.

**Quick self-check.** What three sections make a take-home README immediately stand out to a senior reviewer?`,
      },
    ],
    worked: [
      {
        title: "Scoping a task-board brief: before, an unbounded wish list; after, three ordered lists.",
        body: `Brief summary for this example: build a task board where a user adds tasks, marks them done, filters by status, and data survives reload. Before, the working notes read as one undifferentiated list: drag and drop, due dates with reminders, user accounts, dark mode, search, labels, statistics page. Nothing is ordered, so the first evening disappears into drag-and-drop animation connected to no storage.

After scoping: Required — add a task with a title, render the list, toggle completion, filter all/active/done, persist to local storage so reload keeps data, show an empty state when no tasks exist. Stretch — due date field displayed on the card, clear-completed action, keyboard shortcut for adding. Out — accounts and sync, because no backend is supplied and the brief never mentions sharing; drag and drop, because ordering logic would consume the time reserved for tests and the README.

Each required item is now testable in one sentence, and the out list protects the deadline by decision rather than by exhaustion.`,
      },
      {
        title: "Building the thin slice, then earning the second journey.",
        body: `Step 1, data layer in plain functions: loadTasks reads and parses stored JSON with a fallback to an empty array; saveTasks writes the array; addTask appends an object with id, title, and done=false. Step 2, interface: a form with a labelled title input and submit button, and a list rendering each task with a checkbox. Step 3, connect: submit calls addTask, saves, and re-renders from the loaded state rather than from a second hand-kept copy.

Verification at this point: add a task, reload the page, the task persists — the plank holds. Step 4, second journey: the filter control sets a status value and the list renders the matching subset derived from the same stored array. Step 5, states: empty list shows a guidance message; blank title is rejected with inline text.

Only now does styling begin. The visible intermediate evidence matters: at the end of step 3 the repository already demonstrates input, storage, retrieval, and rendering, so any later interruption still leaves a gradeable product.`,
      },
      {
        title: "README before and after: a technology list becomes a decision record.",
        body: `Before: a short README reading, in substance, that this is a task board built with a component framework, some styling, and local storage, run with the package manager install and start commands. A reviewer learns the ingredients and none of the reasoning, and must reverse-engineer every choice from the code. After: the same facts organised as a tour.

What: a single-user task board answering the supplied brief, with required journeys listed. Run: three numbered steps including the version note that matters. Organisation: components folder for presentation, a data module owning load and save functions, and pure helper functions for filtering.

Decisions: local storage chosen over a mock API because the brief requires reload persistence and supplies no server; filtering derived from the stored array at render time instead of kept as a second copied list, so the two can never disagree. Known limits: single browser only, no sharing, and the filtering helper is covered by tests while persistence is covered by a manual reload check recorded here. The after version is not longer in spirit; it is the same length spent on reasoning instead of ingredients.`,
      },
    ],
    exam: [
      {
        question: "Practice: a brief asks for a small social feed with posts, likes, comments, profiles, and following, inside a stated four-hour allowance. How do you respond without building everything badly?",
        answer: `Practice solution: convert the brief into required, stretch, and out lists in the first fifteen minutes and share that conversion in the README. Required: render a feed of posts from a data module, create a post, like a post with the count updating, and show an empty state. Stretch: comments under a post.

Out, named with reasons: profiles and following, because they need identity and relationship storage the brief does not supply, and building them as decoration connected to nothing would misrepresent the machinery. Then build the thin slice — create post through storage to rendered feed — before likes. The wrong approach is starting with the profile page because it looks impressive in a screenshot; it consumes the allowance, leaves the core feed unwired, and the reviewer meets decoration first and emptiness second.

Naming exclusions is the professional move that the brief is designed to invite.`,
      },
      {
        question: "Practice: halfway through, the charting library you chose fails to install on a clean machine. Walk through the recovery.",
        answer: `Practice solution: first reproduce the failure from the README steps on a clean checkout, because a defect the reviewer will meet is a defect in the evidence, not an inconvenience to you. Record the exact error. Then decide by requirement: if charts are a stretch item, remove the dependency, delete the chart view, and move the item to known limits with the error named; the core journey is protected.

If charts are required, replace the library with the next simplest option that satisfies the requirement, such as rendering bars with plain styled elements from the same data, and record the substitution and its tradeoff. Verify the clean install again before continuing. The wrong approaches are leaving the broken dependency in place hoping the reviewer uses a different machine, or hiding the failure by keeping source code that cannot run.

Both convert a recoverable incident into a credibility failure.`,
      },
      {
        question: "Practice: a reviewer calls your solution overengineered for a three-screen brief. How do you answer with evidence rather than defensiveness?",
        answer: `Practice solution: agree on the criterion before disputing the verdict. Name the requirement each part serves: the data module exists because persistence and filtering both read the same stored shape; the helper functions exist because they are unit-tested; the component split exists because the list item and the form change for different reasons. Then concede the part that genuinely has no requirement behind it, remove it, and show the smaller structure still passing the same checks.

Evidence-based answers cite requirements and tests; defensive answers cite effort and taste. The wrong approach is defending every abstraction because removing it feels like admitting waste — reviewers rate the ability to simplify under feedback highly, and a smaller honest structure with a recorded decision beats a large structure defended by pride. Close by restating the final scope against the brief, item by item.`,
      },
    ],
    cheat: [
      "First fifteen minutes: rewrite the brief as required, stretch, and out lists of testable sentences.",
      "Name every exclusion with its reason; silence reads as carelessness, a stated limit reads as judgement.",
      "Build the thinnest end-to-end slice first: action, storage, retrieval, rendering, reload check.",
      "Each major choice gets decision, rejected alternative, and the requirement that decided it.",
      "Polish order follows the reviewer: clean setup, working core journey, then code quality details.",
      "Error and empty states are core journey, not decoration; a blank screen ends the review.",
      "README tour: what, how to run, organisation, decisions with alternatives, known limits.",
      "Reproduce failures from a clean checkout and record the exact error before choosing a fix.",
      "Prefer the plainest tool that satisfies the stated requirement; extra machinery is extra failure surface.",
      "Present in the same order: demonstrate the journey, narrate decisions, acknowledge limits.",
    ],
    recap: `A take-home assignment samples working habits through a small running product. Convert the brief into required, stretch, and out lists before building, wire one thin slice from action to rendered result, and let each architecture choice be defended as a tradeoff against a named alternative. Spend polish in the order a reviewer experiences it — clean setup, working core journey, then code inspection — and use the README to route attention toward that evidence, limits included.`,
    code: {
      title: "Thin-slice data layer for the task board",
      language: "javascript",
      code: `const STORAGE_KEY = 'tasks-v1';

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw === null ? [] : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveTasks(tasks) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function addTask(tasks, title) {
  const clean = title.trim();
  if (clean.length === 0) return tasks;
  const task = { id: String(Date.now()), title: clean, done: false };
  return tasks.concat([task]);
}

function visibleTasks(tasks, filter) {
  if (filter === 'active') return tasks.filter((task) => !task.done);
  if (filter === 'done') return tasks.filter((task) => task.done);
  return tasks;
}`,
      explanation: `One module owns persistence, so the interface never touches storage directly. Loading tolerates missing or corrupted data by falling back to an empty list. Adding returns a new array instead of mutating the old one, which keeps rendering predictable. Filtering derives the visible list from the stored array at read time, so there is no second copy to disagree with the first.`,
    },
    diagram: {
      title: "Assignment execution order",
      caption: "Scope first, slice second, polish last — in reviewer order.",
      mermaid: `flowchart TD
  B[Brief received] --> S[Required stretch out lists]
  S --> T[Thin end-to-end slice]
  T --> J[Second journey and states]
  J --> P[Polish in reviewer order]
  P --> R[README decision record]
  R --> V[Present journey decisions limits]`,
    },
  },
  "web-dev-interview-and-career-launch-resume-portfolio-and-github-that-prove-skill": {
    intro: `Imagine two market stalls. The first has a hand-painted sign claiming everything is fresh, but the crates are unlabelled and the scales are hidden. The second stall shows labelled crates, a visible scale, and a notebook of deliveries anyone may inspect. A hiring reviewer faces your stall with limited attention and one question: is there inspectable proof behind the claims?

The formal subject of this chapter is evidence design for a job search. A resume is a one-page summary written for a specific category of role. A portfolio is a curated selection of projects presented with context and decisions. A GitHub profile is the public record of repositories, histories, and contributions attached to your name.

Strategy in this chapter means arranging truthful, verifiable evidence so a reviewer can follow claim to proof in a few steps, using reasoning about readability and verification rather than any invented figure about hiring behaviour. You will learn to write bullets that carry action, artifact, and outcome, to select portfolio pieces that show depth, to keep repositories reviewable, and to tailor documents to a role description without altering facts.`,
    prereq: `Recall from React Fundamentals that a project you built contains components, state, and rendered output a reviewer can open and operate. Recall from Git and GitHub Workflow that commits, branches, and pull requests record how code changed over time, which means your history is itself a document. Recall from Testing JavaScript Applications that test results are countable evidence inside a repository.

If GitHub profile features such as pinned repositories feel unfamiliar, reread Git and GitHub Workflow first. The single idea to carry forward is that every sentence about your skill should end at something a reviewer can click, run, or read.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| XYZ formula | Accomplished [X] measured by [Y] by doing [Z] | Lead with outcome, not duties |
| Live proof | Pinned repos with live URL, 1-min GIF/demo, clean README | Reviewers spend ~15 seconds scanning |
| 1-page discipline | Clean ATS-friendly layout, zero fluff, truthful skills | Every line must be defendable |`,
    foundations: `Formal definitions, stated once. A resume bullet is a compressed evidence sentence with three parts: the action verb naming what you built or changed, the artifact naming the concrete thing (a screen, a service, a test suite), and the outcome stating what became verifiable or possible, expressed in quantities you can recount from the artifact itself, such as number of tests, routes, or measured timings from your own runs. A portfolio piece is a project presented in layers: a one-line purpose, a live demonstration or recorded walkthrough, the source repository, and a short account of the interesting decisions and tradeoffs.

Curated means selected for depth; a portfolio of twelve shallow clones tells a reviewer less than three projects explained well. GitHub hygiene covers the public surface a repository presents: a README with setup steps, a sensible folder structure, meaningful commit messages, and a licence or an explicit statement of intent where relevant. Assumptions: every claim must be literally true, every link must work at review time, and private professional code must be described without disclosing an employers confidential material.

Edge cases: no professional experience yet, so course, personal, and open-source work must be labelled honestly as such; a live demo whose free hosting tier sleeps, so the repository must stand even when the demo is cold.`,
    concepts: [
      {
        title: "Every strong bullet chains a verb, a concrete artifact, and a recountable outcome.",
        body: `Mental model: a bullet is a receipt line, and receipts name the item, the quantity, and the price. Formal rule: open with a precise verb (built, refactored, reduced, added), name the artifact a reviewer could find (checkout form, search endpoint, test suite), and close with an outcome countable from that artifact, such as six routes covered by tests or a bundle measured before and after your change with the tool named. Derivation: vague bullets force the reviewer to trust adjectives, while concrete bullets let the reviewer verify the claim inside the linked repository, converting reading into checking.

Verification is what separates evidence from decoration. Trap: invented or borrowed numbers. An outcome you cannot recount — a percentage lifted from a tutorial, a metric from a team product you did not measure — collapses under the first interview question and damages every true bullet beside it.

A second trap is duty language ('responsible for the frontend'), which describes attendance rather than agency. If a quantity is unavailable, state the honest qualitative outcome: what became possible, what error disappeared, what a user can now do unaided.`,
      },
      {
        title: "A portfolio proves depth by explaining decisions around a few projects, not by displaying many screenshots.",
        body: `Mental model: a portfolio is a guided exhibition, and each exhibit needs a label saying what to notice. Formal rule: for each selected project, present purpose in one sentence, the live artefact or a short recorded walkthrough, the repository, and two or three decision notes in the form decision, alternative, reason. Derivation: screenshots prove a screen existed at capture time; decision notes prove an engineer was present.

A reviewer who follows one project from purpose to tradeoff receives sampled evidence of the exact thinking the role requires, and can predict how you would approach their problems. Trap: volume. Ten cloned applications with identical structures suggest pattern collection without understanding, and each additional shallow piece dilutes attention from the piece that could have carried real proof.

A second trap is the screenshot-only page, where images have expired, links are dead, and the reviewer is asked to admire pictures of software instead of meeting software. Curate downward: fewer projects, each inspectable end to end, each label honest about guidance, tutorials followed, or team contributions.

\`\`\`widget
{"kind":"interviewlab","preset":"resume"}
\`\`\`

**Try it.** Toggle between the Weak task-based bullet and the Strong XYZ Impact bullet to see how metric + scope + engineering mechanism transforms recruiter signal.`,
      },
      {
        title: "GitHub hygiene makes a repository reviewable in the first two minutes a reviewer spends on it.",
        body: `Mental model: a repository is a workshop with the door open; tidy benches and labelled tools decide whether a visitor stays. Formal rule: the landing surface carries a README stating what the project is, how to run it in numbered steps, and how the folders divide responsibilities; commit messages describe the change made, present tense and specific; branches and pull requests, where used, show reviewable increments rather than one arrived-finished dump. Derivation: reviewers sample.

The first screen of a repository is the sample they actually consume, and a clear README with working setup turns that sample into a successful run, after which code inspection feels worthwhile. A history of small, described commits additionally proves incremental working habits that a single upload cannot. Trap: the default generated README or an empty profile, which tell the reviewer the public record was never regarded as a document.

A second trap is exposing secrets, personal keys, or copied material without attribution; hygiene includes removing credentials from history and crediting sources, because carelessness in public is inspectable carelessness.`,
      },
      {
        title: "Tailoring maps a role description verbs onto your evidence without rewriting the facts.",
        body: `Mental model: tailoring is fitting the same suit to a stated occasion, not buying a different suit or sewing on false pockets. Formal rule: read the role description as a list of verbs and objects — builds accessible forms, tests APIs, owns realtime features — then reorder and rephrase your true bullets so the matching evidence appears earliest, and add a short skills summary naming only tools present in your artifacts. Derivation: reviewers scan for relevance before depth, so a bullet demonstrating the advertised verb placed first earns the reading time that a buried bullet never receives.

The facts stay identical; only selection, order, and vocabulary change, which keeps every line defensible in an interview. Trap: keyword stuffing with tools you have merely opened once. A listed technology with no artifact behind it invites the question that exposes the gap, and one exposed gap discounts the honest lines around it.

The ethical boundary and the practical boundary coincide here: claim only what a linked artifact or a narratable personal contribution supports, and label learning projects as learning projects.

> **Common traps.** Listing 35 buzzwords you touched once in a tutorial — interviewers will pick the most obscure one on your resume and ask you to explain its internals.

**Quick self-check.** Rewrite "Built a REST API using Express and MongoDB" into an XYZ impact bullet with concrete scope and mechanism.`,
      },
    ],
    worked: [
      {
        title: "Resume bullet before and after: from attendance to evidence.",
        body: `Before: built an e-commerce site with a component framework and a cart, using a database. The sentence names ingredients, claims ownership of everything, and offers nothing countable; an interviewer can only ask generic follow-ups. After, written for a real personal project and kept recountable: built a three-page shop frontend with cart state persisted in local storage; added a checkout form with inline validation errors tied to each field; covered cart totals and form validation with fourteen automated tests run by the test command; measured the production bundle with the build analyser before and after lazy-loading the product list, recording the sizes in the README.

Every quantity can be checked: pages in the router, tests in the test folder, bundle figures in the README table. Note the honest labels: personal project, local storage, not a production storefront. The rewrite adds no invented achievement; it converts the same work into inspectable statements, which is the entire skill this chapter teaches.`,
      },
      {
        title: "Portfolio page before and after: screenshot gallery becomes a decision exhibit.",
        body: `Before: a grid of six project screenshots with titles such as weather app and todo app, two links dead, no text. A visitor learns that screens existed and nothing about the person. After, one exhibit per project in a fixed label format. Purpose: a booking page for a neighbourhood workshop, built from a client brief in a course project.

Demonstration: live link plus a ninety-second recorded walkthrough, because the free host sleeps and the recording guarantees the reviewer sees the journey. Source: public repository. Decisions: server-rendered pages for the public schedule so content loads without client fetching, with the static alternative rejected because the schedule changes weekly; form errors written beside fields and summarised at the top, following the pattern from the forms chapter; calendar data modelled as dated sessions rather than free text so filtering stays honest.

Limits: no accounts, payments simulated. Two other projects are presented the same way and the remaining experiments are linked in one unadorned list. The page now answers what, proof, thinking, and limits in under a minute per project.`,
      },
      {
        title: "Repository cleanup: turning a working folder into a reviewable record in one pass.",
        body: `Starting state: a project repository whose landing page is the framework default text, whose latest commit reads as an update, and whose setup fails because a node modules folder was committed while the lockfile was not. Cleanup pass, in order: remove committed dependency folders and add them to the ignore file, commit the lockfile, and empty the staging of secrets after rotating any key that was ever committed. Write a README: purpose in two sentences, prerequisites, three numbered run steps verified on a clean clone, folder map in four lines, and a decisions paragraph.

Rename the vague commits going forward by using imperative messages that name the change, such as add empty-state message to task list. Pin this repository on the profile with a one-line description of the skill it evidences. Verify the landing experience as a stranger: fresh clone, follow the README exactly, run the application and the test command.

The repository content did not change in capability at all; its presentation changed from private working folder to public evidence, which is the difference the reviewer actually meets.`,
      },
    ],
    exam: [
      {
        question: "Practice: you have no professional employment history yet. How do you prove skill honestly, and what wording keeps you safe?",
        answer: `Practice solution: use the strongest true artifacts available and label their origin precisely. Course projects, personal builds, open-source contributions, and volunteer work for a community group are all evidence when the label matches the origin: course project built in a team of three with your part named, personal project, contribution fixing a documentation error that a maintainer merged. For each, apply the same bullet discipline — verb, artifact, recountable outcome — because tests written, issues closed, or a working deployed page are countable in any context.

The unsafe move is borrowing the clothing of employment: describing a tutorial clone as production work or inflating a team project into sole authorship. Interviewers routinely ask who else touched the code and what broke along the way; honest labels turn those questions into demonstrations, while invented labels turn them into traps. Lack of employment is a fact to state plainly and surround with proof, which is a credible position, not a confession.`,
      },
      {
        question: "Practice: an interviewer asks you to walk through the improvement figure on your resume and you cannot explain how it was measured. What do you do in the room?",
        answer: `Practice solution: answer honestly in the moment and repair the document immediately after. In the room, say the figure came from a measurement you no longer trust, explain what you actually observed, and offer the verifiable version: the before and after you can reproduce, or the qualitative outcome you can defend. Candour about a weak number preserves credibility for every other claim, whereas inventing a method on the spot usually contradicts the repository in front of both of you.

After the interview, edit the bullet to the defensible form. The wrong approach is bluffing a plausible method under pressure; interviewers test figures precisely because figures are where honesty is cheapest to check and most expensive to fake. Treat the moment as a profiling lesson: any number that survives on your resume should survive a two-minute recount with the artifact open.`,
      },
      {
        question: "Practice: your portfolio links a live demo that is down and a private repository described as available on request. Diagnose the failure and state the fix.",
        answer: `Practice solution: a reviewer following those links meets two dead ends at the exact moment proof was promised. The down demo may be beyond your control, but a recording or a set of screenshots with captions is within it, and the repository must stand alone regardless. The private repository asks for trust without evidence, and trust is the thing the portfolio exists to replace with inspection.

Fix by making the portfolio self-sufficient: public repository with the README verified from a clean clone, a recorded walkthrough of the core journey, and the live link demoted to a bonus labelled as such. If code genuinely cannot be public, present the sanitised excerpt, the architecture notes, and the tests you are permitted to show, with the restriction stated plainly. Evidence obligations do not disappear because hosting is flaky; they move to the most durable artifact you control.`,
      },
    ],
    cheat: [
      "Bullet anatomy: precise verb, concrete artifact, outcome you can recount from the artifact.",
      "Numbers must survive a two-minute recount with the repository open; otherwise rewrite the line.",
      "Portfolio label per project: purpose, demonstration or recording, source, two or three decisions, limits.",
      "Curate downward: three inspectable projects outweigh a gallery of shallow clones.",
      "README first screen: what it is, numbered run steps verified on a clean clone, folder map.",
      "Commit messages name the change; small described increments are themselves evidence.",
      "Tailoring reorders true bullets to match the role verbs; it never adds tools without artifacts.",
      "Label origins honestly: personal, course, team part named, open-source contribution linked.",
      "Every link tested at application time; recordings back up flaky free hosting.",
      "No secrets in history, credit copied material, and confidential employer code stays described, not shown.",
    ],
    recap: `Resumes, portfolios, and GitHub profiles are one evidence system in three sizes. Write bullets as verb, artifact, and recountable outcome; present a few projects as labelled exhibits with demonstrations, source, decisions, and limits; and keep repositories reviewable from their first screen with a verified README and descriptive history. Tailor by reordering true evidence toward the role, label every origin honestly, and let each claim end at something a reviewer can open, run, or recount.`,
    code: {
      title: "Bullet and portfolio-label templates",
      language: "text",
      code: `Resume bullet template:
[Verb] + [artifact a reviewer can find] + [outcome countable from that artifact].
Example shape: Added checkout form validation with per-field errors;
covered totals and validation with fourteen automated tests.

Portfolio label template:
Purpose: one sentence naming the user and the job.
Demonstration: live link, backed by a recorded walkthrough.
Source: repository link, setup verified from a clean clone.
Decisions: decision, rejected alternative, deciding requirement.
Limits: what is absent, simulated, or beginner-scoped, stated plainly.

Repository landing check:
1. Clone fresh. 2. Follow the README exactly. 3. Run the app.
4. Run the test command. 5. Read the folder map against reality.`,
      explanation: `The templates enforce the same discipline at three sizes: claim, proof, thinking, limits. Filling every field with true content is the work; the structure merely refuses to let a field stay vague. Run the landing check as a stranger before publishing any link, because the reviewer experience is the clean-clone experience.`,
    },
    diagram: {
      title: "One evidence system, three sizes",
      caption: "Resume line, portfolio exhibit, and repository must all point at the same inspectable truth.",
      mermaid: `flowchart TD
  R[Resume bullet claim] --> P[Portfolio exhibit label]
  P --> G[Repository and demonstration]
  G --> V[Recountable outcomes]
  V --> T[Tailored ordering per role]
  T --> R`,
    },
  },
  "web-dev-interview-and-career-launch-behavioral-interviews-story-bank-and-communication": {
    intro: `Imagine hiring a violin maker. You cannot listen to a year of concerts, so you ask about one instrument: who chose the wood, what went wrong during varnishing, and what changed afterward. The answers reveal habits that no certificate lists. A behavioural interview works the same way for software teams.

The formal definition: a behavioural interview asks for past episodes — specific occasions when you solved a problem, disagreed, failed, or carried ambiguity — because the working assumption, used as a reasoning strategy here, is that behaviour in a comparable past situation is informative about likely behaviour in a future one. The interviewer cannot watch you work for weeks, so your stories are the sampled evidence, and their structure decides whether the evidence can be followed at all. The standard structure is STAR: Situation, Task, Action, Result.

In this chapter you will build a story bank mapped to common themes, compress context without hiding your own contribution, narrate conflict and failure with diagnosis and repair, fit evidence to the question asked, and close by asking informed questions of your own.`,
    prereq: `Recall from Resume, Portfolio and GitHub that Prove Skill that your bullets name artifacts and outcomes, the raw material episodes are built from. Recall from Git and GitHub Workflow that commit history records decisions and disagreements with dates, an aid for accurate timelines. Recall from React Fundamentals that a concrete project journey, such as a form submitting and failing, supplies specific episode material.

If project evidence feels thin, reread Resume, Portfolio and GitHub that Prove Skill. Carry this: a story is a bullet unfolded into a sequence, with your actions visible.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| 6 core stories | Ownership · Conflict · Failure/Outage · Ambiguity · Tough Tradeoff · Proud Build | Reuse across 95% of prompts |
| "I" not "we" | Credit the team briefly, then state what YOU specifically drove | Interviewers hire you, not your team |
| 2-minute crispness | Deliver the core arc in 2 minutes; invite follow-up depth | Avoid 7-minute monologues |`,
    foundations: `Formal vocabulary, defined once. A behavioural question asks for an episode from your past, usually opened by tell me about a time when. STAR is the narrative scaffold: Situation states the setting in one or two sentences; Task states your specific responsibility inside that setting; Action narrates the steps you personally took, in order; Result states the outcome and what measurably or observably changed.

Ownership means the Action section contains first-person verbs for decisions and work you actually performed, while credit for teammates remains theirs. A story bank is a prepared set of episodes, each indexed by theme, so a question can be matched to the best-fitting episode rather than forcing one favourite story onto every prompt. Common themes are ownership under ambiguity, conflict with a colleague, failure and learning, helping a teammate succeed, prioritising under a deadline, and receiving critical feedback.

Assumptions: stories must be true, names of employers and colleagues can be generalised, and confidential details stay out while structure and actions remain discussable. Edge cases: no professional episodes yet, so school teams, open-source work, volunteer projects, and personal builds supply legitimate material when labelled as such in the telling; a question with no matching episode, answered by the nearest honest episode plus a stated gap.`,
    concepts: [
      {
        title: "STAR works because it separates compressed context from visible personal agency.",
        body: `Mental model: Situation and Task are the stage directions, Action is the performance, and Result is the review. Formal rule: spend the opening on two sentences of setting and one sentence naming your responsibility, then give the majority of the answer to the Action steps you personally took, and close with the outcome and one lesson carried forward. Derivation: interviewers score evidence, and evidence lives in actions.

A long Situation section proves you can describe a workplace; a detailed Action section proves you can reason inside one. The Task sentence is the hinge: it converts a team episode into your episode by naming what was yours to decide or deliver. Trap: narrating the whole team as a single character, where we debated and we shipped leaves the interviewer unable to locate you inside the story.

Replace collective verbs with your actual verbs at the decision points, then restore credit to teammates explicitly. A second trap is a Result with no observable change; if nothing measurable exists, name the observable change honestly, such as errors disappearing from user reports or a decision recorded where the next maintainer will find it.`,
      },
      {
        title: "A story bank indexed by theme beats one polished anecdote stretched across every question.",
        body: `Mental model: a story bank is a labelled toolbox, and each question is a request for a particular tool. Formal rule: prepare six to eight episodes, each written as a short STAR outline, and index every episode by the themes it can honestly serve — ambiguity, conflict, failure, mentorship, prioritisation, feedback. Derivation: interviews ask varied questions because varied behaviours are being sampled; matching the episode to the theme shows both the behaviour and the judgement to select evidence.

A single rehearsed story, however polished, eventually collides with a question it cannot answer, and the stretching becomes visible. Indexing also exposes gaps before the interview does: a bank with no failure episode is a preparation finding, and the remedy is to mine a real small failure from a course or personal project and outline it properly. Trap: memorising word-for-word scripts.

Scripts collapse at the first interruption or follow-up question, while an outline of four beats survives interruption because you can re-enter at any beat. Rehearse the outline aloud twice; memorise the sequence, not the sentences.

\`\`\`widget
{"kind":"interviewlab","preset":"star"}
\`\`\`

**Try it.** Check the STAR time budget (20% Situation/Task, 60% YOUR Action & tradeoffs, 20% Result + permanent guardrail) while building your 6-story bank.`,
      },
      {
        title: "Ownership language shows agency without stealing credit, by naming your verbs and their boundaries.",
        body: `Mental model: in a relay race, honest commentary says who ran which leg. Formal rule: at each decision point, state the verb you personally performed — I proposed, I prototyped, I measured, I wrote the migration — and at each shared success, name the contributors whose work the outcome depended on. Derivation: interviewers are calibrating trust.

A candidate who claims a whole team outcome alone raises the question of how credit will be shared later, while a candidate who hides entirely behind we raises the question of whether any action was theirs. Precise verb ownership followed by explicit credit answers both questions at once and reads as factual rather than modest or grandiose. Trap: the humble fog, where pronouns dissolve and the interviewer must guess whether you wrote the code, attended the meeting, or merely witnessed the quarter.

The corrective habit is a post-story audit: underline every verb in the Action section and check that each one is literally true of you. Where a verb belongs to the team, say so and name the teammate role, which strengthens the story by making your true verbs stand out cleanly.`,
      },
      {
        title: "Conflict and failure stories earn trust when they show diagnosis, repair, and a changed habit.",
        body: `Mental model: these stories are accident reports, and good reports separate the event, the cause, and the procedural fix. Formal rule: for conflict, state the disagreement as a difference about approach or evidence, narrate the step where you made the positions comparable — a prototype, a measurement, a written option list — and close with the decision rule you used or adopted. For failure, state the observable breakage, your diagnostic steps in order, the repair, and the specific habit now in place, such as a checklist item or a test added at the failure point.

Derivation: calm sequencing under a damaging topic is itself the behaviour being sampled. An interviewer hearing cause analysis and a concrete changed habit receives evidence about your next incident, not only your last one. Trap: blaming a person or a tool as the whole explanation, which signals the failure mode will repeat with new personnel.

A second trap is the polished non-failure, a story where the stakes are invented and the lesson is generic effort. Small true failures with precise repairs outperform dramatic borrowed ones, because follow-up questions can only deepen true material.`,
      },
      {
        title: "Answer length and structure decide whether your evidence survives the telling.",
        body: `Mental model: a story answer is a radio message from a moving vehicle; landmarks matter more than scenery. Formal rule: aim to open with the STAR headline in one sentence, deliver the beats in order without detours into tool history, and land the Result with the carried-forward lesson. As a preparation guideline, practice toward roughly one to two minutes per story, then let follow-up questions extend the parts the interviewer wants tested.

Derivation: attention is finite and shared; a structured answer lets the interviewer take notes at predictable moments and lets follow-ups attach to named beats. When the interviewer interrupts for depth, the interruption targets a beat you have already placed, so nothing is lost. Trap: the chronological memoir that begins three weeks before the episode and reaches the action at minute four.

Context is necessary and expensive; buy only the context the decision points require. A second trap is ending at the outcome without a lesson; Result plus reflection is the evidence of growth, and its absence leaves a merely historical anecdote. Signposting with simple connectives — first, then, the turning point, as a result — costs nothing and carries the listener.

> **Common traps.** Spending 90% of a behavioral answer explaining background context ("Situation") and rushing through your actual technical decisions and outcome in 10 seconds.

**Quick self-check.** When asked "Tell me about a mistake you made in production", what closing detail turns a failure story into a strong hire signal?`,
      },
    ],
    worked: [
      {
        title: "Outlining STAR from a messy debugging episode in a personal project.",
        body: `Messy draft: the project broke a lot, something about saving, it took ages, eventually it worked after looking at the browser tools. STAR outline built from the same material. Situation: a personal task board used one browser tab during development; after adding persistence, tasks toggled in one tab vanished when a second tab loaded.

Task: mine to find why, because the project was solo and the showcase date was fixed. Action, in order: reproduced the fault by opening two tabs and toggling a task; inspected stored data and found each tab writing its whole in-memory list, so the later writer silently overwrote the first; separated the write path so toggling one task updates that record in storage instead of replacing the collection; added a reload check in a second tab to the manual test list. Result: both tabs converge on the stored records after reload, and the habit carried forward is checking multi-tab and re-read behaviour whenever a storage shape changes.

Every beat is personal-project material labelled as such in the telling, and the lesson transfers directly to shared-data bugs at work.`,
      },
      {
        title: "Conflict story: disagreeing over an API shape without manufacturing a villain.",
        body: `Situation: in a three-person course project, the frontend member built screens expecting a nested response, one object containing a list, while the backend member returned a flat list with a separate count field. Task: mine to unblock the integration week before the demonstration. Action: wrote both shapes into a shared note with the exact fields each screen consumed; built a tiny adapter prototype in an afternoon that accepted either shape, proving the disagreement was about format, not about capability; proposed adopting the flat list plus count because two of the three screens needed pagination values the nested object lacked; accepted the adapter as the permanent boundary so frontend work could proceed while the backend shape settled.

Result: integration finished before the deadline, the adapter remained as the documented contract point, and the carried-forward habit is asking for a one-screen sample payload early in any joint build. Note the structure: disagreement stated as evidence difference, a comparable artefact produced, a decision rule named, credit shared. No person is cast as the obstacle.`,
      },
      {
        title: "Questions to ask, and the reasoning each one signals, stated as strategy.",
        body: `Closing questions are part of the evidence you give, so choose them to request information a thoughtful new hire would need. Strong examples, each with its purpose: How does the team decide between a quick fix and a structural refactor? — signals interest in decision culture. What did the last person in this role change first, and why? — signals realistic expectations about inherited state.

How is code review organised, and what does a good review comment look like here? — signals coachability and craft curiosity. What would success look like in the first ninety days, in observable terms? — signals willingness to be measured against concrete outcomes. Weak closers to retire: questions answered by the careers page, and requests for the next step disguised as curiosity.

As strategy reasoning, questions about team norms and first-ninety-day outcomes help you evaluate fit with the same evidence discipline you used in your stories: observable practices over slogans. Prepare three questions, ask two or three depending on time, and listen for specifics you can reflect back in your thank-you note.`,
      },
    ],
    exam: [
      {
        question: "Practice: tell me about a time you disagreed with a teammate. Structure the answer and name the moves that wrong answers omit.",
        answer: `Practice solution: open with the STAR headline naming the disagreement topic in one sentence. Situation: the setting and the deadline pressure in two sentences. Task: your responsibility for unblocking or deciding. Action: state the competing positions fairly, then the step that made them comparable — a prototype, a measurement, options written side by side, or a small experiment — then the decision rule applied, whether evidence, deadline cost, or reversibility.

Result: the outcome plus the working habit adopted afterward, such as agreeing a sample payload before building joint features. Wrong answers omit the comparable step and rely on who argued longer or who held seniority; that omits the transferable skill. Wrong answers also cast the teammate as unreasonable, which forces the interviewer to wonder how you will describe colleagues later.

Fair statement of the other position is not politeness decoration; it is evidence of the collaboration behaviour being sampled.`,
      },
      {
        question: "Practice: what is your greatest weakness? Give an answer that survives follow-up questions.",
        answer: `Practice solution: choose a real, bounded weakness with a repair system attached, then show the system working. Structure: name the weakness in observable terms, such as estimating task size optimistically. Give one episode where it cost something concrete. Describe the countermeasure now in use, such as breaking estimates into a written task list, adding a buffer based on the last three finished tasks, and reporting slippage at the midpoint rather than the deadline.

Close with the current observable state: estimates from the last project you can narrate. The answer survives follow-ups because every claim attaches to an episode or a habit. Wrong answers fail in two directions: the disguised strength, where the weakness is working too hard, which interviewers read as evasion; and the unbounded confession with no repair, which reads as a risk with no management plan.

Bounded truth plus a working system is the credible middle the question is designed to reward.`,
      },
      {
        question: "Practice: you have no episode matching the question asked, such as leading a team. How do you answer without inventing experience?",
        answer: `Practice solution: acknowledge the boundary in one honest sentence, then offer the nearest true episode and state the transfer explicitly. Example shape: I have not led a formal team; the closest real experience is coordinating a three-person course build, where I kept the task list, ran the integration check each evening, and made the call when the API shape dispute blocked us. Narrate that episode with STAR, naming the specific coordination actions rather than the title.

End by separating what the episode proves — planning, follow-through, unblocking — from what it does not claim, such as managing employment matters. Fabrication fails because follow-up questions about scope, headcount, and consequences have no ground to stand on, and the collapse contaminates true material elsewhere in the interview. An honest boundary plus adjacent evidence is treated, by strategy reasoning, as more informative than a borrowed title, because the interviewer can calibrate exactly what has been demonstrated.`,
      },
    ],
    cheat: [
      "STAR: Situation in two sentences, Task naming your responsibility, Action as the bulk, Result with lesson.",
      "Action verbs must be literally yours; restore team credit explicitly beside them.",
      "Story bank: six to eight episodes indexed by theme — ambiguity, conflict, failure, help, priority, feedback.",
      "Rehearse outlines, not scripts; the four beats survive interruption and follow-ups.",
      "Conflict: state both positions fairly, build the comparable artefact, name the decision rule.",
      "Failure: observable breakage, diagnosis in order, repair, one changed habit now in place.",
      "Length guideline: headline first, beats in order, land the lesson; let follow-ups add depth.",
      "Weakness: bounded, true, with a working countermeasure and its observable results.",
      "No matching episode: state the boundary, give the nearest true episode, separate proof from non-claims.",
      "Close with informed questions: decision culture, first-ninety-day outcomes, review norms.",
    ],
    recap: `Behavioural interviews sample your past because a future team cannot watch a trial month first. STAR separates scene-setting from personal agency, a theme-indexed story bank matches episodes to questions, and precise ownership verbs keep credit honest. Conflict and failure stories earn trust through fair statement, diagnosis, repair, and a changed habit. Practise outlines aloud, land the lesson inside two minutes, and treat your own closing questions as evidence too.`,
    code: {
      title: "Story bank index template",
      language: "text",
      code: `Episode name: [short label a reviewer of your notes will recognise]
Themes served: ambiguity / conflict / failure / helping / priority / feedback
Situation: two sentences, setting and stakes.
Task: one sentence naming your specific responsibility.
Action: numbered personal verbs, in order, with the turning point marked.
Result: observable outcome plus the habit carried forward.
Proof available: repository, commit, demo, or document a follow-up can inspect.
Origin label: professional / course / personal / open-source, stated when telling.

Gap check after drafting:
1. Every theme has at least one episode. 2. Action verbs audited as literally yours.
3. Failure episode includes a changed habit. 4. No confidential names or details included.`,
      explanation: `The index turns memory into retrievable evidence. Filling the themes line first reveals gaps while preparation time remains. The proof line keeps every story anchored to an artifact where one exists, and the origin label keeps personal and course material honest without diminishing it.`,
    },
    diagram: {
      title: "From question to episode",
      caption: "Match theme first, then narrate STAR with audited ownership verbs.",
      mermaid: `flowchart TD
  Q[Behavioural question] --> M[Match theme in story bank]
  M --> S[Situation and Task]
  S --> A[Action with personal verbs]
  A --> R[Result and carried lesson]
  R --> F[Follow-up depth on demand]`,
    },
  },
  "web-dev-interview-and-career-launch-job-search-systems-applications-referrals-and-follow-through": {
    intro: `Imagine planting a garden with no rows, no labels, and no watering schedule: seeds go in whenever a packet is open, and by June nobody can say what was planted where or what has been tended. A job search run the same way produces the same confusion — applications scattered across inboxes, referrals half-remembered, interview dates colliding with follow-ups nobody sent. The formal subject of this chapter is a job search system: a pipeline, meaning an ordered set of stages from identifying target roles through application, referral, interview, and decision, with a tracker recording the state of each opportunity and a cadence of actions reviewed on a schedule.

Strategy language is used deliberately throughout: the advice here is reasoning about reducing missed steps and matching evidence to roles, not a promise about any employer behaviour or outcome. You will learn to define target roles, tailor applications from true evidence, request referrals with small and forwardable messages, prepare per interview stage, and follow through with disciplined, respectful timing.`,
    prereq: `Recall from Resume, Portfolio and GitHub that Prove Skill that tailoring reorders true bullets toward a role description verbs, the application step here. Recall from Take-Home Assignments: Strategy and Execution that scoping a brief into ordered lists protects a deadline, as a tracker protects a search week. Recall from Behavioral Interviews: Story Bank and Communication that themed episodes prepare you per interview stage.

If evidence documents are missing, reread Resume, Portfolio and GitHub that Prove Skill. Carry this: a search is a project with stages, failing quietly when state lives only in memory.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Funnel metrics | Track Applied → Screen → Tech → Onsite → Offer | Fix the exact stage that leaks |
| Warm referrals | Short 4-sentence message with role link + 2 relevant proof points | Respect the referrer's time |
| Debrief loop | Write down every question asked right after each interview | Compounds rapidly across loops |`,
    foundations: `Formal vocabulary, defined once. A target role is a specific job title and description whose required verbs you have mapped against your evidence. An application is a tailored submission: resume version, portfolio link, and any short answers, recorded immutably at submission so later edits create a new version rather than overwriting history.

A referral is an introduction made by a named person who knows your work, with their permission, to a person on the hiring side; a cold message to a stranger is outreach, a different tool with different expectations. A pipeline stage names where an opportunity currently sits: identified, applied, referred, screen scheduled, interview loop, decision pending, closed. A tracker is a table with one row per opportunity and columns for role, company, source, dates of each action, next action and its date, resume version used, and notes on people and promises.

A cadence is a repeating review rhythm, commonly weekly, at which the tracker is read and next actions are dated. Assumptions stated as strategy: tailored applications present matching evidence more legibly than identical submissions because reviewers scan for the advertised verbs first; small, specific requests are easier for a busy contact to forward because forwarding cost is low. Edge cases: a role filled mid-process, a contact who declines, overlapping final stages, and offers with deadlines that require written terms before any acceptance.

No rate or salary figure is asserted in this chapter; timing windows below are personal planning defaults you may adjust, labelled as strategy.`,
    concepts: [
      {
        title: "A tracker converts scattered effort into a pipeline whose next action is always visible.",
        body: `Mental model: a tracker is the garden plan pinned to the shed door, rows labelled and watering days marked. Formal rule: one row per opportunity, with columns for role and company, source (direct application or referral and by whom), the date each stage was entered, the resume version submitted, the next action owed, and the date that action falls due. Review the rows on a fixed cadence, commonly weekly, and advance or close rows only when an event actually occurs.

Derivation: memory decays and inboxes bury context; a dated next action converts vague intention into a scheduled task, which is the difference between a follow-up that happens and one that was meant. The tracker also makes volume honest: stages can be counted, so strategy adjustments rest on your own recorded funnel rather than on mood. Trap: tracking only applications sent, with no next-action column.

A list of past sends is an archive, not a system; without a dated next step per row, stalled opportunities stay invisible until they expire quietly. A second trap is over-recording theatre, elaborate colour systems maintained like a hobby. Columns exist to trigger the next dated action and nothing else.`,
      },
      {
        title: "Targeting specific roles with tailored evidence beats spraying one resume at every opening, as a strategy.",
        body: `Mental model: a key cut for one lock turns in that lock; a bundle of similar keys jangles and delays every door. Formal rule: define two or three target role profiles in writing, each as a list of verbs from real descriptions; for each application, select and reorder true bullets so the matching evidence leads, and record which resume version went where. Derivation, stated as strategy reasoning: reviewers scan a resume looking first for the advertised responsibilities, so relevant evidence placed early improves legibility without changing facts.

Tailoring also forces an honest fit check before submission — if no artifact supports a central verb, the role is a learning target rather than this weeks application, and deferring it protects both your time and the reviewers. Trap: treating tailoring as decoration of the same generic file, or the opposite extreme, rewriting from zero per application until the search week is consumed by documents. The efficient middle is modular: stable bullet library, per-role selection and ordering, one page kept.

Volume has a place, but volume without targeting spends the scarcest resource — your preparation attention — on roles your evidence cannot yet address.

\`\`\`widget
{"kind":"interviewlab","preset":"star"}
\`\`\`

**Try it.** Treat job search like an engineering funnel: measure response rates, personalize concise referral outreach, and log every interview debrief.`,
      },
      {
        title: "A referral request succeeds when it is small, specific, and effortless to forward.",
        body: `Mental model: you are handing a courier a sealed parcel with the address already written; a loose pile of papers is a parcel nobody accepts. Formal rule: the outreach message contains four elements in order — who you are in one line with the connection point, the exact role and team sought, two or three lines of matching evidence with links, and a ready-to-forward paragraph the contact can paste without editing. Derivation: contacts decide in seconds whether helping costs them effort or social risk.

A specific role removes ambiguity about where to forward; attached evidence removes the need for the contact to summarise you; a paste-ready paragraph removes the last editing step. Each element lowers the price of saying yes, which is the mechanism, stated as strategy, rather than any promise about response behaviour. Trap: the open-ended favour request that asks a contact to keep an eye out generally, which assigns them an unbounded monitoring job.

A second trap is asking before the relationship or the evidence exists; a brief prior exchange and a working evidence link make the request easy to grant honestly. Never invent a relationship, and accept a refusal as a complete answer requiring one graceful line, not negotiation.`,
      },
      {
        title: "Follow-through cadence balances persistence with respect by scheduling touches before memory fades.",
        body: `Mental model: watering is scheduled by the plants needs and the weather, not by the gardeners anxiety of the hour. Formal rule: at every stage transition, record the next action and a calendar date; a reasonable personal default, labelled as planning strategy you may tune, is one courteous follow-up after roughly a week of silence following an application or a referral request, one further touch after a second interval, then closure of the row with thanks rather than repeated pressure. After interviews, a same-day thank-you note naming one specific discussion point takes the place of schedule anxiety.

Derivation: dated actions prevent two opposite failures — the forgotten opportunity that dies of neglect, and the anxious burst of messages that taxes the relationship. Silence after a dated, courteous touch is information the tracker records, allowing effort to move to live rows. Trap: chains of escalating messages to the same person, and the mirror trap of following up with new information withheld; each touch should either add value, such as a relevant new artifact, or close gracefully.

Where an employer has stated a timeline, that stated timeline outranks your personal default entirely.`,
      },
      {
        title: "Each interview stage rewards different preparation, so readiness is staged rather than general.",
        body: `Mental model: a journey has legs — departure gate, flight, arrival — and packed documents for one leg do not serve another. Formal rule: prepare per stage. Recruiter screen: your two-minute summary, target-role reasoning, and logistics clarity. Hiring manager conversation: project evidence, decision stories, and questions about team practice.

Technical rounds: the DSA patterns and take-home walkthrough skills from earlier chapters. Team conversations: collaborative episodes and informed questions about daily work. Derivation: stages sample different evidence because they answer different questions in sequence — eligibility and fit, then ownership and judgement, then craft, then working chemistry.

General confidence does not substitute for the specific artifact each stage inspects, while staged preparation converts the tracker row into a checklist with a date. Trap: preparing only the technical material because it feels like the real examination, then arriving at the manager conversation without stories or at the screen without a summary. A second trap is silence after the loop; the same-day thank-you and a dated follow-up, recorded in the tracker at the moment the interview ends, close the stage properly.

> **Common traps.** Spray-and-praying 500 identical generic applications with zero tracking, then never diagnosing whether the bottleneck is the resume, the DSA screen, or system design.

**Quick self-check.** If you get zero recruiter callbacks from 50 applications, which part of your funnel needs fixing first — DSA practice or resume + referral targeting?`,
      },
    ],
    worked: [
      {
        title: "Building one tracker row from first sighting to closed loop.",
        body: `Row example, invented for instruction and labelled as such in your real tracker by its actual facts. Role: frontend developer, three-person product team, description verbs: accessible forms, API integration, automated tests. Source: identified on a board on Monday; resume version F2 tailored so the forms project bullet and the testing bullet lead.

Columns filled at identification: role, company, link to description saved, evidence match notes listing two strong matches and one gap, the missing capability noted as an interview honesty point rather than hidden. Application sent Tuesday; column records version F2. Next action dated: referral check — a former course instructor knows an adviser at the company; outreach sent Wednesday with the four-element message.

Instructor forwards Thursday; stage advances to referred, and the thank-you to the instructor is sent the same day. Screen scheduled Friday; preparation note records the two-minute summary talking points. Every transition wrote a date and a next action before the row rested.

The system visible here is unglamorous: no step required memory, because the row carried the state and the calendar carried the dates.`,
      },
      {
        title: "Referral message before and after: from open favour to forwardable parcel.",
        body: `Before: a greeting, a paragraph hoping the contact is well, a request to keep an eye out for anything suitable in web development, and a closing apology for troubling them. The contact must invent the role, summarise the sender, and decide whether forwarding is safe — three jobs assigned silently. After, same honest facts: first line names the connection, such as a course project you supervised or a repository you reviewed.

Second, the specific ask: an introduction regarding the frontend developer role on the team named in the posting, link included, with the sentence that a decline needs no explanation. Third, evidence in three lines: the accessible-forms project with live link and repository, the testing work with its test count, and the component library piece. Fourth, a paste-ready paragraph in quotes the contact may forward verbatim, containing name, target role, two evidence lines, and links.

Closing thanks the contact in advance and releases them. The after version is shorter to forward than the before version is to answer, which is the entire mechanism.`,
      },
      {
        title: "Follow-up sequence worked end to end, including the graceful close.",
        body: `Timeline for one application, using the personal defaults labelled as strategy in this chapter. Day 0: tailored application submitted; tracker next action set for day 7. Day 7, no reply: one courteous message to the recruiter contact if an address was provided, restating interest in two lines, adding one new item of value such as a recently finished relevant project piece, and asking whether anything further would help the review.

Next action reset for day 18. Day 18, still silent: final touch, brief, thanking them for consideration and stating you will close your side unless they advise otherwise — then the row moves to closed with a note, and energy returns to live rows. Contrast with the interview path: after a final loop on day 30, a thank-you note the same evening names one specific technical discussion and one team practice you found compelling; the tracker records a decision-pending stage with the employers stated timeline, and follow-up is governed by that stated timeline rather than by anxiety.

Persistence and closure are both scheduled behaviours, which is what makes the system calm.`,
      },
    ],
    exam: [
      {
        question: "Practice: after many applications you have silence everywhere. Diagnose with the tracker as strategy, without inventing outcome figures.",
        answer: `Practice solution: read your own funnel before changing tactics. Stage counts from the tracker show where opportunities stop: many identified but few applied suggests targeting or tailoring friction, so define written target profiles and modular bullet selection. Many applied but no screens suggests evidence legibility, so audit resume versions against the advertised verbs and test every link from a clean state.

Screens reached but loops not advancing points preparation toward the manager and story stages rather than toward more applications. This diagnosis uses your recorded rows as evidence and makes no claim about general hiring behaviour. The wrong approaches are doubling identical volume, which multiplies the same legibility problem, and concluding that a single rejection reason must explain everything, which the stage data usually contradicts.

Adjust one variable per review cycle — targeting first, then evidence presentation, then stage preparation — and let the next cycle of rows judge the change.`,
      },
      {
        question: "Practice: a contact refers you, but the role proves to be a mismatch for your current evidence. How do you respond to everyone involved?",
        answer: `Practice solution: respond to the referrer first, promptly and with gratitude, stating the mismatch factually without disparaging the role: the posting centres on a capability your artifacts do not yet evidence, so withdrawing protects both your credibility and theirs. Offer the honest alternative if one exists, such as interest in a future opening when that capability is built, and thank them for the introduction effort regardless of outcome. To the hiring side, if contact already occurred, withdraw courteously with a brief factual reason and thanks, leaving the door described accurately rather than vaguely.

The wrong approaches are proceeding to an interview you cannot evidence, which spends goodwill on a predictable collapse, and disappearing silently after a referral, which spends the referrers trust. A mismatch handled promptly is recorded, in strategy terms, as reliability evidence for the next introduction.`,
      },
      {
        question: "Practice: an interview loop ends with no news after the stated timeline passes. Write the follow-up approach and name what it must not become.",
        answer: `Practice solution: note the date the stated timeline elapsed in the tracker, then send one short message to your main contact: reference the loop date, express continued interest in one line, and ask whether there is a revised timeline or any further information that would assist the decision. Close by thanking them for the process so far. One further touch after a comparable interval is reasonable as a personal default, after which the row is marked closed with a grateful final note rather than renewed pressure.

The message must not become a negotiation, a repeated status demand, or a channel for venting frustration; each escalation converts patience evidence into risk evidence. If a decision arrives, acceptance or decline is answered promptly and in writing with terms confirmed before commitment, and the referrer and interviewers receive thanks appropriate to their roles. The tracker records the closure date either way, ending the loop administratively as well as emotionally.`,
      },
    ],
    cheat: [
      "One row per opportunity: role, source, stage dates, resume version, next action and its date.",
      "Review weekly; advance rows only on real events; a list of sends is an archive, not a system.",
      "Target profiles in writing; modular bullets reordered per role; record the version submitted.",
      "Referral parcel: connection line, exact role, three evidence lines, paste-ready paragraph, easy decline.",
      "Never invent a relationship; accept a refusal with one graceful line and move on.",
      "Follow-up defaults are personal strategy: dated touch, second touch, then a grateful close.",
      "Employer stated timelines outrank your personal cadence at every stage.",
      "Prepare per stage: summary for screens, stories for managers, craft for technical rounds.",
      "Same-day thank-you after interviews, naming one specific discussion point.",
      "Diagnose silence by funnel stage from your own rows; change one variable per cycle.",
    ],
    recap: `A job search system replaces memory with recorded state. Define target roles, tailor true evidence per role, and keep a tracker whose every row carries a dated next action reviewed on a cadence. Make referrals forwardable by sending a specific role, compact evidence, and a paste-ready paragraph; follow through on schedule with courteous touches and graceful closes; and prepare separately for each interview stage. Strategy reasoning, applied consistently to your own recorded funnel, beats both frantic volume and hopeful waiting.`,
    code: {
      title: "Tracker row shape and weekly review",
      language: "text",
      code: `Tracker columns:
role | company | source (direct or referrer name) | stage | stage_date
resume_version | evidence_match_notes | next_action | next_action_date | notes

Stage values:
identified -> applied -> referred -> screen -> loop -> decision_pending -> closed

Weekly review procedure:
1. Read every open row aloud from the tracker, not from memory.
2. Advance rows only where an event occurred; write the date.
3. Execute or reschedule each dated next action.
4. Count rows per stage; note where the funnel stalls.
5. Choose one variable to adjust next cycle; record the decision on the rows it touches.`,
      explanation: `The schema is deliberately plain: each column either records a fact or triggers a dated action. The weekly procedure reads state from the table rather than from recollection, which is the habit that keeps follow-ups scheduled and diagnoses grounded in your own recorded funnel instead of in mood.`,
    },
    diagram: {
      title: "Pipeline with dated next actions",
      caption: "Every stage transition writes the next action and its date before the row rests.",
      mermaid: `flowchart TD
  I[Identified target] --> A[Application tailored]
  A --> R[Referral where honest]
  R --> S[Recruiter screen]
  S --> L[Interview loop]
  L --> D[Decision pending]
  D --> C[Closed with thanks]
  C --> W[Weekly tracker review]`,
    },
  },
};
