import type { TopicLesson } from "../../topicLessons.js";

/**
 * Programming and Data Structures — Graphs.
 * Concepts are built around one question: what structure is the problem
 * really about? Representation, traversal and invariants follow from that.
 */
export const graphsRewrite: Record<string, TopicLesson> = {
  "gate-cs-programming-and-data-structures-graphs-representations-bfs-dfs-connectivity": {
    intro: `A graph is a set of things and a set of connections between them. Places and roads, people and friendships, tasks and dependencies, web pages and links, memory cells and pointers: each becomes a set of vertices joined by edges. Once a problem is written as a graph, a small set of algorithms answers most questions about reachability, shortest paths, cycles, order, and grouping.

The two core traversals are breadth-first search and depth-first search. BFS explores in layers and finds shortest paths in unweighted graphs. DFS follows one route to its end before backtracking and exposes cycles, components and ordering. Both run in linear time when the graph is stored as adjacency lists, and both depend on one discipline: mark a vertex when it is discovered, not when it is processed.

GATE CSE asks for traversal orders, distances, connected components, cycle detection, bipartiteness, topological order, and the cost of each representation. These questions punish small slips: forgetting that a matrix is symmetric, marking on dequeue, or assuming a topological order is unique. This chapter builds the definitions, the two traversals, and a routing from a problem statement to the right algorithm.`,

    prereq: `Graphs use arrays, lists, queues, stacks and recursive functions. Check the table before you start.

| Skill | You must be able to | Quick repair |
|---|---|---|
| Sets and pairs | Read a set of unordered pairs and an ordered pair | $\{A, B\}$ is the same as $\{B, A\}$; $(A, B)$ is not |
| Queues | Enqueue at the back, dequeue at the front | In BFS the queue holds the next layer to process |
| Stacks and recursion | Push, pop, and trace a recursive call | In DFS the stack holds the current path plus pending neighbours |
| Adjacency lists | Read a vertex's list as its neighbours | The list for A is every vertex joined to A |
| Big-O basics | Know $O(V + E)$ grows linearly in graph size | Doubling vertices and edges roughly doubles work |
| Trees | Know a tree is a connected graph with no cycle | Any two vertices have exactly one path between them |
| Logs and powers | Compute $\lceil \log_2 n \rceil$ | 1000 vertices need at least 10 bits to label them |
| Recursion tracing | Follow neighbours in a fixed order | Write the visit order as you go; do not skip back-edges |

**Conventions used in examples.** Vertices are named A, B, C, ... and every adjacency list is kept in alphabetical order. Traversal starts at the alphabetically smallest vertex unless stated otherwise. These choices fix the visit order; a different adjacency order can produce a different (equally valid) order. State your convention in an exam answer when the question leaves it open.`,

    foundations: `A graph is a pair $G = (V, E)$: a set of vertices $V$ and a set of edges $E$. In an **undirected** graph an edge is an unordered pair and can be walked both ways. In a **directed** graph (also called a digraph) an edge is an ordered pair $(u, v)$ and can only be walked from $u$ to $v$. Unless a section says directed, assume undirected.

### The vocabulary you need

| Term | Meaning | Fact worth keeping |
|---|---|---|
| Degree $\deg(v)$ | Number of edges incident to $v$ | In a directed graph, split into in-degree and out-degree |
| Handshake lemma | Sum of all degrees | $\sum_v \deg(v) = 2E$; in any directed graph, sum of in-degrees = sum of out-degrees = $E$ |
| Simple graph | No self-loops, no parallel edges | A self-loop adds 2 to the degree of its vertex |
| Complete graph $K_n$ | Every pair of distinct vertices is joined | $n(n-1)/2$ edges |
| Path | A sequence of distinct vertices, each joined to the next | In a tree there is exactly one simple path between two vertices |
| Cycle | A path that returns to its start with no repeated vertices | A graph has a cycle iff $E > V - \\text{components}$ |
| Connected | Every pair has a path between them | Connected graph has at least $V - 1$ edges |
| Component | A maximal connected piece | Each component of a forest is a tree |
| Tree | Connected and acyclic | $E = V - 1$; adding any edge creates exactly one cycle |
| Forest | Acyclic; not necessarily connected | $E = V - \\text{components}$ when every component is a tree |
| DAG | Directed acyclic graph | At least one source (in-degree 0) and one sink (out-degree 0) |
| Bipartite | Vertices can be split into two groups with every edge crossing between them | Equivalent to having no odd cycle |
| Complete bipartite $K_{m,n}$ | Every vertex in the left set joins every vertex in the right set | $mn$ edges |

### Representations and their costs

Let $V$ be the number of vertices and $E$ the number of edges.

| Representation | Space | Edge test $(u,v)$ | Iterate all neighbours of $u$ | Iterate all edges |
|---|---|---|---|---|
| Adjacency matrix | $O(V^2)$ entries | $O(1)$ | $O(V)$ | $O(V^2)$ |
| Adjacency list | $O(V + E)$ | $O(\\deg(u))$ (or $O(\\min(\\deg u, \\deg v))$) | $O(\\deg(u))$ | $O(V + E)$ |
| Edge list | $O(E)$ | $O(E)$ | $O(E)$ | $O(E)$ |

An undirected adjacency matrix is symmetric with zeros on the diagonal for a simple graph. The $i$-th row of an adjacency matrix has $\\deg(i)$ ones. In an adjacency list, each undirected edge appears twice (once at each endpoint), so the total list length is $2E$; a directed graph stores each edge once, total $E$.

**Choosing a representation is an engineering decision.** A dense graph (many edges, close to $V^2$) stores nearly as many zeros in a list as entries in a matrix, and the matrix gives $O(1)$ edge queries and simple bitset operations. A sparse graph (for example a road network or a social graph with millions of vertices and a handful of edges each) would waste enormous memory as a matrix; the adjacency list is the only practical choice. Most graph algorithms run in $O(V + E)$ on adjacency lists and $O(V^2)$ on matrices; for sparse graphs that difference is the difference between usable and unusable.

### The two traversal templates

**Breadth-first search (BFS):**
1. Mark the start vertex discovered and put it in a queue with distance 0.
2. While the queue is not empty, dequeue a vertex $u$ and scan its neighbours.
3. For each unvisited neighbour $v$, mark it discovered, set distance $d[v] = d[u] + 1$, record parent $u$, and enqueue $v$.

**Depth-first search (DFS):**
1. Mark the start vertex visited and record its discovery time.
2. For each neighbour $v$ in order, if $v$ is unvisited, recurse on $v$.
3. After all neighbours finish, record the finish time.

Both traversals run in $O(V + E)$ time with adjacency lists and use $O(V)$ extra space. BFS uses a queue and explores one distance layer at a time. DFS uses recursion (the call stack) or an explicit stack and follows one branch as far as possible before backing up.`,

    concepts: [
      {
        title: "A graph is a relation you can walk",
        body: `Before any algorithm, translate the problem into vertices and edges. The same real situation can produce different graphs depending on what you choose to model.

- A road network: vertices are junctions, edges are road segments. Directed if some streets are one-way; weighted if segments have lengths or travel times.
- A course prerequisite list: vertices are courses, a directed edge $A \\to B$ means A must be taken before B. The result is a DAG.
- A program's call graph: who calls whom. Cycles mean mutual recursion or deadlock risk.
- A grid: cells are vertices, adjacent cells are edges. The graph is implicit; you generate neighbours from coordinates instead of storing them.
- A schedule conflict: courses are vertices, an edge joins two courses with a shared student. The question "can we schedule in two time slots?" is bipartiteness or 2-colouring.

**Degrees and the handshake lemma.** Each undirected edge contributes 1 to the degree of each endpoint, so the sum of degrees is twice the number of edges: $\\sum_v \\deg(v) = 2E$. A consequence: the sum of degrees is always even. Also, the number of odd-degree vertices is even. A graph with degree sequence $(3, 3, 1, 1)$ is possible; $(3, 3, 1)$ is not because the sum 7 is odd.

\`\`\`widget
{"kind":"graphbuild","preset":"tree"}
\`\`\`

**Try it.** Start with the **Tree (path)** preset. Five vertices, four edges, one component, no cycle. Toggle the edge AC and watch the cycle count switch to "Yes" and bipartiteness survive. Then choose **Odd cycle C5**: every vertex has degree 2, yet the graph is not bipartite because the cycle length 5 is odd. Finally choose **Complete bipartite K₂,₃** and compare the adjacency matrix with the adjacency list: 25 matrix entries versus 12 list entries, and a 6-entry list for the three vertices on the right side. Notice that the matrix is symmetric in every undirected graph, and its row sums are the degrees.

**What to look for when reading a graph problem.** Ask three questions: Is it directed or undirected? Are edges weighted or all equal? How large is it (sparse or dense)? The answers decide the representation and narrow the algorithm to a handful of candidates.`,
      },
      {
        title: "Representations: memory, speed, and the right default",
        body: `An adjacency matrix is a $V \\times V$ table where entry $(i, j)$ is 1 when the edge exists (or the edge weight). An adjacency list is an array of $V$ lists; list $i$ holds the neighbours of vertex $i$. An edge list stores the $E$ edges as pairs.

**Memory arithmetic.** Suppose $V = 10^5$ and $E = 3 \\times 10^5$ (a large road network). The matrix needs $10^{10}$ entries, about 10 GB even with one byte per entry. The adjacency list stores $2E = 6 \\times 10^5$ neighbour entries, a few megabytes. Sparse graphs and matrices do not mix.

**Time arithmetic.** On an adjacency list:
- scanning all neighbours of $u$ takes $O(\\deg(u))$;
- total work across all vertices is $\\sum_u \\deg(u) = 2E$;
- a BFS or DFS therefore costs $O(V + 2E) = O(V + E)$, because every vertex is visited once and every adjacency entry is examined once.

On an adjacency matrix, scanning the neighbours of every vertex examines $V$ entries for each of $V$ vertices, so the same traversal costs $O(V^2)$ regardless of how few edges exist. For dense graphs the two costs agree; for sparse graphs the list wins by orders of magnitude.

**When the matrix earns its space.**
- You need an $O(1)$ test of "is there an edge between $u$ and $v$?" and the graph is dense.
- The algorithm uses matrix multiplication or bitsets (for example counting triangles or finding transitive closure with Boolean matrices).
- $V$ is small, say a few hundred, so the memory is negligible.

**When a list is clearly right.**
- Most graph traversals: BFS, DFS, topological sort, Dijkstra with binary heap, cycle detection.
- Sparse graphs, implicit graphs, and most real-world networks.
- You iterate over neighbours more often than you test individual edges.

**Edge lists.** An edge list is ideal for Kruskal's minimum spanning tree, which sorts edges by weight and uses union-find. It is poor for neighbour queries because finding all edges at $u$ costs $O(E)$ unless you build an index.

**Degrees in each structure.** In a matrix, the degree of $i$ is the sum of row $i$: counting ones costs $O(V)$. In an adjacency list, the degree is just the length of list $i$: $O(1)$. In a directed graph, keep two lists per vertex (outgoing and incoming) if the algorithm needs both directions; traversing forward is easy from one list, and reversing all edges later costs $O(V + E)$.

**A compact way to store an undirected graph.** Store each edge twice in the adjacency list. If an exam question gives a 6-vertex graph with 8 edges, the adjacency list has $2 \\times 8 = 16$ entries total. For a directed graph with 8 edges, it has 8 entries. Mixing these counts is a common arithmetic slip.

\`\`\`widget
{"kind":"graphbuild","preset":"k23"}
\`\`\`

**Try it.** This is the complete bipartite graph $K_{2,3}$. Check the degrees: in the left part each vertex has degree 3, in the right part each has degree 2. Total degree $= 2 \\times 3 + 3 \\times 2 = 12$, half of which is $E = 6$. Now toggle one edge off. The graph is still bipartite, but now one vertex on the right has degree 1 and another on the left has degree 2. The adjacency list shrinks by 2 entries (one at each endpoint). Add the edge between the two vertices on the left and an odd cycle appears: the graph stops being bipartite.`,
      },
      {
        title: "BFS: shortest paths by layers",
        body: `Breadth-first search explores a graph in increasing distance from the start. Distance here means **number of edges**, not weight. BFS is the right tool whenever every edge costs the same.

The mechanism is a **queue** (first in, first out). When a vertex is dequeued, all its unvisited neighbours are discovered and placed at the back of the queue. Because discovery happens layer by layer, every vertex is first reached by a shortest path.

**The invariant.** When BFS dequeues vertices, their distances are non-decreasing. All vertices at distance $k$ are dequeued before any vertex at distance $k+1$. This holds because neighbours of distance-$k$ vertices enter the queue behind everything already waiting, and every edge changes distance by at most 1.

**Mark on discovery, not on processing.** This is the single most important implementation detail.

- If you mark a neighbour when you **enqueue** it, each vertex enters the queue at most once and its distance is final.
- If you mark a vertex only when you **dequeue** it, the same vertex can be enqueued several times by different neighbours, distances can be overwritten, and the queue may grow much larger than $V$.

On a dense graph the wrong version can take $O(E)$ extra enqueues and even produce incorrect distances. The fix is one line: set \`visited[v] = true\` at the moment you push $v$.

\`\`\`widget
{"kind":"traversal","preset":"small","algo":"bfs"}
\`\`\`

**Try it.** Keep the **Two branches** graph and choose **BFS (queue)**. Step through the moves. The queue starts with A. A discovers B and C; both sit at distance 1. When B is processed, its neighbours D and E enter at distance 2. When C is processed, F also enters at distance 2. The visit order is A, B, C, D, E, F and the distance table reads A:0, B:1, C:1, D:2, E:2, F:2. Switch the graph to **Cycle + chord** and repeat: the queue still visits in non-decreasing distance order even though several edges skip across layers.

**Parent tree and shortest paths.** Each discovery records the parent that discovered the vertex. The parent pointers form a BFS tree rooted at the start. To recover the shortest path from A to any reachable vertex, follow parent pointers back to A and reverse them. The path length equals the distance label. A BFS tree spans only the reachable component; unreachable vertices keep distance $-1$.

**Complexity.** With adjacency lists, each vertex is enqueued once and each adjacency entry is scanned once: $O(V + E)$ time, $O(V)$ space for the queue, visited array and distances. With an adjacency matrix, each of $V$ dequeues scans a row of length $V$: $O(V^2)$.

**Typical exam questions.** Given a graph and an adjacency ordering, write the BFS visit order and the distances. Find the shortest path from source $s$ to target $t$ in an unweighted graph. Count the edges in a BFS tree. Find vertices at distance exactly $k$. Explain why BFS fails on weighted edges (edge costs differ, so the first discovery is not necessarily the cheapest; use Dijkstra for nonnegative weights or 0-1 BFS for weights 0 and 1).`,
      },
      {
        title: "DFS: depth first and the recursion stack",
        body: `Depth-first search follows one path as far as it can before backing up. It is the traversal of choice for exploring structure: cycles, components, topological order, strongly connected components, bridges, and biconnected components.

The mechanism is a **stack** (last in, first out), supplied automatically by recursion. On visiting a vertex $u$:

1. Mark $u$ visited (discovery time).
2. For each neighbour $v$ of $u$ in order: if $v$ is unvisited, recurse on $v$.
3. When all neighbours are done, finish $u$ (finish time).

\`\`\`widget
{"kind":"traversal","preset":"small","algo":"dfs"}
\`\`\`

**Try it.** Switch to **DFS (stack)** on the **Two branches** graph. DFS goes A → B → D, hits a dead end, returns to B, goes to E, then from E reaches F, from F reaches C, and C returns to A. The visit order is A, B, D, E, F, C. Compare with BFS's A, B, C, D, E, F on the same graph. The graph did not change; only the order of exploration did.

**Discovery and finish times.** DFS numbers vertices in two orders: when first visited (discovery) and when all descendants are done (finish). These times have a nesting property that makes DFS powerful. For an undirected graph, every edge is either a **tree edge** (to an unvisited neighbour), a **back edge** (to an ancestor on the current recursion stack), or, in a directed graph, also a **forward edge** (to a descendant already visited through another route) or a **cross edge** (to a vertex in an already finished subtree). A DFS forest is what DFS produces when the graph is disconnected: every call from the outer loop starts a new tree.

**Cycles and the parent edge.** In an undirected graph, a cycle exists exactly when DFS finds an edge to an already visited vertex that is not the parent of the current vertex. The parent check matters: without it, every tree edge looks like a back edge when scanned from the child side. In a directed graph, a cycle exists exactly when DFS finds a **back edge** to a vertex currently on the recursion stack (often detected with three colours: white unvisited, grey in progress, black finished). An edge to a black vertex is a cross or forward edge, not a cycle by itself.

**Iterative DFS and order.** An explicit stack can simulate recursion. To match recursive DFS's alphabetical order, push neighbours in reverse order. If you push them in forward order, you get a valid DFS order but a different one. Exam questions usually state the adjacency order or use a convention; if they do not, any valid DFS tree consistent with some order is acceptable, but state the assumption you used.

**Complexity.** Adjacency list: $O(V + E)$ time, $O(V)$ space (recursion depth up to $V$). Adjacency matrix: $O(V^2)$ time. Watch the recursion depth on large graphs: a path of $10^5$ vertices overflows the call stack in many languages, so an iterative version is safer in production code.

**Where DFS is used.** Connected components, cycle detection, topological sorting (finish times reversed), strongly connected components (Kosaraju and Tarjan), bridges and articulation points, and path finding when any path is acceptable.`,
      },
      {
        title: "Connectivity, components, and strongly connected graphs",
        body: `In an undirected graph, a **connected component** is a maximal set of vertices that can all reach each other. A single BFS or DFS from an unvisited vertex visits exactly one component. Loop over all vertices; every time you find an unvisited vertex, start a traversal and count one component. The total cost across all starts is still $O(V + E)$, because each vertex and edge is processed once.

\`\`\`widget
{"kind":"traversal","preset":"cycle","algo":"bfs"}
\`\`\`

**Try it.** Switch between BFS and DFS on the **Cycle + chord** graph and trace the visit order. Both traversals cover every vertex because the graph is connected. If a vertex were isolated (degree 0), one traversal would leave it unvisited; a full component count would need a second start from that vertex.

**Thresholds.** An undirected graph with $V$ vertices and $c$ components has at least $V - c$ edges (one spanning tree per component). It is a forest exactly when it has exactly $V - c$ edges. If it has more, at least one component contains a cycle. A connected graph on $V$ vertices has at least $V - 1$ edges and at most $V(V - 1)/2$ edges.

**Directed reachability is not symmetric.** In a directed graph, $u$ reaching $v$ does not imply $v$ reaches $u$. Two notions matter:

- **Weakly connected:** the undirected version (replace every directed edge with an undirected one) is connected.
- **Strongly connected:** for every pair $u, v$, there is a directed path from $u$ to $v$ and from $v$ to $u$.

The **strongly connected components (SCCs)** partition the vertices into maximal strongly connected pieces. Contract each SCC to a single vertex; the result is the **condensation graph**, which is always a DAG. This is a powerful way to think about large directed graphs: within an SCC everything is mutually reachable, and between SCCs information flows only along the DAG.

For example, with vertices A, B, C, D, E and edges $A \\to B$, $B \\to C$, $C \\to A$, $C \\to D$, $D \\to E$, $E \\to D$: the SCCs are $\{A, B, C\}$ and $\{D, E\}$. The condensation graph has an edge from the first SCC to the second. Starting from A you can reach every vertex; starting from D you cannot reach A.

**Kosaraju's algorithm** finds SCCs in two DFS passes:
1. Run DFS on the original graph and push each vertex onto a stack when it finishes.
2. Build the reversed graph (every edge $u \\to v$ becomes $v \\to u$).
3. Pop vertices from the stack; each DFS in the reversed graph from an unvisited vertex discovers one SCC.

The first pass orders vertices so that the second pass starts at the "top" of the condensation DAG. Complexity is $O(V + E)$ for adjacency lists. **Tarjan's algorithm** finds all SCCs in one DFS pass using discovery times and a stack; it is faster in practice but harder to trace by hand. On the exam, Kosaraju is usually easier to execute step by step.

**Source and sink components.** In the condensation DAG, a **source SCC** has no incoming edges from other SCCs and a **sink SCC** has no outgoing edges. If a graph has exactly one source SCC, that SCC can reach every other component (useful in "minimum vertices to start a traversal" questions). If it has exactly one sink SCC, every vertex can reach it.`,
      },
      {
        title: "Cycles, bipartiteness, and topological order",
        body: `Three structural questions appear again and again: does this graph contain a cycle? can its vertices be split into two sides? and in what order can we process a set of dependencies?

**Cycle in an undirected graph.** A simple undirected graph contains a cycle iff $E \\ge V - c + 1$, or equivalently $E > V - c$ where $c$ is the number of components. DFS detects it directly: while scanning the neighbours of $u$, if a neighbour $v$ is already visited and $v$ is not the parent of $u$, the edge $(u, v)$ closes a cycle. Self-loops and parallel edges also form cycles depending on the definition; for a simple graph ignore them.

**Cycle in a directed graph.** DFS with colours: white = unvisited, grey = on the current recursion stack, black = finished. An edge to a grey vertex is a back edge and proves a cycle. An edge to a black vertex is not, because that subtree finished earlier. Alternatively, a directed graph has a cycle iff it has no topological order.

**Bipartiteness.** A graph is bipartite when its vertices can be coloured with two colours so that every edge has endpoints of different colours. BFS or DFS gives a linear-time test: colour the start 0, colour each unvisited neighbour with the opposite colour, and if an edge connects two vertices of the same colour, the graph is not bipartite. Check every component, not only the one containing the start.

Why odd cycles are the exact obstruction: along an odd cycle the colours must alternate and return to the starting vertex with the opposite colour, a contradiction. Every even cycle is bipartite, and a graph with any odd cycle cannot be bipartite. Useful consequences: trees are bipartite; every bipartite graph is 2-colourable; complete bipartite $K_{m,n}$ is connected and bipartite; maximal number of edges in a bipartite graph on $n$ vertices is $\\lfloor n^2/4 \\rfloor$, achieved by $K_{\\lfloor n/2 \rfloor, \\lceil n/2 \\rceil}$.

\`\`\`widget
{"kind":"graphbuild","preset":"cycle"}
\`\`\`

**Try it.** In the **Odd cycle C5** preset, try to 2-colour the vertices mentally: A=0, B=1, C=0, D=1, E=0, and the edge EA joins two 0s. The check reports "bipartite: No". Delete edge EA: the graph becomes a path, a tree, and bipartite. Add edge AC instead: the triangle A-B-C is another odd cycle, still not bipartite. The widget's "cycle?" flag turns "Yes" as soon as the edge count passes $V - \\text{components}$.

**Topological order of a DAG.** A topological order lists all vertices so that every directed edge $u \\to v$ has $u$ before $v$. It exists exactly for DAGs. Two standard algorithms:

- **Kahn's algorithm (BFS on in-degrees).** Compute every in-degree. Put all vertices with in-degree 0 in a queue. Repeatedly dequeue a vertex, append it to the order, and decrement the in-degree of each out-neighbour; when a neighbour's in-degree hits 0, enqueue it. If the order contains fewer than $V$ vertices at the end, the graph has a cycle.
- **DFS finish order.** Run DFS; append each vertex to a list when it finishes. Reverse the list. For a DAG this is a topological order. This works because an edge $u \\to v$ forces $v$ to finish before $u$ (unless $v$ was already black, in which case it finished even earlier).

**Uniqueness.** A DAG has a unique topological order iff every consecutive pair in that order has a directed edge between them, which means the DAG has a Hamiltonian path. If at any step Kahn's queue holds two or more vertices, swapping their order produces another valid topological order. Kahn's algorithm with a queue that contains exactly one vertex at every step is the cleanest uniqueness test.

**Worked example.** DAG edges: $A \\to B$, $A \\to C$, $B \\to D$, $C \\to D$, $D \\to E$, $C \\to E$. In-degrees: A 0, B 1, C 1, D 2, E 2. Kahn starts with A. After A: B 0, C 0, so both are available. Taking B then C yields A, B, C, D, E. Taking C first yields A, C, B, D, E. Both are valid, so the order is not unique. This matches the dependency reading: B and C are independent tasks that can run in either order.`,
      },
      {
        title: "Solving a graph problem: match the structure to the tool",
        body: `Graph problems rarely announce the algorithm. The skill is recognising which structural question the statement asks. Use this mapping.

| The problem asks | Structure to notice | Standard tool | Cost (list) |
|---|---|---|---|
| Fewest edges from source to target | Unweighted graph | BFS | $O(V + E)$ |
| Reachability, any path | Directed or undirected | BFS or DFS | $O(V + E)$ |
| Number of connected components | Undirected | DFS/BFS from every unvisited vertex | $O(V + E)$ |
| Cycle detection | Undirected or directed | DFS with parent or colours; or $E > V - c$ | $O(V + E)$ |
| Two groups with conflicts inside none | Undirected | Bipartite 2-colouring with BFS | $O(V + E)$ |
| Order tasks with prerequisites | DAG | Kahn's topological sort or reversed DFS finish | $O(V + E)$ |
| Mutual reachability clusters | Directed | Kosaraju or Tarjan SCC | $O(V + E)$ |
| Shortest path with edge weights | Weighted | Dijkstra (nonnegative) or Bellman-Ford (negative) | $O((V+E)\\log V)$ or $O(VE)$ |
| Cheapest set of edges that connects all vertices | Connected, weighted | Kruskal or Prim minimum spanning tree | $O(E\\log V)$ |
| Grid or maze moves | Implicit graph | BFS on coordinates, four or eight neighbours | $O(rc)$ |

**Implicit graphs.** Some of the best graph problems never store a graph. In a grid with $r$ rows and $c$ columns, each cell is a vertex and its neighbours are the valid cells one step up, down, left or right. BFS from the start computes shortest distances in $O(rc)$ time using a visited grid. The same idea applies to word-ladder puzzles (one letter change is an edge), states of a puzzle (a move is an edge), and number transformations.

**Graph colouring basics.** Assigning colours so that adjacent vertices differ is a generalisation of bipartiteness. A graph is 2-colourable iff bipartite; odd cycles need 3 colours; $K_n$ needs $n$ colours. GATE questions usually ask for the chromatic number of standard graphs: paths and bipartite graphs need 2 (if they have an edge), even cycles need 2, odd cycles need 3, $K_n$ needs $n$, and a wheel with an odd rim needs 4. Greedy colouring with the highest-degree-first heuristic gives an upper bound, not always the optimum.

**Problem-solving routine.**

1. **Name the vertices and edges.** Write one sentence: "vertices are ..., an edge means ...". If you cannot write that sentence, re-read the problem.
2. **Decide directed or undirected, weighted or unweighted.** This eliminates most tools immediately.
3. **Estimate the size.** Is $V$ in the hundreds or the millions? Sparse or dense? That decides representation and whether $O(V^2)$ is acceptable.
4. **Pick the traversal.** Unweighted shortest = BFS. Structural exploration, cycles, order = DFS. Dependencies = topological sort. Components = repeated traversal.
5. **Write the invariant before the code.** For BFS: distances non-decreasing; mark on enqueue. For DFS: parent edge ignored; back edge means cycle. For Kahn: queue = vertices whose prerequisites are done.
6. **Trace a small example by hand.** Five or six vertices are enough to expose an ordering mistake.
7. **Check the edge cases.** Empty graph, single vertex, disconnected graph, self-loop, parallel edges, a tree (no cycles), a complete graph.

**Traps that cost marks.**

- **Marking on dequeue in BFS.** A vertex can enter the queue several times; distances become wrong on some graphs. Mark when you enqueue.
- **Forgetting the parent in undirected cycle detection.** Every tree edge is seen twice, once from each side; one of those is not a cycle.
- **Assuming DFS gives shortest paths.** It does not; path length depends on exploration order.
- **Forgetting to restart the traversal.** Components, bipartiteness and cycle checks must loop over all vertices, not stop after one component.
- **Confusing topological order with sorted vertex labels.** It is about edge directions, not numeric order.
- **Updating in-degree before checking the queue.** In Kahn's algorithm, push a neighbour only when its in-degree *becomes* zero, not on every decrement.
- **Using adjacency-matrix costs for list algorithms.** A traversal on $V$ vertices with $E$ edges is $O(V+E)$ on lists and $O(V^2)$ on a matrix; read the representation the question specifies.
- **Counting each undirected edge once when storing twice.** The adjacency list of an undirected graph has $2E$ entries, not $E$.`,
      },
    ],

    worked: [
      {
        title: "Worked 1: degrees, handshakes, and edge bounds",
        body: `A simple undirected graph has 10 vertices and 3 connected components. What are the minimum and maximum possible numbers of edges? Is the degree sequence $(4, 4, 3, 2, 2, 1, 1, 1)$ possible? What about $(5, 3, 3, 2, 1)$?

**Minimum edges.** Each component with $v_i$ vertices needs at least $v_i - 1$ edges to be connected. Across $c = 3$ components with $\\sum v_i = 10$, the minimum is $\\sum (v_i - 1) = 10 - 3 = 7$. This is achieved by three trees.

**Maximum edges.** Adding edges inside a component never changes connectivity, so make the components as uneven as possible to maximise pairs inside the largest component: sizes $8, 1, 1$ give $\\binom{8}{2} = 28$ edges. Sizes $4, 3, 3$ would give $6 + 3 + 3 = 12$, much smaller. So max $= 28$.

**Degree sequence check 1.** Sum $= 4 + 4 + 3 + 2 + 2 + 1 + 1 + 1 = 18$, even, so the handshake lemma does not reject it. It is graphical: construct a vertex connected to four others and continue with Havel-Hakimi, or give the edge list: A connected to B, C, D, E; B connected to C, D, F; C connected to D? Let us construct systematically with Havel-Hakimi. Sequence $(4,4,3,2,2,1,1,1)$: remove the first 4, subtract 1 from the next four largest $(4,3,2,2) \\to (3,2,1,1)$; remaining sorted $(3,3,2,1,1,1,1)$? Wait, sort all: after removing the first 4 and subtracting 1 from four largest, remainder is $(3,2,1,1,1,1,1)$ sorted $(3,2,1,1,1,1,1)$? Let us recompute: original after removing 4: [4,3,2,2,1,1,1]; subtract 1 from first four → [3,2,1,1,1,1,1]; sorted [3,2,1,1,1,1,1]. Remove 3, subtract from next three → [1,0,0,1,1,1] sorted [1,1,1,1,0,0]; remove 1, subtract from next 1 → [0,1,1,0,0] sorted [1,1,0,0,0]; remove 1, subtract from next 1 → [0,0,0,0]; all zero, so the sequence is graphical.

**Degree sequence check 2.** Sum $= 5 + 3 + 3 + 2 + 1 = 14$, even. Havel-Hakimi: remove 5, subtract 1 from all remaining four → [2,2,1,0] sorted [2,2,1,0]; remove 2, subtract from next two → [1,0,0] sorted [1,0,0]; remove 1, subtract from next one → [-1,0]: negative, so not graphical. Intuitively, a vertex of degree 5 needs five other vertices, but there are only four; in a 5-vertex simple graph the maximum degree is 4. The sum check alone is insufficient; check the maximum degree against $V - 1$ too.`,
      },
      {
        title: "Worked 2: BFS and DFS on the same graph, with distances",
        body: `Let $V = \{A, B, C, D, E\}$ and $E = \{AB, AC, AD, BE, CE\}$. Adjacency lists in alphabetical order:
- A: B, C, D
- B: A, E
- C: A, E
- D: A
- E: B, C

**BFS from A.** Queue \`[A]\`, distance A=0. Dequeue A, discover B, C, D at distance 1; enqueue them in that order. Queue \`[B, C, D]\`. Dequeue B; its neighbour E is unvisited, so E gets distance 2 and parent B, enqueue E. Queue \`[C, D, E]\`. Dequeue C: neighbour E already visited; nothing. Dequeue D: neighbour A visited. Dequeue E: neighbours B and C visited. Visit order: **A, B, C, D, E**. Distances: A 0, B 1, C 1, D 1, E 2.

**DFS from A** (recursive, alphabetical). Visit A. First neighbour B is unvisited: visit B. From B, neighbour A is visited, next E is unvisited: visit E. From E, B is visited, C is unvisited: visit C. From C, A visited, E visited: finish C. Finish E, finish B. Back at A, next neighbour C is visited, then D is unvisited: visit D; A visited; finish D. Finish A.

- Visit order: **A, B, E, C, D**.
- Discovery order: A(1), B(2), E(3), C(4), D(5).
- Finish order: C, E, B, D, A.

**Compare.** BFS reaches E at distance 2, through B (or C). DFS reaches E on its second step, but that path A-B-E is still length 2; in other graphs a DFS agreement can mislead you into thinking DFS finds shortest paths. The shortest distance to D is 1 in both (edge AD), while DFS happens to visit D last. The BFS tree edges are AB, AC, AD, BE; the DFS tree edges are AB, BE, EC, AD. Both span all five vertices because the graph is connected.`,
      },
      {
        title: "Worked 3: bipartiteness, cycles, and maximum edges",
        body: `**Part A.** Is the cycle $C_5$ bipartite? Is the graph with vertices 1–6 and edges 12, 23, 34, 45, 56, 61 plus chord 14 bipartite?

**Part A.** $C_5$ is not bipartite: start colouring vertex 1 with 0, then 2 gets 1, 3 gets 0, 4 gets 1, 5 gets 0, and the edge 51 joins two 0s. Equivalently, $C_5$ is an odd cycle.

The 6-vertex graph has a 6-cycle 1-2-3-4-5-6-1 (even) and chord 1-4. The chord splits the 6-cycle into cycles 1-2-3-4-1 (length 4) and 1-4-5-6-1 (length 4). Neither is odd. Colour: 1=0, 2=1, 3=0, 4=1, 5=0, 6=1. Edge 14 joins 0 and 1. Edge 61 joins 1 and 0. All edges cross colours, so the graph **is bipartite**, with parts $\{1,3,5\}$ and $\{2,4,6\}$.

**Part B.** What is the maximum number of edges in a bipartite simple graph on 8 vertices? By the complete bipartite construction, split 4 and 4: $K_{4,4}$ has $4 \\times 4 = 16$ edges. For a proof with an edge count: let the two parts have sizes $x$ and $8-x$, so edges $\\le x(8-x) = 16 - (x-4)^2 \\le 16$. Equality at $x = 4$.

**Part C.** A graph on 8 vertices has 16 edges and is bipartite. Must it be $K_{4,4}$? No. $K_{4,4}$ has 16 edges, but a non-complete bipartite graph with part sizes 2 and 6 can have at most $2 \\times 6 = 12$ edges, so part sizes 3 and 5 allow at most 15, and part sizes 4 and 4 allow at most 16. Hitting 16 with bipartition sizes summing to 8 forces the split 4 + 4 and every crossing edge present, so in fact any simple bipartite graph on 8 vertices with 16 edges must be $K_{4,4}$ up to relabelling. The reasoning above verifies that: the only split achieving 16 is 4 + 4, and equality in $x(8-x)$ requires all edges present.`,
      },
      {
        title: "Worked 4: topological order with Kahn's algorithm",
        body: `A build system has tasks A–F with dependencies (edges): $A \\to B$, $A \\to C$, $B \\to D$, $C \\to D$, $C \\to E$, $D \\to F$, $E \\to F$. Find a topological order, decide whether it is unique, and explain how the answer changes if $D \\to E$ is added.

**Compute in-degrees.** A:0, B:1 (from A), C:1 (from A), D:2 (from B, C), E:1 (from C), F:2 (from D, E).

**Kahn's algorithm.** Queue starts with A (only in-degree 0).
1. Pop A; order = [A]. Decrement B to 0 (enqueue) and C to 0 (enqueue). Queue \`[B, C]\`.
2. Pop B; order = [A, B]. Decrement D from 2 to 1.
3. Pop C; order = [A, B, C]. Decrement D from 1 to 0 (enqueue) and E from 1 to 0 (enqueue). Queue \`[D, E]\`.
4. Pop D; order = [A, B, C, D]. Decrement F from 2 to 1.
5. Pop E; order = [A, B, C, D, E]. Decrement F from 1 to 0 (enqueue).
6. Pop F; order = [A, B, C, D, E, F].

Order length 6 = V, so the graph is acyclic. Valid order: **A, B, C, D, E, F**. Another valid order is A, C, B, D, E, F (swap B and C), so the order is **not unique**.

**Add $D \\to E$.** In-degrees become E:2 (from C and D). After A, B, C, D, E is available only after both C and D are done. Run Kahn again: A → queue [B, C]; pop B (D indegree 1); pop C (D 0, E still 1 because D not done); pop D (E 0); pop E; pop F. This gives A, B, C, D, E, F. Taking C first instead gives A, C, B, D, E, F: after A, queue [B, C]; pop C makes D indegree 1 and E indegree 1; pop B makes D 0; pop D makes E 0; pop E; pop F. Both orders are valid, so even with the extra edge the order is not unique because B and C remain independent. For a unique order, add an edge B → C: then after A only B is available, then C, then D, then E, then F, giving the unique order A, B, C, D, E, F.`,
      },
      {
        title: "Worked 5: choosing the representation and counting work",
        body: `A graph has $V = 1000$ vertices and $E = 3000$ edges. Compare an adjacency matrix and an adjacency list for (a) memory, (b) BFS time, (c) testing one edge $u$-$v$. Then compare for a complete graph on 1000 vertices.

**Sparse graph ($V = 1000$, $E = 3000$).**
- Matrix: $1000^2 = 10^6$ entries. With 1 bit per entry that is 125 KB; with a 4-byte int per entry it is 4 MB. List: $2E = 6000$ neighbour entries, plus 1000 list headers; about 24 KB if each entry is a 4-byte int. The matrix needs about 166 times as many bits as the list has entries, and about 166 times as many bytes if both store 4-byte values (4 MB versus about 24 KB).
- BFS: matrix scans all 1000 rows of length 1000 → $O(V^2) = 10^6$ steps. List scans each vertex once and 6000 adjacency entries → $O(V + E) \\approx 7000$ steps. About 140 times less work.
- Edge test: matrix $O(1)$, list $O(\\deg(u))$, here average degree $2E/V = 6$, so a list test is a short scan of about 6 entries.

**Complete graph ($E = \\binom{1000}{2} = 499{,}500$).**
- Matrix: $10^6$ entries, about half filled. List: about $10^6$ neighbour entries. The memory difference disappears; the list has pointer or index overhead per entry, so the matrix is often more compact and faster to iterate with bitsets.
- BFS: matrix $10^6$ steps; list $O(V + 2E) \\approx 10^6$ steps. Same order.
- Edge test: matrix $O(1)$; list scanning a degree of 999 is $O(V)$ unless sorted with binary search (then $O(\\log V)$).

**Conclusion.** Sparse graph: adjacency list for traversal and memory; matrix only if you need instant single-edge queries and $V$ is small. Dense graph: matrix is competitive and simpler for edge queries and bitset algorithms. Always count $V^2$ versus $2E$ before choosing.`,
      },
    ],

    exam: [
      {
        question: `Practice (2 marks). A directed graph has vertices 1–6 and edges 1→2, 2→3, 3→1, 3→4, 4→5, 5→4, 5→6. Find its strongly connected components and the source and sink components of its condensation DAG.`,
        answer: `The cycle 1→2→3→1 makes \{1,2,3\} an SCC. Vertices 4 and 5 form the SCC \{4,5\} via 4→5 and 5→4. Vertex 6 is its own SCC \{6\} because incoming edges reach 6 but it has no outgoing edge back.

Condensation edges: SCC \{1,2,3\} → SCC \{4,5\} (via 3→4) and SCC \{4,5\} → \{6\} (via 5→6). The condensation graph is the path of three nodes, a DAG.

Source component: \{1,2,3\} (no incoming edges from outside). Sink component: \{6\} (no outgoing edges to outside). Every vertex in \{1,2,3\} can reach every other vertex and both other SCCs; vertex 6 can reach nothing else.`,
      },
      {
        question: `Practice (2 marks). Give the BFS and DFS visit orders starting from vertex 1 for the undirected graph with adjacency lists: 1: 2, 3; 2: 1, 4; 3: 1, 4; 4: 2, 3, 5; 5: 4. Assume neighbours are scanned in increasing order and DFS is recursive.`,
        answer: `**BFS.** Queue starts [1]. Dequeue 1, discover 2 and 3 (distance 1: 2, 3). Dequeue 2, discover 4 (distance 2). Dequeue 3, its neighbours 1 and 4 are visited. Dequeue 4, discover 5 (distance 3). Dequeue 5. Visit order: **1, 2, 3, 4, 5**. Distances: 1:0, 2:1, 3:1, 4:2, 5:3.

**DFS.** Visit 1 → neighbour 2 → neighbour 4 (1 is visited, next 4) → neighbour 2 visited, next 3 → neighbour 1 visited, next 4 visited → back; neighbour 5 unvisited → visit 5; back; finish 4, 2; back to 1, neighbour 3 already visited; finish 1. Visit order: **1, 2, 4, 3, 5**.

The orders differ because DFS dives through 2 to 4 before returning to visit 3, while BFS finishes all distance-1 vertices before going deeper.`,
      },
      {
        question: `Practice (1 mark). A simple undirected graph has 8 vertices and 19 edges. Is it necessarily connected? Is it necessarily containing a cycle?`,
        answer: `**Cycle: yes.** Any forest (acyclic graph) on 8 vertices has at most $8 - 1 = 7$ edges; 19 far exceeds that. Adding a cycle-free component cannot raise the count. So the graph contains at least one cycle.

**Connected: no.** The edges could sit inside two components, for example $K_4$ (6 edges) together with a graph on 4 vertices with 13 edges: impossible, since $K_4$ only has 6 edges; the maximum with two components on 8 vertices is the split 7 + 1, giving $\\binom{7}{2} = 21$ edges. So 19 edges and 2 components is possible: $K_7$ minus 2 edges plus an isolated vertex has $21 - 2 = 19$ edges and is disconnected. Hence 19 edges does not force connectivity.

Note the maximum for disconnected graphs on $n$ vertices is $\\binom{n-1}{2}$, achieved by keeping one isolated vertex and making the rest complete.`,
      },
      {
        question: `Practice (2 marks). What is the maximum number of edges in a bipartite simple graph on 12 vertices? What is the minimum number of edges in a connected graph on 12 vertices, and the maximum?`,
        answer: `**Bipartite maximum:** split into parts of sizes $x$ and $12 - x$. Edges are at most $x(12 - x) = 36 - (x - 6)^2$, maximised at $x = 6$, giving $6 \\times 6 = 36$ edges in $K_{6,6}$.

**Connected minimum:** a tree has $V - 1 = 11$ edges, and any connected graph needs at least that many.

**Connected maximum:** $K_{12}$ has $\\binom{12}{2} = 66$ edges.

Sanity check: $36 < 66$, as expected because bipartite graphs omit all edges inside each part.`,
      },
      {
        question: `Practice (2 marks). A DAG has a unique topological order. Prove that its topological order contains a directed edge between every pair of consecutive vertices.`,
        answer: `Let the unique order be $v_1, v_2, \\dots, v_n$. Suppose some consecutive pair $v_i, v_{i+1}$ had no edge between them (note an edge $v_{i+1} \\to v_i$ is impossible, because then $v_i$ would not precede $v_{i+1}$).

In any topological order, edges may point only forward. There is no edge $v_i \\to v_{i+1}$, and by assumption no reverse edge. Consider swapping these two adjacent vertices while keeping every other position the same. Any edge from an earlier vertex to either of them still points forward; any edge from either to a later vertex still points forward; edges from $v_i$ to any vertex after $v_{i+1}$ still point forward after the swap, and edges from $v_{i+1}$ to any vertex after still point forward. No edge $v_i \\to v_{i+1}$ existed to be broken. The swapped sequence is still a topological order, contradicting uniqueness.

Therefore every consecutive pair must have an edge $v_i \\to v_{i+1}$. Those $n - 1$ edges form a directed Hamiltonian path, which also forces the order: $v_1$ has no incoming edges, then $v_2$, and so on. The converse is true as well: a directed Hamiltonian path in a DAG fixes the topological order uniquely.

For example, a DAG with edges $A \\to B \\to C$ has the unique order A, B, C. Adding an unrelated vertex D makes the order non-unique: D can appear anywhere between or around the B and C positions consistent with its own edges.`,
      },
      {
        question: `Practice (2 marks). You are given a 10 × 10 grid with some blocked cells. A robot moves one cell up, down, left or right. Find the minimum number of moves from the top-left corner (1,1) to the bottom-right corner (10,10) when no cells are blocked. How would you solve the general case, and what is the cost?`,
        answer: `Unblocked case: the Manhattan distance is $(10 - 1) + (10 - 1) = 18$ moves. Any path needs at least 9 moves right and 9 moves down, so 18 is optimal and every shortest path uses exactly those.

General case with obstacles: model each open cell as a vertex and each orthogonal adjacency between open cells as an edge. Run BFS from the start; the first time the goal is dequeued (or discovered), its distance is the minimum number of moves. Do not pre-build the graph; generate the at most four valid neighbours on the fly and keep a 10 × 10 visited/distance array.

Cost: each of the $rc$ cells is enqueued once and has at most 4 neighbours, so time is $O(rc)$ and space is $O(rc)$. For 10 × 10 that is at most 100 vertices. If diagonals are allowed and each move has the same cost, include 8 neighbours and BFS still works. If moves have different costs, use Dijkstra or 0-1 BFS when costs are 0 and 1.`,
      },
    ],

    cheat: [
      "Undirected edge list counts: adjacency list stores 2E entries; matrix is V² entries, symmetric for simple graphs.",
      "Handshake: Σ deg = 2E; odd-degree vertices are even in number. Tree: connected + acyclic + E = V − 1.",
      "Graph with V vertices and c components has E ≥ V − c, with a cycle iff E > V − c.",
      "BFS uses a queue, gives shortest edge distances, and must mark vertices on enqueue; O(V + E) with lists.",
      "DFS uses recursion/stack, gives discovery/finish times, finds cycles and components; O(V + E) with lists.",
      "Undirected cycle detection: visited neighbour that is not the parent. Directed: back edge to a grey vertex.",
      "Bipartite iff no odd cycle; 2-colour BFS/DFS; max edges on n vertices is ⌊n²/4⌋.",
      "DAG iff it has a topological order. Kahn: repeatedly remove an in-degree-0 vertex. If fewer than V vertices leave the queue, a cycle exists.",
      "Topological order unique iff every consecutive pair in it has an edge (Hamiltonian path).",
      "SCCs: Kosaraju = DFS finish order on G, then DFS on G reversed. Condensation DAG is acyclic.",
      "Sparse graph → adjacency list; dense or many edge queries → adjacency matrix. Matrix traversal is O(V²); list is O(V + E).",
      "Implicit graph (grid, states) → BFS from coordinates/moves; visited set prevents cycles.",
    ],

    recap: `A graph models objects and the relations between them. Its representation decides cost: an adjacency matrix uses $V^2$ space and gives constant-time edge tests, while an adjacency list uses $O(V + E)$ space and makes neighbour iteration proportional to degree. Dense graphs favour the matrix; sparse graphs favour lists.

BFS explores in layers with a queue and finds shortest unweighted paths. Marking vertices when they are enqueued keeps the queue linear and the distance labels final. DFS explores one branch to its end with recursion or a stack, producing discovery and finish times that expose cycles, components, and topological structure. Both run in $O(V + E)$ on adjacency lists.

Connectivity is found by starting a traversal from every unvisited vertex. Directed graphs add strong connectivity, handled by SCC algorithms whose condensation is a DAG. Cycles are detected by edge counts, DFS parent checks, or back edges; bipartiteness is a 2-colouring test that succeeds exactly when no odd cycle exists; topological order lists a DAG so every edge points forward and is computed by Kahn's in-degree peeling or reversed DFS finish order.`,

    code: {
      title: "BFS and DFS with adjacency lists",
      language: "python",
      code: `from collections import deque

def bfs(adj, start):
    dist = {start: 0}
    parent = {start: None}
    q = deque([start])
    order = []
    while q:
        u = q.popleft()          # process in FIFO order
        order.append(u)
        for v in adj[u]:
            if v not in dist:    # mark when enqueued, not when dequeued
                dist[v] = dist[u] + 1
                parent[v] = u
                q.append(v)
    return order, dist, parent

def dfs(adj, start):
    visited = set()
    order = []
    def go(u):
        visited.add(u)
        order.append(u)
        for v in adj[u]:
            if v not in visited:
                go(v)
    go(start)
    return order

# Graph from the widget: A-B, A-C, B-D, B-E, C-F, E-F
edges = [("A","B"), ("A","C"), ("B","D"), ("B","E"), ("C","F"), ("E","F")]
adj = {v: [] for v in "ABCDEF"}
for a, b in edges:
    adj[a].append(b)
    adj[b].append(a)
for v in adj:
    adj[v].sort()

print("BFS order:", bfs(adj, "A")[0])
print("BFS dist :", bfs(adj, "A")[1])
print("DFS order:", dfs(adj, "A"))
# BFS order: ['A', 'B', 'C', 'D', 'E', 'F']
# BFS dist : {'A': 0, 'B': 1, 'C': 1, 'D': 2, 'E': 2, 'F': 2}
# DFS order: ['A', 'B', 'D', 'E', 'F', 'C']`,
      explanation: `The graph is stored as adjacency lists sorted alphabetically. BFS marks a vertex the moment it enters the queue and records its distance and parent, so every vertex is enqueued once; the resulting order is A, B, C, D, E, F with distances 0, 1, 1, 2, 2, 2. DFS recurses on the first unvisited neighbour and produces A, B, D, E, F, C. Notice that both functions inspect each vertex once and each entry of every list once: O(V + E) time.`,
    },

    diagram: {
      title: "Pick the traversal from the question",
      caption: "Decide directed or undirected, weighted or unweighted, then follow the branch.",
      mermaid: `flowchart TD
Q[Graph problem] --> W{Weighted edges?}
W -->|Yes, nonnegative| D[Dijkstra]
W -->|Yes, negative allowed| BF[Bellman-Ford]
W -->|No, all edges equal| A{What is asked?}
A --> S[Shortest path or fewest moves] --> BFS[BFS with queue]
A --> C[Connectivity or reachability] --> DFSm[DFS or BFS from every unvisited vertex]
A --> O[Order with prerequisites] --> Topo{DAG?}
Topo -->|Yes| K[Kahn in-degree peeling or reversed DFS finish]
Topo -->|No| SCC[Find SCCs: Kosaraju]
A --> X[Cycle or bipartite check]
X --> Cy{Undirected?}
Cy -->|Yes| C1[DFS parent check; bipartite via 2-colouring]
Cy -->|No| C2[DFS colours: back edge means cycle]`,
    },
  },
};
