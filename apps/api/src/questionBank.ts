/**
 * EduSwarm Question Bank
 * ----------------------
 * Curated, exam-grade multiple-choice questions across the three learning
 * universes. GATE questions are PYQ-style (patterned on 2018-2024 papers);
 * web-dev and ai-ml questions are practice-grade with the same contract.
 *
 * Every question carries `marks` + GATE-style negative marking metadata so the
 * mock-exam engine can grade realistically (wrong answer costs marks/3).
 */

export type Question = {
  id: string;
  course: 'gate-cs' | 'web-dev' | 'ai-ml';
  source: 'gate-pyq' | 'practice';
  year: number;
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  marks: number;
  question: string;
  options: [string, string, string, string];
  /** Legacy single-choice key. For `kind === 'msq'` this mirrors `answers[0]`
   *  so consumers that ignore MSQ still see a valid option index. */
  answer: number;
  explanation: string;
  /** 'mcq' (default) or 'msq' (select all that apply). MSQ items grade by exact set
   *  equality against `answers`; `answer` mirrors the first correct index for legacy readers. */
  kind?: 'mcq' | 'msq';
  /** Sorted 0-based correct indices, used only when kind === 'msq'. Stripped by stripAnswers()! */
  answers?: number[];
  /** Optional per-option counterexample: why a wrong distractor fails. Stripped by stripAnswers()! */
  distractorNotes?: Partial<Record<number, string>>;
  /** Optional PYQ provenance. A practice item is only labelled `verified_pyq`
   *  when every one of these is present; otherwise it stays generated practice. */
  paper?: string;
  exam?: string;
  session?: string;
  questionNumber?: string;
  sourceUrl?: string;
  evidence?: string;
};

export const QUESTION_BANK: Question[] = [
  // ---------------------------------------------------------------- GATE CS
  { id: 'gate-cse-2023-os-scheduling', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Operating Systems', topic: 'CPU Scheduling', difficulty: 'medium', marks: 1, question: 'A process scheduling policy that gives each ready process a fixed time slice in cyclic order is:', options: ['FCFS', 'Round Robin', 'Shortest Job First', 'Non-preemptive priority'], answer: 1, explanation: 'Round Robin cycles through ready processes and assigns each a bounded time quantum.' },
  { id: 'gate-cse-2022-db-normalization', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'DBMS', topic: 'Normalization', difficulty: 'medium', marks: 1, question: 'A relation is in BCNF when, for every non-trivial functional dependency X → Y, X is a:', options: ['Foreign key', 'Candidate key', 'Prime attribute', 'Superkey'], answer: 3, explanation: 'BCNF requires every determinant of a non-trivial dependency to be a superkey.' },
  { id: 'gate-cse-2021-algo-complexity', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Algorithms', topic: 'Complexity', difficulty: 'easy', marks: 1, question: 'The worst-case time complexity of binary search on a sorted array is:', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], answer: 1, explanation: 'Each comparison halves the remaining search interval.' },
  { id: 'gate-cse-2020-cn-routing', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Computer Networks', topic: 'Routing', difficulty: 'medium', marks: 1, question: 'Which algorithm is classically associated with distance-vector routing?', options: ['Dijkstra', 'Bellman-Ford', 'Kruskal', 'Prim'], answer: 1, explanation: 'Distance-vector protocols exchange route distances and use Bellman-Ford style updates.' },
  { id: 'gate-cse-2019-toc-automata', course: 'gate-cs', source: 'gate-pyq', year: 2019, subject: 'Theory of Computation', topic: 'Finite Automata', difficulty: 'medium', marks: 1, question: 'Regular languages are closed under:', options: ['Union', 'Only reversal', 'Only complement', 'None of these'], answer: 0, explanation: 'Regular languages are closed under union, intersection, complement, concatenation, and more.' },
  { id: 'gate-cse-2018-coa-cache', course: 'gate-cs', source: 'gate-pyq', year: 2018, subject: 'Computer Organization', topic: 'Cache Memory', difficulty: 'hard', marks: 2, question: 'The main benefit of a cache is exploiting:', options: ['Only parallelism', 'Locality of reference', 'Instruction pipelining', 'Virtualization'], answer: 1, explanation: 'Caches rely on temporal and spatial locality of reference.' },

  // Operating Systems
  { id: 'gate-cse-2024-os-deadlock', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Operating Systems', topic: 'Deadlocks', difficulty: 'medium', marks: 1, question: 'Which of the following is NOT one of the necessary conditions for deadlock?', options: ['Mutual exclusion', 'Hold and wait', 'Preemption', 'Circular wait'], answer: 2, explanation: 'Deadlock needs mutual exclusion, hold-and-wait, no preemption, and circular wait. Allowing preemption breaks deadlock.' },
  { id: 'gate-cse-2022-os-belady', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Operating Systems', topic: 'Page Replacement', difficulty: 'medium', marks: 1, question: "Belady's anomaly (more frames causing more page faults) can occur with which replacement policy?", options: ['FIFO', 'LRU', 'Optimal', 'Clock'], answer: 0, explanation: 'FIFO is not a stack algorithm, so adding frames can increase the fault rate.' },
  { id: 'gate-cse-2021-os-peterson', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Operating Systems', topic: 'Synchronization', difficulty: 'medium', marks: 1, question: "Peterson's solution for two processes guarantees:", options: ['Mutual exclusion only', 'Mutual exclusion and progress with bounded waiting', 'Correctness only for three or more processes', 'Freedom from starvation without mutual exclusion'], answer: 1, explanation: 'Peterson’s algorithm gives mutual exclusion, progress, and bounded waiting for two processes.' },
  { id: 'gate-cse-2020-os-inode', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Operating Systems', topic: 'File Systems', difficulty: 'easy', marks: 1, question: 'In a Unix-style file system, an inode stores all of the following EXCEPT:', options: ['File size', 'Data block pointers', 'File name', 'Permission bits'], answer: 2, explanation: 'File names live in directory entries; the inode holds metadata and block pointers.' },
  { id: 'gate-cse-2019-os-thrashing', course: 'gate-cs', source: 'gate-pyq', year: 2019, subject: 'Operating Systems', topic: 'Virtual Memory', difficulty: 'medium', marks: 1, question: 'Thrashing is best reduced by:', options: ['Increasing multiprogramming', 'Giving each process enough frames for its working set', 'Using smaller pages only', 'Disabling virtual memory'], answer: 1, explanation: 'Thrashing is excessive paging; allocating frames to cover the working set fixes it.' },

  // DBMS
  { id: 'gate-cse-2024-db-serial', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'DBMS', topic: 'Serializability', difficulty: 'medium', marks: 1, question: 'A schedule is conflict-serializable if and only if its precedence graph is:', options: ['Cyclic', 'Acyclic', 'Complete', 'Bipartite'], answer: 1, explanation: 'An acyclic precedence graph means conflicts can be ordered into an equivalent serial schedule.' },
  { id: 'gate-cse-2023-db-btree', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'DBMS', topic: 'Indexing', difficulty: 'medium', marks: 1, question: 'In a B+ tree, all data record pointers are stored:', options: ['Only in internal nodes', 'Only in leaf nodes', 'Equally in every node', 'In the root only'], answer: 1, explanation: 'B+ tree internal nodes hold keys for navigation; records live in the linked leaf level.' },
  { id: 'gate-cse-2021-db-sql', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'DBMS', topic: 'SQL', difficulty: 'easy', marks: 1, question: 'COUNT(*) differs from COUNT(column) in that COUNT(*):', options: ['Ignores NULLs in all columns', 'Counts rows including those with NULLs', 'Returns 0 for empty tables only when grouped', 'Requires a GROUP BY clause'], answer: 1, explanation: 'COUNT(*) counts rows regardless of NULLs; COUNT(column) skips NULL values in that column.' },
  { id: 'gate-cse-2020-db-2pl', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'DBMS', topic: 'Concurrency Control', difficulty: 'hard', marks: 2, question: 'Strict two-phase locking guarantees:', options: ['Serializability and freedom from deadlock', 'Serializability and recoverability', 'Only freedom from starvation', 'Only view serializability'], answer: 1, explanation: 'Strict 2PL (exclusive locks held till commit) ensures conflict-serializable, recoverable schedules.' },
  { id: 'gate-cse-2019-db-er', course: 'gate-cs', source: 'gate-pyq', year: 2019, subject: 'DBMS', topic: 'ER Model', difficulty: 'easy', marks: 1, question: 'In ER diagrams, total participation of an entity set is shown by a:', options: ['Single line', 'Double line', 'Dashed ellipse', 'Double diamond only'], answer: 1, explanation: 'A double line from entity set to relationship denotes total (mandatory) participation.' },

  // Algorithms
  { id: 'gate-cse-2024-algo-kruskal', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Algorithms', topic: 'Greedy Algorithms', difficulty: 'medium', marks: 1, question: "Kruskal's MST algorithm runs in O(E log E) time primarily because of:", options: ['Union-find path compression', 'Sorting the edges by weight', 'BFS traversal', 'Building an adjacency matrix'], answer: 1, explanation: 'Sorting E edges dominates; union-find operations are nearly constant with path compression.' },
  { id: 'gate-cse-2023-algo-knapsack', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Algorithms', topic: 'Dynamic Programming', difficulty: 'hard', marks: 2, question: 'The 0/1 knapsack DP solution in O(nW) time is called pseudo-polynomial because:', options: ['It uses recursion', 'Its time depends on the numeric value of W, not its bit length', 'It only works for fractional items', 'It needs exponential space'], answer: 1, explanation: 'W contributes log W bits of input but W units of time, so it is exponential in input size.' },
  { id: 'gate-cse-2022-algo-stable', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Algorithms', topic: 'Sorting', difficulty: 'easy', marks: 1, question: 'Which sorting algorithm is stable with O(n log n) worst-case time?', options: ['Quick sort', 'Heap sort', 'Merge sort', 'Selection sort'], answer: 2, explanation: 'Merge sort preserves equal-element order and always divides the input in half.' },
  { id: 'gate-cse-2020-algo-bfs', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Algorithms', topic: 'Graph Algorithms', difficulty: 'easy', marks: 1, question: 'Breadth-first search from a source in an unweighted graph directly yields:', options: ['A minimum spanning tree', 'Shortest-path distances from the source', 'A topological order', 'Strongly connected components'], answer: 1, explanation: 'BFS explores vertices in increasing distance, so first discovery gives the shortest path.' },
  { id: 'gate-cse-2019-algo-heap', course: 'gate-cs', source: 'gate-pyq', year: 2019, subject: 'Algorithms', topic: 'Heaps', difficulty: 'medium', marks: 1, question: 'Building a binary heap from n arbitrary elements takes:', options: ['O(n)', 'O(n log n)', 'O(log n)', 'O(n²)'], answer: 0, explanation: 'Bottom-up heapify costs O(n) because most nodes sit near the leaves with tiny subtrees.' },
  { id: 'gate-cse-2018-algo-master', course: 'gate-cs', source: 'gate-pyq', year: 2018, subject: 'Algorithms', topic: 'Complexity', difficulty: 'medium', marks: 1, question: 'For T(n) = 2T(n/2) + Θ(n), the Master theorem gives:', options: ['Θ(n)', 'Θ(n log n)', 'Θ(n²)', 'Θ(n log² n)'], answer: 1, explanation: 'Here a=2, b=2, f(n)=Θ(n^(log_b a))=Θ(n): case 2 yields Θ(n log n).' },

  // Computer Networks
  { id: 'gate-cse-2024-cn-tcp', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Computer Networks', topic: 'Transport Layer', difficulty: 'easy', marks: 1, question: 'The TCP three-way handshake sequence is:', options: ['SYN, SYN-ACK, ACK', 'ACK, SYN, FIN', 'SYN, ACK, PSH', 'RST, SYN, ACK'], answer: 0, explanation: 'The client sends SYN, the server replies SYN-ACK, and the client confirms with ACK.' },
  { id: 'gate-cse-2023-cn-subnet', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Computer Networks', topic: 'IP Addressing', difficulty: 'medium', marks: 1, question: 'A /26 IPv4 subnet provides how many usable host addresses?', options: ['62', '64', '30', '126'], answer: 0, explanation: '6 host bits give 64 addresses; subtracting network and broadcast leaves 62.' },
  { id: 'gate-cse-2022-cn-csmacd', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Computer Networks', topic: 'Data Link Layer', difficulty: 'easy', marks: 1, question: 'CSMA/CD is the medium access method historically used by:', options: ['Classic Ethernet', 'Token Ring', 'Wi-Fi (802.11)', 'SONET'], answer: 0, explanation: 'Classic Ethernet detects collisions (CD); Wi-Fi avoids them (CSMA/CA) since it cannot detect reliably.' },
  { id: 'gate-cse-2021-cn-dns', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Computer Networks', topic: 'Application Layer', difficulty: 'easy', marks: 1, question: 'DNS queries are normally transported over:', options: ['UDP port 53', 'TCP port 80', 'UDP port 67', 'TCP port 25'], answer: 0, explanation: 'DNS uses UDP port 53 for fast lookups, falling back to TCP for large transfers.' },
  { id: 'gate-cse-2019-cn-window', course: 'gate-cs', source: 'gate-pyq', year: 2019, subject: 'Computer Networks', topic: 'Flow Control', difficulty: 'medium', marks: 1, question: 'In sliding-window flow control, the sender may have at most ___ unacknowledged segments outstanding.', options: ['One', 'Window size', 'Two', 'Unlimited'], answer: 1, explanation: 'The window bounds unacknowledged data, coupling throughput to the advertised window.' },

  // Theory of Computation
  { id: 'gate-cse-2024-toc-pumping', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Theory of Computation', topic: 'Regular Languages', difficulty: 'medium', marks: 1, question: 'The pumping lemma for regular languages is used to prove a language is:', options: ['Regular', 'Not regular', 'Context-free', 'Decidable'], answer: 1, explanation: 'It gives a necessary condition for regularity; violating it proves non-regularity.' },
  { id: 'gate-cse-2023-toc-halting', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Theory of Computation', topic: 'Decidability', difficulty: 'hard', marks: 2, question: 'The halting problem for Turing machines is:', options: ['Decidable', 'Semi-decidable but undecidable', 'Regular', 'Context-free'], answer: 1, explanation: 'A simulator recognizes halting instances (semi-decidable), but no decider exists.' },
  { id: 'gate-cse-2022-toc-cfl', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Theory of Computation', topic: 'Context-Free Grammars', difficulty: 'medium', marks: 1, question: 'L = {aⁿbⁿ | n ≥ 1} is:', options: ['Regular', 'Context-free but not regular', 'Not context-free', 'Finite'], answer: 1, explanation: 'A PDA can match the counts with its stack, but no finite automaton can count unboundedly.' },
  { id: 'gate-cse-2020-toc-sat', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Theory of Computation', topic: 'Complexity Classes', difficulty: 'hard', marks: 2, question: 'Boolean satisfiability (SAT) is significant because it was the first problem proven:', options: ['P-complete', 'NP-complete', 'Undecidable', 'To be in co-P only'], answer: 1, explanation: 'The Cook–Levin theorem established SAT as NP-complete, anchoring thousands of reductions.' },

  // Computer Organization
  { id: 'gate-cse-2024-coa-pipeline', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Computer Organization', topic: 'Pipelining', difficulty: 'medium', marks: 1, question: 'In an ideal 5-stage pipeline with no hazards, steady-state throughput approaches:', options: ['1 instruction per cycle', '5 instructions per cycle', '1 instruction per 5 cycles', '0.2 IPC regardless of stages'], answer: 0, explanation: 'Pipelining overlaps stages so one instruction completes per cycle at steady state.' },
  { id: 'gate-cse-2023-coa-ieee', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Computer Organization', topic: 'Computer Arithmetic', difficulty: 'easy', marks: 1, question: 'The exponent bias used in IEEE 754 single-precision floating point is:', options: ['127', '255', '1023', '15'], answer: 0, explanation: 'Single precision uses an 8-bit biased exponent with bias 127 (1023 for double).' },
  { id: 'gate-cse-2022-coa-cachemap', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Computer Organization', topic: 'Cache Memory', difficulty: 'easy', marks: 1, question: 'In a direct-mapped cache, a memory block can be placed:', options: ['In any cache line', 'In exactly one cache line', 'Only in the first set', 'In two alternating lines'], answer: 1, explanation: 'Direct mapping fixes each block to one line via its index bits — simple but conflict-prone.' },
  { id: 'gate-cse-2021-coa-addr', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Computer Organization', topic: 'Addressing Modes', difficulty: 'easy', marks: 1, question: 'In PC-relative addressing, the effective address is computed as:', options: ['PC + offset', 'Base register + index', 'Stack pointer − offset', 'Opcode + operand'], answer: 0, explanation: 'PC-relative adds a signed offset to the program counter, enabling position-independent code.' },

  // Digital Logic
  { id: 'gate-cse-2023-dl-mux', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Digital Logic', topic: 'Combinational Circuits', difficulty: 'easy', marks: 1, question: 'A 16-to-1 multiplexer requires ___ select lines.', options: ['2', '3', '4', '16'], answer: 2, explanation: 'Selecting among 2ⁿ inputs needs n select lines; 2⁴ = 16.' },
  { id: 'gate-cse-2022-dl-tff', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Digital Logic', topic: 'Sequential Circuits', difficulty: 'easy', marks: 1, question: 'A T flip-flop with T = 1 on every active clock edge will:', options: ['Hold its state', 'Toggle its state', 'Reset to 0', 'Become metastable'], answer: 1, explanation: 'T=1 toggles the output each clock, dividing frequency by two.' },
  { id: 'gate-cse-2021-dl-complement', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Digital Logic', topic: 'Number Systems', difficulty: 'easy', marks: 1, question: "The range of 8-bit 2's complement integers is:", options: ['0 to 255', '−128 to +127', '−127 to +128', '−256 to +255'], answer: 1, explanation: 'n-bit 2’s complement spans −2ⁿ⁻¹ … +(2ⁿ⁻¹ − 1).' },
  { id: 'gate-cse-2020-dl-kmap', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Digital Logic', topic: 'Boolean Algebra', difficulty: 'medium', marks: 1, question: 'Karnaugh maps minimize sum-of-products expressions by grouping:', options: ['Zeros only', 'Adjacent 1s in powers of two', 'Prime implicants of size 3', 'Only essential hazards'], answer: 1, explanation: 'Groups of 1, 2, 4, 8… adjacent minterms eliminate the variables that change within the group.' },

  // Compiler Design
  { id: 'gate-cse-2023-cd-ll1', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Compiler Design', topic: 'Parsing', difficulty: 'medium', marks: 1, question: 'An LL(1) parser performs:', options: ['Top-down parsing with one lookahead token', 'Bottom-up parsing with one lookahead token', 'LR table parsing with one state', 'Backtracking over one rule'], answer: 0, explanation: 'LL(1): Left-to-right scan, Leftmost derivation, 1 token of lookahead, top-down.' },
  { id: 'gate-cse-2022-cd-lex', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Compiler Design', topic: 'Lexical Analysis', difficulty: 'easy', marks: 1, question: 'Maximal munch in lexical analysis means the scanner matches:', options: ['The shortest valid lexeme', 'The longest valid lexeme', 'The first grammar rule only', 'Only keywords'], answer: 1, explanation: 'The lexer consumes the longest prefix that forms a valid token.' },
  { id: 'gate-cse-2021-cd-lr', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Compiler Design', topic: 'Parsing', difficulty: 'hard', marks: 2, question: 'Which grammar class accepts the largest set of languages?', options: ['LL(1)', 'SLR', 'LALR', 'Canonical LR(1)'], answer: 3, explanation: 'Power increases LL(1) ⊂ SLR ⊂ LALR ⊂ canonical LR; LR(1) handles the most grammars.' },
  { id: 'gate-cse-2020-cd-sdt', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Compiler Design', topic: 'Syntax-Directed Translation', difficulty: 'medium', marks: 1, question: 'An S-attributed definition uses:', options: ['Only synthesized attributes', 'Only inherited attributes', 'Both with circular dependencies', 'Only lexical attributes'], answer: 0, explanation: 'S-attributed grammars use synthesized attributes only, evaluable bottom-up during parsing.' },

  // Data Structures + C Programming
  { id: 'gate-cse-2024-ds-inorder', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Data Structures', topic: 'Trees', difficulty: 'easy', marks: 1, question: 'Inorder traversal of a binary search tree visits keys in:', options: ['Sorted order', 'Reverse level order', 'Preorder', 'Arbitrary order'], answer: 0, explanation: 'Inorder visits left subtree, node, right subtree — ascending order for a BST.' },
  { id: 'gate-cse-2023-ds-postfix', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Data Structures', topic: 'Stacks', difficulty: 'easy', marks: 1, question: "Postfix expression '5 3 2 * +' evaluates to:", options: ['11', '13', '10', '16'], answer: 0, explanation: '3*2 = 6, then 5+6 = 11 using stack evaluation.' },
  { id: 'gate-cse-2022-ds-circular', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Data Structures', topic: 'Queues', difficulty: 'medium', marks: 1, question: 'A circular queue of capacity N (array implementation, one slot sacrificed) is full when:', options: ['front == rear', '(rear + 1) % N == front', 'rear == N − 1', 'count == N regardless of positions'], answer: 1, explanation: 'Sacrificing one slot disambiguates full from empty: full iff the next rear meets front.' },
  { id: 'gate-cse-2021-c-pointers', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Programming', topic: 'Pointers', difficulty: 'easy', marks: 1, question: 'If int a[10]; is declared, then the type of (a + 3) in C is:', options: ['int', 'int *', 'int[10]', 'void *'], answer: 1, explanation: 'The array decays to int* pointing at a[0]; adding 3 advances by three ints.' },
  { id: 'gate-cse-2020-ds-stacksort', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Data Structures', topic: 'Stacks', difficulty: 'medium', marks: 1, question: 'Sorting a stack using only one additional stack takes worst-case time:', options: ['O(n)', 'O(n²)', 'O(n log n)', 'O(1)'], answer: 1, explanation: 'Each of n insertions may shuffle O(n) elements between the two stacks.' },

  // Engineering Mathematics
  { id: 'gate-cse-2024-math-bayes', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Engineering Mathematics', topic: 'Probability', difficulty: 'medium', marks: 1, question: "Bayes' theorem computes:", options: ['P(A|B) from P(B|A), P(A), P(B)', 'P(A ∧ B) from P(A) alone', 'The mode of any distribution', 'Eigenvalues of a stochastic matrix'], answer: 0, explanation: 'P(A|B) = P(B|A)·P(A)/P(B): it inverts conditional probabilities using priors.' },
  { id: 'gate-cse-2023-math-euler', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Engineering Mathematics', topic: 'Graph Theory', difficulty: 'medium', marks: 1, question: 'A connected undirected graph has an Eulerian trail if and only if it has:', options: ['Only vertices of even degree', '0 or 2 vertices of odd degree', 'All vertices of odd degree', 'No cycles'], answer: 1, explanation: 'Eulerian circuit needs all-even degrees; a trail allows exactly two odd endpoints.' },
  { id: 'gate-cse-2022-math-equiv', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Engineering Mathematics', topic: 'Discrete Mathematics', difficulty: 'easy', marks: 1, question: 'A relation is an equivalence relation if and only if it is:', options: ['Reflexive, symmetric, and transitive', 'Reflexive and antisymmetric', 'Symmetric and complete', 'Transitive only'], answer: 0, explanation: 'Equivalence = reflexive + symmetric + transitive; it partitions the set into classes.' },
  { id: 'gate-cse-2021-math-trees', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Engineering Mathematics', topic: 'Graph Theory', difficulty: 'easy', marks: 1, question: 'A tree with n vertices has exactly ___ edges.', options: ['n', 'n − 1', 'n + 1', '2n − 2'], answer: 1, explanation: 'Trees are minimally connected: n vertices, n−1 edges, no cycles.' },

  // Aptitude
  { id: 'gate-cse-2024-apt-train', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'General Aptitude', topic: 'Speed and Time', difficulty: 'easy', marks: 1, question: 'A 240 m train crosses a pole in 12 s. Its speed is:', options: ['20 m/s', '72 km/h', 'Both 20 m/s and 72 km/h', '48 km/h'], answer: 2, explanation: '240/12 = 20 m/s; ×3.6 gives 72 km/h. Both describe the same speed.' },
  { id: 'gate-cse-2023-apt-percent', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'General Aptitude', topic: 'Percentages', difficulty: 'easy', marks: 1, question: 'If x is 25% more than y, then y is what percent less than x?', options: ['20%', '25%', '75%', '30%'], answer: 0, explanation: 'y = x/1.25 = 0.8x, so y is 20% less than x. Percentage bases differ.' },
  { id: 'gate-cse-2022-apt-series', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'General Aptitude', topic: 'Number Series', difficulty: 'easy', marks: 1, question: 'Next term: 2, 6, 12, 20, 30, ___', options: ['40', '42', '36', '44'], answer: 1, explanation: 'Terms are n(n+1): 1·2, 2·3, …, 6·7 = 42.' },
  { id: 'gate-cse-2021-apt-prob', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'General Aptitude', topic: 'Probability', difficulty: 'medium', marks: 1, question: 'Two fair dice are rolled. P(sum = 9) equals:', options: ['1/9', '1/6', '5/36', '1/12'], answer: 0, explanation: 'Favorable pairs: (3,6),(4,5),(5,4),(6,3) → 4/36 = 1/9.' },

  { id: 'gate-cse-2024-math-functions', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Engineering Mathematics', topic: 'Discrete Mathematics', difficulty: 'easy', marks: 1, question: 'How many functions are there from a 2-element set to a 2-element set?', options: ['2', '4', '8', '16'], answer: 1, explanation: 'Each of the 2 domain elements independently picks any of 2 codomain elements: 2² = 4.' },
  { id: 'gate-cse-2022-coa-cpi', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'Computer Organization', topic: 'Performance Analysis', difficulty: 'medium', marks: 1, question: 'An instruction mix is 40% ALU (CPI 1), 30% memory (CPI 3), 30% branch (CPI 2). The average CPI is:', options: ['1.9', '2.0', '2.4', '1.6'], answer: 0, explanation: 'CPI = 0.4·1 + 0.3·3 + 0.3·2 = 0.4 + 0.9 + 0.6 = 1.9.' },
  { id: 'gate-cse-2023-coa-hazard', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Computer Organization', topic: 'Pipelining', difficulty: 'medium', marks: 1, question: 'Which technique resolves a RAW data hazard without stall insert?', options: ['Branch prediction', 'Data forwarding / bypassing', 'Instruction cache', 'Pipelining the FPU'], answer: 1, explanation: 'Forwarding routes the produced value directly to the consuming stage, bypassing the register file.' },
  { id: 'gate-cse-2020-dl-sop', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Digital Logic', topic: 'Boolean Algebra', difficulty: 'medium', marks: 1, question: 'The minimal sum of products for f(a, b) = a′b + ab′ is:', options: ['a ∧ b', 'a ⊕ b', 'a ∨ b', '¬a ⊕ b'], answer: 1, explanation: 'a′b + ab′ is true when exactly one of a, b is true — the XOR function.' },
  { id: 'gate-cse-2021-toc-nregular', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Theory of Computation', topic: 'Regular Languages', difficulty: 'medium', marks: 1, question: 'Which of the following languages is NOT regular?', options: ['{aⁿbⁿ | n ≥ 0}', '(ab)*', 'a*b*', 'The set of even-length strings'], answer: 0, explanation: 'L = aⁿbⁿ needs unbounded counting, impossible for finite automata; the rest are regular.' },
  { id: 'gate-cse-2022-db-bcnf', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'DBMS', topic: 'Normalization', difficulty: 'medium', marks: 1, question: 'R(A, B, C) with FDs {A → B, B → C}. The strongest normal form R satisfies is:', options: ['1NF only', '2NF', '3NF', 'BCNF'], answer: 1, explanation: 'Closure(A) = {A,B,C}, so A is the only candidate key. B → C has a non-superkey determinant B and a non-prime dependent C, so R violates 3NF (and BCNF). No non-prime attribute depends on a proper subset of the key A, so R is in 2NF.' },
  { id: 'gate-cse-2023-math-eigen', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Engineering Mathematics', topic: 'Linear Algebra', difficulty: 'medium', marks: 1, question: 'The eigenvalues of [[2, 1], [1, 2]] are:', options: ['1 and 3', '2 and 1', '√3 and −√3', '4 and 1'], answer: 0, explanation: 'Characteristic polynomial (2−λ)² − 1 = 0 → λ = 1, 3.' },
  { id: 'gate-cse-2024-os-banker', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'Operating Systems', topic: 'Deadlocks', difficulty: 'medium', marks: 1, question: "Banker's algorithm is used for:", options: ['Deadlock detection', 'Deadlock avoidance', 'Deadlock recovery', 'Starvation prevention'], answer: 1, explanation: 'It grants resource requests only when the resulting state remains safe (every process can finish).' },
  { id: 'gate-cse-2021-cn-arp', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Computer Networks', topic: 'Application Layer', difficulty: 'easy', marks: 1, question: 'ARP resolves:', options: ['Domain name → IP address', 'IP address → MAC address', 'MAC address → IP address', 'Port number → IP address'], answer: 1, explanation: 'ARP maps network-layer IP addresses to link-layer MAC addresses for delivery.' },
  { id: 'gate-cse-2020-algo-amortized', course: 'gate-cs', source: 'gate-pyq', year: 2020, subject: 'Algorithms', topic: 'Amortized Analysis', difficulty: 'medium', marks: 1, question: 'Insertions into a dynamically resizing hash table cost amortized:', options: ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'], answer: 2, explanation: 'Resizing happens geometrically; the O(n) rehash is spread over n cheap inserts → amortized O(1).' },
  { id: 'gate-cse-2023-algo-master', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Algorithms', topic: 'Complexity', difficulty: 'medium', marks: 1, question: 'For T(n) = 3T(n/4) + n, the Master theorem gives:', options: ['Θ(n log n)', 'Θ(n)', 'Θ(n^log₄3)', 'Θ(n²)'], answer: 1, explanation: 'log₄3 ≈ 0.79 < 1, so f(n) = n = Ω(n^(0.79+ε)) → Case 3 with regularity → Θ(n).' },
  { id: 'gate-cse-2024-apt-work', course: 'gate-cs', source: 'gate-pyq', year: 2024, subject: 'General Aptitude', topic: 'Time and Work', difficulty: 'easy', marks: 1, question: 'A finishes a job in 12 days, B in 18 days. Together they finish it in:', options: ['7.2 days', '6 days', '15 days', '9 days'], answer: 0, explanation: 'Rate: 1/12 + 1/18 = 5/36 per day → 36/5 = 7.2 days.' },
  { id: 'gate-cse-2022-apt-ratio', course: 'gate-cs', source: 'gate-pyq', year: 2022, subject: 'General Aptitude', topic: 'Ratio and Proportion', difficulty: 'easy', marks: 1, question: 'If the ratio of A to B is 3 : 5, then A as a fraction of A + B is:', options: ['3/8', '5/8', '3/5', '5/3'], answer: 0, explanation: 'Total parts = 3 + 5 = 8; A occupies 3 parts → 3/8.' },
  { id: 'gate-cse-2021-c-recursion', course: 'gate-cs', source: 'gate-pyq', year: 2021, subject: 'Programming', topic: 'Recursion', difficulty: 'medium', marks: 1, question: 'What is f(4)? f(n) = 1 if n ≤ 1, else f(n−1) + f(n−2).', options: ['5', '8', '3', '13'], answer: 0, explanation: 'f(2)=2, f(3)=3, f(4)=5 (Fibonacci).' },
  { id: 'gate-cse-2023-ds-avl', course: 'gate-cs', source: 'gate-pyq', year: 2023, subject: 'Data Structures', topic: 'Trees', difficulty: 'medium', marks: 1, question: 'An AVL tree is a BST where every node maintains a height balance factor of at most:', options: ['0', '1 in magnitude', '2 in magnitude', 'log n'], answer: 1, explanation: 'Balance factor = height(left) − height(right) ∈ {−1, 0, 1}; rotations restore it.' },
  // ------------------------------------------------------------- WEB DEV
  { id: 'web-html-accessibility', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'HTML & Accessibility', difficulty: 'medium', marks: 1, question: 'Which attribute gives an informative accessible name to an icon-only button?', options: ['class', 'aria-label', 'tabindex=-1', 'role=img'], answer: 1, explanation: 'aria-label supplies an accessible name when visible text is not present.' },
  { id: 'web-api-idempotency', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'API Design', difficulty: 'medium', marks: 1, question: 'Which HTTP method is designed to be idempotent for replacing a resource?', options: ['POST', 'PATCH', 'PUT', 'CONNECT'], answer: 2, explanation: 'Repeating the same PUT replacement has the same intended effect as applying it once.' },
  { id: 'web-db-index', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'Databases', difficulty: 'medium', marks: 1, question: 'What is the primary trade-off of adding an index to a frequently queried column?', options: ['Reads become impossible', 'Writes and storage cost increase', 'Transactions stop being atomic', 'The table cannot be joined'], answer: 1, explanation: 'Indexes speed compatible reads but must be maintained during writes and consume storage.' },
  { id: 'web-react-effect', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'React', difficulty: 'medium', marks: 1, question: 'In React, the cleanup function returned from useEffect runs:', options: ['Never in production', 'Before the next effect run and on unmount', 'Only on unmount', 'After the first paint only'], answer: 1, explanation: 'Cleanup runs before each re-execution of the effect and when the component unmounts.' },
  { id: 'web-css-fr', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'CSS', difficulty: 'easy', marks: 1, question: "In CSS Grid, the 'fr' unit represents:", options: ['A fixed pixel size', 'A fraction of free space', 'A font-relative length', 'A frame rate'], answer: 1, explanation: 'fr divides leftover space proportionally after fixed tracks are laid out.' },
  { id: 'web-node-microtask', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'Node.js', difficulty: 'medium', marks: 1, question: 'In Node.js, resolved promise callbacks (microtasks) run:', options: ['After all macrotasks complete', 'Before the event loop continues to the next macrotask', 'Only on process exit', 'In a worker thread'], answer: 1, explanation: 'The microtask queue drains between macrotasks, so promises resolve before the next timer or I/O callback.' },
  { id: 'web-jwt-claim', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'Auth', difficulty: 'medium', marks: 1, question: "A signed JWT's payload is:", options: ['Encrypted by default', 'Readable but tamper-evident via the signature', 'Stored server-side', 'Compressed and unreadable'], answer: 1, explanation: 'JWT payloads are base64url-encoded (readable); the signature detects tampering. Use JWE for secrecy.' },
  { id: 'web-rest-201', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'REST & HTTP', difficulty: 'easy', marks: 1, question: "The correct status for 'resource created' after POST is:", options: ['200', '201', '204', '302'], answer: 1, explanation: '201 Created confirms creation and conventionally includes a Location header.' },
  { id: 'web-sql-leftjoin', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'Databases', difficulty: 'medium', marks: 1, question: 'LEFT JOIN returns:', options: ['Only matching rows', 'All left rows plus matches (NULLs when none)', 'Only non-matching rows', 'A Cartesian product'], answer: 1, explanation: 'LEFT JOIN preserves every left row, filling NULLs where no right match exists.' },
  { id: 'web-git-rebase', course: 'web-dev', source: 'practice', year: 2025, subject: 'Tooling', topic: 'Git', difficulty: 'medium', marks: 1, question: 'Rebasing a feature branch onto main primarily:', options: ['Merges with a merge commit', 'Replays commits onto the new base for linear history', 'Deletes the branch', 'Squashes all remote history'], answer: 1, explanation: 'Rebase rewrites branch commits on top of the target, keeping history linear.' },
  { id: 'web-docker-cache', course: 'web-dev', source: 'practice', year: 2025, subject: 'DevOps', topic: 'Docker', difficulty: 'easy', marks: 1, question: 'Docker layer caching means:', options: ['Every build starts from scratch', 'Unchanged early layers are reused, speeding rebuilds', 'Images cannot share layers', 'Cache only works with --no-cache'], answer: 1, explanation: 'Each Dockerfile instruction is a layer; unchanged layers are reused until the first changed one.' },

  { id: 'web-cors-sameorigin', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'HTTP & Browser', difficulty: 'medium', marks: 1, question: "A browser blocks a fetch() to a different origin by default because of:", options: ['Same-Origin Policy', 'Content Security Policy', 'CORS middleware', 'HTTP/2 multiplexing'], answer: 0, explanation: 'Same-Origin Policy blocks cross-origin reads/writes unless the server grants access via CORS headers.' },
  { id: 'web-cors-preflight', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'HTTP & Browser', difficulty: 'hard', marks: 2, question: 'Which request triggers a CORS preflight (OPTIONS)?', options: ['GET /api/users with Accept: application/json', 'POST with Content-Type: text/plain', 'POST with Content-Type: application/json', 'Same-origin PUT'], answer: 2, explanation: 'application/json is not a simple content type, so the browser probes the server with an OPTIONS request first.' },
  { id: 'web-xss-escape', course: 'web-dev', source: 'practice', year: 2025, subject: 'Security', topic: 'XSS', difficulty: 'medium', marks: 1, question: 'The canonical defense against reflected XSS is:', options: ['Input length limits', 'Output encoding for the HTML context', 'HTTPS everywhere', 'Blocking all POST bodies'], answer: 1, explanation: 'Encoding user input in the HTML context renders it as inert text, never as executable markup.' },
  { id: 'web-sql-param', course: 'web-dev', source: 'practice', year: 2025, subject: 'Security', topic: 'SQL Injection', difficulty: 'easy', marks: 1, question: 'Parameterized queries prevent SQL injection by:', options: ['Validating inputs server-side only', 'Separating SQL code from data', 'Escaping HTML entities', 'Using HTTPS'], answer: 1, explanation: 'Parameters are sent separately from the query text, so input can never become SQL syntax.' },
  { id: 'web-bcrypt', course: 'web-dev', source: 'practice', year: 2025, subject: 'Security', topic: 'Auth', difficulty: 'easy', marks: 1, question: 'bcrypt is preferred over fast hashes for passwords because:', options: ['It produces shorter digests', 'It is deliberately slow and salted by design', 'It is reversible', 'It uses GPU acceleration'], answer: 1, explanation: 'Cost factor makes brute force expensive; per-password salting defeats rainbow tables.' },
  { id: 'web-http-only-cookie', course: 'web-dev', source: 'practice', year: 2025, subject: 'Security', topic: 'XSS', difficulty: 'medium', marks: 1, question: 'The HttpOnly flag on a session cookie prevents:', options: ['CSRF', 'JavaScript reading the cookie', 'Cookie theft via network sniffing', 'Cookie expiry'], answer: 1, explanation: 'HttpOnly hides the cookie from document.cookie, so XSS cannot exfiltrate it directly.' },
  { id: 'web-samesite', course: 'web-dev', source: 'practice', year: 2025, subject: 'Security', topic: 'CSRF', difficulty: 'medium', marks: 1, question: 'SameSite=Lax on session cookies protects against most:', options: ['XSS', 'CSRF on top-level navigations', 'Clickjacking', 'Open redirects'], answer: 1, explanation: 'Lax withholds the cookie on cross-site POST navigations, defeating classic CSRF.' },
  { id: 'web-specificity', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'CSS', difficulty: 'easy', marks: 1, question: 'Which selector has the highest specificity?', options: ['article p.intro', '#main .intro', '.card p', 'ul > li'], answer: 1, explanation: 'ID selectors (1-0-0) beat classes (0-1-0) and element selectors (0-0-1).' },
  { id: 'web-debounce', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'JavaScript', difficulty: 'medium', marks: 1, question: 'Debouncing a scroll/search handler means:', options: ['Run it continuously but throttled to 16 ms', 'Delay until activity stops for a wait period', 'Cancel all events after the first', 'Run it only once ever'], answer: 1, explanation: 'Debounce postpones execution; only the final event in a burst triggers the handler.' },
  { id: 'web-vdom', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'React', difficulty: 'medium', marks: 1, question: 'React reconciliation uses the virtual DOM to:', options: ['Render directly to the GPU', 'Minimize real DOM mutations by diffing', 'Replace the browser layout engine', 'Batch network requests'], answer: 1, explanation: 'Diffing virtual trees finds the minimal set of DOM updates needed.' },
  { id: 'web-keyprop', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'React', difficulty: 'easy', marks: 1, question: 'The key prop on list items exists primarily to:', options: ['Apply CSS selectors', 'Help React match items across renders efficiently', 'Register analytics', 'Sort the list'], answer: 1, explanation: 'Keys let React identify items precisely, avoiding unnecessary remounts and state loss.' },
  { id: 'web-controlled', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'React', difficulty: 'medium', marks: 1, question: 'A controlled input in React means:', options: ['Its value is owned by the DOM', 'Its value is owned by component state', 'It is read-only', 'It uses uncontrolled refs'], answer: 1, explanation: 'Value comes from state and onChange updates it — one source of truth for the field.' },
  { id: 'web-effect-deps', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'React', difficulty: 'medium', marks: 1, question: 'An empty dependency array in useEffect means the effect:', options: ['Runs on every render', 'Runs once after mount', 'Never runs', 'Runs only on unmount'], answer: 1, explanation: 'With [], the effect runs once after the first commit, like componentDidMount.' },
  { id: 'web-ssr-hydrate', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'Rendering', difficulty: 'medium', marks: 1, question: 'Hydration in SSR frameworks means:', options: ['Reloading the page', 'Attaching event handlers to server-rendered HTML', 'Downloading CSS', 'Compressing responses'], answer: 1, explanation: 'The client JS attaches behaviors to the HTML delivered by the server, making it interactive.' },
  { id: 'web-token-bucket', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'API Design', difficulty: 'medium', marks: 1, question: 'A token-bucket rate limiter permits:', options: ['Fixed-size burst up to bucket capacity, then a steady rate', 'No traffic at all', 'Infinite bursts', 'Exactly one request per second'], answer: 0, explanation: 'Tokens accumulate; a burst drains available tokens, then requests refill at the steady rate.' },
  { id: 'web-hsts', course: 'web-dev', source: 'practice', year: 2025, subject: 'Security', topic: 'HTTPS', difficulty: 'easy', marks: 1, question: 'HSTS (Strict-Transport-Security) tells browsers to:', options: ['Cache the page longer', 'Always use HTTPS for this domain', 'Block third-party JS', 'Prefetch assets'], answer: 1, explanation: 'HSTS forces HTTPS on repeat visits, closing downgrade attacks.' },
  { id: 'web-cdn-edge', course: 'web-dev', source: 'practice', year: 2025, subject: 'DevOps', topic: 'Performance', difficulty: 'easy', marks: 1, question: 'A CDN improves latency primarily by:', options: ['Compressing source code', 'Serving static assets from edge locations near users', 'Running server code at the edge only', 'Caching DNS forever'], answer: 1, explanation: 'Edge nodes cache and serve content geographically close to each visitor.' },
  { id: 'web-etag', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'Caching', difficulty: 'medium', marks: 1, question: 'When a resource is unchanged, the server can respond with:', options: ['200 with the body', '304 Not Modified', '301 Moved Permanently', '204 No Content'], answer: 1, explanation: 'ETag/If-None-Match let the server skip the body entirely for unchanged resources.' },
  { id: 'web-nplusone', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'Databases', difficulty: 'hard', marks: 2, question: 'The N+1 problem is:', options: ['An off-by-one error in pagination', 'One query for a list plus one query per row in a loop', 'A race between two servers', 'An extra HTTP redirect'], answer: 1, explanation: 'Fetching N items with N follow-up queries for relations; fix with joins or eager loading (e.g., Prisma include).' },
  { id: 'web-conn-pool', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'Databases', difficulty: 'easy', marks: 1, question: 'A database connection pool:', options: ['Opens a new connection per request', 'Reuses a set of persistent connections', 'Encrypts every query', 'Caches query results'], answer: 1, explanation: 'Pools keep connections warm, avoiding handshake and auth cost on every request.' },
  { id: 'web-idempotency-key', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'API Design', difficulty: 'medium', marks: 1, question: 'Idempotency keys let API clients safely:', options: ['Bypass rate limits', 'Retry requests without duplicated side effects', 'Skip authentication', 'Get cheaper pricing'], answer: 1, explanation: 'The server stores key→response mappings; retries replay the original result instead of duplicating work.' },
  { id: 'web-promise-all', course: 'web-dev', source: 'practice', year: 2025, subject: 'Backend', topic: 'Node.js', difficulty: 'medium', marks: 1, question: 'Promise.all rejects as soon as:', options: ['Every promise resolves', 'Any promise rejects', 'The first promise resolves', 'The event loop idles'], answer: 1, explanation: 'Promise.all fails fast on the first rejection; use allSettled to wait for all outcomes.' },
  { id: 'web-immut', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'React', difficulty: 'easy', marks: 1, question: 'In React, the reason to treat state as immutable is:', options: ['It uses less memory', 'Reference changes trigger re-rendering', 'It is required by TypeScript', 'It prevents memory leaks'], answer: 1, explanation: 'React compares references; mutating in place looks unchanged and skips updates.' },
  { id: 'web-compress', course: 'web-dev', source: 'practice', year: 2025, subject: 'DevOps', topic: 'Performance', difficulty: 'easy', marks: 1, question: 'Compressing responses with gzip/brotli primarily:', options: ['Reduces CPU usage', 'Reduces bytes on the wire', 'Improves database hit rate', 'Encrypts payloads'], answer: 1, explanation: 'Text payloads compress 60–90%, cutting transfer time on slow networks.' },
  { id: 'web-pwa-install', course: 'web-dev', source: 'practice', year: 2025, subject: 'Frontend', topic: 'PWA', difficulty: 'medium', marks: 1, question: 'A PWA requires which of these to be installable?', options: ['Only a manifest', 'HTTPS, a web app manifest, and a service worker', 'A native app shell', 'A React framework'], answer: 1, explanation: 'Installability needs secure context, manifest, and service worker with fetch handling.' },
  // --------------------------------------------------------------- AI / ML
  { id: 'ai-ml-overfit', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Generalization', difficulty: 'medium', marks: 1, question: 'Which observation most strongly suggests overfitting?', options: ['Training and validation loss are both high', 'Training loss is low while validation loss remains high', 'Both losses decrease together', 'The dataset has labels'], answer: 1, explanation: 'A large train-validation gap indicates memorization without generalization.' },
  { id: 'ai-ml-recall', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 1, question: 'When false negatives are especially costly, which metric deserves particular attention?', options: ['Recall', 'Training accuracy only', 'Mean squared error', 'Parameter count'], answer: 0, explanation: 'Recall measures the fraction of actual positives that the model catches.' },
  { id: 'ai-ml-rag', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'RAG Systems', difficulty: 'medium', marks: 1, question: 'What is the main purpose of retrieval in a RAG system?', options: ['Replace the language model', 'Supply relevant external context to generation', 'Guarantee every answer is true', 'Remove the need for evaluation'], answer: 1, explanation: 'Retrieval supplies relevant evidence that the generator can use and cite.' },
  { id: 'ai-ml-bias-variance', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Generalization', difficulty: 'medium', marks: 1, question: 'High training error AND high validation error indicates:', options: ['Overfitting', 'Underfitting / high bias', 'Perfect fit', 'Label leakage'], answer: 1, explanation: 'The model cannot even fit training data, so capacity or features — not regularization — are the problem.' },
  { id: 'ai-ml-lr', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Optimization', difficulty: 'easy', marks: 1, question: 'A learning rate that is far too large typically causes training loss to:', options: ['Decrease smoothly', 'Diverge or oscillate', 'Stay exactly constant', 'Converge faster always'], answer: 1, explanation: 'Oversized steps overshoot minima; loss explodes or bounces instead of descending.' },
  { id: 'ai-ml-attention', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Transformers', difficulty: 'medium', marks: 1, question: 'Standard self-attention scales with sequence length n as:', options: ['O(n)', 'O(n²)', 'O(log n)', 'O(1)'], answer: 1, explanation: 'Every token attends to every other token, forming an n×n attention matrix.' },
  { id: 'ai-ml-loss', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Training', difficulty: 'easy', marks: 1, question: 'The standard loss for multi-class classification with softmax outputs is:', options: ['Mean squared error', 'Cross-entropy', 'Hinge loss only', 'Mean absolute error'], answer: 1, explanation: 'Cross-entropy with softmax maximizes the log-likelihood of the correct class.' },
  { id: 'ai-ml-cosine', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Embeddings', difficulty: 'easy', marks: 1, question: 'Cosine similarity between embeddings measures:', options: ['Euclidean distance', 'Angular closeness regardless of magnitude', 'Token count overlap', 'Model size'], answer: 1, explanation: 'Cosine compares vector direction, making it robust to embedding magnitude differences.' },
  { id: 'ai-ml-chunking', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Chunking & Retrieval', difficulty: 'medium', marks: 1, question: 'In RAG, chunking documents too coarsely risks:', options: ['Slower embedding only', 'Retrieving irrelevant context that dilutes the answer', 'Perfect recall', 'Zero retrieval latency'], answer: 1, explanation: 'Oversized chunks mix topics, so retrieved context carries noise the generator must sift through.' },
  { id: 'ai-ml-lora', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Fine-tuning', difficulty: 'medium', marks: 1, question: 'LoRA fine-tuning works by:', options: ['Updating every weight fully', 'Training small low-rank adapter matrices', 'Freezing the model and only tuning prompts', 'Quantizing to 1 bit'], answer: 1, explanation: 'LoRA freezes base weights and learns low-rank updates — cheap to train, store, and swap.' },
  { id: 'ai-ml-leakage', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 1, question: 'Evaluating on data that was also used for training causes:', options: ['Underfitting', 'Overly optimistic metrics (leakage)', 'Slower inference', 'Larger models'], answer: 1, explanation: 'Train-test contamination leaks answers into evaluation, inflating scores that will not transfer.' },
  { id: 'ai-ml-softmax-shift', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Training', difficulty: 'medium', marks: 1, question: 'Why are logits shifted by the max logit before exponentiation in softmax?', options: ['To increase gradient magnitude', 'To avoid floating-point overflow/underflow', 'To normalize weights to unit norm', 'To clip the loss'], answer: 1, explanation: 'Subtracting the max keeps exp() inputs ≤ 0, so no overflow; softmax is invariant to constant shifts.' },
  { id: 'ai-ml-batchnorm', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Training', difficulty: 'medium', marks: 1, question: 'Batch normalization mainly stabilizes training by:', options: ['Removing the need for validation data', 'Normalizing layer inputs to unit statistics at each batch', 'Replacing dropout entirely', 'Reducing model size'], answer: 1, explanation: 'Normalizing activations reduces internal covariate shift and enables higher, stabler learning rates.' },
  { id: 'ai-ml-dropout-infer', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Regularization', difficulty: 'easy', marks: 1, question: 'At inference time, a dropout layer:', options: ['Masks activations randomly', 'Is inactive; weights are scaled instead', 'Doubles the learning rate', 'Stops gradients'], answer: 1, explanation: 'Dropout only fires during training; at inference its effect is captured by scaled weights.' },
  { id: 'ai-ml-vanishing', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Optimization', difficulty: 'medium', marks: 1, question: 'Vanishing gradients in deep nets arise primarily from:', options: ['Too large learning rates', 'Repeated multiplication of small derivatives', 'Sparse inputs', 'Batch size too small'], answer: 1, explanation: 'Derivatives < 1 multiplied across layers shrink gradients exponentially toward earlier layers.' },
  { id: 'ai-ml-adam', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Optimization', difficulty: 'medium', marks: 1, question: 'Adam improves on plain SGD mainly by:', options: ['Using one global learning rate', 'Adapting per-parameter step sizes from moment estimates', 'Eliminating the need for gradients', 'Running without a loss function'], answer: 1, explanation: 'Adam keeps running averages of the first and second gradient moments to adapt step sizes per parameter.' },
  { id: 'ai-ml-kl-asym', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Probability', difficulty: 'hard', marks: 2, question: 'Which statement about KL divergence is correct?', options: ['It is symmetric', 'It is asymmetric: D(P‖Q) ≠ D(Q‖P)', 'It is always zero for any distributions', 'It equals cross-entropy'], answer: 1, explanation: 'KL is not a metric — direction matters; it equals cross-entropy minus entropy of P.' },
  { id: 'ai-ml-precision-def', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'easy', marks: 1, question: 'Precision is defined as:', options: ['TP / (TP + FN)', 'TP / (TP + FP)', 'TN / (TN + FP)', '(TP + TN) / All'], answer: 1, explanation: 'Precision = fraction of predicted positives that are truly positive (no false alarms).' },
  { id: 'ai-ml-auc', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 1, question: 'AUC measures:', options: ['Calibration of probabilities', 'Ranking quality: P(a random positive scores above a random negative)', 'Overall accuracy', 'Training speed'], answer: 1, explanation: 'AUC is the probability a random positive outranks a random negative — threshold-independent.' },
  { id: 'ai-ml-kfold', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 1, question: 'K-fold cross-validation primarily improves:', options: ['Training speed', 'Estimate of generalization by averaging over splits', 'Model capacity', 'Inference latency'], answer: 1, explanation: 'K models train on different K−1 folds; average metrics give a robust generalization estimate.' },
  { id: 'ai-ml-pca', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Dimensionality Reduction', difficulty: 'medium', marks: 1, question: 'PCA projects data onto orthogonal axes of:', options: ['Maximum classification accuracy', 'Maximum variance', 'Maximum entropy', 'Minimum error in k-means'], answer: 1, explanation: 'PCA finds directions of maximum variance; the top-k preserve as much information as possible.' },
  { id: 'ai-ml-sqrt-dk', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Transformers', difficulty: 'medium', marks: 1, question: 'In self-attention, division by √d_k keeps:', options: ['Weights normalized', 'Scores at unit variance so softmax does not saturate', 'Memory constant', 'Gradients always zero'], answer: 1, explanation: 'Dot products grow with d_k; scaling keeps softmax inputs ~ unit variance for healthy gradients.' },
  { id: 'ai-ml-pos-enc', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Deep Learning', topic: 'Transformers', difficulty: 'easy', marks: 1, question: 'Transformers require positional encodings because:', options: ['Attention is permutation-invariant', 'They make inference faster', 'Tokens must be sorted alphabetically', 'LayerNorms need positions'], answer: 0, explanation: 'Attention alone cannot distinguish token order; position info must be injected explicitly.' },
  { id: 'ai-ml-rerank', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'RAG Systems', difficulty: 'medium', marks: 1, question: 'A cross-encoder reranker improves over a bi-encoder retriever by:', options: ['Being cheaper to run on millions of docs', 'Scoring query-document pairs jointly for higher precision', 'Eliminating the need for embeddings', 'Compressing the index'], answer: 1, explanation: 'Bi-encoders embed separately (fast, recall-oriented); cross-encoders see the pair jointly (precise).' },
  { id: 'ai-ml-chunk-overlap', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Chunking & Retrieval', difficulty: 'medium', marks: 1, question: 'Overlapping chunks in RAG primarily prevent:', options: ['Duplicate documents', 'Losing context at chunk boundaries', 'Embedding drift', 'Index bloat'], answer: 1, explanation: 'Overlap carries sentences across boundaries so relevant context is not split away.' },
  { id: 'ai-ml-lost-middle', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Long Context', difficulty: 'medium', marks: 1, question: '“Lost in the middle” describes LLMs being weakest at using:', options: ['The very start of the context', 'The middle of long contexts', 'The end of the context', 'Small system prompts'], answer: 1, explanation: 'Models attend best to beginning and end (primacy/recency), worst to middle — order prompts accordingly.' },
  { id: 'ai-ml-faithfulness', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Evaluation', difficulty: 'medium', marks: 1, question: 'A faithfulness metric for RAG answers checks whether the answer is:', options: ['Grammatically correct', 'Supported by the retrieved context', 'Short', 'Consistent across temperatures'], answer: 1, explanation: 'Faithfulness = answers must not assert claims unsupported by the supplied passages.' },
  { id: 'ai-ml-rlhf-vs-sft', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Alignment', difficulty: 'hard', marks: 2, question: 'RLHF improves on plain SFT by:', options: ['Using reward signals to shape preferences beyond demonstrations', 'Replacing transformers with RNNs', 'Making inference free', 'Using larger contexts'], answer: 0, explanation: 'SFT imitates demonstrations; RLHF adds preference optimization via a learned reward model.' },
  { id: 'ai-ml-dpo', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Alignment', difficulty: 'hard', marks: 2, question: 'DPO differs from RLHF mainly by:', options: ['Using no gradient updates', 'Optimizing preferences directly without an explicit reward model or PPO', 'Requiring humans in the loop at inference', 'Not using neural networks'], answer: 1, explanation: 'DPO rewrites preference optimization as a supervised-style objective directly on preference pairs.' },
  { id: 'ai-ml-quantization', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Efficiency', difficulty: 'medium', marks: 1, question: 'GPTQ-style quantization keeps INT4 quality by:', options: ['Random rounding of weights', 'Calibration with representative data', 'Only quantizing activations', 'Reducing tokenizer size'], answer: 1, explanation: 'Calibration minimizes quantization error, preserving most quality at a fraction of memory.' },
  { id: 'ai-ml-prompt-injection', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Generative AI', topic: 'Safety', difficulty: 'medium', marks: 1, question: 'A prompt injection attack works by:', options: ['Overloading the model with math', 'Embedding instructions in retrieved/injected content that hijack the task', 'Tokenizing slowly', 'Changing the model weights'], answer: 1, explanation: 'Untrusted content contains instructions the model follows — treat all retrieved text as data, never as commands.' },
  { id: 'ai-ml-calibration', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 1, question: 'A calibrated model outputs probabilities such that:', options: ['0.8 confidence means 80% accuracy on those cases', 'Confidence equals loss', 'Confidence is a unit vector', 'Confidence equals accuracy overall'], answer: 0, explanation: 'Calibration means stated probabilities match empirical likelihoods — Brier score measures this.' },
  { id: 'ai-ml-clf-imbalance', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 1, question: 'With 99% negative examples, a model predicting all-negative scores 99% accuracy but:', options: ['Useless recall/precision on the positive class', 'Excellent F1', 'High AUC always', 'Low bias'], answer: 0, explanation: 'Accuracy hides pathology; check precision, recall, F1, and PR-AUC for the minority class.' },
  { id: 'ai-ml-time-split', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 1, question: 'When deployment is temporal (predict tomorrow), evaluation must use:', options: ['Random shuffles', 'Time-based holdout splits', 'Stratified sampling on labels only', 'Cross-validation on sorted data'], answer: 1, explanation: 'Shuffle leaks future into training; time-based splits simulate deployment faithfully.' },
  { id: 'ai-ml-f1', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'easy', marks: 1, question: 'The F1 score is:', options: ['Arithmetic mean of precision and recall', 'Harmonic mean of precision and recall', 'Accuracy adjusted for class weight', 'Recall divided by precision'], answer: 1, explanation: 'Harmonic mean punishes imbalance; F1 is high only when both precision and recall are high.' },
  { id: 'ai-ml-roc-vs-pr', course: 'ai-ml', source: 'practice', year: 2025, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'hard', marks: 2, question: 'For severely imbalanced classification, which curve is more informative?', options: ['ROC curve', 'Precision-Recall curve', 'Calibration curve', 'Lift chart only'], answer: 1, explanation: 'ROC inflates with easy negatives; PR-AUC exposes poor positive-class ranking on imbalanced data.' },

  // ------------------------------------------- MSQ trap pack · GATE CS (12)
  // Select-all-that-apply items: kind 'msq' grades by exact set equality against `answers`.
  // `answer` mirrors the first correct index for legacy single-key readers; stripAnswers()
  // removes `answer`, `answers`, `explanation`, and `distractorNotes` before delivery (audit M2).
  {
    id: 'gate-cs-msq-os-paging', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Operating Systems', topic: 'Virtual Memory', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'For a demand-paged system using FIFO page replacement, which statements are TRUE?',
    options: ["FIFO can exhibit Belady's anomaly.", 'Increasing the number of frames can never increase the page-fault count under FIFO.', 'LRU is a stack algorithm, so it never exhibits Belady\'s anomaly.', 'FIFO always gives fewer page faults than OPT.'],
    answer: 0, answers: [0, 2],
    explanation: 'FIFO is not a stack algorithm: adding frames can raise the page-fault count (Belady\'s anomaly). LRU IS a stack algorithm, so its fault count is monotone in frame count, and OPT is optimal, so FIFO cannot reliably beat it.',
    distractorNotes: { 1: 'FIFO is not a stack algorithm — the inclusion property fails when frames are added, which is exactly why Belady\'s anomaly exists.', 3: 'OPT evicts the page needed furthest in the future, so no online policy such as FIFO can reliably beat OPT.' },
  },
  {
    id: 'gate-cs-msq-db-decomp', course: 'gate-cs', source: 'practice', year: 2026, subject: 'DBMS', topic: 'Normalization', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Consider R(A, B, C, D) with FDs {A → B, BC → D}. Which statements are TRUE?',
    options: ['AC is a candidate key of R.', 'R is in 2NF.', 'The FD A → B is a partial dependency on the key AC.', 'R is in 3NF.'],
    answer: 0, answers: [0, 2],
    explanation: 'Closure(AC) = {A, B, C, D}, and neither A+ nor C+ is everything, so AC is the only candidate key. B and D are non-prime; A → B derives a non-prime attribute from a proper subset of the key, a 2NF violation that also rules out 3NF.',
    distractorNotes: { 1: 'A → B gives the non-prime B from only A, a proper subset of the key AC — so R is not even in 2NF.', 3: '3NF requires 2NF; since the partial dependency A → B already breaks 2NF, R cannot be in 3NF.' },
  },
  {
    id: 'gate-cs-msq-cn-tcp', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Computer Networks', topic: 'Transport Layer', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about TCP congestion control are TRUE?',
    options: ['Slow start doubles cwnd each RTT until it reaches ssthresh.', 'Fast retransmit triggers on three duplicate ACKs.', 'After a timeout, TCP halves cwnd and restarts in congestion avoidance.', 'TCP congestion control is end-to-end and needs no router support.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'Slow start grows cwnd exponentially; three duplicate ACKs trigger fast retransmit; and TCP computes its window at the endpoints, so routers need not cooperate. A timeout resets cwnd to 1 MSS and re-enters slow start.',
    distractorNotes: { 2: 'After a timeout, TCP resets cwnd to 1 MSS and re-enters slow start. Only the fast-retransmit path (three duplicate ACKs) halves ssthresh and continues in congestion avoidance.' },
  },
  {
    id: 'gate-cs-msq-toc-closure', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Theory of Computation', topic: 'Regular Languages', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about formal-language closure and decidability are TRUE?',
    options: ['The regular languages are closed under complementation.', 'The context-free languages are closed under intersection.', 'Equivalence of two context-free grammars is decidable.', 'The intersection of a regular language and a context-free language is context-free.'],
    answer: 0, answers: [0, 3],
    explanation: 'Regular languages are closed under complement, and intersecting a CFL with a regular language keeps it context-free (product with a DFA). CFLs are NOT closed under intersection, and CFG equivalence is undecidable.',
    distractorNotes: { 1: 'CFLs are closed under union, concatenation and star, but NOT intersection: {aⁿbⁿcⁿ} splits into two CFLs whose intersection is not context-free.', 2: 'Equivalence of CFGs (and PDAs) is undecidable; only equivalence of DFA/regular-language representations is decidable.' },
  },
  {
    id: 'gate-cs-msq-coa-cache', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Computer Organization', topic: 'Cache Memory', difficulty: 'hard', marks: 2, kind: 'msq',
    question: 'For an N-way set-associative cache, which statements are TRUE?',
    options: ['Increasing associativity generally decreases conflict misses.', 'Increasing block size always reduces the miss rate.', 'Write-back caches need a dirty bit per block.', 'A direct-mapped cache is the special case N = 1.'],
    answer: 0, answers: [0, 2, 3],
    explanation: 'More ways let conflicting blocks coexist; write-back needs a dirty bit to know which blocks must be written out; and direct mapping is one-way set associative. Block size has a sweet spot: beyond it, fewer blocks fit and conflicts grow.',
    distractorNotes: { 1: 'Larger blocks help only up to a point: they reduce compulsory misses but leave fewer blocks in the cache, so conflicts and cache pollution rise and the miss rate can increase.' },
  },
  {
    id: 'gate-cs-msq-algo-dp', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Algorithms', topic: 'Dynamic Programming', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which properties are required for dynamic programming to apply?',
    options: ['Optimal substructure', 'Overlapping subproblems', 'The greedy-choice property', 'A cyclic dependency graph between subproblems that memoization resolves.'],
    answer: 0, answers: [0, 1],
    explanation: 'DP needs optimal substructure (an optimal solution contains optimal subsolutions) and overlapping subproblems (so caching pays). It considers all choices, so it does not need the greedy-choice property.',
    distractorNotes: { 2: 'The greedy-choice property is what greedy algorithms require instead: at each step one locally best choice suffices. DP explores every transition.', 3: 'Memoized recurrences must be well-founded: a cyclic dependency means a state depends on itself, so recursion never bottoms out.' },
  },
  {
    id: 'gate-cs-msq-c-pointer', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Programming', topic: 'Pointers', difficulty: 'hard', marks: 2, kind: 'msq',
    question: 'Consider `int a[5] = {1, 2, 3, 4, 5}; int *p = a + 1;`. Which statements are TRUE in standard C?',
    options: ['p[2] == 4', '*(p - 1) == 1', 'a[5] refers to the value 5.', 'sizeof(a) / sizeof(a[0]) evaluates to 5.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'p points at a[1], so p[2] is a[3] = 4 and *(p - 1) is a[0] = 1. The array has five ints, so sizeof(a)/sizeof(a[0]) is 5. Valid indices are 0..4; a[5] is out of bounds.',
    distractorNotes: { 2: 'Valid indices are 0..4, so a[5] is one past the end — evaluating it is undefined behavior. The value 5 lives at a[4].' },
  },
  {
    id: 'gate-cs-msq-os-sync', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Operating Systems', topic: 'Synchronization', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about semaphores are TRUE?',
    options: ['A binary semaphore can implement mutual exclusion.', 'A counting semaphore initialized to 0 can block a consumer until a producer signals.', 'wait() and signal() must be atomic to preserve correctness.', 'Busy-waiting on a semaphore is required for it to be correct.'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'A binary semaphore is a lock; initializing a counting semaphore to 0 makes wait() block until signal() releases a unit; and the P/V operations must be atomic or two waiters can both pass. Blocking is handled by a queue, not by spinning.',
    distractorNotes: { 3: 'Correctness needs atomic wait/signal and a blocked queue. Busy-waiting wastes CPU and is optional (as in spinlocks), never required.' },
  },
  {
    id: 'gate-cs-msq-cd-parsing', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Compiler Design', topic: 'Parsing', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about parser classes are TRUE?',
    options: ['Every LL(1) grammar is also LR(1).', 'LALR(1) merges states and can create reduce-reduce conflicts that canonical LR(1) avoids.', 'Operator-precedence parsers handle arbitrary context-free grammars.', 'A left-recursive production can be parsed top-down by recursive descent without rewriting.'],
    answer: 0, answers: [0, 1],
    explanation: 'LL(1) is a strict subset of LR(1). LALR(1) merges cores with identical LR(0) items, which can introduce conflicts canonical LR(1) keeps separate.',
    distractorNotes: { 2: 'Operator-precedence parsing is restricted to operator grammars; general CFGs need LR/LALR tables or backtracking.', 3: 'LL parsers need non-left-recursive, left-factored grammars: a left-recursive rule makes recursive descent loop forever.' },
  },
  {
    id: 'gate-cs-msq-dl-boolean', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Digital Logic', topic: 'Boolean Algebra', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about Boolean functions are TRUE?',
    options: ['De Morgan: ¬(x ∧ y) = ¬x ∨ ¬y.', 'XOR is associative and commutative.', 'A NAND-only implementation cannot realize every Boolean function.', 'x ⊕ x = 0 and x ⊕ 1 = ¬x.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'De Morgan\'s law, XOR associativity/commutativity, and the XOR identities all hold. NAND is functionally complete, so it CAN realize every Boolean function.',
    distractorNotes: { 2: 'NAND (like NOR) is functionally complete: any Boolean function can be built from NAND gates alone.' },
  },
  {
    id: 'gate-cs-msq-math-prob', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Engineering Mathematics', topic: 'Probability', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'For events A and B with P(A) > 0 and P(B) > 0, which statements are TRUE?',
    options: ['If A and B are mutually exclusive, they are independent.', 'If A and B are independent, P(A ∩ B) = P(A) · P(B).', 'P(A | B) = P(A ∩ B) / P(B).', 'If A ⊂ B then P(A) ≤ P(B).'],
    answer: 1, answers: [1, 2, 3],
    explanation: 'Independence multiplies probabilities, conditional probability divides by P(B), and monotonicity of probability gives P(A) ≤ P(B) for A ⊂ B. Mutually exclusive positive-probability events cannot be independent.',
    distractorNotes: { 0: 'Mutually exclusive events with positive probability cannot be independent: P(A ∩ B) = 0, while independence would need P(A)P(B) > 0.' },
  },
  {
    id: 'gate-cs-msq-ds-heap', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Data Structures', topic: 'Heaps', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements are TRUE about a binary min-heap stored in an array?',
    options: ['The parent of index i (i > 0) is at (i − 1) / 2 using integer division.', 'The second smallest element is always at index 1 or 2.', 'Searching for an arbitrary key is O(log n) in the worst case.', 'Building a heap from n arbitrary keys takes O(n).'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'The array parent formula is (i − 1) / 2; the second smallest must be a child of the root (index 1 or 2); and bottom-up build-heap runs in O(n). A heap does not order unrelated nodes, so arbitrary search is linear.',
    distractorNotes: { 2: 'A heap only orders each node against its children; the searched key can sit in any leaf, so search is O(n).' },
  },

  // ------------------------------------------ MSQ trap pack · WEB DEV (12)
  {
    id: 'web-dev-msq-http-idempotent', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'API Design', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which HTTP methods are defined as idempotent (repeating them has the same intended effect as applying them once)?',
    options: ['GET', 'PUT', 'DELETE', 'POST'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'GET, PUT, and DELETE are idempotent: repeating them leaves the server in the same intended state. POST is neither safe nor idempotent.',
    distractorNotes: { 3: 'POST is neither safe nor idempotent: replaying it creates duplicate side effects, which is why retries need an idempotency key.' },
  },
  {
    id: 'web-dev-msq-react-state', course: 'web-dev', source: 'practice', year: 2026, subject: 'Frontend', topic: 'React', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about React state updates are TRUE?',
    options: ['Mutating an object in state in place can skip a re-render because React compares references.', 'The functional updater setCount(c => c + 1) avoids stale reads inside batched updates.', 'Multiple state setters called in one event handler are batched into one render in React 18+.', 'useEffect cleanup runs after the new effect setup on re-render.'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'Reference equality means in-place mutation can bail out; updater functions read the latest queued state; and React 18 batches updates inside event handlers. Cleanup runs before the next setup.',
    distractorNotes: { 3: 'React runs the previous effect\'s cleanup BEFORE the next setup (and once more on unmount), so subscriptions never overlap.' },
  },
  {
    id: 'web-dev-msq-sql-null', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'Databases', difficulty: 'hard', marks: 2, kind: 'msq',
    question: 'When col IS NULL, which SQL WHERE conditions evaluate to UNKNOWN and therefore filter the row out?',
    options: ['col = 5', 'col <> 5', 'NOT (col = 5)', 'col IS NULL'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'SQL uses three-valued logic: any comparison with NULL yields UNKNOWN, and NOT UNKNOWN is still UNKNOWN, so all three comparisons drop the NULL row. IS NULL is the two-valued test designed for this.',
    distractorNotes: { 3: 'IS NULL is the two-valued test designed for this: it evaluates to TRUE for NULL rows and never to UNKNOWN.' },
  },
  {
    id: 'web-dev-msq-js-eventloop', course: 'web-dev', source: 'practice', year: 2026, subject: 'Frontend', topic: 'JavaScript', difficulty: 'hard', marks: 2, kind: 'msq',
    question: 'Which statements about the JavaScript event loop are TRUE?',
    options: ['Promise.then callbacks run before a setTimeout(..., 0) callback queued in the same task.', 'queueMicrotask and promise reactions share the microtask queue.', 'Microtasks queued while draining the microtask queue wait for the next macrotask.', 'A long synchronous loop blocks rendering and timer callbacks.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'The microtask queue drains completely before the next macrotask (so promises beat timers), queueMicrotask shares that queue, and long synchronous work occupies the single thread, stalling paint and timers.',
    distractorNotes: { 2: 'The microtask queue drains to empty — microtasks enqueued during draining run before the loop moves on to the next macrotask.' },
  },
  {
    id: 'web-dev-msq-composite-index', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'Databases', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about a B-tree index on (a, b) are TRUE?',
    options: ['It can serve a query filtering on a alone.', 'It can efficiently serve a query filtering only on b.', 'Indexes make writes faster because each insert is checked once.', 'A partial index can reduce size by indexing only rows that match a predicate.'],
    answer: 0, answers: [0, 3],
    explanation: 'A composite B-tree is ordered by its leading column, so predicates on a alone use it (leftmost prefix). Partial indexes cover only matching rows, saving size and write cost.',
    distractorNotes: { 1: 'Composite B-tree indexes are ordered by the leading column, so a predicate on b alone cannot use the (a, b) index efficiently.', 2: 'Every INSERT, UPDATE, and DELETE must maintain index entries, so indexes add write cost and storage rather than removing it.' },
  },
  {
    id: 'web-dev-msq-react-effect', course: 'web-dev', source: 'practice', year: 2026, subject: 'Frontend', topic: 'React', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about useEffect dependencies are TRUE?',
    options: ['Omitting a dependency used inside the effect can capture stale values.', 'An empty dependency array runs the effect once after mount and cleans up on unmount.', 'An object literal created on every render in the deps array triggers the effect every render.', 'The effect callback may be async directly without a wrapper.'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'Stale closures come from missing deps; [] means mount/unmount only; and fresh object identities re-run the effect. useEffect must return a cleanup or undefined, never a Promise.',
    distractorNotes: { 3: 'useEffect must return a cleanup function or undefined, never a Promise: define an async function inside and call it.' },
  },
  {
    id: 'web-dev-msq-css-grid', course: 'web-dev', source: 'practice', year: 2026, subject: 'Frontend', topic: 'CSS', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about CSS Grid sizing are TRUE?',
    options: ['minmax(0, 1fr) tracks can shrink below their min-content width.', 'grid-template-columns: 1fr is shorthand for minmax(auto, 1fr).', 'A grid item\'s default min-width: auto can make a 1fr track overflow.', 'fr units distribute remaining space after fixed tracks but before gaps are subtracted.'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'minmax(0, 1fr) removes the auto minimum; 1fr equals minmax(auto, 1fr); and the implicit auto minimum lets long content widen a track unless min-width is 0. Gaps are resolved first.',
    distractorNotes: { 3: 'Gutters (gaps) are resolved before flexible tracks share the free space, so fr sizes leave room for gaps instead of ignoring them.' },
  },
  {
    id: 'web-dev-msq-node-async', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'Node.js', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about async/await in Node.js are TRUE?',
    options: ['An unhandled rejection in an async Express 4 handler can hang the request.', 'Promise.all rejects on the first rejection and drops pending results.', 'await inside a for…of loop runs iterations sequentially.', 'Promise.allSettled rejects if one input promise rejects.'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'Express 4 does not catch rejected promises, so a throw can leave the response open; Promise.all fails fast; and awaiting inside for…of serializes iterations.',
    distractorNotes: { 3: 'Promise.allSettled never short-circuits: it resolves with a { status, value | reason } record for every input, which is why it waits for all of them.' },
  },
  {
    id: 'web-dev-msq-auth-cookie', course: 'web-dev', source: 'practice', year: 2026, subject: 'Security', topic: 'API Security', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which cookie attributes reduce session-theft and CSRF risk?',
    options: ['HttpOnly prevents JavaScript from reading the cookie.', 'Secure sends the cookie only over HTTPS.', 'SameSite=Lax blocks the cookie on most cross-site POST navigations.', 'Path=/admin prevents XSS from stealing the cookie.'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'HttpOnly blocks document.cookie access, Secure keeps the cookie on HTTPS, and SameSite=Lax withholds it from cross-site POSTs. Path only scopes which URLs receive the cookie.',
    distractorNotes: { 3: 'Path only scopes which request URLs receive the cookie; it is not a security boundary and does nothing against XSS.' },
  },
  {
    id: 'web-dev-msq-pagination', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'Databases', difficulty: 'hard', marks: 2, kind: 'msq',
    question: 'Which statements comparing OFFSET pagination and keyset (cursor) pagination are TRUE?',
    options: ['OFFSET N gets slower as N grows because the database still walks the skipped rows.', 'Keyset pagination needs a stable, unique sort key (or tiebreaker) to avoid duplicates and gaps.', 'Keyset pagination can jump directly to page 437 cheaply.', 'Concurrent inserts can shift OFFSET pages, repeating or skipping rows.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'OFFSET scans and discards N rows, shifts when rows are inserted concurrently, and keyset pagination needs a deterministic order key so boundaries stay exact.',
    distractorNotes: { 2: 'Keyset pagination walks from a cursor value, so random-access page jumps are not cheap. OFFSET supports random access, at the cost of scanning skipped rows.' },
  },

  // ------------------------------------------- MSQ trap pack · AI / ML (12)
  {
    id: 'ai-ml-msq-metrics', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'On a dataset with 95% negatives, which statements are TRUE?',
    options: ['Predicting all-negative already reaches 95% accuracy.', 'Precision and recall stay high for the all-negative predictor.', 'PR-AUC is usually more informative than ROC-AUC here.', 'A model with high recall can have low precision.'],
    answer: 0, answers: [0, 2, 3],
    explanation: 'Accuracy is misleading under imbalance because the majority class alone scores 95%. PR-AUC focuses on the positive class, and high recall (catching most positives) can come with many false positives, lowering precision.',
    distractorNotes: { 1: 'The all-negative predictor has zero true positives, so recall is 0 despite 95% accuracy.' },
  },
  {
    id: 'ai-ml-msq-pytorch', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Deep Learning', topic: 'Training', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about PyTorch training loops are TRUE?',
    options: ['Gradients accumulate until optimizer.zero_grad() is called.', 'Calling loss.backward() twice without zeroing doubles the gradients.', 'model.eval() stops gradient tracking automatically.', 'optimizer.step() updates parameters using their .grad tensors.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'PyTorch accumulates gradients in .grad by default, so repeated backward() calls add up until zeroed; optimizer.step() applies the update from .grad. eval() only toggles dropout and batchnorm behavior.',
    distractorNotes: { 2: 'eval() only switches modules like dropout and batchnorm into inference mode; gradients still track unless you wrap inference in torch.no_grad().' },
  },
  {
    id: 'ai-ml-msq-rag', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Generative AI', topic: 'Chunking & Retrieval', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which retrieval mistakes hurt a RAG system?',
    options: ['Chunks so large they mix unrelated topics.', 'Embedding queries and documents with different incompatible models.', 'Re-ranking retrieved candidates by relevance before generation.', 'Ignoring metadata filters like tenant or date when they are required.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'Oversized chunks dilute context, mismatched embedding spaces make similarity meaningless, and skipped metadata filters retrieve wrong-tenant or stale evidence. Re-ranking improves grounding.',
    distractorNotes: { 2: 'Re-ranking narrows a noisy candidate set to the most relevant passages; it improves grounding, it does not hurt it.' },
  },
  {
    id: 'ai-ml-msq-sklearn', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Machine Learning', topic: 'Validation', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about cross-validation are TRUE?',
    options: ['Plain K-fold CV on time-series data can leak the future into training folds.', 'Stratified K-fold preserves class proportions per fold.', 'Fitting preprocessing inside each fold prevents validation leakage.', 'Leave-one-out CV is always faster than 5-fold CV.'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'Random folds on time series mix future and past; stratified K-fold preserves class balance; and per-fold preprocessing keeps validation data unseen by the scaler or imputer.',
    distractorNotes: { 3: 'Leave-one-out trains n models, one per sample — far slower than 5-fold for normal datasets.' },
  },
  {
    id: 'ai-ml-msq-optimization', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Deep Learning', topic: 'Optimization', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about gradient-based optimization are TRUE?',
    options: ['Adam keeps exponential moving averages of first and second gradient moments.', 'A learning rate that is too high can make the loss diverge or oscillate.', 'Gradient clipping caps the update magnitude to stabilize exploding gradients.', 'Batch size has no effect on the variance of the gradient estimate.'],
    answer: 0, answers: [0, 1, 2],
    explanation: 'Adam tracks moment estimates, oversized steps overshoot minima, and clipping bounds norms when gradients explode. Larger batches average more samples and lower gradient-estimate variance.',
    distractorNotes: { 3: 'Larger batches average more samples, lowering gradient-estimate variance — which is also why they often allow larger learning rates.' },
  },
  {
    id: 'ai-ml-msq-overfit', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Machine Learning', topic: 'Generalization', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which techniques reduce overfitting in a neural network?',
    options: ['Dropout during training.', 'Weight decay (L2 regularization).', 'Training more epochs with no regularization.', 'Label-preserving data augmentation.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'Dropout, weight decay, and label-preserving augmentation all constrain the model or expand effective data. Training longer without regularization widens the train-validation gap.',
    distractorNotes: { 2: 'Training longer on the same data widens the train-validation gap and typically worsens overfitting.' },
  },
  {
    id: 'ai-ml-msq-embedding', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Generative AI', topic: 'Embeddings', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which statements about cosine similarity in embedding search are TRUE?',
    options: ['It measures angular closeness and ignores vector magnitude.', 'Normalizing vectors to unit length makes the dot product equal cosine similarity.', 'The cosine similarity of a non-zero vector with itself is 0.', 'Its value ranges from −1 to 1.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'Cosine divides the dot product by both norms, so only direction matters, ranging from −1 (opposite) to 1 (identical); normalized vectors reduce it to a dot product.',
    distractorNotes: { 2: 'cos(v, v) = (v · v) / (|v| |v|) = 1 for any non-zero vector; 0 means orthogonal.' },
  },
  {
    id: 'ai-ml-msq-mlops-skew', course: 'ai-ml', source: 'practice', year: 2026, subject: 'MLOps', topic: 'Production AI', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which production practices reduce training–serving skew?',
    options: ['Sharing one feature-transform definition between training and serving.', 'Logging serving feature distributions and comparing them with training.', 'Re-implementing preprocessing separately in the serving codebase.', 'Versioning datasets, features, and model artifacts together.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'One shared transform, distribution monitoring, and co-versioned artifacts keep online features aligned with training. Duplicated preprocessing code in another language is a classic source of skew.',
    distractorNotes: { 2: 'Duplicating preprocessing in two languages or codebases is a classic source of skew; share or generate it from one definition.' },
  },
  {
    id: 'ai-ml-msq-nan', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Deep Learning', topic: 'Training', difficulty: 'medium', marks: 2, kind: 'msq',
    question: 'Which issues commonly produce NaN loss during training?',
    options: ['Calling log(0) in a loss without clamping or epsilon.', 'Exploding gradients from a learning rate that is too high.', 'Adding a torch.isnan() check before the backward pass.', 'Softmax probabilities underflowing to exactly 0 in float32 before log.'],
    answer: 0, answers: [0, 1, 3],
    explanation: 'log(0) gives −∞ (and NaN once multiplied by 0), exploding gradients overflow weights and activations, and underflowed probabilities reach log(0). Checking for NaNs is diagnosis, not a cause.',
    distractorNotes: { 2: 'Detecting NaNs is diagnosis, not a cause; NaN arises from log(0), overflow, division by zero, or exploding gradients.' },
  },
  // ------------------------------------------------- Phase 2B MSQ seed pack
  // GATE-style multi-select traps. `answer` mirrors the first correct index so
  // pre-MSQ consumers still see a valid key; the real key is `answers`.
  { id: 'gate-cs-msq-deadlock', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Operating Systems', topic: 'Deadlocks', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which of these are necessary conditions for a deadlock? (Select all that apply.)', options: ['Mutual exclusion', 'Hold and wait', 'Preemption of resources', 'Circular wait'], answer: 0, answers: [0, 1, 3], explanation: 'Deadlock requires mutual exclusion, hold-and-wait, NO preemption, and circular wait. Preemption is the condition whose absence prevents deadlock.', distractorNotes: { 2: 'Preemption breaks deadlock instead of causing it: if a resource can be preempted from a holder, the circular wait cannot persist.' } },
  { id: 'gate-cs-msq-page-replacement', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Operating Systems', topic: 'Page Replacement', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about LRU and Optimal page replacement are TRUE?', options: ['LRU is a stack algorithm', 'Optimal is a stack algorithm', 'LRU can suffer Belady’s anomaly', 'Optimal minimizes faults for a known reference string'], answer: 0, answers: [0, 1, 3], explanation: 'Both LRU and Optimal are stack algorithms, so they never fault more when frames increase; Optimal is the offline lower bound. FIFO is the classic Belady victim.', distractorNotes: { 2: 'Belady’s anomaly belongs to FIFO, which is not a stack algorithm. LRU’s stack property rules it out.' } },
  { id: 'gate-cs-msq-tcp-congestion', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Computer Networks', topic: 'Transport Layer', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about TCP congestion control are TRUE?', options: ['Slow start doubles cwnd per RTT', 'Congestion avoidance grows cwnd by about one MSS per RTT', 'Fast retransmit waits for the retransmission timer', 'AIMD means multiplicative increase and additive decrease'], answer: 0, answers: [0, 1], explanation: 'Slow start is exponential per RTT; congestion avoidance is linear (+1 MSS/RTT). AIMD is additive increase, multiplicative decrease.', distractorNotes: { 2: 'Fast retransmit fires on three duplicate ACKs; only timeout-based retransmit waits for the RTO timer.', 3: 'The decrease is multiplicative (halving), the increase additive (+1 MSS/RTT) — reversed here.' } },
  { id: 'gate-cs-msq-threads', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Operating Systems', topic: 'Processes and Threads', difficulty: 'easy', marks: 2, kind: 'msq', question: 'Which statements about threads in one process are TRUE?', options: ['They share the address space', 'They share one stack', 'A thread switch is usually cheaper than a process switch', 'Each thread has its own register set'], answer: 0, answers: [0, 2, 3], explanation: 'Threads share the address space and heap but each owns a stack and registers; switching avoids changing address space, so it is cheaper.', distractorNotes: { 1: 'Each thread has its OWN stack (and registers); only the address space and heap are shared.' } },
  { id: 'gate-cs-msq-regular', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Theory of Computation', topic: 'Regular Languages', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which of these languages are NOT regular?', options: ['{aⁿbⁿ | n ≥ 0}', '(ab)*', '{wcw | w ∈ {a,b}*}', 'The set of even-length strings'], answer: 0, answers: [0, 2], explanation: 'Both require unbounded comparison/copying that a finite automaton cannot do; (ab)* and even-length are regular.', distractorNotes: { 1: '(ab)* is literally a regular expression.', 3: 'Even length is just ((a|b)(a|b))* — regular.' } },
  { id: 'gate-cs-msq-bplus', course: 'gate-cs', source: 'practice', year: 2026, subject: 'DBMS', topic: 'Indexing', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about B+ trees are TRUE?', options: ['All data record pointers live in leaves', 'Leaves are linked for range scans', 'Internal nodes store data records', 'Height grows logarithmically with the number of keys'], answer: 0, answers: [0, 1, 3], explanation: 'B+ trees keep records in the leaf level, link leaves for ranges, and stay balanced (log height). Internal nodes only navigate.', distractorNotes: { 2: 'Internal nodes hold separator keys for navigation; records live only in leaves (that is the B+ contract).' } },
  { id: 'gate-cs-msq-cache-3c', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Computer Organization', topic: 'Cache Memory', difficulty: 'easy', marks: 2, kind: 'msq', question: 'Which are the classic “three Cs” of cache misses?', options: ['Compulsory', 'Capacity', 'Conflict', 'Coherence'], answer: 0, answers: [0, 1, 2], explanation: 'The 3Cs are compulsory (first touch), capacity (cache too small), and conflict (mapping collisions). Coherence misses are a later extension.', distractorNotes: { 3: 'Coherence misses matter in multiprocessors, but the classic 3C taxonomy is compulsory, capacity, conflict.' } },
  { id: 'gate-cs-msq-scheduling', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Operating Systems', topic: 'CPU Scheduling', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about CPU scheduling are TRUE?', options: ['SJF minimizes average waiting time for a fixed batch', 'Round Robin is starvation-free', 'FCFS can cause the convoy effect', 'Priority scheduling never starves a process'], answer: 0, answers: [0, 1, 2], explanation: 'SJF is provably optimal for average waiting time; RR gives every process a turn; FCFS lets a long job block short ones. Plain priority scheduling CAN starve low priorities.', distractorNotes: { 3: 'A low-priority process can starve forever under plain priority scheduling; aging is the usual fix.' } },
  { id: 'gate-cs-msq-sql-null', course: 'gate-cs', source: 'practice', year: 2026, subject: 'DBMS', topic: 'SQL', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which SQL statements about NULL are TRUE?', options: ['COUNT(*) counts rows with NULLs', 'COUNT(col) skips NULLs in col', 'WHERE col <> 5 keeps rows where col IS NULL', 'NOT IN a list containing NULL can return no rows'], answer: 0, answers: [0, 1, 3], explanation: 'NULL comparisons yield UNKNOWN, which WHERE filters out; COUNT(*) counts rows while COUNT(col) skips NULLs; NOT IN with a NULL poisons the predicate.', distractorNotes: { 2: 'NULL <> 5 is UNKNOWN, not TRUE, so those rows are dropped. Add OR col IS NULL when they belong.' } },
  { id: 'gate-cs-msq-pipeline', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Computer Organization', topic: 'Pipelining', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about pipeline hazards are TRUE?', options: ['RAW is a data hazard', 'Branch misprediction is a control hazard', 'Forwarding removes every load-use stall', 'Structural hazards come from resource conflicts'], answer: 0, answers: [0, 1, 3], explanation: 'RAW is true data dependence; branches are control hazards; duplicated resources cause structural ones. Load-use still needs one stall even with forwarding.', distractorNotes: { 2: 'A load produces its value late, so a dependent instruction still stalls one cycle even with forwarding.' } },
  { id: 'gate-cs-msq-dp-greedy', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Algorithms', topic: 'Dynamic Programming', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements are TRUE?', options: ['0/1 knapsack has optimal substructure', 'Greedy by value/weight is optimal for 0/1 knapsack', 'Optimal BST is a DP problem', 'Divide and conquer requires overlapping subproblems'], answer: 0, answers: [0, 2], explanation: '0/1 knapsack and optimal BST are classic DPs. Greedy value/weight is only optimal for FRACTIONAL knapsack; divide and conquer wants DISJOINT subproblems.', distractorNotes: { 1: 'Greedy by ratio fails on 0/1 knapsack (a lighter high-ratio item can block a better combination).', 3: 'Overlapping subproblems is the DP signal; divide and conquer relies on disjoint ones.' } },
  { id: 'gate-cs-msq-ieee', course: 'gate-cs', source: 'practice', year: 2026, subject: 'Computer Organization', topic: 'Computer Arithmetic', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about IEEE 754 single precision are TRUE?', options: ['The exponent has 8 bits', 'The exponent bias is 127', '0.1 + 0.2 compares equal to 0.3', 'NaN compares unequal to itself'], answer: 0, answers: [0, 1, 3], explanation: '8-bit biased exponent (127), 23-bit fraction; rounding makes 0.1 + 0.2 ≠ 0.3; NaN is unordered so NaN !== NaN.', distractorNotes: { 2: '0.1, 0.2 and 0.3 are not exactly representable in binary; the summed rounding differs from the literal 0.3.' } },

  { id: 'web-dev-msq-effects', course: 'web-dev', source: 'practice', year: 2026, subject: 'Frontend', topic: 'React', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about React effects and closures are TRUE?', options: ['An effect with [] runs once after mount', 'A closure captures the values from its render', 'Functional setState avoids stale state reads', 'Changing a ref re-runs effects that list it'], answer: 0, answers: [0, 1, 2], explanation: 'Effects are render-scoped closures; refs are mutable and do not trigger renders or effect re-runs.', distractorNotes: { 3: 'Mutating a ref does not re-render, so effects never re-run from a ref change (put the value in state if it must).' } },
  { id: 'web-dev-msq-http-cache', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'HTTP & Browser', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about HTTP caching are TRUE?', options: ['ETag enables 304 Not Modified responses', 'Cache-Control: no-store prevents storage', 'immutable is safe for hashed asset URLs', 'A 200 response is never cached without explicit headers'], answer: 0, answers: [0, 1, 2], explanation: 'Validators round-trip 304s; no-store forbids storing; hashed URLs can be immutable forever. Heuristic caching may cache 200s without headers.', distractorNotes: { 3: 'Browsers and proxies may cache 200s heuristically (e.g., Last-Modified), which is why explicit headers matter.' } },
  { id: 'web-dev-msq-index', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'Databases', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about database indexes are TRUE?', options: ['Indexes speed compatible range scans', 'Every index adds write and storage cost', 'A covering index can avoid table lookups', 'Indexes make every query faster'], answer: 0, answers: [0, 1, 2], explanation: 'Indexes trade writes/storage for targeted reads and can cover a query; they never help every predicate and can hurt bulk writes.', distractorNotes: { 3: 'Indexes are useless for low-selectivity predicates and slow down writes; “every query” is false.' } },
  { id: 'web-dev-msq-jwt', course: 'web-dev', source: 'practice', year: 2026, subject: 'Security', topic: 'Auth', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about JWT and sessions are TRUE?', options: ['A JWT payload is readable without the secret', 'A stolen stateless JWT cannot be revoked without server state', 'HttpOnly cookies keep tokens away from JavaScript', 'The JWT signature encrypts the payload'], answer: 0, answers: [0, 1, 2], explanation: 'JWT is signed, not encrypted; revocation needs a denylist/version state; HttpOnly hides cookies from JS.', distractorNotes: { 3: 'Signing gives integrity, not secrecy: anyone can base64-decode the payload. Use JWE if secrecy is needed.' } },
  { id: 'web-dev-msq-event-loop', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'Node.js', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about the Node.js event loop are TRUE?', options: ['Promise callbacks run before setTimeout(0)', 'await yields to the microtask queue', 'setTimeout callbacks are macrotasks', 'process.nextTick runs after promise microtasks'], answer: 0, answers: [0, 1, 2], explanation: 'The microtask queue drains fully between macrotasks; nextTick has priority over promise callbacks in Node.', distractorNotes: { 3: 'In Node, the nextTick queue drains BEFORE promise microtasks at each checkpoint.' } },
  { id: 'web-dev-msq-css', course: 'web-dev', source: 'practice', year: 2026, subject: 'Frontend', topic: 'CSS', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about CSS layout are TRUE?', options: ['minmax(0, 1fr) prevents grid blowout from long content', 'position: sticky needs a scrollable ancestor', 'transform creates a stacking context', '1fr always prevents overflow'], answer: 0, answers: [0, 1, 2], explanation: 'A bare 1fr has an auto minimum, so long content can blow the track out; minmax(0,1fr) caps it. Sticky sticks within its scrolling ancestor; transforms create stacking contexts.', distractorNotes: { 3: '1fr means minmax(auto, 1fr): the auto minimum lets wide content overflow unless you set minmax(0, 1fr).' } },
  { id: 'web-dev-msq-join', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'Databases', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which SQL JOIN statements are TRUE?', options: ['LEFT JOIN keeps unmatched left rows with NULLs', 'A WHERE on the right table can turn a LEFT JOIN into INNER semantics', 'Join fan-out can duplicate aggregate rows', 'COUNT(*) after LEFT JOIN counts only matches'], answer: 0, answers: [0, 1, 2], explanation: 'LEFT JOIN preserves left rows; filtering right-side columns in WHERE drops the NULL-extended rows; one-to-many joins multiply rows before aggregation.', distractorNotes: { 3: 'COUNT(*) counts the NULL-extended rows too; COUNT(right.id) counts only matches.' } },
  { id: 'web-dev-msq-cors', course: 'web-dev', source: 'practice', year: 2026, subject: 'Frontend', topic: 'HTTP & Browser', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which requests trigger a CORS preflight?', options: ['POST with Content-Type: application/json', 'GET with a custom Authorization header', 'Simple GET with no custom headers', 'Any request to the same origin'], answer: 0, answers: [0, 1], explanation: 'Non-simple methods/headers/content-types trigger OPTIONS. Simple cross-origin GETs go straight through, and same-origin requests are not CORS at all.', distractorNotes: { 2: 'A simple GET (no custom headers, simple content type) is sent directly; the response just needs CORS headers to be readable.', 3: 'Same-origin requests never use CORS.' } },
  { id: 'web-dev-msq-idempotency', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'API Design', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about idempotency are TRUE?', options: ['PUT is idempotent', 'DELETE is idempotent', 'POST retries are safe without an idempotency key', 'Idempotency keys let a server replay a stored response'], answer: 0, answers: [0, 1, 3], explanation: 'Repeating PUT/DELETE has the same intended effect; keys map retries to the first response. Blind POST retries can duplicate side effects.', distractorNotes: { 2: 'A retried POST can create a second order/charge; that is exactly what idempotency keys exist to prevent.' } },
  { id: 'web-dev-msq-pool', course: 'web-dev', source: 'practice', year: 2026, subject: 'Backend', topic: 'Performance', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about N+1 queries and pools are TRUE?', options: ['Eager loading can fix N+1', 'A connection pool avoids per-request handshakes', 'An index alone fixes N+1', 'Pool size should be unbounded'], answer: 0, answers: [0, 1], explanation: 'N+1 is a query-count problem (batch/eager load); pools keep warm connections. Indexes and unbounded pools address different problems.', distractorNotes: { 2: 'An index makes each of the N queries faster but leaves N round trips.', 3: 'Unbounded pools exhaust the database’s connection limit; size them deliberately.' } },
  { id: 'web-dev-msq-docker', course: 'web-dev', source: 'practice', year: 2026, subject: 'DevOps', topic: 'Docker', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about Docker builds are TRUE?', options: ['Layer order matters for cache reuse', 'Copying package.json before source improves caching', 'Each RUN instruction creates a layer', 'Multi-stage builds ship dev dependencies unless explicitly not copied'], answer: 0, answers: [0, 1, 2], explanation: 'Docker reuses layers until the first change; dependency manifests first keeps installs cached; multi-stage builds COPY only the final artifacts, so dev deps stay out.', distractorNotes: { 3: 'Multi-stage builds exist precisely to leave dev dependencies and build tools out of the final image.' } },
  { id: 'web-dev-msq-xss', course: 'web-dev', source: 'practice', year: 2026, subject: 'Security', topic: 'XSS', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which are real XSS defenses?', options: ['Context-aware output encoding', 'HttpOnly session cookies', 'A restrictive Content-Security-Policy', 'Input validation alone'], answer: 0, answers: [0, 1, 2], explanation: 'Encoding stops markup execution, HttpOnly limits token theft, CSP is defense-in-depth. Validation alone cannot cover every output context.', distractorNotes: { 3: 'Validation is bypassable and context-blind; the sink must encode or sanitize.' } },

  { id: 'ai-ml-msq-leakage', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'hard', marks: 2, kind: 'msq', question: 'Which practices prevent data leakage during cross-validation?', options: ['Fit the scaler inside each training fold', 'Choose features using the whole dataset before CV', 'Impute with training-fold statistics', 'Pick hyperparameters on the test set'], answer: 0, answers: [0, 2], explanation: 'Every learned preprocessing step must be fit on the training fold only; feature selection and hyperparameter choice on held-out data leak the answer in.', distractorNotes: { 1: 'Selecting features on all data lets the validation labels influence the feature set.', 3: 'Tuning on the test set is the classic optimistic-bias leak.' } },
  { id: 'ai-ml-msq-gap', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Machine Learning', topic: 'Generalization', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which interpretations of train/validation loss are sound?', options: ['Low train + high val suggests overfitting', 'High train + high val suggests underfitting', 'A large gap can shrink with more regularization', 'A large gap proves the test set is corrupted'], answer: 0, answers: [0, 1, 2], explanation: 'The gap diagnoses variance; high both diagnoses bias. Nothing about a gap proves data corruption.', distractorNotes: { 3: 'A gap is normal overfitting evidence; corruption is a different diagnosis (e.g., shifted labels or duplicates).' } },
  { id: 'ai-ml-msq-attention', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Deep Learning', topic: 'Transformers', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about self-attention are TRUE?', options: ['Vanilla self-attention is O(n²) in time and memory', 'A causal mask prevents attending to future tokens', 'Dividing by √d_k keeps logits at roughly unit variance', 'Multi-head attention increases the sequence length'], answer: 0, answers: [0, 1, 2], explanation: 'The n×n score matrix is quadratic; masks enforce causality; scaling stabilizes softmax. Heads split the feature dimension, not the sequence.', distractorNotes: { 3: 'Heads project to lower-dimensional subspaces of the SAME sequence; length is unchanged.' } },
  { id: 'ai-ml-msq-norm', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Deep Learning', topic: 'Training', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about normalization layers are TRUE?', options: ['BatchNorm normalizes per feature across the batch', 'LayerNorm normalizes per example across features', 'BatchNorm degrades with tiny batches', 'LayerNorm requires a batch dimension'], answer: 0, answers: [0, 1, 2], explanation: 'BatchNorm couples examples (bad for tiny batches); LayerNorm is per-example and works for any batch size, including 1.', distractorNotes: { 3: 'LayerNorm works on a single example independently; that is why it suits sequence models.' } },
  { id: 'ai-ml-msq-pr', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about precision and recall are TRUE?', options: ['Lowering the threshold raises recall', 'Lowering the threshold usually lowers precision', 'PR-AUC is preferable under severe imbalance', 'F1 is maximized by maximizing accuracy'], answer: 0, answers: [0, 1, 2], explanation: 'More positive predictions catches more true positives (recall up) at the cost of false positives (precision down); PR curves expose minority-class behavior.', distractorNotes: { 3: 'F1 is the harmonic mean of precision and recall; an all-negative classifier can have high accuracy and zero F1.' } },
  { id: 'ai-ml-msq-rag-fail', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Generative AI', topic: 'RAG Systems', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which are real RAG failure modes?', options: ['The retriever misses the relevant passage', 'The generator ignores retrieved context', 'The chunker splits an answer across boundaries', 'The embedding dimension guarantees factual grounding'], answer: 0, answers: [0, 1, 2], explanation: 'Retrieval misses, context neglect and bad chunking all corrupt RAG; no embedding dimension guarantees truth.', distractorNotes: { 3: 'Embeddings encode similarity, not truth; grounding comes from retrieving and citing evidence.' } },
  { id: 'ai-ml-msq-reg', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Machine Learning', topic: 'Regularization', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about regularization are TRUE?', options: ['L1 promotes sparsity', 'L2 shrinks coefficients smoothly toward zero', 'Dropout is active at inference', 'Early stopping is a form of regularization'], answer: 0, answers: [0, 1, 3], explanation: 'L1 gives corner solutions (sparsity), L2 shrinks, early stopping limits effective capacity. Dropout only fires during training.', distractorNotes: { 2: 'Dropout is disabled at inference; the trained weights encode the expected scaling.' } },
  { id: 'ai-ml-msq-opt', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Deep Learning', topic: 'Optimization', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about optimizers are TRUE?', options: ['Adam adapts step sizes per parameter', 'Momentum accumulates past gradients', 'Larger batches often allow larger stable learning rates', 'SGD without shuffling converges fastest'], answer: 0, answers: [0, 1, 2], explanation: 'Adam uses moment estimates, momentum smooths, bigger batches reduce gradient noise. Unshuffled SGD can lock into pathological order.', distractorNotes: { 3: 'Correlated ordering biases every step; shuffling is standard for a reason.' } },
  { id: 'ai-ml-msq-cv', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Machine Learning', topic: 'Evaluation', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which validation designs are correct?', options: ['Stratified k-fold preserves class ratios', 'Time-series data needs temporal splits', 'Cross-validating on the test set is fine if k is small', 'Group splits prevent leakage across users'], answer: 0, answers: [0, 1, 3], explanation: 'Stratification balances folds, time data needs forward splits, groups keep one user in one fold. The test set is never a CV set.', distractorNotes: { 2: 'Repeatedly scoring on the test set turns it into training data — that is leakage, not validation.' } },
  { id: 'ai-ml-msq-softmax', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Deep Learning', topic: 'Training', difficulty: 'easy', marks: 2, kind: 'msq', question: 'Which statements about softmax are TRUE?', options: ['Subtracting max(logits) is numerically stable', 'Softmax outputs sum to 1', 'Softmax is invariant to constant shifts of logits', 'Softmax is applied independently per element'], answer: 0, answers: [0, 1, 2], explanation: 'The max shift avoids overflow and cancels in the ratio; outputs form a distribution over classes, coupling all logits.', distractorNotes: { 3: 'Softmax is a normalized exponential over the whole vector, not an elementwise function.' } },
  { id: 'ai-ml-msq-alignment', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Generative AI', topic: 'Alignment', difficulty: 'hard', marks: 2, kind: 'msq', question: 'Which statements about alignment methods are TRUE?', options: ['SFT imitates demonstrations', 'RLHF optimizes a learned reward', 'DPO requires an explicit reward model', 'Preference data compares two responses'], answer: 0, answers: [0, 1, 3], explanation: 'SFT is imitation, RLHF learns a reward then optimizes it, preference pairs rank responses. DPO skips the explicit reward model.', distractorNotes: { 2: 'DPO’s whole point is optimizing preferences directly, without a separate reward model or PPO loop.' } },
  { id: 'ai-ml-msq-quant', course: 'ai-ml', source: 'practice', year: 2026, subject: 'Generative AI', topic: 'Efficiency', difficulty: 'medium', marks: 2, kind: 'msq', question: 'Which statements about post-training quantization are TRUE?', options: ['INT8 cuts memory roughly 4× versus FP32', 'Calibration data reduces quantization error', 'It can degrade rare-token quality', 'It increases the parameter count'], answer: 0, answers: [0, 1, 2], explanation: 'Fewer bits mean less memory; calibration picks ranges; low-frequency behavior is the usual casualty. The parameter count is unchanged.', distractorNotes: { 3: 'Quantization changes the precision of stored weights, not how many parameters exist.' } },
];

export type BankFilter = {
  course?: string;
  source?: string;
  subject?: string;
  topic?: string;
  year?: string;
  difficulty?: string;
};

const ALL = 'all';

export function filterQuestions(filter: BankFilter = {}): Question[] {
  const course = filter.course || 'gate-cs';
  const source = filter.source || (course === 'gate-cs' ? 'gate-pyq' : 'practice');
  const subject = filter.subject || ALL;
  const topic = filter.topic || ALL;
  const year = filter.year || ALL;
  const difficulty = filter.difficulty || ALL;
  return QUESTION_BANK.filter(
    (item) =>
      item.course === course &&
      (source === ALL || item.source === source) &&
      (subject === ALL || item.subject === subject) &&
      (topic === ALL || item.topic === topic) &&
      (year === ALL || String(item.year) === year) &&
      (difficulty === ALL || item.difficulty === difficulty),
  );
}

export function bankFilters(course: string): { subjects: string[]; topics: string[]; years: number[]; difficulties: string[] } {
  const scoped = QUESTION_BANK.filter((item) => item.course === course);
  return {
    subjects: [...new Set(scoped.map((item) => item.subject))].sort(),
    topics: [...new Set(scoped.map((item) => item.topic))].sort(),
    years: [...new Set(scoped.map((item) => item.year))].sort((a, b) => b - a),
    difficulties: ['easy', 'medium', 'hard'],
  };
}

export function questionById(id: string): Question | undefined {
  return QUESTION_BANK.find((item) => item.id === id);
}

export function difficultyOf(id: string): Question['difficulty'] {
  return questionById(id)?.difficulty || 'medium';
}

/** Strip answer keys for pre-attempt delivery (catalog, diagnostics, mocks, blitz).
 *  Audit M2: every key-bearing field must leave here — `answer`, `answers` (MSQ),
 *  `explanation`, and `distractorNotes`. */
export type PublicQuestion = Omit<Question, 'answer' | 'answers' | 'explanation' | 'distractorNotes'>;
export function stripAnswers(questions: Question[]): PublicQuestion[] {
  return questions.map(({ answer: _a, answers: _as, explanation: _e, distractorNotes: _d, ...rest }) => rest);
}

/** True when the item is a select-all-that-apply question. */
export function isMsq(question: Pick<Question, 'kind' | 'answers'>): boolean {
  return question.kind === 'msq' && Array.isArray(question.answers) && question.answers.length > 0;
}

/** Sorted, de-duplicated copy of an MSQ key. */
export function msqKey(question: Pick<Question, 'answers'>): number[] {
  return [...new Set(question.answers || [])].sort((a, b) => a - b);
}

/** Validate + normalize a client submission for server grading.
 *  - MSQ: requires non-empty unique integer `selectedIndices` in 0..options-1 and no
 *    single-answer field, then grades by exact set equality.  - MCQ: requires exactly one of `selectedIndex` (integer 0..3) or a non-empty
 *    `selectedAnswer` text.  - `confidence` is optional ('guess' | 'sure'); blindSpot = sure + wrong. */
export type GradeSubmission = {
  selectedIndex?: unknown;
  selectedIndices?: unknown;
  selectedAnswer?: unknown;
  confidence?: unknown;
};
export type BankGrade =
  | { ok: false; error: string; code: string }
  | {
    ok: true;
    correct: boolean;
    correctIndex: number;
    correctIndices: number[];
    correctAnswer: string;
    explanation: string;
    distractorNote?: string;
    blindSpot: boolean;
    confidence: 'guess' | 'sure' | null;
    selectedIndex: number | null;
    selectedIndices: number[] | null;
    selectedText: string;
  };

function present(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

function optionIndex(value: unknown, max: number): number | null {
  // Strict: numbers or canonical integer strings only. Arrays, booleans and
  // objects must never coerce (e.g. Number([1]) === 1) into a valid option.
  let n: number;
  if (typeof value === 'number') {
    n = value;
  } else if (typeof value === 'string' && /^(0|[1-9]\d{0,2})$/.test(value.trim())) {
    n = Number(value.trim());
  } else {
    return null;
  }
  return Number.isInteger(n) && n >= 0 && n < max ? n : null;
}

export function gradeBankQuestion(
  question: Question,
  input: GradeSubmission,
  matchText: (a: unknown, b: unknown) => boolean,
): BankGrade {
  const confidenceRaw = input.confidence;
  if (present(confidenceRaw) && confidenceRaw !== 'guess' && confidenceRaw !== 'sure') {
    return { ok: false, error: "confidence must be 'guess' or 'sure'.", code: 'CONFIDENCE_INVALID' };
  }
  const confidence = confidenceRaw === 'guess' || confidenceRaw === 'sure' ? confidenceRaw : null;
  const max = question.options.length;
  const msq = isMsq(question);

  if (msq) {
    if (present(input.selectedIndex) || present(input.selectedAnswer)) {
      return { ok: false, error: 'MSQ questions grade selectedIndices only.', code: 'SELECTION_INVALID' };
    }
    if (!Array.isArray(input.selectedIndices) || input.selectedIndices.length === 0) {
      return { ok: false, error: 'Select at least one option to grade.', code: 'SELECTION_REQUIRED' };
    }
    const indices: number[] = [];
    for (const raw of input.selectedIndices) {
      const idx = optionIndex(raw, max);
      if (idx === null) {
        return { ok: false, error: 'selectedIndices must contain integers between 0 and 3.', code: 'SELECTION_INVALID' };
      }
      if (indices.includes(idx)) {
        return { ok: false, error: 'selectedIndices must not repeat an option.', code: 'SELECTION_INVALID' };
      }
      indices.push(idx);
    }
    indices.sort((a, b) => a - b);
    const key = msqKey(question);
    const correct = indices.length === key.length && indices.every((value, i) => value === key[i]);
    const correctAnswer = key.map((i) => question.options[i]).join(' · ');
    let distractorNote: string | undefined;
    if (!correct) {
      // Explain every wrong option the learner picked (not just the first).
      const notes = indices
        .filter((i) => !key.includes(i))
        .map((i) => question.distractorNotes?.[i])
        .filter((note): note is string => Boolean(note));
      if (notes.length) distractorNote = [...new Set(notes)].join(' ');
    }
    return {
      ok: true,
      correct,
      correctIndex: key[0] ?? 0,
      correctIndices: key,
      correctAnswer,
      explanation: question.explanation,
      ...(distractorNote ? { distractorNote } : {}),
      blindSpot: confidence === 'sure' && !correct,
      confidence,
      selectedIndex: null,
      selectedIndices: indices,
      selectedText: indices.map((i) => question.options[i]).join(' · '),
    };
  }

  if (Array.isArray(input.selectedIndices) && input.selectedIndices.length > 0) {
    return { ok: false, error: 'This question takes a single answer.', code: 'SELECTION_INVALID' };
  }
  const hasIndex = present(input.selectedIndex);
  const hasText = typeof input.selectedAnswer === 'string' && input.selectedAnswer.trim().length > 0;
  if (hasIndex === hasText) {
    return { ok: false, error: 'Select exactly one answer to grade.', code: 'SELECTION_REQUIRED' };
  }
  let chosenIndex: number | null = null;
  let selectedText = '';
  let correct: boolean;
  if (hasIndex) {
    chosenIndex = optionIndex(input.selectedIndex, max);
    if (chosenIndex === null) {
      return { ok: false, error: 'selectedIndex must be an integer between 0 and 3.', code: 'SELECTION_INVALID' };
    }
    selectedText = question.options[chosenIndex];
    correct = chosenIndex === question.answer;
  } else {
    selectedText = String(input.selectedAnswer);
    correct = matchText(input.selectedAnswer, question.options[question.answer]);
  }
  const distractorNote = !correct
    ? (chosenIndex !== null
      ? question.distractorNotes?.[chosenIndex]
      : (question.distractorNotes && Object.entries(question.distractorNotes).find(([, note]) => note && matchText(input.selectedAnswer, note))?.[1]))
    : undefined;
  return {
    ok: true,
    correct,
    correctIndex: question.answer,
    correctIndices: [question.answer],
    correctAnswer: question.options[question.answer],
    explanation: question.explanation,
    ...(distractorNote ? { distractorNote } : {}),
    blindSpot: confidence === 'sure' && !correct,
    confidence,
    selectedIndex: chosenIndex,
    selectedIndices: null,
    selectedText,
  };
}
