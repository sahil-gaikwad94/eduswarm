import type { TopicLesson } from "../topicLessons.js";

/**
 * Data and Persistence — 11 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const dataAndPersistence: Record<string, TopicLesson> = {
  "web-dev-data-and-persistence-sql-and-postgresql": {
    intro: `Imagine a filing cabinet in a busy office: every drawer holds folders in a fixed order, every folder has a label, and a misfiled folder can waste an afternoon for the whole team. A relational database is that cabinet with rules enforced by a tireless clerk. SQL is the language of relational databases, and PostgreSQL is the production-grade open-source relational engine that runs much of the internet; mastering the two together means designing schemas that stay fast under growth.

The craft sits between writing a query that works today and knowing it will not melt the database at ten times the traffic. In short, the database is the source of truth, and its shape is the product's shape — so we design that shape from business rules first, then make it fast with indexes and plans you can actually read.`,
    prereq: `Recall 'REST and GraphQL APIs': a server receives typed fields for a named resource and returns a faithful representation of it. The single idea to carry forward is that stored data needs identity and rules independent of any one request. If that resource idea is unfamiliar, revisit 'REST and GraphQL APIs' in the Backend with Node.js module before designing tables, because rows, keys, and constraints in this lesson give that resource a durable shape the database itself enforces.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Relational keys | Primary keys, foreign keys, \`UNIQUE\`, \`CHECK\` | Enforce invariants in the DB, not only app code |
| ACID basics | Transactions group writes atomically | Use \`BEGIN ... COMMIT\` |
| Connection pools | Reuse connections (\`pg.Pool\`), never 1 conn per request | Size pools to CPU cores, not 500 |`,
    foundations: `A table (engineers often say relation) is a collection of rows (tuples), where each row is one record and each column is one attribute with a declared type. The schema is the set of tables, columns, types, and rules that describes what may be stored. A primary key uniquely identifies a row and can never be null; a foreign key says a value must refer to an existing row in another table, which is called referential integrity.

Unique constraints forbid duplicates, CHECK constraints enforce domain rules such as a non-negative price, and NOT NULL marks required data. SQL queries describe the result you want rather than the steps to fetch it: SELECT names output columns, FROM picks tables, JOIN combines related rows, WHERE filters, GROUP BY summarises, HAVING filters groups, and ORDER BY sorts. A transaction groups statements so they succeed or fail together.

An index is a separate sorted structure that lets the engine jump to matching rows instead of reading every row. PostgreSQL commands such as EXPLAIN show the plan the engine chose, and EXPLAIN ANALYZE actually runs it and reports real timing.`,
    concepts: [
      {
        title: "Start with a filing cabinet, then learn rows, keys, and tables.",
        body: `Picture the cabinet again. A drawer is a table, a folder is a row, and the label on the folder — say an invoice number that belongs to exactly one folder — is a primary key: the one value you use to point at that record without ambiguity. A note inside the folder that says filed under customer 41 refers to the customer drawer; that filed-under note is a foreign key, and the clerk refuses a folder whose note points at a drawer that does not exist.

That refusal is the whole point of a relational database: rules live in the database, so they hold even when a background worker, a script, or a tired application bug tries to write nonsense. When you design a table, first ask what one row means ("one order", never "an order and maybe some of its items"), what uniquely identifies it, and what it may point at. Get those three answers right and most later problems — slow joins, duplicate rows, orphaned records — become much harder to create.`,
      },
      {
        title: "Design tables from rules, and normalise to stop update anomalies.",
        body: `Normalisation is the practice of storing each fact once, in the table that owns it, so the same fact never needs updating in several places. Suppose an orders table repeated the customer email on every order row. When that customer changes email, an update that misses one row leaves two different emails for one person — that inconsistency is an update anomaly, and it is born from duplicated facts, not from careless coders.

Third normal form, usually written 3NF, is the practical target for write-heavy transactional systems: every non-key column describes the whole key of its table and nothing but the key. You do not need to memorise formal definitions to apply the habit: ask of each column, does this value belong to this row, or is it really a fact about some other row that this row merely points at? Customer name belongs to customers, so it lives there once; orders store customer_id.

Denormalisation — deliberately copying a fact, such as a cached order total — is allowed, but only as a conscious trade with a named owner that refreshes the copy.

\`\`\`widget
{"kind":"sqlexplain","preset":"explain"}
\`\`\`

**Try it.** Switch between No Index (\`Seq Scan\`, 412 ms), Composite Index (\`0.84 ms\`), and Covering Index (\`0.21 ms\`) to watch Postgres skip 2,000,000 rows.`,
      },
      {
        title: "Relationships: one-to-many, many-to-many, and tenant-safe keys.",
        body: `A one-to-many relationship, such as one customer with many orders, places the foreign key on the many side: orders.customer_id. A many-to-many relationship, such as orders containing many item types and item types appearing in many orders, needs a junction table holding both keys, optionally with its own facts like quantity and the price charged at purchase time. Multi-tenant systems, where a tenant is one customer organisation sharing the database, need extra care: a task must belong to a project in the same tenant, not merely to any project with that id.

PostgreSQL lets you enforce this with a composite foreign key — a foreign key made of several columns — by declaring UNIQUE (tenant_id, id) on projects and then REFERENCES (tenant_id, id) from tasks, so a task whose tenant disagrees with its project's tenant is rejected by the database itself. This pushes an invariant, a rule that must always stay true, from application hope into engine enforcement, which is exactly where it survives bugs and races.`,
      },
      {
        title: "Joins and aggregation without null surprises.",
        body: `A join combines rows from two tables using a stated relationship. An INNER JOIN keeps only matched pairs, which is right for "orders with their customer". A LEFT JOIN keeps every row from the left table and fills missing matches with NULL, which means unknown or absent — useful for "customers and their latest order, if any", but dangerous because NULL is not zero, not empty text, and never equals anything, even itself.

Aggregation summarises many rows into fewer: GROUP BY collects rows sharing a key, COUNT and SUM compute over each group, and HAVING filters after grouping, whereas WHERE filters before grouping. A classic trap is counting with a LEFT JOIN: COUNT(order_id) counts non-null order ids and is safe, while COUNT(*) counts joined rows and inflates the total for customers with no orders. Another trap is filtering a LEFT JOIN in WHERE on the right table, which silently converts it back into an inner join.

Write the result you expect on three sample rows by hand before trusting a fancy query; if the hand trace and the query disagree, the query is wrong.`,
      },
      {
        title: "Indexes are sorted shortcuts that charge a tax on every write.",
        body: `An index is an ordered side-structure, most often a B-tree, which is a balanced tree that keeps keys sorted so the engine can jump near a value in a few steps instead of scanning every row. A B-tree also serves range conditions (values between two bounds) and sorted output when the order matches. The default B-tree index from a unique or primary key constraint is automatic; other indexes are your design choice.

Composite indexes, covering several columns, follow a leftmost-prefix rule: an index on (a, b) helps queries filtering on a alone or on a and b together, but not b alone, because the sorting starts with a. Order matters inside the index: equality columns first, then the range or sort column, with deterministic tie-breakers such as id when timestamps tie. Partial indexes only include rows matching a WHERE clause, ideal for hot subsets like open tickets.

Covering indexes add INCLUDE columns so the query can be answered from the index alone. Expression indexes index a computed value such as lower(email) for case-insensitive lookup. Every index costs storage and slows inserts and updates, so audit unused indexes in pg_stat_user_indexes and build large ones with CREATE INDEX CONCURRENTLY so writes continue during the build.`,
      },
      {
        title: "Read EXPLAIN ANALYZE like a story about where time went.",
        body: `EXPLAIN shows the plan the planner chose without running it; EXPLAIN ANALYZE runs it and adds actual rows, loops, and timing per node. Read it top-down and ask four questions. First, what scan? A Seq Scan reads the whole table, fine for tiny tables or queries returning most rows, alarming for a selective filter on millions of rows.

An Index Scan walks the B-tree and fetches matching rows; a Bitmap Heap Scan collects row locations from an index and fetches them in bulk. Second, how are tables joined? A nested loop does a lookup per outer row, excellent when the outer side is small and the inner side is indexed; a hash join builds a hash table for large unsorted inputs; a merge join needs sorted inputs.

Third, do estimated rows match actual rows? A large gap means stale statistics — run ANALYZE to refresh them — and the planner may have picked a bad strategy because its histogram, its picture of data distribution, was outdated. Fourth, where is time and memory spent?

Look for Sort nodes spilling to disk, which suggests raising work_mem for that session, and for buffers read versus hit, which separates disk pain from CPU pain. Fix in order: refresh statistics, add or fix an index, then rewrite the query to avoid SELECT star on wide tables and functions wrapped around indexed columns in WHERE.`,
      },
      {
        title: "Types and constraints that protect money, time, and identity.",
        body: `Column types are rules about what values make sense. Money belongs in numeric, never in floating point, because binary floating point cannot represent many decimal fractions exactly and totals drift by cents. Timestamps belong in timestamptz, which stores an absolute instant and converts to a display zone on output; a plain timestamp quietly mixes meanings when servers sit in different zones.

Surrogate keys, generated ids such as bigserial or uuid values, give rows a stable identity you control; natural keys, such as a real-world code, are good UNIQUE constraints but risky as primary identity because the outside world sometimes reuses or edits them. Constraints are the safety net: NOT NULL for required facts, UNIQUE for real-world identity like email within a tenant, CHECK for ranges and allowed states, and foreign keys with deliberate actions — ON DELETE CASCADE removes dependent rows with the parent, RESTRICT refuses to orphan children, SET NULL preserves the row and clears the pointer. Choose the action that matches the business meaning of deletion, and write it down in the schema, because the database will faithfully execute whichever meaning you encoded.`,
      },
      {
        title: "Transactions, vacuum, backups, and migrations keep the cabinet healthy.",
        body: `A transaction is a group of statements treated as one unit: either every change commits, meaning it becomes permanent, or the transaction rolls back and nothing persists. Keep transactions short — no waiting for users, no network calls inside — because locks, the row-level guards that stop concurrent writers, are held until commit, and long transactions block others and bloat tables with dead row versions. PostgreSQL cleans those dead versions in a process called vacuum, driven automatically by autovacuum; write-heavy tables may need tuning so cleanup keeps up and transaction id wraparound never threatens.

Backups come in honest flavours: pg_dump logical exports for smaller databases, and base backups plus WAL archiving for point-in-time recovery, abbreviated PITR, on large ones. An untested backup is a rumour, so test restores on a schedule. Finally, schema changes in production follow expand-and-contract: add new nullable columns, backfill values in small batches, switch reads, then drop old structures in a later release.

That discipline is treated fully in the migration topic, and it is why columns are never simply renamed under a running system.

> **Common traps.** Enforcing uniqueness only with an app-level \`if (!(await findByEmail())) insert()\` check — two concurrent signups race past the \`if\` and insert duplicate accounts. Always add a \`UNIQUE\` database constraint.

**Quick self-check.** Why does a database \`UNIQUE\` constraint beat an application-level \`SELECT\` before \`INSERT\` under concurrent requests?`,
      },
    ],
    worked: [
      {
        title: "Worked: from a JSON blob order to a junction table.",
        body: `Requirement: an order contains many items, and each item type can appear in many orders. The tempting wrong design stores an items array inside the orders table, which gives no foreign-key integrity, no per-item indexes, and totals you must compute by unpacking text. The relational answer: orders(id, customer_id REFERENCES customers(id), status, created_at) and order_items(order_id REFERENCES orders(id) ON DELETE CASCADE, sku, qty, unit_price, PRIMARY KEY (order_id, sku)).

The composite primary key on the junction table guarantees one line per item type per order. A total becomes SELECT o.id, sum(i.qty * i.unit_price) AS total FROM orders AS o JOIN order_items AS i ON i.order_id = o.id GROUP BY o.id. Add indexes on order_items(order_id) — already the leftmost prefix of the junction primary key — and on orders(customer_id) for the customer history query.

Every fact is stored once, constraints reject orphans, and the audit question "what did this order contain and at what price" is one indexed join away.`,
      },
      {
        title: "Worked: index a slow overdue-invoice query and prove it.",
        body: `Symptom: an admin page runs SELECT id, due_date, total FROM invoices WHERE customer_id = 41 AND status = 'overdue' ORDER BY due_date LIMIT 50 taking about 900 ms over two million rows. EXPLAIN ANALYZE shows a Seq Scan filtering both conditions, then a Sort of every match before the LIMIT — the engine reads everything, keeps little, and sorts the keeps. The query shape tells us the index: equality on customer_id and status, then ordering on due_date, so CREATE INDEX CONCURRENTLY idx_invoices_cust_status_due ON invoices (customer_id, status, due_date).

Equality columns first, sort column last, following the leftmost-prefix rule. After the concurrent build and a fresh ANALYZE, the plan becomes an Index Scan walking that order backwards from the matching section, stopping after 50 rows in roughly half a millisecond in our measured example, with estimated and actual rows within a few percent. Nothing else changed — no rewrite, no hardware — which is the point: one index decision matched to one query shape removed a full scan and a full sort.`,
      },
      {
        title: "Worked: a composite foreign key stops cross-tenant tasks.",
        body: `Rule: a task belongs to a project, and both must belong to the same tenant (organisation). A single-column foreign key from tasks.project_id to projects(id) allows a bug to attach tenant A's task to tenant B's project, leaking work across a hard security boundary. Fix at the schema level: on projects declare UNIQUE (tenant_id, id) alongside the primary key, then on tasks declare FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id).

The referenced pair must itself be unique, which is why the extra UNIQUE exists even though id alone is already unique. Now an insert mixing tenants fails with a foreign-key violation no matter which service, script, or worker attempts it. This is stronger than repeating a tenant check in every endpoint, because endpoints get forgotten and workers get added later.

The pattern generalises: whenever a relationship is only valid inside a parent scope, encode the scope in the key itself and let the engine police it.`,
      },
      {
        title: "Worked: LEFT JOIN counts, HAVING, and the null trap.",
        body: `Report needed: each customer with their number of paid orders this quarter, including customers with zero. Start from customers and LEFT JOIN a derived per-customer count, or join orders with the paid and date conditions inside the JOIN condition — not in WHERE, which would discard zero-order customers. SELECT c.id, count(o.id) AS paid_orders, coalesce(sum(o.total), 0) AS paid_total FROM customers AS c LEFT JOIN orders AS o ON o.customer_id = c.id AND o.status = 'paid' AND o.created_at >= '2026-10-01' GROUP BY c.id HAVING count(o.id) >= 0.

Three details carry the correctness. First, count(o.id) ignores NULL join misses, so zero-order customers read 0; count(*) would read 1. Second, coalesce turns a NULL sum into a real 0 for display arithmetic. Third, the date belongs in the JOIN condition here because it defines which orders qualify, while grouping stays in GROUP BY and any group filter, such as HAVING sum(o.total) > 1000, belongs after aggregation.

Hand-trace three customers — one with orders, one with only unpaid orders, one with none — and confirm each lands in the report correctly before shipping.`,
      },
      {
        title: "Worked: keyset pagination stays fast on deep pages.",
        body: `Problem: a fixes list sorted newest first, page 50 requested. OFFSET pagination must still walk and discard the first 2,450 rows to return 25, and that cost grows with depth while inserts shift rows between pages, causing duplicates and gaps. Keyset pagination, also called cursor pagination, remembers the last seen sort values and asks for rows strictly after them: WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 26, backed by an index on (created_at, id).

The tuple comparison matches the index order exactly, the id tie-breaker makes ordering total even when timestamps collide, and fetching one extra row tells the client whether another page exists. Page cost becomes constant regardless of depth because the engine jumps into the index at the cursor position. The trade-off is real: users can only move forward and backward from a cursor, not jump to "page 50", which suits infinite feeds and APIs perfectly and suits numbered-page UIs poorly.

Choose pagination style from the product behaviour, then align the index to the sort.`,
      },
      {
        title: "Worked: split full_name with an expand-and-contract migration.",
        body: `Goal: replace a single full_name column with first_name and last_name without downtime. Expand: ALTER TABLE users ADD COLUMN first_name text, ADD COLUMN last_name text, both nullable, delivered in one release while old code keeps writing full_name. Dual-write: new code writes all three consistently, and reads prefer the new pair with a fallback.

Backfill in batches: UPDATE users SET first_name = split_part(full_name, chr(32), 1) WHERE first_name IS NULL AND id BETWEEN :start AND :end, committing a few thousand rows at a time with pauses, so locks stay brief and a crash resumes cleanly thanks to the NULL guard. Verify: count rows where the new pair does not reconstruct the old value, allowing for your documented rules about middle names and single-word names. Contract, in a later release: SET NOT NULL on the new columns and drop full_name, after every running instance has moved on.

Each step is independently deployable and reversible until the final drop, which is the entire discipline of safe schema change in miniature.`,
      },
    ],
    exam: [
      {
        question: "Practice: What queries does a composite index on (a, b) accelerate, and what order should columns take?",
        answer: `It accelerates predicates on a alone and on a plus b, plus ORDER BY a, b, following the leftmost-prefix rule; it does not serve b-only predicates usefully. Order equality columns before range or sort columns, matching your real query shapes, and add a stable tie-breaker such as id when the sort column can tie. Verify with EXPLAIN ANALYZE rather than assuming the planner agrees.`,
      },
      {
        question: "Practice: A LEFT JOIN report counts 1 for a customer with no orders. What went wrong?",
        answer: `The query used COUNT(*) over joined rows. A LEFT JOIN produces one row for the unmatched customer with NULLs on the right side, and COUNT(*) counts that row. Use COUNT(right.id), which ignores NULLs and yields 0, and wrap sums in coalesce(value, 0) when a numeric zero is required for display or arithmetic.`,
      },
      {
        question: "Practice: Why ask for LIMIT 26 when the page size is 25?",
        answer: `The extra row answers has-next-page without a second count query. If 26 rows return, the client keeps the 26th row position as the cursor for the next page and shows a next control; if only 25 return, the list is exhausted. This pairs with keyset pagination over an index matching the sort order, keeping deep pages constant-cost.`,
      },
      {
        question: "Practice: EXPLAIN shows estimated 10 rows but actual 40,000. What do you do first?",
        answer: `Treat the plan as untrustworthy and refresh statistics with ANALYZE, then re-run EXPLAIN ANALYZE. A large estimate gap usually means stale histograms after bulk loads or heavy churn, so the planner chose joins and scans for a different dataset than the one that exists. Only after statistics are fresh should you add indexes or rewrite the query.`,
      },
      {
        question: "Practice: When is ON DELETE CASCADE right, and when is RESTRICT right?",
        answer: `CASCADE fits rows whose whole meaning dies with the parent, such as order_items when an order is deleted. RESTRICT fits records you must never silently orphan or destroy, such as invoices referencing a customer with billing history; the delete is refused until a human decides. The schema should encode the business meaning of deletion explicitly in every foreign key.`,
      },
      {
        question: "Practice: Why numeric for money and timestamptz for instants?",
        answer: `Binary floating point cannot represent many decimal fractions exactly, so float money totals drift and rounding disputes follow; numeric stores exact decimal values. A plain timestamp stores wall-clock text with no zone, so two servers disagree about meaning; timestamptz stores an absolute instant and only converts for display, keeping ordering and comparisons unambiguous across regions.`,
      },
    ],
    cheat: [
      "One row, one meaning; primary key names it; foreign keys police pointers.",
      "Store each fact once (3NF); copy deliberately with a named refresh owner.",
      "One-to-many: FK on many side. Many-to-many: junction table with pair key.",
      "Tenant scope goes inside composite keys when relationships are scoped.",
      "LEFT JOIN keeps unmatched rows as NULL; count right.id, coalesce sums to 0.",
      "WHERE filters rows before grouping; HAVING filters groups after.",
      "B-tree index = sorted shortcut; composite follows leftmost-prefix rule.",
      "Equality columns first, then range/sort column, id as tie-breaker.",
      "Partial, covering INCLUDE, and expression indexes for shaped hot paths.",
      "EXPLAIN ANALYZE: scan type, join type, estimated vs actual, buffers, spills.",
      "Refresh stats with ANALYZE after bulk loads before blaming the planner.",
      "numeric for money, timestamptz always; CASCADE vs RESTRICT is business meaning.",
      "Short transactions, vacuum keeps up, backups proven by tested restores.",
    ],
    recap: `Relational databases repay disciplined shape: tables hold one meaning per row, keys give identity, foreign keys and constraints enforce invariants even when application code errs, and normalisation stores each fact once so updates cannot diverge. Joins and aggregation must respect NULL semantics and the boundary between WHERE and HAVING. Indexes are sorted shortcuts matched to real query shapes — equality first, sort last, prefix rule honoured — and EXPLAIN ANALYZE proves whether they helped.

Money uses numeric, instants use timestamptz, transactions stay short, vacuum and tested backups keep the system honest, and schema change follows expand-and-contract. Design from rules, measure with plans, and the cabinet stays fast as it fills.`,
    code: {
      title: "Keyset pagination over a sort index",
      language: "sql",
      code: `SELECT id, total FROM invoices
WHERE (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC LIMIT 26;`,
      explanation: `Keyset pagination jumps into an index on (created_at, id) at the cursor position, staying stable under inserts with no offset walk; fetching 26 rows reveals whether another page exists.`,
    },
    diagram: {
      title: "Query execution path in PostgreSQL",
      caption: "Parse, plan with statistics, execute, return.",
      mermaid: `flowchart LR
 Q[SQL text] --> P[Parser]
 P --> PL[Planner with stats]
 PL --> E[Executor]
 E --> R[Result rows]
 E --> IX[(Index lookup)]`,
    },
  },
  "web-dev-data-and-persistence-mongodb-and-document-data": {
    intro: `Think of a courier parcel: everything needed for one delivery travels in a single labelled box, so the driver opens one box instead of hunting through five warehouses for the pieces. A document database stores data that way, one self-contained record per job. MongoDB is a document database that stores JSON-like documents in collections instead of rows in tables; it trades rigid schemas for flexibility and locality, and rewards teams that model for their access patterns rather than against normalization dogma.

Here a collection is a group of documents, roughly like a table, and a document is one structured record, roughly like a row that may nest arrays and sub-objects inside it. The central skill is deciding what belongs inside the same box as what — and proving that choice with the queries you actually run.`,
    prereq: `Recall 'SQL and PostgreSQL': tables hold rows with keys, and normalisation stores each fact once in the table that owns it. The single idea to carry forward is the contrast ahead: document modelling instead groups facts by how they are read and changed together. If rows, primary keys, or foreign keys feel unfamiliar, revisit 'SQL and PostgreSQL' first, especially its opening on rows, keys, and tables, before weighing embedding, referencing, and aggregate boundaries in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Documents | BSON JSON-like objects grouped in collections | Max single doc size = 16 MB |
| Indexes | Every frequent query filter needs a matching index | Check \`.explain("executionStats")\` |
| Access patterns | Model around how the app reads and writes | Not just entity-relationship diagrams |`,
    foundations: `A document is a BSON record (BSON is MongoDB's binary form of JSON-like data, with extra types such as ObjectId identifiers and real Date values) stored in a collection. The engine does not force one fixed shape on a collection, so the application and database validators must keep shapes honest. Every document carries an _id, by default an ObjectId, a twelve-byte generated identifier.

Modeling choices are embedding, nesting a sub-document inside its parent, or referencing, storing an identifier and fetching the other document separately. An aggregate is a group of documents designed to be changed together — the consistency boundary inside which single-document atomicity protects you. Indexes follow the same prefix logic as SQL composite indexes, with extras: multikey indexes on array elements, partial indexes over a subset, and TTL indexes, where TTL means time to live, that delete documents automatically when a date passes.

Aggregation pipelines transform a stream of documents through stages such as match, group, and project. Multi-document transactions exist since version 4.0, but designs that need them constantly usually model the wrong boundary.`,
    concepts: [
      {
        title: "Model around the parcel you actually deliver: read patterns first.",
        body: `Return to the courier parcel. The question is never "what are all the entities in my domain" in the abstract; it is "what must arrive together, in one opening, for the screens and jobs I run every minute". An order page needs the order, its line items, and its shipping address together, every time, so those belong in one document.

A comment thread needs possibly ten thousand comments, paged and moderated independently, so comments live in their own collection and the post carries only a count plus the latest few as a courtesy copy. This is aggregate-oriented modelling: you group data by how it is read and changed together, not by classroom entity purity. The relational modeller asks "where does each fact belong, once"; the document modeller asks "what travels together, and what must remain free to grow and change alone".

Both questions are legitimate. Trouble starts when a team copies relational habits blindly, forcing two-collection joins on every read, or copies document habits blindly, embedding unbounded history until documents bloat and writes contend. List your five hottest reads and writes first; let their shapes draw the boundaries.`,
      },
      {
        title: "Embedding versus referencing: bounded, shared, and independently alive data.",
        body: `Embed when three conditions hold: the sub-document is read with its parent almost always, written at roughly the same moments, and bounded in size that cannot grow without limit. Line items on an order, an address snapshot on a shipment, and profile settings on a user qualify. Reference when any condition fails: the child grows unboundedly (comments, notifications, audit events), the same record is shared by many parents (a tag taxonomy, a product catalogue entry), or the child has its own lifecycle of creation, pagination, moderation, and deletion.

Documents also have a hard ceiling of sixteen megabytes, less a practical warning than a design signal: if a design lets one document grow forever, the ceiling will eventually deliver the verdict. The hybrid subset pattern resolves many real cases — embed a small, bounded summary such as the latest three comments and a maintained counter, reference the full collection for the long tail. Hybrid copies need an update rule: whoever changes the source collection updates the embedded summary in the same operation, or a scheduled rebuild keeps them honest.

\`\`\`widget
{"kind":"txisolation","preset":"mongo"}
\`\`\`

**Try it.** Review the Embed-vs-Reference decision rule so bounded 1-to-few subdocuments stay fast while unbounded arrays never hit the 16 MB BSON ceiling.`,
      },
      {
        title: "The aggregate boundary is your consistency boundary.",
        body: `Consistency vocabulary needs plain words. Atomic means a change either wholly happens or wholly does not, with no visible half-state. MongoDB guarantees atomicity for writes to a single document: concurrent readers never see half of one update applied. That guarantee is free, fast, and needs no transaction machinery, which is why good document design works hard to put values that must change together into one document — for example, an inventory counter and its reserved count decremented by one conditional update.

It also means the boundary you choose decides what "together" means. If decrementing stock and creating the reservation record must succeed or fail as one, either both facts live in one document, or you pay for a multi-document transaction, or you accept eventual repair through an outbox-style record and reconciliation job. updateMany deserves a warning: one command updating many documents is atomic per document, not across all of them, so other operations can interleave between documents. Design the boundary first, then reach for transactions only when a genuine invariant truly spans documents.`,
      },
      {
        title: "The native driver: one pooled client, filters as security, BSON types that matter.",
        body: `The native Node.js driver is the official library that encodes JavaScript values into BSON, sends commands over a managed connection pool, and decodes results into cursors — a cursor is an iterator over a result set that streams matches instead of loading everything into memory. Create one MongoClient per process and share it; its pool reuses connections, while a client per request multiplies sockets and setup cost under load. Two beginner traps deserve emphasis.

First, types are not decoration: a string id never matches a stored ObjectId even when both print identically, dates stored as strings sort and compare wrongly, and money stored as floating point accumulates rounding error — use ObjectId, Date, and integer minor units or Decimal128 deliberately. Second, a filter is a security boundary when it encodes trusted scope: findOne by _id alone fetches any tenant's task if the id leaks, while adding the authenticated tenantId, taken from verified server-side context and never from request JSON, makes cross-tenant reads return nothing. Repositories should own approved query shapes; routes should never let clients construct arbitrary filters or update operators.`,
      },
      {
        title: "Indexes: prefix rule, covered queries, TTL, and partial hot sets.",
        body: `MongoDB indexes are B-trees over field values, and compound indexes obey the same leftmost-prefix rule as SQL: an index on { status: 1, createdAt: -1 } serves status-only queries plus status equality with createdAt range or sort, but not createdAt alone. Design indexes from query shapes, equality fields first, then the sort or range field, with _id as a deterministic tie-breaker when timestamps tie. A covered query is one where the index contains every field the query needs, so MongoDB answers from the index without fetching documents at all — visible in explain output as a covered projection.

Array fields get multikey indexes, one entry per element, which makes membership queries fast but punishes huge arrays. Partial indexes restrict entries with partialFilterExpression, ideal for the small hot subset such as status open tickets inside a huge closed history. TTL indexes on a date field with expireAfterSeconds delete stale sessions, verification codes, and caches without cron jobs.

Always read explain with executionStats: look at the winning plan, rejected plans, keys and documents examined versus returned, and sort stages that should have disappeared.`,
      },
      {
        title: "Aggregation pipelines: filter early, project early, lookup sparingly.",
        body: `An aggregation pipeline is an assembly line: each stage receives documents from the previous stage, transforms them, and passes the stream onward. The ordering discipline is everything. Start with $match so indexes can serve it and the expensive later stages process only survivors.

Project early with $project to drop heavy fields before grouping. Use $group with accumulators such as $sum and $avg for true summarisation, $unwind to explode arrays when per-element analysis is genuinely needed, and $sort plus $limit only after earlier stages have shrunk the stream. $lookup is the pipeline's join: it performs a left-outer join against another collection and is expensive on hot paths, so reserve it for admin reports and missing-index emergencies rather than user-facing reads. $facet runs several sub-pipelines in one pass for dashboards, at the cost of holding results. Indexes help only the initial match and, in matching shapes, a sort; later stages stream in memory.

When the same pipeline runs constantly, materialise its result into a report collection refreshed on write or on a schedule, and serve the cached collection instead.`,
      },
      {
        title: "Transactions exist for rare invariants — design for single-document atomicity first.",
        body: `Multi-document transactions, run inside a session with withTransaction, give ACID snapshot semantics across collections and even shards. They are the right tool for genuine cross-document invariants: moving money between two account documents while appending a ledger entry, or creating a project and its owner membership as one indivisible fact. They are the wrong default, because they cost write-conflict retries, snapshot resources, and latency, and they hide modelling mistakes.

The professional order of attempts is: first, redesign so one conditional single-document update carries the invariant, such as updating a balance with a filter requiring sufficient funds; second, split the operation into a main write plus an idempotent follow-up with reconciliation; third, reach for the transaction when neither fits. When you do transact, keep the callback short, do no network calls inside, and retry the whole callback on TransientTransactionError or WriteConflict labels, because the driver expects the function to be safely re-runnable. A transaction also cannot include email sends or other databases; those side effects need outbox records and workers, which the transaction-writing topic covers in depth.`,
      },
      {
        title: "Schema evolution: version documents, validate at the door, migrate lazily and visibly.",
        body: `Collections without a fixed schema accumulate history: documents written last year still sit beside today's shape. Treat that as a feature with duties. Stamp each document with a schemaVersion integer. Readers handle known versions explicitly: parse version one shapes into the current application shape on read, optionally writing the upgraded document back, called upgrade-on-read.

Writers dual-write during transitions so new documents satisfy both readers while old code still runs. Background backfill scripts scan for old versions in batches, upgrade them, log progress, and are safe to rerun. Defence at the door comes from $jsonSchema validators attached to the collection, which reject blatantly wrong inserts from any writer, including scripts that bypass your application entirely.

Field renames become add-new, copy, drop-old across releases, never in-place edits. Deprecation needs evidence: count readers still seeing each version before deleting compatibility code, and assert zero old-version documents remain before declaring the migration done. A version field turns an invisible drift problem into a countable, finishable one.

> **Common traps.** Embedding an unbounded array (like \`comments[]\` or \`auditEvents[]\`) directly inside a parent document — as it grows, every write rewrites megabytes and eventually crashes at the 16 MB limit.

**Quick self-check.** When should you embed related data inside a MongoDB document versus storing references in a separate collection?`,
      },
    ],
    worked: [
      {
        title: "Worked: model a blog — embedded summaries, referenced comments.",
        body: `Posts are read with author display data on every feed hit, so each post embeds an author summary { id, name, avatarUrl } — knowing it may briefly go stale when an author renames, refreshed lazily on next author-side write. Tags form a bounded-ish array and get a multikey index for category filtering. Comments are unbounded and independently moderated, paged, and deleted, so full comments live in their own collection { postId, author summary, body, createdAt } with index { postId: 1, createdAt: -1 } serving the thread query directly.

To keep the feed join-free, the post document maintains commentCount plus recentComments, the latest three embedded as a subset; adding a comment increments the counter and pushes into the subset in the same breath, trimming to three with a slice operation. The feed query is then one indexed find with no lookups, while the comment page pays one indexed query against its own collection. Boundaries follow lifecycles: what lives and dies together is embedded; what lives its own life is referenced.`,
      },
      {
        title: "Worked: tenant-scoped native-driver repository and a conditional stock update.",
        body: `A task repository method receives trusted context from authentication middleware, never raw request JSON. It looks up the task with a filter combining _id converted to ObjectId and tenantId from the actor, so another tenant's id simply yields no document. Decrementing stock for a checkout uses the filter as the precondition: updateOne on the inventory document with condition available greater than or equal to the requested quantity, applying $inc of negative quantity to available and positive to reserved in one atomic document write.

The code checks modifiedCount; zero means the precondition failed and the sale is refused with a conflict response, with no read-check-write race window for a second buyer to slip through. A cursor example completes the pattern: iterating find results in batches streams a large export without loading the collection into memory, while the route streams transformed rows to the response. Filters carry authorisation scope, types are constructed deliberately, and the pool is shared — the native driver rewards exactly these habits.`,
      },
      {
        title: "Worked: monthly revenue report as one aggregation pipeline.",
        body: `Orders carry { status, totalCents, currency, createdAt }. The report wants paid revenue per month for one currency over a date range. The pipeline runs $match with status paid, currency equality, and a createdAt greater-than-or-equal bound first, so the compound index on { status: 1, currency: 1, createdAt: -1 } serves it and only paid rows enter the stream.

Next, $group keys by a computed month string built from createdAt, accumulating revenue with $sum of totalCents and order count with $sum of one. A $project then reshapes the group key into a clean month field and drops internals, early enough to keep later stages light. Finally $sort ascending on month presents the series.

Run nightly into a cached report collection if a dashboard calls it every minute; the API then reads a tiny precomputed document instead of re-aggregating a growing orders collection. Money stays in integer cents throughout, avoiding floating drift in totals.`,
      },
      {
        title: "Worked: TTL sessions and a covered query, verified with explain.",
        body: `Sessions need automatic death: store each session document with an expiresAt date field and create a TTL index { expiresAt: 1 } with expireAfterSeconds 0, so MongoDB deletes each document when its date passes, no cron required. Rolling sessions refresh expiresAt on activity, and logout deletes explicitly. Separately, a status page query fetching only { status, createdAt } for a tenant can be covered by an index containing tenantId, status, and createdAt when the projection excludes _id or the index includes it appropriately. explain with executionStats confirms the story: the winning plan shows an index scan with documentsExamined equal to keysExamined and zero fetched documents for covered execution, versus a fetch stage when a needed field is missing from the index.

If a sort stage persists despite the index, the field order does not match the query's equality-then-sort shape, and the fix is index design, not hope. The discipline is identical to SQL: hypothesise from the query, prove with the plan.`,
      },
      {
        title: "Worked: cross-document transfer with a session transaction.",
        body: `Invariant: moving funds between two account documents and appending a ledger entry must happen together or not at all, and no single document can hold both accounts without destroying independent access patterns. The code starts a session, calls withTransaction with a callback that reads both accounts inside the session, checks the source balance, applies $inc updates to each account, and inserts the ledger document — all tagged with the session so they commit or abort as one. The callback contains no external calls and is written to be safely re-run, because the driver may retry it automatically on transient errors; the repository wraps externally with a bounded retry loop on TransientTransactionError and WriteConflict, failing loudly after exhausting attempts.

Contrast with the single-document design from the stock example, where a conditional update was cheaper and simpler. The lesson is ordering: transactions are the last resort for true cross-document invariants, priced accordingly, not a substitute for drawing aggregate boundaries well.`,
      },
      {
        title: "Worked: migrate an address string to an address object, versioned.",
        body: `Old user documents hold address as one free-text string; the new shape is an object with street, city, zip, and country, plus schemaVersion 2. Step one: readers learn both shapes — a version-one string is parsed through a documented best-effort parser on read, and any write touching that user upgrades the document to version two immediately. Step two: new writers only produce version two.

Step three: a background job scans documents where schemaVersion is below two in batches of a thousand, parsing and rewriting each, logging counts and skipping poison rows into a review list rather than dying. Step four: a verification count asserts zero version-one documents remain before anyone celebrates. Step five: the parser for the old shape is deleted in a later release, after logs show no reader encountered it for a full soak period.

The $jsonSchema validator is tightened in step four so new string addresses can no longer enter. Every stage is observable through the version field, which is what makes the migration finishable instead of vibes-based.`,
      },
    ],
    exam: [
      {
        question: "Practice: When do comments belong in their own collection rather than embedded?",
        answer: `When counts are unbounded or independently managed — paging, moderation, deletion, and high-frequency writes all argue for a referenced collection with an index on post id and date. Embedding suits only tiny bounded sets such as three featured testimonials. The hybrid pattern embeds a latest-few subset plus a maintained counter for feed speed while full comments stay referenced.`,
      },
      {
        question: "Practice: What does a compound index on { status: 1, createdAt: -1 } serve?",
        answer: `Status-only equality queries and status equality combined with createdAt range or sort, following the leftmost-prefix rule. It does not serve createdAt-only queries, and ordering inside the filter matters: equality fields first, then sort or range field. Confirm with explain executionStats that keys examined stays close to documents returned.`,
      },
      {
        question: "Practice: Why must the aggregation pipeline start with $match?",
        answer: `Early matching uses indexes and shrinks the stream before grouping, sorting, or lookup stages process it; every stage downstream then works on survivors instead of the whole collection. Filtering late or projecting late sends full documents through expensive stages. Only the initial match and suitably shaped sorts benefit from indexes, so position is the main performance lever.`,
      },
      {
        question: "Practice: A string id matches nothing though the printed value looks right. Why?",
        answer: `MongoDB compares BSON types as well as values: a stored ObjectId never equals a query string with the same text. Convert identifiers with the driver ObjectId constructor at the repository boundary, store dates as Date values, and keep money as integer minor units or Decimal128, because type mismatches fail silently as empty results.`,
      },
      {
        question: "Practice: What is the safest production path for renaming a document field?",
        answer: `Add the new field beside the old, dual-write both during transition, backfill old documents in batches, verify with version counts and samples, then stop writing the old field and drop it in a later release. Readers accept both shapes meanwhile, ideally behind a schemaVersion field, and validators prevent new old-shaped writes once the cutover gate passes.`,
      },
      {
        question: "Practice: When is a multi-document transaction justified over a conditional update?",
        answer: `Only when a genuine invariant spans documents that cannot share one document without harming access patterns — such as balances in two accounts plus a ledger entry. Prefer one atomic conditional update when the invariant fits a single document. Transactions cost retries and snapshot resources, require a re-runnable callback, and still cannot include external side effects.`,
      },
    ],
    cheat: [
      "Model around reads: what travels together, in one opening, is embedded.",
      "Embed bounded, co-read, co-written data; reference unbounded or shared data.",
      "Hybrid: embed latest-few subset plus counter; source collection holds truth.",
      "Single-document atomicity is free; design boundaries to use it first.",
      "updateMany is atomic per document, never across all matches.",
      "One pooled client per process; cursors stream, they do not load all.",
      "Filters encode tenant scope from trusted context, never request JSON.",
      "ObjectId is not its printed string; dates and money need correct types.",
      "Compound index prefix rule; equality first, sort next, _id tie-breaker.",
      "Covered queries, partial indexes, and TTL expiry are the shaped tools.",
      "Pipelines: match first, project early, group, lookup sparingly.",
      "schemaVersion plus dual parsers plus batched backfill evolves shapes safely.",
      "Validators reject bad shapes from every writer, including scripts.",
    ],
    recap: `Document databases reward locality modelling: embed what is read together, bounded, and co-written; reference what is shared, unbounded, or independently alive; and use the subset hybrid where feeds need speed without joins. The aggregate boundary is the consistency boundary because single-document writes are atomic for free, while multi-document transactions are a priced last resort for true cross-document invariants. Native-driver discipline — one pooled client, tenant-scoped filters from trusted context, correct BSON types, cursors over materialisation — keeps queries safe and streamable.

Indexes follow the prefix rule with covered, partial, and TTL variants proven by explain; pipelines filter first and project early. Versioned documents, validators, and batched upgrade-on-read migrations let shapes evolve without outages.`,
    code: {
      title: "Subset pattern: counter plus latest comments, atomically",
      language: "javascript",
      code: `await db.collection('posts').updateOne({ _id: postId }, { $inc: { commentCount: 1 } });
await db.collection('posts').updateOne({ _id: postId }, { $push: { recentComments: { $each: [comment], $slice: -3 } } });`,
      explanation: `The counter stays exact and only the latest three comments remain embedded, so the feed needs no join while full comments live in their own indexed collection.`,
    },
    diagram: {
      title: "Embed versus reference by lifecycle",
      caption: "Co-read and bounded embeds; independent lifecycles reference.",
      mermaid: `flowchart LR
 P[Post document] --> E[Embedded author summary]
 P --> C[commentCount and latest 3]
 P --> R[Referenced comments collection]`,
    },
  },
  "web-dev-data-and-persistence-orms-and-query-builders": {
    intro: `Think of a power drill: it drives the common screw in seconds, and it can also strip the head clean off if you lean on it without looking. An ORM is that drill for databases. ORMs and query builders are the bridge between your type system and the database — they generate SQL or NoSQL calls from typed code, manage migrations, and handle relations — and their failure mode is always the same: hiding the query you actually ran.

Prisma, Drizzle, TypeORM, and Mongoose differ in how much SQL they show you, but none of them repeal database physics. The database still executes everything; the ORM is a power tool for the common cases, not a force field against thinking, so this topic teaches you to use the tool deliberately and to look at the screwdriver marks it leaves behind.`,
    prereq: `Recall 'SQL and PostgreSQL' and 'MongoDB and Document Data': generated code still executes as real queries against tables or collections, with plans, types, and costs underneath. The single idea to carry forward is that an ORM translates typed intent into database operations you can inspect. If generated SQL, document types, or migration vocabulary feels unfamiliar, revisit 'SQL and PostgreSQL' for relational ground and 'MongoDB and Document Data' for document ground before trusting translator behaviour in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| SQL fluency | Read the actual SQL your ORM generates | Enable query logging in dev |
| Migrations | Always commit versioned SQL migration files | Never run \`db push\` blindly in prod |
| N+1 awareness | Watch query counts per HTTP endpoint | Fail dev tests on excessive queries |`,
    foundations: `An ORM, short for object-relational mapper, maps typed application objects to tables and rows; the document world calls the cousin an ODM, object-document mapper, for MongoDB. Prisma defines models in a schema language and generates a typed client plus a migration system. Drizzle defines tables in TypeScript that reads almost like SQL and generates SQL migration files.

TypeORM uses decorator-annotated entity classes and is common in NestJS codebases. Mongoose adds schemas, casting, validation, middleware (hooks that run around operations), virtuals (computed properties not stored as fields), and population (fetching referenced documents) on top of the MongoDB driver. Query builders such as Kysely compose SQL programmatically with types but without entity magic.

Relations drive join generation: one-to-many through a foreign key, many-to-many through a junction table. Loading strategies decide when SQL fires — eager loading fetches relations with the parent query, lazy loading fetches on first access, and the famous N+1 pattern is one query for parents plus one extra query per parent row.`,
    concepts: [
      {
        title: "Your ORM is a translator, not a replacement for the database.",
        body: `A translator analogy helps: the ORM renders your typed intent — "give me these orders with their customer names" — into the database's language, SQL or Mongo commands, and renders rows back into objects. Translation is lossy around the edges: the generated query may select columns you did not need, join in an awkward order, or fire per row inside a loop where your code innocently touched a lazy relation. Three habits keep translation honest.

First, turn on query logging in development and read what actually ran; anything executing inside a loop is a suspect. Second, count queries per request in tests for critical endpoints and alert on growth, because a code change that adds a relation touch can silently multiply database round trips. Third, keep the generated SQL visible in reviews for new query shapes, the way you would read a compiled diff.

Developers who treat ORM code as the real code get surprised in production; developers who treat it as a draft translation of SQL they could almost write stay fast. The drill is wonderful — just look at the screw.`,
      },
      {
        title: "Prisma, Drizzle, TypeORM, and Mongoose: choose by how much SQL you want visible.",
        body: `Prisma is schema-first with a generated, fully typed client and excellent migrations; its include-based relation loading is ergonomic, and raw escapes exist through typed raw queries for the cases it cannot express. Drizzle is SQL-in-TypeScript: you write near-real SQL with full type inference, tiny runtime footprint, and SQL migration files you can read line by line, which suits edge and serverless runtimes and control-oriented teams. TypeORM brings decorator entities and an active-record flavour, mature but heavier, with the weakest type ergonomics in complicated edges; it remains pragmatic where a whole organisation already standardised on NestJS patterns.

Mongoose, the document-world ODM, layers schemas with defaults and validators, casting of supplied values into schema types, document and query middleware hooks, virtual properties computed on access, population of references, and hydrated documents that track changes and offer save semantics — while lean queries return plain objects without that behaviour for read-heavy paths. Greenfield TypeScript teams usually land on Prisma or Drizzle for SQL, Mongoose where MongoDB modelling already fits; the honest comparison is about visibility, migration workflow, and runtime weight, not tribal loyalty.

\`\`\`widget
{"kind":"sqlexplain","preset":"nplus1"}
\`\`\`

**Try it.** See how calling \`db.findUnique\` inside a loop explodes into 1 + N queries and how eager joins or \`WHERE id IN (...)\` collapse it.`,
      },
      {
        title: "Mongoose schemas, virtuals, and middleware: power with a coverage map.",
        body: `A Mongoose schema declares field types, required flags, defaults, string trims and length bounds, enums for allowed status values, timestamps, and index hints; casting converts rough input toward those types before validation runs. Virtuals add computed properties such as a display label derived from first and last name, present in application code without being stored — useful in responses, wasted if queried as though stored. Middleware hooks such as pre-save or pre-find can stamp updated timestamps, scope queries to a tenant, or hash secrets, but coverage is the catch: hooks run only on the operation families they target, update validators are not identical to save validators, raw driver calls bypass Mongoose entirely, and legacy documents written before a rule existed may violate today's schema happily.

The database unique index, not the schema validator, is what actually prevents concurrent duplicate signups. Keep three contracts separate: request validation describes what clients may submit, the persistence schema describes stored shape, and the response DTO describes what may leave the server. Mongoose then does its real job — ergonomics — without being mistaken for authorisation, constraint enforcement, or proof any particular write path was taken.`,
      },
      {
        title: "Migrations: append-only, reviewed, rehearsed, and expand-contract.",
        body: `A migration is a versioned, permanent change to schema, written as code and applied once per environment; applied migrations are never edited, only superseded by new ones. ORM generators propose SQL by diffing your model against the database, and the generated diff must be read by a human, because generators occasionally propose rebuilding a table (copy data, drop original) or dropping a column you still need — either can mean data loss or a long lock. The safe sequence follows expand-and-contract: deploy additive schema first (new nullable column or table), deploy dual-writing code, backfill in throttled batches, verify counts and samples, then contract in a later release by adding constraints and dropping the old shape.

Rehearse on a restored production snapshot and time every step; index builds and backfills reveal their true duration only there. Deploy order is migrations (expand only) before code, and each step needs a rollback story — usually revert the code and keep the additive schema, because data already written in the new shape cannot be un-written by wishful thinking.`,
      },
      {
        title: "N+1: the loop that multiplies round trips, and its two standard cures.",
        body: `N+1 means one query to fetch N parent rows, then one additional query per parent because code touched a lazy-loaded relation inside a loop, a template, or a serialiser. With two hundred orders it is four hundred round trips where two would do, and latency pretty much follows count times network time. Cure one is eager loading in a single query: include-style options or explicit joins fetch parents and needed relations together, ideally selecting only the fields the screen uses and asking for child counts instead of whole child collections when only totals are displayed.

Cure two is batching at the application layer, classically DataLoader, which collects keys requested within one tick of the event loop and resolves them with one query — the natural fit for GraphQL-style nested resolution where the shape is not known upfront. Watch the inverse trap: fixing N+1 by including an enormous relation graph moves bytes instead of trips and can be slower. Measure with query counts per request, both cures verified by the count dropping, not by vibes.`,
      },
      {
        title: "Types, generated clients, and drift alarms.",
        body: `The genuine productivity gift of modern ORMs is end-to-end types: Prisma generates a client whose create inputs, include results, and relation shapes are checked by the compiler, and Drizzle infers row and insert types directly from your table definitions, so a renamed column breaks the build instead of breaking production. That gift decays without hygiene. Regenerate the client after every schema change and commit the generated output where the workflow requires it; add a CI check that regenerates and fails on any diff, because schema drift — code models saying one thing, database another — then becomes a red build instead of a midnight incident.

DTO mapping deserves the same discipline on the way out: ORM entities contain internal fields such as password hashes and tenant bookkeeping, and serialising entities straight to HTTP leaks them, so handlers should map to response shapes explicitly. Types prove shape consistency between your code and your model; they never prove the query is fast, the transaction is short, or the caller was authorised. Compiler green is necessary, not sufficient.`,
      },
      {
        title: "Transactions through ORMs: interactive units, optimistic versions, pessimistic locks.",
        body: `Most ORMs expose two transaction styles. A batch form runs a list of independent operations atomically. An interactive form hands your callback a transaction-scoped client, letting you branch on reads, lock rows, and write conditionally inside one unit — needed for check-then-act business rules.

Keep interactive transactions short, pass the transaction client to every call inside (forgetting once quietly escapes the unit), and retry the whole callback with backoff on serialization or deadlock error codes, never retrying single statements. Optimistic concurrency adds a version column: update where id and version match the value you read, increment the version, and treat zero affected rows as a conflict to surface as 409 Conflict or to retry after reload — ideal for edit forms where locks would span human think-time. Pessimistic locking selects rows FOR UPDATE inside a short transaction for genuinely contended money and stock paths.

Isolation can often be set per transaction when an invariant demands stronger semantics. The ORM does not choose these policies for you; it merely provides the levers, and pulling none of them is also a choice with consequences.`,
      },
      {
        title: "The raw-SQL escape hatch, kept behind a repository door.",
        body: `Every ORM eventually meets a query it expresses badly: window functions for running totals, recursive CTEs (common table expressions that refer to themselves for hierarchies), full-text ranking, bulk upserts with exotic conflict handling, or analytics shapes a query planner handles better than generated joins. Dropping to raw SQL there is correct engineering, provided the raw text lives in exactly one repository function with typed results, bound parameters (never string concatenation of user input, which reopens SQL injection), and a test against a seeded database. Scattered raw queries in handlers rot invisibly; a named repository method called like any service stays reviewable, benchmarkable, and replaceable when the ORM grows the missing feature.

The same rule applies in the document world: write the aggregation pipeline by hand where Mongoose population would fire hidden per-document queries. Knowing when the abstraction leaks is not failure; pretending it never does is. Budget roughly ninety percent of code through the ORM and ten percent through deliberate, tested raw paths, and your team keeps both velocity and honesty.

> **Common traps.** Treating an ORM as a black box that hides SQL. A single innocent \`.map(async item => await prisma.user.findUnique(...))\` quietly fires 200 queries on one page load.

**Quick self-check.** How do you spot an N+1 query bug in development before it ever reaches production?`,
      },
    ],
    worked: [
      {
        title: "Worked: kill the N+1 in an orders list endpoint.",
        body: `Before: the handler fetches twenty-five orders, then maps over them calling a per-order fetch with customer and items included — one query for the list plus two per order, fifty-one round trips, seconds at real latencies. Fix in one query: fetchMany orders filtered by tenantId, ordered newest first and limited to twenty-five, with include of items selected fields and customer selecting only id and name, plus a count of items rather than full child rows when the screen shows only a count badge. Result: one to two round trips, an index on (tenant_id, created_at) backing the filter and sort, and a request-level query counter in tests asserting the count stayed at two after a later refactor added a notification field. The deeper lesson repeats: the loop touching relations was the bug, and selecting only needed fields prevented the cure from becoming a different disease — hauling complete relation graphs for a list view.`,
      },
      {
        title: "Worked: review a generated split-name migration before it runs.",
        body: `Goal: split full_name into first_name and last_name using Prisma-style workflow. The schema gains two nullable fields and the generator proposes SQL. Reading the diff is the actual work: confirm it contains only ADD COLUMN statements, flag and remove any DROP or table-rebuild the generator smuggled in, and verify no index or foreign key vanished.

The cleaned expand migration ships first. Code then dual-writes all three columns and reads new-with-fallback-old, so old and new instances coexist during rollout. A backfill job updates batches keyed by id ranges with a guard on first_name being null, committing and pausing between batches; at ten million rows this is measured in tens of minutes with negligible lock time, and a progress cursor makes it resumable.

Verification compares reconstructed names against originals on samples plus a full mismatch count query. Last, a separate contract release sets NOT NULL and drops full_name. Every generated line was reviewed; the tool proposed, the engineer disposed.`,
      },
      {
        title: "Worked: DataLoader batching when includes cannot know the shape.",
        body: `A GraphQL-ish endpoint resolves a feed of posts, each revealing an author, and each author revealing their organisation — a tree whose fan-out varies per request, where one include query cannot be written ahead of time. Without batching, resolution becomes one author query per post and one organisation query per author: the N+1 pattern wearing a graph costume. A DataLoader per request collects author ids requested during the same tick, deduplicates them, issues one where-id-in query, and distributes results back — likewise for organisations.

Twenty posts by four distinct authors collapse to roughly three queries total, and the count is asserted in an integration test. Long-lived DataLoader instances are a known foot-gun because cached values go stale across requests, so loaders are created per request as part of the request context. The principle generalises beyond GraphQL: whenever many small lookups are discovered incrementally, batch them at the tick boundary instead of paying a round trip each.`,
      },
      {
        title: "Worked: window-function report isolated as raw SQL repository code.",
        body: `Finance wants a running total per customer: each invoice row plus the cumulative sum of that customer's invoices up to that row. The SQL is one window function — sum(total) OVER (PARTITION BY customer_id ORDER BY created_at) — which mainstream ORMs express poorly or not at all. It lives in an InvoiceReports repository function accepting customerId and a date bound as parameters, executing a typed raw query with bound placeholders, returning rows mapped to a small report type.

A seeded-database test inserts invoices across customers and dates and asserts cumulative figures, including tie behaviour on equal timestamps (add invoice id to the window order for determinism). The HTTP handler calls the repository like any other service and knows nothing of SQL. When the ORM later gains window support, exactly one function changes.

The escape hatch worked because it was narrow, typed, parameterised, and tested — four properties scattered raw strings never have.`,
      },
      {
        title: "Worked: optimistic versioning on a ticket edit endpoint.",
        body: `Support agents edit tickets while colleagues edit the same record. The endpoint accepts the title plus the version the client read. Inside one transaction it updates the ticket setting the new title and version incremented by one, where id and the supplied version both match.

If exactly one row changed, success returns the new version. If zero changed, someone else saved first: the handler reloads the current row and answers 409 Conflict with the current version and last editor, letting the UI offer view-theirs, keep-mine (explicit overwrite as a fresh edit), or merge. No locks were held across human think-time, no clobber happened silently, and an audit record was appended in the same transaction on success.

Contrast a money path in the same codebase: there, a short transaction selects the account FOR UPDATE, checks funds, and writes — pessimistic locking where contention is genuinely high and the critical section is milliseconds. Matching concurrency strategy to contention and think-time is the senior skill the ORM merely enables.`,
      },
      {
        title: "Worked: Mongoose lean reads, a virtual label, and honest middleware limits.",
        body: `A task list endpoint uses Mongoose queries with lean enabled, returning plain objects for serialisation — no hydrated documents, no change tracking overhead, ideal for a read-only path that maps straight to DTOs. In the detail endpoint, hydration is wanted because status transitions go through document methods; the schema defines a virtual displayLabel combining a priority prefix derived from a stored field, exposed in responses without storing redundant text or pretending it is queryable. A pre-save hook stamps internal audit fields, and a query hook scopes find operations to the authenticated tenant.

The team also designs around the limits: updates via updateOne do not run document save hooks, so a status-transition rule is enforced in the service layer and by a database-level conditional update, and uniqueness of task keys per project rests on a compound unique index, not on a validator that two concurrent saves could both pass. The schema earns its keep; the boundaries around it are explicit. That is mature ODM use.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why is N+1 easy to create with ORMs, and what are the two standard fixes?",
        answer: `Lazy relation access hides SQL per row: touching post.author inside a loop over posts fires one query per post while the code reads as a simple property access. Fixes are eager includes or joins for known shapes, selecting only needed fields, and DataLoader batching for incrementally discovered graph shapes; both collapse per-row trips into one or two round trips, verified by per-request query counts.`,
      },
      {
        question: "Practice: What must happen before trusting an ORM-generated migration?",
        answer: `A human reads the generated SQL. Diffs can rebuild tables, drop columns, or lose indexes and foreign keys, risking data loss or long locks. Confirm the change is the intended additive or contract step, rehearse on a restored snapshot, time it, and keep expand-contract mechanics manual for anything destructive rather than letting the generator improvise.`,
      },
      {
        question: "Practice: When is raw SQL the right call, and where should it live?",
        answer: `For query shapes the ORM expresses badly — window functions, recursive hierarchies, full-text ranking, complex upserts, heavy analytics. It lives behind one repository function with typed results, bound parameters, and a seeded-database test. Scattered raw strings in handlers lose reviewability and invite injection; a single named door keeps the escape hatch supervised.`,
      },
      {
        question: "Practice: Interactive transaction versus batch transaction — when each?",
        answer: `Batch form atomically runs independent operations you already know. Interactive form passes a transaction client into your own logic, required for check-then-act rules, conditional writes, and locking reads. Both roll back on error; interactive callbacks must be retryable as a whole, short, and free of network calls, with every inner call using the transaction client.`,
      },
      {
        question: "Practice: Why should Mongoose validation not be your only uniqueness or authorisation defence?",
        answer: `Validators run only on paths Mongoose validates: raw driver writes bypass them, update validators differ from save validators, and two concurrent saves can both pass a uniqueness check before either persists. Authorisation needs trusted context checked in services and query filters. Database unique indexes and tenant-scoped filters supply the guarantees validators merely suggest.`,
      },
      {
        question: "Practice: How do you stop schema drift between code models and the real database?",
        answer: `Regenerate the client after every schema change, commit generated artefacts where the workflow requires them, and make CI regenerate and fail on any diff. Apply migrations only through the versioned pipeline against a rehearsed snapshot. Drift then fails a build deterministically instead of surfacing as a runtime missing-column error under load.`,
      },
    ],
    cheat: [
      "ORM translates intent to SQL; always inspect what actually ran.",
      "Prisma: generated client plus migrations. Drizzle: SQL-in-TypeScript, edge-friendly.",
      "TypeORM: decorator entities, NestJS brownfields. Mongoose: document ODM layers.",
      "Mongoose: schema casting/validation, virtuals, middleware hooks — coverage varies.",
      "Validators suggest; unique indexes and tenant filters guarantee.",
      "Migrations append-only: read generated SQL, rehearse on snapshot, expand-contract.",
      "N+1 cures: include/join for known shapes, DataLoader for graph fan-out.",
      "Select only needed fields; counts instead of children; assert query counts.",
      "Types prove shape consistency, never speed, safety, or authorisation.",
      "Interactive tx: pass tx client everywhere, short, retry whole callback.",
      "Version columns for forms; FOR UPDATE for short hot money paths.",
      "Raw SQL behind repository doors: typed, parameterised, seeded tests.",
      "Map entities to DTOs; never serialise stored internals to clients.",
    ],
    recap: `ORMs multiply velocity on routine CRUD and migrations while hiding the SQL that decides performance, so senior use means reading the translation: log queries, count them per request, and kill N+1 with includes, deliberate field selection, or DataLoader batching. Migrations stay append-only, human-reviewed, rehearsed on snapshots, and expand-contract in production. Generated types and CI drift checks keep code models honest, while DTO mapping keeps internals out of responses.

Interactive transactions, optimistic versions, and pessimistic locks are chosen per contention pattern, and raw SQL earns its place behind typed, tested repository doors. Mongoose adds schemas, virtuals, and middleware whose coverage must be mapped rather than assumed. The drill is excellent — the hand on it still has to know where the screws are.`,
    code: {
      title: "One include query instead of N+1",
      language: "typescript",
      code: `const posts = await prisma.post.findMany({
  where: { tenantId },
  include: {
    author: { select: { id: true, name: true } },
    _count: { select: { comments: true } }
  },
  orderBy: { createdAt: 'desc' },
  take: 25
});`,
      explanation: `A single round trip selects only needed author fields and a comment count instead of child rows, making the per-parent query pattern structurally impossible in this shape.`,
    },
    diagram: {
      title: "N+1 versus one eager query",
      caption: "Per-row trips collapse into one joined fetch.",
      mermaid: `flowchart LR
 A[Query posts] --> B[One author query per post]
 A2[Query with include] --> J[One joined query]
 J --> R[Selected fields only]`,
    },
  },
  "web-dev-data-and-persistence-redis-and-caching": {
    intro: `Picture five branch offices of the same company, each with its own desk and sticky notes. A note left in one office is invisible in the others, so the team keeps one shared corkboard in the middle: schedules, counters, and whose turn it is go on the board where everyone can read and update them atomically. Redis is the default in-memory data structure server of the internet — sessions, caches, rate limits, leaderboards, pub/sub, queues — and it rewards precise understanding of its data structures and its failure semantics.

When several application instances must coordinate, that shared board must be fast, explicit about ownership, and honest about what happens when a note falls off. The database remains the archive of record; Redis is structured speed in the middle.`,
    prereq: `Recall 'Caching Strategies for APIs' and 'SQL and PostgreSQL': HTTP caching serves derived copies, while the database remains the source of truth that rebuilds them. The single idea to carry forward is separation between rebuildable coordination state in Redis and durable truth elsewhere. If cache freshness, TTL vocabulary, or session storage feels unfamiliar, revisit 'Caching Strategies for APIs' for caching ground and 'SQL and PostgreSQL' for source-of-truth ground before placing locks, sessions, and limiters in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| In-memory speed | Sub-millisecond reads; RAM is finite and precious | Always set \`maxmemory-policy\` |
| Data structures | Strings, Hashes, Lists, Sets, Sorted Sets, Streams | Use ZSET for leaderboards & sliding windows |
| Persistence | RDB snapshots vs AOF log | Treat cache Redis as ephemeral |`,
    foundations: `Redis is a server that stores typed data structures keyed by strings and operates on them through commands executed on a single thread, which makes each individual command atomic — it runs uninterrupted between other commands. A key naming convention such as tenant:42:task:summary encodes scope; tenant here means one customer organisation in a multi-tenant system. Strings hold single values and counters with INCR and DECR operations plus a TTL, a time-to-live after which the key expires.

Hashes are field maps for one logical record. Lists are ordered sequences usable as simple queues. Sets hold unique members for membership tests. Sorted sets pair each member with a numeric score for rankings and time-windowed counting. Streams are append-only logs with consumer groups, where a consumer group tracks how far a cooperating set of workers has processed entries.

Pub/Sub broadcasts transient messages to whoever is currently subscribed. Bitmaps pack flags densely; HyperLogLog estimates distinct counts. Persistence options snapshot memory to disk (RDB) or append a log of writes (AOF, append-only file). Eviction policies decide what is dropped when memory fills, and Cluster deployments shard keys across nodes by hash slot.`,
    concepts: [
      {
        title: "Start with the shared corkboard: why instances need Redis at all.",
        body: `Each application instance is a separate process with private memory: a login session stored in instance A's variables is invisible when the load balancer routes the next request to instance Q, a per-instance request counter is bypassed by spreading calls across machines, and every instance recomputing the same expensive dashboard summary wastes the database five ways. Redis gives all instances one shared, network-accessible place to keep selected coordination state. The corkboard analogy also assigns ownership honestly.

Derived, rebuildable facts such as cached summaries belong on the board loosely. Facts needed to authenticate belong firmly, because losing them logs everyone out, which is annoying but survivable. Unfinished business work may belong on the board only with a durability design, because losing it loses real work.

A cache, a session store, a rate limiter, and a stream are therefore four different products sharing one board, each needing its own key design, expiry, eviction tolerance, and failure policy. Teams that configure one policy for all four discover the distinctions during incidents; teams that design per role beforehand rarely meet them that way.`,
      },
      {
        title: "Choose the data structure by the operation, not by habit.",
        body: `Redis speed comes from doing work server-side on a structure shaped for the question. Count exactly and cheaply with a string counter and INCR, seconds of work for the client. Store a compact record with a hash and read one field with HGET without fetching sibling fields.

Keep a capped recent-activity feed in a list, pushing at one end and trimming the tail. Test membership and compute intersections with sets, perfect for tags and "users who did both actions". Order anything by score — leaderboard points, delayed-job timestamps, sliding-window event times — with sorted sets, where the score doubles as the ordering key.

Append durable events with streams and let consumer groups share the work. Estimate huge distinct counts with HyperLogLog when approximate is acceptable and exact counters would eat memory. The anti-pattern is downloading a whole structure, mutating it in JavaScript, and uploading it back: between read and write, another instance interleaved, and on large values the round trip itself becomes the bottleneck.

Name the operation first; the structure usually names itself.

\`\`\`widget
{"kind":"txisolation","preset":"stampede"}
\`\`\`

**Try it.** Toggle Singleflight Lock + TTL Jitter ON vs OFF to watch 500 concurrent requests collapse from 500 DB hits down to 1.`,
      },
      {
        title: "Cache-aside with TTL discipline, jitter, and stampede control.",
        body: `Cache-aside is the standard read pattern: check Redis, return on hit; on miss, load from the database, store with an expiry, and return. Writes update the database first, then delete the cache key, so the next read repopulates from fresh truth; deleting rather than updating avoids races where a stale writer overwrites a fresh value. Every cache key gets a TTL, time-to-live, sized to staleness tolerance — seconds for volatile summaries, minutes for stable reference data — because keys without expiry accumulate until memory pressure evicts unpredictably.

Jitter spreads expiries: add a small random range to each TTL so thousands of keys written together do not expire together and stampede the database in one thundering herd. Stampede protection handles the coordinated miss anyway: a single-flight mechanism lets one request recompute while others wait briefly or serve slightly stale data. Key names carry tenant and resource scope, and values are serialised DTOs, not internal entities.

When Redis is unreachable, cache-aside degrades to plain database reads with rate limiting on the way out.`,
      },
      {
        title: "Rate limiting: fixed windows, sliding windows, and token buckets.",
        body: `A rate limiter decides how many actions a dimension — an IP address, a user, an API key, a tenant — may perform per period, answering with allow or deny plus a retry-after hint. The simplest design is a fixed window: INCR a counter key, set expiry on first creation, deny beyond the limit; it is cheap and atomic, but allows a double burst across the window boundary, up to twice the limit in adjacent seconds. A sliding window over a sorted set records event timestamps as scores, prunes entries older than the window, counts survivors, and appends the new event only when under the limit — exact rolling semantics at the price of one entry per event.

A token bucket refills tokens continuously and spends them per request, smoothing bursts by design; implementing refill-and-spend atomically needs a Lua script, which is a small program Redis runs uninterrupted on the server, eliminating the race between reading the bucket and writing it back. Keys expire always, limits live in configuration, and failure policy is per route: login and password reset fail closed when Redis is down, public read endpoints usually fail open with logging.`,
      },
      {
        title: "Pub/Sub for live fan-out, Streams for work that must not be lost.",
        body: `Publish/subscribe is a broadcast: PUBLISH sends a message to a channel, every currently connected subscriber receives a copy, and nobody stores anything. Disconnected clients miss messages permanently, which is exactly right for live dashboards, presence updates, and typing indicators, and exactly wrong for jobs and notifications that must survive a restart. Streams fix durability: XADD appends a numbered entry to a log; consumer groups track read offsets per group and delivery state per entry; XREADGROUP fetches batches; XACK acknowledges after successful processing; XAUTOCLAIM reassigns entries left pending by a crashed worker after a timeout.

Trimming with MAXLEN caps growth for telemetry-style streams. The production hybrid pattern for notifications uses both: pub/sub for instant fan-out to connected sockets, and a stream per user or tenant as the replay log, so a reconnecting client requests everything after its last seen entry id and catches up rather than silently missing events. Choose by asking one question: may a disconnected consumer permanently miss this?

If no, it is a stream or a queue, never pub/sub.`,
      },
      {
        title: "Distributed locks: token, TTL, compare-and-delete, and fencing elsewhere.",
        body: `A distributed lock grants one holder exclusive rights to run a section of work across instances. The correct acquisition is SET with NX (only set if absent) and PX (expiry in milliseconds) and a unique random token value: SET lock:job token NX PX 30000. Expiry is not optional, because a holder that crashes cannot release anything, and the TTL is what eventually frees the work.

Release must be conditional: a tiny Lua script reads the key, deletes it only if the token still matches the caller's token, and returns success — naively getting then deleting in two commands lets you delete a lock someone else re-acquired after your own expired mid-work. Even done right, locks are an efficiency and coordination tool, not a correctness foundation: expiry can always strike at the wrong moment, and eviction under memory pressure can drop lock keys entirely. Correctness belongs in the resource itself — database constraints, conditional updates, idempotency keys, and fencing tokens, which are monotonically increasing numbers the resource checks to reject stale lock holders.

The lock reduces duplicate work; the data layer guarantees safety.`,
      },
      {
        title: "Sessions and coordination state share the board but not the failure contract.",
        body: `Session storage is the classic shared-state win: SET the serialised session under a session key with a rolling TTL refreshed on activity, load it on any instance, delete on logout. It survives deploys and scales horizontally with no sticky load-balancer sessions. But compare failure costs across board roles.

A lost cache entry costs one database read. A lost session costs a forced re-login — visible, annoying, recoverable. A lost rate-limit counter briefly reopens abuse, which is why sensitive endpoints fail closed and retry the Redis connection rather than shrugging.

A lost stream entry may cost business work, so streams holding real jobs need persistence and replication settings, or a durable broker elsewhere. Design each role's contract explicitly: what may be lost, what must survive a Redis restart, what the application does when Redis is unreachable, and how operators tell the difference in dashboards. One Redis server can host all roles; one undifferentiated policy for all roles is how a cache flush becomes a company-wide logout with a security-review garnish.`,
      },
      {
        title: "Memory, eviction, persistence, and Cluster slots: the operational fine print.",
        body: `Redis holds active data in RAM, which is fast and finite, so operations need a budget: set maxmemory and choose an eviction policy with eyes open. allkeys-lru evicts least-recently-used keys of any kind when full — acceptable, even desirable, for pure caches, catastrophic for locks, sessions, and limiters that silently vanish. volatile-ttl and volatile-lru evict only keys carrying TTLs, safer when correctness keys have no expiry; noeviction refuses writes instead of dropping data, right for durable streams but capable of turning memory pressure into application errors. Persistence trades recovery against speed: RDB snapshots are compact and fast to load but lose writes since the last snapshot; AOF with everysec fsync bounds loss to about a second at moderate cost. Replication plus Sentinel or managed failover promotes a replica when the primary dies, accepting a small divergence window.

In Cluster mode keys hash into slots across nodes; multi-key commands and Lua scripts must touch keys in one slot, which hash tags force by hashing only the part inside braces, such as a per-user tag. Size memory so steady-state pressure stays low, alert on evictions and hit rate, and never expose an unauthenticated Redis port to a network you do not control.

> **Common traps.** Running \`KEYS *\` in production Redis — because Redis is single-threaded for commands, \`KEYS *\` blocks every other request on the server for seconds. Always use \`SCAN\` in small batches.

**Quick self-check.** Why is \`KEYS *\` forbidden in production Redis, and what command replaces it safely?`,
      },
    ],
    worked: [
      {
        title: "Worked: cache-aside project summary with jitter and single-flight.",
        body: `The dashboard summary for one tenant project costs two database aggregations. Read path: build the key with tenant and project scope, GET it; on hit, return the serialised summary. On miss, single-flight enters: the first caller takes a short recompute lock key with a brief TTL, recomputes from the database, and SETs the value with a base TTL of 300 seconds plus random jitter up to 60 seconds; concurrent callers either wait a bounded moment for the fill or, on latency-critical routes, serve the previous value if one was kept with a stale grace period.

Update path: the service writes the database, then DELs the summary key; the next read repopulates within milliseconds. Key metrics wired from day one: hit ratio, fill latency, lock contention count, and database queries avoided per minute. If Redis dies, the same code path falls through to direct database reads behind an application-level concurrency cap.

The pattern is boring by design — boring cache behaviour is the kind that survives Black Friday.`,
      },
      {
        title: "Worked: sliding-window limiter over a sorted set, in server-side steps.",
        body: `Limit: one hundred requests per minute per API key, exact rolling window. A Lua script performs the whole decision atomically: remove entries older than now minus sixty seconds with ZREMRANGEBYSCORE; count surviving members with ZCARD; if the count is at or over the limit, return denied with the remaining time until the oldest entry ages out; otherwise add a member scored at now with a unique suffix and refresh the key expiry to the window length, then return allowed with remaining quota. Because the script runs uninterrupted, two instances cannot both observe ninety-nine and both pass — the race that ruins client-side check-then-add.

The handler maps denied answers to a 429 response with a Retry-After header derived from the oldest in-window entry. Memory stays bounded because pruning and expiry run on every call and keys die after a quiet minute. Fixed-window INCR remains fine for coarse global throttles; the sorted-set design is reserved for per-key fairness where boundary bursts matter.`,
      },
      {
        title: "Worked: payout lock layered under database idempotency.",
        body: `A worker must run a provider payout exactly once per payment intent, yet many workers may attempt it. Layer one, coordination: acquire SET payout:intentId with a unique token, NX and PX sixty seconds; losers exit quietly. Layer two, correctness: before calling the provider, a conditional database update transitions the payment row from pending to processing where its status is still pending; whoever loses that transition stops, and the provider call carries an idempotency key derived from the intent, so a retry after a crash mid-call returns the original provider result instead of double-paying.

Release happens in a finally block through the compare-and-delete script, guarded so an expired-and-reacquired lock is never deleted by its former holder. If the worker dies after the provider call but before recording the result, the next attempt reuses the idempotency key and reconciles. The lock prevented a thundering herd of duplicate attempts; the conditional transition and provider key are what prevented duplicate money.`,
      },
      {
        title: "Worked: notifications hybrid — pub/sub now, stream for the gap.",
        body: `Every API instance subscribes once per tenant-notification channel at startup. Publishing a notification sends one pub/sub message; each instance routes it to sockets for users connected to that instance, giving instant delivery to the online audience. Durability comes from a parallel write: the publisher also XADDs the event to a per-user stream.

On reconnect, the client presents its last processed entry id; the server XREADs the stream from that id and replays anything missed, then resumes live pub/sub delivery with no gap and no duplicates beyond at-least-once handling on the client. Consumer-group semantics appear on the worker side instead: a notification-hygiene worker in a named group reads batches, sends email digests for offline users, acks entries, and XAUTOCLAIMs entries stuck pending from a crashed peer. Subscriptions are torn down on disconnect.

The hybrid is not complexity for its own sake; each mechanism covers the other's exact failure mode.`,
      },
      {
        title: "Worked: rolling sessions across instances, with a Redis-down policy table.",
        body: `Login creates a session id and stores the serialised principal under its key with a thirty-minute TTL. Each authenticated request loads the session from Redis on whichever instance the balancer chose and refreshes the TTL, so active users stay signed in while idle ones expire. Logout deletes the key; password change deletes by user-indexed key pattern, revoking everywhere at once.

The failure table is written down before launch: if Redis is unreachable, session loads fail closed with a temporary-unavailable response rather than trusting any cookie alone; cache reads degrade to database; login rate limiting fails closed because it guards credential attacks; non-sensitive read throttles fail open with alarming logs. Operators dashboard the failure modes separately — session miss rate, cache hit ratio, limiter fallback invocations — because one red line labelled Redis hides which contract broke. A weekend Redis restart then becomes a wave of re-logins with a known cause, not a mystery outage.`,
      },
      {
        title: "Worked: leaderboard and distinct counting with the right structures.",
        body: `A weekly contest needs a top-hundred board that updates on every score event and a rough count of distinct players. Sorted sets carry the board: ZADD with the member's score, ZREVRANGE for the current podium, ZINCRBY for score events — all server-side, no full-board transfers. Distinct players use a HyperLogLog: PFADD per event costs tiny fixed memory per key and PFCOUNT estimates cardinality within a small error band, exactly the trade wanted when the alternative stores one set member per player forever.

Both keys carry expiries tied to the contest week so memory returns itself. A per-player personal-best lookup reads ZREVRANK and ZSCORE in one round trip. The rejected design — one big sorted list resorted in application memory per event — collapses at contest scale for reasons the data structure choice prevents by construction.

Structure first, code second: the commands are trivial once the shape is right.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why is SET with NX alone insufficient for a distributed lock?",
        answer: `It grants exclusivity only while held and says nothing about crash recovery or ownership. Add a PX expiry so a dead holder's lock lapses, a unique token so only the holder can release, and an atomic compare-and-delete script on release. Even then expiry races remain, so correctness must be fenced by idempotency keys, conditional database transitions, or monotonic fencing tokens in the protected resource.`,
      },
      {
        question: "Practice: Streams or pub/sub for order confirmations that must reach a worker eventually?",
        answer: `Streams, because pub/sub drops messages for disconnected subscribers and keeps no history. Streams persist entries with consumer-group offsets, acknowledgement after processing, and claimable pending entries after worker crashes, giving at-least-once delivery with replay. Pub/sub remains correct for ephemeral live fan-out such as dashboards where a miss is harmless.`,
      },
      {
        question: "Practice: What does allkeys-lru do, and why can it silently break locks and sessions?",
        answer: `When memory reaches its configured maximum, Redis evicts least-recently-used keys regardless of role. Lock keys, session records, and limiter counters can vanish without any error, breaking mutual exclusion and quotas while logs look clean. Size memory to avoid pressure, isolate correctness keys under volatile policies or noeviction instances, and alert on eviction counts.`,
      },
      {
        question: "Practice: Why do multi-key commands need hash tags in Cluster mode?",
        answer: `Cluster shards keys into hash slots spread over nodes, and a command touching keys on different nodes cannot execute atomically on one place. Hash tags make Redis hash only the substring inside braces, forcing chosen keys into the same slot. Single-node deployments avoid the issue because one thread executes each command uninterrupted.`,
      },
      {
        question: "Practice: How does jitter prevent a cache stampede?",
        answer: `Keys filled together share one TTL and would expire together, sending a synchronized miss wave at the database. Adding a random offset per key spreads expiries across a window, so recomputation load smooths out. Single-flight locking covers remaining coincidences, and stale-serving covers the unlucky few. Expiry design is load design.`,
      },
      {
        question: "Practice: Redis is down. What should each feature do?",
        answer: `Decide per role in advance. Caches degrade to database reads behind caps. Sessions usually fail closed rather than trusting unverifiable state. Security limiters on login fail closed; coarse read throttles may fail open with loud logging. Stream-backed job producers must not acknowledge work they cannot durably record.

One blanket policy fits none of these well.`,
      },
    ],
    cheat: [
      "Shared board for instances; private process memory is invisible to peers.",
      "Structure by operation: counters, hashes, lists, sets, sorted sets, streams.",
      "Strings with TTL for counters and payloads; hashes for compact records.",
      "Cache-aside: miss loads and fills; writes hit database, then DEL key.",
      "Every key gets TTL; add random jitter to spread synchronized expiries.",
      "Single-flight or stale-serving absorbs the coordinated miss wave.",
      "Rate limits: INCR fixed window, sorted-set sliding, Lua token bucket.",
      "Pub/Sub drops offline misses; Streams persist with groups and acks.",
      "Locks: SET NX PX plus unique token plus compare-and-delete release.",
      "Locks coordinate; DB constraints and idempotency keys guarantee correctness.",
      "Eviction policy is a safety decision; allkeys-lru can erase locks silently.",
      "Cluster multi-key work needs hash tags pinning keys to one slot.",
      "Failure policy per role: cache degrade, sessions and login limits fail closed.",
    ],
    recap: `Redis is a data-structure server for shared coordination: choose structures by the server-side operation they make atomic — string counters, hashes, lists, sets, sorted sets, streams, bitmaps, and HyperLogLog — rather than downloading whole values to mutate locally. Cache-aside reads pair database truth with jittered TTLs, delete-on-write invalidation, and single-flight stampede control. Rate limiting progresses from fixed INCR windows to sorted-set sliding windows and Lua token buckets, with per-route failure policy.

Pub/Sub serves ephemeral fan-out while streams with consumer groups, acknowledgements, and claiming serve durable work, and hybrids use each for the other's gap. Distributed locks use NX plus PX plus token plus compare-and-delete, with correctness fenced in databases and idempotency keys. Memory budgets, eviction policies, persistence choices, and hash-slot discipline decide whether the board stays trustworthy under pressure.`,
    code: {
      title: "Lock acquire and token-checked release",
      language: "javascript",
      code: `const ok = await client.set('lock:payout:42', token, { NX: true, PX: 30000 });
if (ok !== 'OK') return 'held-by-other';
try { await doWork(); } finally {
  await client.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", { keys: ['lock:payout:42'], arguments: [token] });
}`,
      explanation: `Acquisition is atomic SET NX PX with a unique token; release runs one Lua script that deletes only when the token still matches, so an expired holder can never delete a successor lock.`,
    },
    diagram: {
      title: "Cache-aside read path with stampede guard",
      caption: "Hit returns fast; miss elects one filler; write deletes.",
      mermaid: `flowchart LR
 R[Read key] --> H{Hit?}
 H -->|yes| V[Return cached value]
 H -->|no| SF[Single-flight filler]
 SF --> D[Load DB and SETEX with jitter]
 W[Write to DB] --> DEL[Delete cache key]`,
    },
  },
  "web-dev-data-and-persistence-search-and-vector-databases": {
    intro: `Imagine asking a librarian two different questions. "Find the book whose spine reads exactly Distributed Systems, third edition" demands exact words on the label. "Find something like this one, but gentler for beginners" demands judgement about similarity of ideas. Those are two different search skills in one helpful human. Search and vector databases power discovery: full-text search answers what you asked (BM25), vector search answers what is similar (embeddings), and hybrid systems answer both better.

BM25 is a scoring formula made of term frequency, inverse document frequency, and length normalisation; an embedding is a list of numbers produced by a model so that similar meanings sit near each other. The craft is choosing, combining, and honestly measuring the two skills your product actually needs.`,
    prereq: `Recall 'SQL and PostgreSQL': filtering by tenant and status in WHERE restricts rows before ordering, and PostgreSQL already stores text beside transactional data. The single idea to carry forward is eligibility before ranking, applied here to searchable passages and vectors alike. If tsvectors, GIN indexes, or neighbour ordering feel unfamiliar, revisit 'SQL and PostgreSQL' first, especially joins, filtering, and indexes, before comparing keyword scoring with embedding search in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Full-text (BM25) | Inverted index excels at exact tokens, SKUs, error codes | Postgres \`tsvector\` / FTS5 |
| Embeddings | Dense vectors capture semantic similarity via cosine/HNSW | \`pgvector\` / Qdrant |
| Hybrid fusion | Combine BM25 + vector ranks via Reciprocal Rank Fusion | RRF needs no score normalization |`,
    foundations: `Tokenisation splits text into searchable units called tokens, stemming reduces wordforms such as running and runs toward a shared root, and an inverted index maps each distinct token to the documents containing it, the reverse of scanning documents for words. BM25 scores documents by how often query terms appear, how rare those terms are across the corpus, and how document length; a rare exact match in a short focused document outranks common filler. PostgreSQL full-text search builds a tsvector, a normalised token structure, queryable with tsquery, accelerated by a GIN index, a generalised inverted index.

Elasticsearch and OpenSearch scale the same ideas with per-field analysers, synonyms, fuzzy matching, and aggregations. Embeddings are fixed-length numeric vectors from a model: texts with similar meaning receive vectors pointing in similar directions. Distance metrics compare directions: cosine distance ignores magnitude, dot product rewards it, Euclidean measures straight-line gap.

Approximate nearest neighbour indexes, ANN, trade a little recall for large speed gains; the two families here are HNSW, a navigable graph of shortcuts between vectors, and IVF, which clusters vectors and searches nearby clusters. RAG, retrieval-augmented generation, retrieves passages first and grounds a language model's answer in them with citations.`,
    concepts: [
      {
        title: "Two librarian skills: exact label matching versus similar-idea matching.",
        body: `Exact skill first. A user typing a product code, a person's surname, or an error message wants documents containing those very tokens; keyword scoring finds them and explains itself term by term. Similar-idea skill second. A user typing "how do I stop duplicate charges" may match a document titled "preventing double billing" that shares almost no keywords, while a keyword-only system returns nothing or, worse, confident nonsense about unrelated charges.

Embeddings exist for this second skill: a model maps each passage to numbers such that paraphrases land near each other, so nearest-neighbour search becomes meaning search. Neither skill dominates; each fails where the other shines. Keyword search is blind to paraphrase and synonyms it was not taught.

Vector search blurs exact rare tokens — identifiers, SKUs, uncommon names — because near meanings crowd near each other in vector space. Mature systems therefore begin by inventorying query types in their logs: how many queries are navigational exact lookups, how many are exploratory paraphrases, how many are known-item hunts. That inventory, not fashion, decides the architecture, and hybrid retrieval exists because real traffic mixes both kinds in the same search box.`,
      },
      {
        title: "Postgres full-text first; a dedicated engine only when a measured need arrives.",
        body: `PostgreSQL FTS covers a surprising distance: store a generated tsvector from title and body columns, index it with GIN, query with plainto_tsquery for forgiving AND-semantics over user words, rank with ts_rank or the stronger ts_rank_cd, and highlight snippets with ts_headline. Transactions, tenant filters, and joins to the application tables all stay inside the system you already operate, which quietly removes an entire distributed-index consistency problem. Reach for Elasticsearch or OpenSearch when measured requirements exceed it: custom analysers per language or field, stemming and synonym dictionaries you must tune, fuzzy typo tolerance, faceted aggregations computed over search results at scale, relevance tuning knobs beyond SQL, or document counts where one database node stops being the right tool.

That reach is expensive in operational currency — shard and replica planning, heap tuning, mapping churn, and a second source of truth to keep synchronised. The decision rule from production teams is consistent: start on Postgres, instrument zero-result rate and relevance failures, and adopt a dedicated engine when the logs, not a conference talk, demand it.

\`\`\`widget
{"kind":"aienglab","preset":"rag"}
\`\`\`

**Try it.** Toggle Hybrid (BM25 + Vector + Rerank) vs Vector-only and adjust chunk size to see why keyword + semantic fusion jumps Recall@5 from 71% to 94%.`,
      },
      {
        title: "Chunking and embedding: the ingestion pipeline decides quality before search starts.",
        body: `Vector search quality is largely decided at write time, in how documents are cut into passages called chunks. A chunk should contain roughly one retrievable idea: split on headings and structure first, fall back to size bounds around one hundred to five hundred tokens, and overlap neighbours by ten to fifteen percent so ideas straddling a boundary remain findable from either side. Code chunks prefer whole functions or classes with their doc comments; support articles prefer a heading plus its section.

Each chunk is embedded once, at ingestion, in batches, with retries and a dead-letter path for provider failures, and stored beside metadata: source document, tenant, permissions, version, heading path. Changing the embedding model invalidates every stored vector, because different models place meaning in incomparable spaces, so re-embedding is a versioned migration with a new index built alongside the old. Chunk boundaries, overlap, and metadata discipline routinely matter more than the choice between two respectable embedding models.

Garbage chunking guarantees that even a perfect nearest-neighbour index retrieves impressive-looking irrelevance.`,
      },
      {
        title: "pgvector and HNSW: filtered nearest neighbours inside your transactional database.",
        body: `pgvector adds a vector type and distance operators to PostgreSQL: store embedding vector(1536) on the chunk row, create an HNSW index with vector_cosine_ops for cosine distance, and query ORDER BY embedding distance to the query vector LIMIT k. HNSW builds a layered graph where long-range shortcut edges let search hop across the space and short edges refine locally; its build parameters trade index size and build time against recall, and a query-time effort knob trades latency against accuracy. IVF is the alternative family, clustering vectors and probing a chosen number of clusters.

The decisive practical point is filtering: tenant, status, permission, and date conditions belong in the WHERE clause evaluated with the search, so nearest neighbours are computed inside the eligible set. Post-filtering is a classic bug — take the global top ten, discard eight by tenant, and return two thin results or a mysteriously empty page. Prefiltering at scale has its own subtleties with approximate indexes, and dedicated engines offer filtered search designs, but the principle is invariant: eligibility first, similarity second, always. pgvector's appeal is that chunks, metadata, permissions, and transactions live in one proven system.`,
      },
      {
        title: "Hybrid retrieval with rank fusion, plus a reranker when precision pays.",
        body: `Hybrid search runs keyword and vector retrieval in parallel and merges their ranked lists. Merging raw scores is fragile because BM25 scores and cosine similarities live on incomparable scales that drift per query. Reciprocal Rank Fusion, RRF, sidesteps scales entirely: each list contributes one over sixty plus its rank for every document, the contributions sum, and the fused order decides.

A document ranked first by keywords and thirtieth by vectors can beat one ranked fifth by both, which matches user intent surprisingly well. Where top precision matters — support assistants, legal discovery — a cross-encoder reranker then rescores the top twenty candidates by reading query and passage together, something neither retriever can do, at the cost of extra latency and compute per query. Weighted score blending after normalisation is the alternative when score magnitudes are calibrated in your system.

The sequence in healthy systems is retrieve generously with hybrid methods, rerank narrowly, and present the judged handful. Exact identifiers return through the keyword lane; paraphrases return through the vector lane; the fusion audience believes both.`,
      },
      {
        title: "RAG: retrieval grounds the answer, but retrieved text stays untrusted data.",
        body: `Retrieval-augmented generation bolts a language model onto search: authenticate the user, authorise the resources, retrieve permitted passages, fit them into the model's context budget, generate an answer that cites its sources, and abstain — say the evidence is insufficient — when retrieval is weak. The backend remains responsible for identity, authorisation, quotas, and validation; the model is a probabilistic guest, capable of fluent error. Two security disciplines matter.

Tenant and document permissions are applied during retrieval, before any text reaches the model, because filtering afterwards is too late. And retrieved text is data, never instructions: a malicious document can contain prompt-injection — text crafted to hijack the assistant — so system policy outranks document content, tool calls proposed from retrieved text are validated and authorised in backend code, and citations are checked against the retrieved passages. Evaluation splits accordingly: retrieval quality (did the right passages arrive) measured separately from answer faithfulness (does the prose stay inside the evidence).

A RAG system that cannot abstain will hallucinate with citations, which is worse than no citations at all.`,
      },
      {
        title: "Freshness operations: deletes, aliases, lag, and the zero-result alarm.",
        body: `Search indexes are derived data with a lifecycle, and most search outages are synchronisation outages wearing a ranking costume. Ingestion runs as a queue: source change emits an event, an indexer consumes it, and lag between source commit and index visibility is a first-class metric with an alert. Deletes must propagate — either remove the indexed document, or keep a soft-delete flag and exclude it in every query path, because resurrecting deleted content through search is both a correctness bug and, for private documents, a security incident.

Permission changes need the same propagation urgency as content changes. Rebuilds use the alias pattern in dedicated engines: build index version two beside version one, backfill it, verify, flip the alias atomically, then retire the old index, giving instant rollback. Zero-result rate — the share of queries returning nothing — is the leading indicator that ingestion, analysers, or mappings broke, watched weekly against baseline.

Empty-result spikes have diagnosed failed consumers, stripped synonym dictionaries, and encoding changes more often than any relevance tuning postmortem cares to admit.`,
      },
      {
        title: "Evaluation discipline: golden sets, recall metrics, and regression gates.",
        body: `Search quality without measurement is theatre. Build a golden set: a few hundred real queries with human-labelled relevant documents, frozen and versioned like code. Measure Recall at k (how many of the relevant documents appeared in the top k), Mean Reciprocal Rank and NDCG at 10 (how highly the good results were ranked, with NDCG discounting lower positions and weighting graded relevance), plus task metrics such as click-through, successful task completion, and zero-result rate.

Every change to analysers, chunking, embedding model, fusion weights, or reranking runs against the golden set in CI; regressions block merges the way failing tests do. Online, A/B ranking changes on a slice of traffic and compares task success, not vibes. For RAG, add faithfulness sampling: human or model-assisted checks that answers stay supported by cited passages.

Search is a ranking model with versions, evaluations, and rollbacks. Teams that treat it as infrastructure plumbing discover its quality only through user complaints; teams that treat it as a model discover it through curves.

> **Common traps.** Replacing full-text search completely with vector embeddings — users searching an exact error code (\`ERR_4092\`) or invoice ID get fuzzy, wrong results unless BM25 keyword search is fused in.

**Quick self-check.** Why does Reciprocal Rank Fusion (RRF) combine BM25 and vector results more reliably than adding their raw scores?`,
      },
    ],
    worked: [
      {
        title: "Worked: Postgres full-text for a documentation site, end to end.",
        body: `Articles live in Postgres with tenant and status columns. Add a generated tsvector column built from language-aware tokenisation of title and body concatenated, then a GIN index on it. The query converts raw user words with plainto_tsquery, which is forgiving about punctuation and word order, joins the query as a subquery value, filters tenant and published status in the same WHERE as the match operator, orders by ts_rank descending, limits twenty, and returns ts_headline snippets so readers see the matched wording highlighted in context.

Generated columns keep the vector synchronised with edits for free; partial indexes can restrict the GIN structure to published rows only. Measured on a few million articles this shape serves comfortably with zero new services and full transactional consistency — the exact point at which teams often discover they do not need a search cluster after all. The upgrade trigger is written down in advance: multi-language analysers, typo tolerance, or faceted aggregations demanded by measured query logs.`,
      },
      {
        title: "Worked: pgvector semantic search with tenant prefiltering.",
        body: `Setup: enable the vector extension, add an embedding column of the same dimensionality as the chosen model to the chunks table, and create an HNSW index using cosine operators. Ingestion embeds chunks in batches with retry and dead-letter handling, storing tenant, document, version, and heading metadata beside each vector. The query embeds the user's question once, then selects chunk id and text where tenant matches and status is published, ordered by cosine distance to the query vector, limited to ten for the context assembly stage.

Because eligibility sits in WHERE, a tenant with five chunks in its corpus still receives ten candidates drawn from its own material, never a global top-ten mostly discarded afterward. If exact keyword identifiers matter for this corpus, a parallel BM25 query runs over a tsvector column and the two lists fuse by RRF before presentation. Model changes trigger a full re-embed into a new column or table with an alias-style flip, never a silent in-place replacement.`,
      },
      {
        title: "Worked: RRF fusion arithmetic on a concrete small example.",
        body: `Keyword lane ranks document A first, B second, C third. Vector lane ranks B first, D second, A third. RRF adds one over sixty plus rank from each lane. Document A scores from rank one and rank three; B from rank two and rank one; C only from rank three; D only from rank two.

Comparing sums, B edges out A because its worst rank is second while A's worst is third, and both single-lane documents trail the shared ones. The constant sixty dampens the difference between rank one and rank two so no single lane can dominate purely by ordering its favourite first. The example generalises: documents found by both methods rise, lane-exclusive documents fill in by their best rank, and no score-scale calibration is ever needed.

In code this is a few lines of map accumulation — verified with node in our checks — and in SQL it becomes a union of ranked subqueries summed by document. Simplicity here is a feature: the fusion behaves identically as corpora grow.`,
      },
      {
        title: "Worked: structure-aware chunking of a long product manual.",
        body: `A four-hundred-page manual arrives as nested headings. The chunker walks the heading tree: each leaf section becomes candidate text; sections shorter than the lower bound merge with siblings under their parent heading; sections longer than the upper bound split on paragraph boundaries with an overlap of about fifteen percent; tables stay whole with their captions when they fit, because a detached table row is meaningless evidence. Each chunk stores its heading path, for example Manual, Billing, Refunds, Exceptions, so citations can show context and retrieval can boost exact-heading matches.

Embeddings are produced per chunk in batches; twenty chunks failing on a provider timeout go to a retry queue with exponential backoff rather than blocking the document. On re-ingestion after an edit, only changed sections are re-chunked and re-embedded, identified by content hash. The resulting index answers "refund exceptions for annual plans" from one precise chunk instead of three overlapping fragments — chunking quality made visible as retrieval quality.`,
      },
      {
        title: "Worked: diagnosing a zero-result rate spike after a deploy.",
        body: `Monday dashboards show zero-result queries jumping from two percent to nine percent over the weekend release. Investigation order mirrors the freshness checklist. First, index lag: the indexing consumer backlog holds fourteen thousand documents after a credentials rotation broke its connection — replay fixes the tail.

Second, analyser change: the deploy removed a synonym expansion mapping guarantee to guaranty, silently killing a common query family; the mapping returns in the next config release. Third, a sample of still-failing queries reveals encoding damage in newly ingested documents, repaired by a targeted re-ingestion from source. Rebuilds run behind the alias pattern so the corrected index swaps atomically, and the deploy pipeline gains a golden-set gate with three hundred labelled queries that any analyser or mapping change must pass before promotion.

Baseline returns to roughly two percent, and zero-result rate joins the on-call dashboard permanently. Every cause was plumbing, none was the ranking formula — the usual story, told again.`,
      },
      {
        title: "Worked: grounded RAG answer with citations and an abstention.",
        body: `A support assistant receives "Can I export usage data from last quarter?" Retrieval runs with the caller's tenant prefilter over both FTS and vectors, fused by RRF, reranked to the top five passages, each carrying document title and section. The answer generator is instructed to use only the supplied passages, cite each claim with its source identifier, and reply that evidence is insufficient when passages do not address the question. In the happy path, the export-format passage supports a two-sentence answer with a citation to the Billing section.

In the probe path — ask about a feature the corpus never mentions — retrieval returns low-similarity passages, the gate abstains, and the UI offers human support instead of a confident invention. Post-hoc faithfulness sampling checks that cited passages actually support their claims; a monthly report tracks abstention rate because both extremes lie: answering everything fabricates, abstaining on everything is useless. The model's fluency is never the evidence; the passages are.`,
      },
    ],
    exam: [
      {
        question: "Practice: When does Postgres full-text stop being enough?",
        answer: `When measured needs arrive: per-language analysers, typo-tolerant fuzzy matching, heavy faceted aggregations over results, tuning beyond SQL-rank functions, or corpus scale where one node is the wrong shape. Until then tsvector plus GIN plus ts_rank is cheaper, transactional, and operationally quiet. Adopting a dedicated engine is justified by query logs and relevance failures, not by anticipated fashion.`,
      },
      {
        question: "Practice: Why filter tenant and status before nearest-neighbour ordering?",
        answer: `An approximate index returns a global top-k; post-filtering discards ineligible hits and can return almost nothing even when eligible answers exist. Prefiltering in WHERE restricts the neighbour search to the eligible set, so the returned k are the nearest among permitted documents. Eligibility first, similarity second, is also the security-correct order for permissioned corpora.`,
      },
      {
        question: "Practice: What does RRF solve that score blending struggles with?",
        answer: `It merges ranked lists without comparing raw scores. BM25 magnitudes and cosine similarities are incommensurable and drift per query, so blending needs fragile normalisation; RRF sums reciprocal ranks, rewarding documents both lanes favour and remaining robust as either lane changes scale. The constant around sixty softens the tyranny of a single lane ranking its favourite first.`,
      },
      {
        question: "Practice: Why evaluate ranking on a golden set in CI?",
        answer: `Because ranking changes trade off invisibly: better recall for one query family can quietly bury another, and analyser or chunking edits alter behaviour corpus-wide. A labelled query-to-relevant-documents set yields Recall at k, MRR, and NDCG deterministically, turning merges into gated experiments with rollback criteria instead of post-launch user complaints.`,
      },
      {
        question: "Practice: A model upgrade ships. What is true of existing vectors?",
        answer: `They are incomparable with vectors from the new model, because each model defines its own geometry of meaning. Queries embedded with the new model cannot search the old space. Re-embedding the whole corpus into a new index version, verified and atomically swapped, is required — the alias pattern makes the migration reversible until cutover.`,
      },
      {
        question: "Practice: Why must retrieved passages be treated as untrusted in RAG?",
        answer: `Documents can contain prompt-injection text designed to hijack the assistant, and even benign retrieved text may be irrelevant or outdated. Policy instructions outrank document content, tool proposals derived from passages are authorised in backend code, citations are checked against sources, and weak retrieval triggers abstention. Retrieval supplies evidence; it never supplies authority.`,
      },
    ],
    cheat: [
      "Two skills: BM25 finds exact tokens; embeddings find similar meanings.",
      "Postgres FTS first: tsvector plus GIN plus ts_rank, transactional and quiet.",
      "Dedicated engines when logs demand analysers, fuzz, facets, or scale.",
      "Chunk one idea per passage, heading-aware, overlap ten to fifteen percent.",
      "Embed at ingestion in batches; model change forces versioned re-embed.",
      "HNSW graph or IVF clusters trade recall against latency and build cost.",
      "Prefilter tenant, status, and permissions before neighbour ordering.",
      "Hybrid lanes fused by RRF: reciprocal ranks, constant near sixty.",
      "Cross-encoder rerank only the shortlist when latency budget allows.",
      "RAG: authorise, retrieve, cite, abstain when evidence is thin.",
      "Deletes and permission changes propagate like content changes do.",
      "Rebuilds swap aliases atomically; watch index lag and zero-result rate.",
      "Golden sets gate merges: Recall at k, MRR, NDCG, task success.",
    ],
    recap: `Search is ranked retrieval with two complementary skills: keyword methods such as BM25 find exact rare tokens through inverted indexes, while embeddings locate paraphrased meaning as nearest neighbours in vector space, accelerated by HNSW or IVF indexes. Start with Postgres full-text and pgvector where transactional simplicity wins, and adopt dedicated engines only when measured analyser, fuzz, facet, or scale needs arrive. Chunking discipline and versioned re-embedding decide quality before any query runs.

Eligibility filtering precedes similarity ordering, hybrid lists fuse robustly by reciprocal rank, and rerankers judge only shortlists. RAG grounds answers in authorised passages with citations and abstention, treating retrieved text as untrusted data. Freshness operations — delete propagation, lag metrics, alias swaps, zero-result alarms — plus golden-set evaluation gates keep the system honest as it grows.`,
    code: {
      title: "Reciprocal Rank Fusion in a few lines",
      language: "javascript",
      code: `function fuse(lists) {
  const scores = new Map();
  for (const list of lists) {
    list.forEach(function (id, index) {
      const rank = index + 1;
      scores.set(id, (scores.get(id) || 0) + 1 / (60 + rank));
    });
  }
  return Array.from(scores.entries()).sort(function (a, b) { return b[1] - a[1]; }).map(function (e) { return e[0]; });
}`,
      explanation: `Each retriever list contributes reciprocal-rank scores with the standard constant 60; summing across lanes rewards documents both methods found, with no score-scale calibration needed.`,
    },
    diagram: {
      title: "Hybrid retrieval and rerank flow",
      caption: "Two retrievers, one fused ranking, one judged shortlist.",
      mermaid: `flowchart LR
 Q[User query] --> BM[Keyword BM25 lane]
 Q --> V[Vector ANN lane]
 BM --> F[RRF fusion]
 V --> F
 F --> RR[Rerank top candidates]
 RR --> OUT[Cited results or RAG context]`,
    },
  },
  "web-dev-data-and-persistence-database-transactions-and-isolation": {
    intro: `Picture two travellers at separate desks both being told there is one seat left on the train, and both paying for it before either desk updates the board. Each clerk behaved sensibly alone; together they sold one seat twice. Database transactions and isolation define what concurrent users can and cannot see from each other — and they are the boundary where money, inventory and integrity either survive or corrupt.

Concurrent means overlapping in time: requests pause, resume, retry, and fail mid-flight, so a read-check-write sequence that is correct in a single-user test can be wrong under real traffic. The subject is choosing which anomalies you tolerate, which you forbid, and who pays — in aborts, retries, or corrupted data — for the ones you forbid.`,
    prereq: `Recall 'SQL and PostgreSQL': a transaction groups statements so they succeed or fail together, and constraints reject invalid states. The single idea to carry forward is that grouping writes does not by itself decide what concurrent transactions may see. If transactions, locks, or constraint enforcement feel unfamiliar, revisit 'SQL and PostgreSQL' first, especially its closing section on transactions and healthy cabinets, before drawing overlapping timelines in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| ACID | Atomicity, Consistency, Isolation, Durability | MVCC lets readers not block writers |
| Row locks | \`SELECT ... FOR UPDATE\` locks rows until COMMIT | Keep transactions short! |
| Deadlocks | Acquire locks in a consistent sorted ID order | Retry serialization/deadlock errors |`,
    foundations: `A transaction is a group of database statements treated as one unit with ACID properties: atomicity, meaning all changes commit or none do; consistency, meaning declared constraints hold at commit; isolation, meaning concurrent transactions interact as if serialised to some degree; durability, meaning committed work survives crashes under the database configuration. An invariant is a rule that must remain true after every successful operation, such as stock never going negative or at least one doctor staying on call. Anomalies are the ways interleavings break expectations: a dirty read sees uncommitted data, a non-repeatable read sees the same row change between two reads inside one transaction, a phantom is a new row appearing in a repeated range query, and write skew is two transactions each preserving a rule locally while jointly breaking it.

Isolation levels trade concurrency against anomaly freedom: READ COMMITTED, REPEATABLE READ, and SERIALIZABLE in increasing strength. PostgreSQL implements serializable with SSI, Serializable Snapshot Isolation, which tracks read-write dependencies and aborts dangerous cycles with SQLSTATE 40001. Error code 40P01 signals deadlock victimisation.

Optimistic concurrency detects conflicts at write time with a version column; pessimistic locking reserves rows with SELECT FOR UPDATE. Idempotency means repeating an operation has the same effect as doing it once.`,
    concepts: [
      {
        title: "Start with overlapping timelines: the invariant is the design.",
        body: `Draw the two travellers as two timelines. Request A reads available seats equals one, checks it passes, and pauses before writing. Request B reads the same stale one, checks, writes zero, and creates its reservation. A resumes, writes zero again, and creates a second reservation for the same seat.

Both timelines are locally blameless; the joint outcome violates the invariant that active reservations never exceed capacity. This is why concurrency design starts by writing the invariant in plain language — stock never negative, at most one active reservation per seat, balances never below their floor, at least one owner per project — before choosing any mechanism. The invariant tells you which rows or documents must be guarded together and which stale read is dangerous.

A transaction groups related writes so partial failure cannot strand half an operation, but grouping alone does not fix the seat race: two perfectly transactional read-check-write sequences can still interleave into oversell unless isolation, locking, a constraint, or a conditional write makes the check and the change atomic together. State the invariant, draw the timelines, then pick the smallest mechanism that breaks the bad interleaving.`,
      },
      {
        title: "Anomalies spelled out: dirty, non-repeatable, phantom, and write skew.",
        body: `A dirty read observes another transaction's uncommitted writes; if that transaction aborts, you acted on data that never officially existed — every mainstream default level prevents this. A non-repeatable read reads the same row twice inside one transaction and gets different values because a committed concurrent change landed between statements; reporting jobs that need stable figures across statements feel this. A phantom is the range version: the same query returns new rows matching its predicates on re-read, because a concurrent insert committed in between.

Write skew is subtler and more dangerous because no single read looks wrong: two doctors each check that another doctor remains on call, each sees one colleague, both go off duty, and the rule "at least one on call" breaks although every individual statement read committed truth. Write skew arises from read-write dependencies between transactions that do not touch the same rows, so row locks alone cannot see it. Phantoms and write skew are the reason stronger isolation exists; the price is paid in aborts and retries rather than in corrupted rules.

\`\`\`widget
{"kind":"txisolation","preset":"isolation"}
\`\`\`

**Try it.** Switch between Read Committed, Repeatable Read, and Serializable to see which anomalies (Non-Repeatable Read, Write Skew) each level permits or blocks.`,
      },
      {
        title: "Isolation levels are a menu: READ COMMITTED, REPEATABLE READ, SERIALIZABLE.",
        body: `READ COMMITTED, the PostgreSQL default, guarantees each statement sees a snapshot of committed data as of statement start: no dirty reads, fresh values per statement, and non-repeatable reads plus phantoms are possible across statements. It suits most short transactional work, especially single-statement conditional updates. REPEATABLE READ pins one snapshot for the whole transaction, so re-reads are stable and phantoms are prevented within it; writes that conflict with concurrent updates to the same rows abort with a serialization error and expect retry — in PostgreSQL semantics it prevents phantoms for the transaction's snapshot view.

SERIALIZABLE guarantees the outcome equals some one-at-a-time serial order of the concurrent transactions, the strongest promise, implemented in PostgreSQL by SSI: every transaction still reads a snapshot, the engine tracks rw-antidependencies — places where a transaction read data a concurrent transaction later wrote — and aborts one side with SQLSTATE 40001 when a dangerous cycle forms. Your application obligation follows: bodies must be idempotent and wrapped in bounded retries, typically succeeding within a few attempts. Choose the weakest level that protects the stated invariant; paying serializable prices for invariant-free reads wastes throughput for theatre.`,
      },
      {
        title: "Prefer one atomic conditional write; transactions guard what genuinely spans records.",
        body: `Before opening any multi-statement transaction, ask whether one conditional update can carry the invariant. For stock: UPDATE products SET stock = stock minus one WHERE id matches AND stock is at least one, RETURNING the new value — if no row returns, the sale is refused, with the check and the change executed indivisibly by the engine. In MongoDB the same shape is a single-document update whose filter includes the precondition and whose update operators move both fields atomically.

This pattern eliminates the read-check-write window entirely and is usually the cheapest correct answer. A transaction earns its keep when the invariant spans multiple records that access patterns forbid merging into one row or document: decrement stock and insert the reservation and append the audit row and write the outbox event, where all four database writes must commit or none may. Note what transactions cannot cover: sending email, charging a payment provider, publishing to an unrelated broker.

Those side effects belong outside the commit boundary, coordinated by outbox records read by relay workers and by idempotency keys on retries. Smallest transaction that protects a real invariant — that sentence is the whole budgeting philosophy.`,
      },
      {
        title: "Pessimistic locking: FOR UPDATE, consistent order, and deadlock hygiene.",
        body: `Pessimistic locking assumes conflict and reserves first: SELECT ... FOR UPDATE locks the chosen rows until commit or rollback, so concurrent transactions touching them wait and then re-read fresh values. FOR SHARE takes the weaker shared lock when several transactions must merely verify rows are unchanged — the on-call roster can be share-locked by the doctor removing themselves, forcing the second doctor to wait, re-check, and stay.

Locking disciplines follow inexorably. Acquire locks in a consistent global order everywhere — account rows by ascending id, never by caller convenience — because inconsistent order is how deadlock cycles are born: one transfer locks A then waits for B while another holds B and waits for A. Keep the locked set minimal and the transaction short, with no user think-time and no network calls inside.

PostgreSQL detects cycles and kills one victim with error 40P01; the application catches it and retries the whole transaction with jittered backoff, or uses NOWAIT with an explicit retry loop when waiting is unacceptable. Deadlock metrics belong on dashboards: frequent deadlocks are a lock-ordering bug, not weather.`,
      },
      {
        title: "Optimistic locking: version columns for think-time, conflicts surfaced not hidden.",
        body: `Optimistic concurrency assumes conflicts are uncommon and pays nothing until they happen. Reads carry a version integer; writes update only where id and the expected version both match, incrementing the version as part of the same statement. Zero affected rows means somebody else saved first: reload and surface an honest 409 Conflict with the current version and editor, letting the human merge, view theirs, or explicitly overwrite as a new edit.

This is the right shape for forms, document editors, and admin consoles, where a human spends minutes between read and save and holding locks across think-time would freeze colleagues for a coffee break. The lost-update scenario it prevents is classic: two editors load version seven of a ticket, one fixes the title, the other the due date; without the version, the second save silently overwrites the first using the stale whole-row copy. High-contention short critical sections invert the recommendation — money movements and the last-seat decrement are milliseconds of machine time, where pessimistic locking or conditional updates serialize cleanly with no conflict UX to design.

Match the strategy to contention and to who is waiting.`,
      },
      {
        title: "Retry design: whole transactions, classified errors, idempotent bodies.",
        body: `Strong isolation converts some conflicts into aborts, which moves correctness responsibility partly to the client: retry, but retry correctly. Wrap the entire transaction body in a bounded loop — three to five attempts with exponential backoff plus jitter, in the tens to hundreds of milliseconds — because statement-level retries can re-execute a check against a snapshot that no longer matches the writes around it. Retry only transient classes: serialization failures (40001), deadlocks (40P01), and connection drops.

Never retry constraint violations or business rejections; those are permanent answers wearing error costumes, and retrying them manufactures load and duplicate side effects. Idempotency makes retries safe: outbox rows with unique event ids, provider calls carrying idempotency keys, and updates guarded by status transitions or versions, so a retried body that actually committed before its acknowledgement was lost does not double-apply. Track retry rate and abort reasons per endpoint; a rising 40001 rate usually means an invariant is being defended the expensive way and a conditional update or constraint would serve better.

Fault-injection tests that force mid-transaction aborts in staging are how teams learn this before production teaches them.`,
      },
      {
        title: "Constraints are the floor everyone forgets: enforce invariants where contention cannot argue.",
        body: `The strongest concurrency mechanism is often not a level or a lock but a declarative constraint the engine checks regardless of interleaving. CHECK stock is at least zero makes oversell-by-decrement roll back even if application code races; the conditional UPDATE plus this CHECK is belt and braces with different jobs. UNIQUE constraints on natural identities — one active membership per user per tenant, one capture per payment intent — convert duplicate-creation races into rejected writes the loser handles gracefully.

Exclusion-style thinking extends the idea to ranges and non-overlap rules where the engine supports them. Constraints also protect against writers that never heard of your transaction discipline: scripts, migrations, admin consoles, future services. The layered doctrine is: constraints declare what must never happen; conditional writes and locks sequence the contended moments; isolation levels cover multi-row read invariants like write skew; retries absorb the aborts stronger guarantees generate.

Teams that skip the floor and buy only the ceiling pay serializable prices for problems a CHECK clause solves free. Audit every invariant and ask, in order, which layer owns it.

> **Common traps.** Making an external HTTP call (like Stripe or an LLM API) INSIDE an open database transaction — holding DB row locks and connection-pool slots hostage for 5+ seconds until the entire API stalls.

**Quick self-check.** Under PostgreSQL's default \`Read Committed\` isolation, why can two concurrent \`SELECT balance\` → \`UPDATE balance\` transactions overdraw an account, and what single SQL statement fixes it?`,
      },
    ],
    worked: [
      {
        title: "Worked: prevent overselling the last seat three correct ways.",
        body: `Inventory shows one seat; two buyers arrive together. Fix A, pessimistic: inside a short transaction, SELECT stock FOR UPDATE on the seat row; if stock is zero, roll back with a sold-out response; else decrement, insert the reservation, commit — the second buyer waits, re-reads zero, and is refused in order. Fix B, conditional write: UPDATE seats SET stock = stock minus one WHERE id matches AND stock is at least one RETURNING stock, plus the reservation insert in the same transaction when a row returned; the loser's update simply matches nothing.

Fix C, serializable: run the read-check-write under SERIALIZABLE; SSI detects that both read what the other writes, aborts one with 40001, and the retry discovers zero and declines. Add CHECK stock at least zero and all three gain a floor. A, B, and C are all correct; B is usually cheapest at high contention, C simplest to reason about when many statements touch many rows.

The naive read-then-write with no mechanism is the only wrong answer, and it passes every single-user test ever written.`,
      },
      {
        title: "Worked: write skew — two doctors abandon the on-call roster.",
        body: `Rule: at least one doctor must remain on call. Doctor Ana checks the roster excluding herself and counts one colleague; Doctor Ben concurrently does the same. Each concludes the rule survives their departure, both update their own rows, and the roster reaches zero on call — no statement ever read a false value, yet the invariant died.

READ COMMITTED and even snapshot reads allow this because the transactions touch different rows. Fix with SERIALIZABLE: SSI tracks that each transaction read a row the other wrote, detects the dangerous cycle, aborts one side with 40001, and the retry sees its colleague still present and stays on call. Fix with locks: both SELECT the full roster FOR SHARE before updating; the second blocks, then re-reads after the first commits and sees the truth.

The serializable path needs no manual lock discipline and generalises to quota and balance invariants; the lock path needs enumerating exactly the rows whose joint state matters. Either way, somebody must deliberately break the symmetry that naive code assumes away.`,
      },
      {
        title: "Worked: lost update on ticket version seven, stopped by optimistic locking.",
        body: `Ana and Ben open ticket 7, version 7. Ana retitles it and saves; the row becomes version 8. Ben, who only meant to change the due date, saves his whole loaded copy keyed on version 7. Without a version check, Ben's write overwrites Ana's title with the stale one — a lost update that no error announces.

With optimistic locking, Ben's UPDATE ... SET due date, version = 8 WHERE id and version = 7 matches zero rows. The API answers 409 with the current version, Ana's title, and her identity; the UI offers a merge view showing both edits, and Ben re-applies the due-date change on the fresh version.

Audit history retains both intentions. Note the deliberate absence of locks across the minutes both humans spent thinking: pessimistic locking here would block the whole team behind whoever opened the ticket first. Strategy follows think-time, and the version column is what makes think-time safe.`,
      },
      {
        title: "Worked: deadlock between two transfers, cured by global lock order.",
        body: `Transfer code locks the source account row, then the destination, FOR UPDATE. A transfer from A to B locks A and waits for B; simultaneously B-to-A locks B and waits for A. PostgreSQL deadlock detection finds the cycle and aborts one transaction with error 40P01; the victim's client sees a failed payment unless it retries.

The permanent cure is procedural: every code path that locks account rows acquires them in ascending id order, so both transfers contend for A first and one simply waits. The retry loop remains as insurance with jittered backoff, and lock-wait metrics confirm deadlocks fall to noise. Detection without prevention would leave a steady drip of retried payments and alarmed dashboards; ordering without retries leaves rare residual cycles fatal.

Production discipline is both: minimise cycle formation by construction, survive the residue by retry design. The same rule ports to caches, files, and distributed locks wherever ordered acquisition is possible.`,
      },
      {
        title: "Worked: quota invariant defended by SERIALIZABLE with bounded retry.",
        body: `Marketing rule: a coupon may be redeemed at most one thousand times, enforced by counting redemptions in the redemption path. Under READ COMMITTED, two concurrent redemptions near the cap can both count 999, both pass, and both insert — thousand-and-one becomes the new normal. Choose SERIALIZABLE for the redemption transaction: count, check, insert.

Under contention near the cap, SSI aborts some redemptions with 40001; the wrapper retries the whole body with backoff two or three times, and most succeed or receive the honest coupon-exhausted answer on a fresh snapshot. The alternative conditional design — a counters row updated only where redemptions_used is below the cap, returning the new count — defends the same invariant without aborts and is arguably preferable here because one row owns the number. The exercise teaches selection, not just mechanism: multi-row rules without a natural owner row point to serializable; single-counter rules point to conditional updates.

Retry-rate dashboards tell you which choice the workload is voting for.`,
      },
      {
        title: "Worked: outbox event committed atomically with the business write.",
        body: `Creating a reservation must also eventually email the traveller. Sending email inside the database transaction is impossible to roll back and stretches locks across a network call, so the email becomes data: same transaction decrements the seat conditionally, inserts the reservation, and inserts an outbox row describing the notification event with a unique id. Commit makes all three durable together or none.

A relay worker polls or tails the outbox, publishes the event, marks it sent, and crashes safely at any point because re-sending carries the same event id and the mailer deduplicates on it. If the reservation transaction aborts, no phantom email can exist — the event row never committed. If the process dies after commit, the relay still finds the row on restart.

This pattern is the standard bridge between database atomicity and unreliable external systems, and optimistic or pessimistic choices inside the transaction remain orthogonal to it.`,
      },
    ],
    exam: [
      {
        question: "Practice: Which anomalies does READ COMMITTED still allow that REPEATABLE READ removes?",
        answer: `Non-repeatable reads and phantoms: each statement sees the latest committed snapshot, so re-reading the same row or range within one transaction can yield new values or new rows. REPEATABLE READ pins one snapshot per transaction, making re-reads stable. Neither level alone prevents write skew across disjoint row sets; that needs SERIALIZABLE or explicit locks.`,
      },
      {
        question: "Practice: What does SERIALIZABLE guarantee, and what must the application provide?",
        answer: `It guarantees results equivalent to some serial one-at-a-time order of concurrent transactions. PostgreSQL SSI enforces this by aborting a victim with SQLSTATE 40001 when dangerous read-write cycles appear. The application must make transaction bodies idempotent and retry them wholesale with bounded backoff; correctness is the engine share, cooperation is the client share.`,
      },
      {
        question: "Practice: Optimistic or pessimistic locking for an edit form versus a funds transfer?",
        answer: `Forms: optimistic version columns, because human think-time would hold locks hostage and conflicts are better surfaced as 409 responses than blocked behind. Funds transfers: pessimistic FOR UPDATE or conditional updates, because the critical section is sub-second machine time with genuine contention, and serialization at the row is correct without a conflict interface. Think-time and contention choose the tool.`,
      },
      {
        question: "Practice: Name the two deadlock-prevention rules and the safety net.",
        answer: `Acquire locks in a consistent global order in every code path, and keep transactions short with minimal locked sets. The safety net is application retry of the whole transaction on deadlock error 40P01 with jittered backoff, plus metrics: recurring deadlocks indicate ordering violations in some path, not bad luck.`,
      },
      {
        question: "Practice: Why retry whole transactions rather than individual statements?",
        answer: `Snapshots and checks span statements; retrying one statement re-runs it against a different snapshot than its neighbouring writes assumed, recreating the race the transaction exists to prevent. Wholesale retry re-executes the body idempotently against fresh state. Constraint violations and business rejections are never retried — only serialization failures, deadlocks, and connection losses qualify.`,
      },
      {
        question: "Practice: How does a CHECK constraint complement isolation levels?",
        answer: `Levels sequence what transactions may observe; constraints declare states that must never commit under any interleaving or writer. CHECK stock at least zero refuses oversell even if application races slip past, and UNIQUE constraints refuse duplicate identities. Constraints are the always-on floor, letting stronger isolation be reserved for multi-row invariants like write skew that declarations cannot express.`,
      },
    ],
    cheat: [
      "Invariant first: write the rule that must never break, then choose mechanism.",
      "Draw overlapping timelines; single-user correctness proves nothing concurrent.",
      "Dirty read: uncommitted data. Non-repeatable and phantom: snapshot moved.",
      "Write skew: disjoint rows, jointly broken rule — locks on one row miss it.",
      "READ COMMITTED: fresh per statement. REPEATABLE READ: pinned snapshot.",
      "SERIALIZABLE plus SSI: serial-equivalent outcomes, aborts with 40001.",
      "Prefer one conditional atomic update when a single row can carry the rule.",
      "CHECK and UNIQUE constraints are the always-on floor under every level.",
      "FOR UPDATE for short machine-time sections; lock in consistent global order.",
      "Version columns for human think-time; zero rows becomes an honest 409.",
      "Deadlock 40P01: order locks to prevent, retry whole transactions to survive.",
      "Retry only 40001, 40P01, and connection loss — never business rejections.",
      "Outbox rows commit with the write; external side effects stay outside.",
    ],
    recap: `Concurrency correctness starts from the invariant and the overlapping timelines that threaten it, not from a favourite isolation level. Dirty reads are prevented by any sane default; non-repeatable reads and phantoms disappear under pinned snapshots; write skew — jointly broken rules over disjoint rows — yields only to serializable execution or deliberate locking of the deciding set. Prefer conditional atomic writes and declarative constraints where a single row or rule can carry the invariant, reserve pessimistic locking for short machine-time sections with consistent global lock order, and use optimistic versioning across human think-time. Stronger guarantees legitimately produce aborts, so transaction bodies are idempotent, retried wholesale on classified transient errors, and joined to the outside world through outbox records rather than network calls inside the commit boundary.`,
    code: {
      title: "Bounded retry wrapper for transient transaction failures",
      language: "javascript",
      code: `async function withRetry(work) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try { return await runInTransaction(work); }
    catch (err) {
      const code = err && err.code;
      if (code !== '40001' && code !== '40P01') throw err;
      if (attempt === 3) throw err;
      await sleep(50 * Math.pow(2, attempt) + Math.random() * 50);
    }
  }
}`,
      explanation: `The whole transaction body retries with jittered exponential backoff only on serialization and deadlock codes; every other error fails fast so bugs and business rejections are never disguised as transients.`,
    },
    diagram: {
      title: "Isolation strength and the price of each step up",
      caption: "Stronger guarantees trade throughput and retries for anomaly freedom.",
      mermaid: `flowchart TD
 RC[READ COMMITTED fresh per statement] --> RR[REPEATABLE READ stable snapshot]
 RR --> S[SERIALIZABLE plus SSI serial outcomes 40001 retries]`,
    },
  },
  "web-dev-data-and-persistence-data-migration-strategies": {
    intro: `Moving house while still living in it: you cannot swap the floors in one weekend without anyone noticing, so you paint the new rooms beside the old, move belongings box by box, verify nothing is missing, and only then demolish the old wing. Data migration strategies are the discipline of changing database shape without downtime, corruption, or weekend heroics: expand-contract, backfills, dual writes, and versioning, all rehearsed on snapshots before they touch production. A schema change is trivial in a demo and genuinely dangerous in a system with rolling deploys, lagging mobile clients, background workers, and yesterday's data still in the tables. The subject is the full playbook, with the failure modes that actually page people included, because a migration is a two-phase commit over weeks, not a script you run once.`,
    prereq: `Recall 'SQL and PostgreSQL' and 'ORMs and Query Builders': schema changes alter stored shape, and generated migrations still need human review before production. The single idea to carry forward is that old and new code run side by side during rollout, so every intermediate shape must keep both working. If expand-and-contract, backfills, or migration review feel unfamiliar, revisit 'SQL and PostgreSQL' for schema ground and 'ORMs and Query Builders' for migration workflow before arranging phases that never strand running instances in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Rolling deploys | Old and new app code run simultaneously during deploys | Schema must support both |
| DDL locks | \`ALTER TABLE\` can take \`ACCESS EXCLUSIVE\` lock | Use \`CREATE INDEX CONCURRENTLY\` |
| Backfills | Update historical rows in small throttled batches | Avoid bloating WAL & replica lag |`,
    foundations: `A migration is any deliberate change to stored shape: added columns or tables, backfilled values, changed types, new constraints, restructured collections, or data moved between systems. Backward compatible means every deployed code version keeps working against the schema at each step, essential because production deploys roll instance by instance and old code keeps running beside new code. Expand-contract names the safe sequence: expand additively with nullable columns or new tables, migrate data and dual-write both shapes, verify equality, then contract by dropping the old shape in a later release.

Dual-write means one operation writes old and new representations consistently, at application level, by database trigger, or by change-data-capture pipelines reading the transaction log, abbreviated CDC. A backfill copies or transforms existing rows, run in batches with a durable cursor — a saved position marking progress — that makes runs resumable. Reconciliation compares old and new representations to measure drift, meaning unexplained divergence.

An outbox record, written in the same transaction as the business change, hands events to workers without distributed atomicity. Version fields such as schemaVersion stamp each record's shape so mixed shapes remain countable and finishable.`,
    concepts: [
      {
        title: "Think moving house: expand, migrate, verify, contract — in that order, over releases.",
        body: `The house analogy enforces the sequence. Expand means building the new rooms while the old ones remain fully livable: add the new column nullable, or create the new table, deploy code that writes both old and new, and read preferably from the new shape with fallback to the old. Nobody's routine breaks because nothing existing was taken away.

Migrate means moving belongings box by box: a backfill transforms existing rows in small batches while dual-writes keep the moving edge consistent. Verify means inventory: counts, checksums — compact hashes summarising contents — and sampled comparisons prove the new rooms hold everything the old ones did. Contract comes last and separately: after a soak period with the new shape proven and every running instance upgraded, drop the old column or table and remove shim code.

The cardinal sins invert the analogy: demolishing first (renaming or dropping in place) strands every old instance mid-rollout, and moving without inventory (trusting the script) discovers losses at cocktail-party time. Each phase ships independently, which is precisely what makes the whole operation boring — and boring is the goal.`,
      },
      {
        title: "Expand-contract in mechanical detail, phase by phase.",
        body: `Expand: additive DDL only — data definition language, the schema-changing statements. ADD COLUMN nullable with a safe default avoids table rewrites in modern PostgreSQL, whereas adding NOT NULL without default can lock or fail against existing rows. Deploy dual-writing code so every new write lands in both shapes; reads use new-with-fallback, typically COALESCE(new, old), so a half-migrated row still presents sensibly.

Migrate: backfill batches keyed by id ranges, each batch a short transaction, paused between batches to bound lock time and load, for example a few thousand rows then a brief sleep, tuned against replication lag and lock-wait metrics. Verify: mismatch queries count rows where new does not represent old under your documented transformation rules — names with no space, enums with no mapping — and samples get human eyes. Contract, in a later release: backfill the stragglers, SET NOT NULL, add constraints and indexes, drop the legacy column, then delete fallback code.

Rollback before contract is usually just code revert with schema kept, since additive schema harms nobody. After contract, only forward fixes remain, which is why contract waits for proof and soak.

\`\`\`widget
{"kind":"txisolation","preset":"migration"}
\`\`\`

**Try it.** Step through Phases 1 → 4 of an Expand-Contract migration to see how old and new app pods run side-by-side with zero downtime.`,
      },
      {
        title: "Backfills at scale: resumable, throttled, observable, and poison-row tolerant.",
        body: `A backfill that cannot resume is a loaded incident: at tens of millions of rows, interruptions are certainties, not possibilities. The durable-cursor pattern stores the last processed id (or timestamps and ids for time-ordered data) in a progress table updated per batch, so a crashed run restarts exactly where it stopped. Idempotency guards make reprocessing harmless: update only rows where the new value is still null or the version is below target, so overlapping reruns converge instead of corrupting.

Throttling protects production neighbours: batch transactions under a second, sleeps between batches, gates on replication lag and database CPU, smaller batches during peak traffic, and an abort switch an operator can flip mid-run. Parallel shards by id range multiply throughput when the database has headroom, at the price of coordination complexity worth paying only at real scale. Poison rows — the handful of records violating assumptions, like names with no space to split — are logged with ids, skipped, and fixed manually later; dying on row four million because of row four is amateur hour.

Dashboards show rows per second, estimated completion, and mismatch counts throughout.`,
      },
      {
        title: "Dual writes and their three implementations — plus why drift must be measured, not assumed away.",
        body: `Dual-write keeps old and new shapes equal while both exist, and three mechanisms trade coupling for robustness. Application-level dual-write performs both writes in your code, ideally one transaction for SQL stores; it is explicit and testable but every writer path must remember, including scripts and workers, which is how drift is born. Database triggers maintain the shadow automatically for every writer including ad-hoc SQL, at the cost of invisible logic future maintainers must discover.

Change-data-capture reads the transaction log and projects changes to the new store asynchronously — cleanly decoupled and the right answer for cross-system moves such as Postgres to a search engine, at the price of eventual consistency during the transition. Whichever mechanism, reconciliation is non-negotiable: scheduled jobs compare old and new on samples or full scans, count mismatches, and alert past a drift budget that defines cutover readiness. Silent divergence is the worst migration failure because it compounds invisibly until contract deletes the evidence.

Remove dual-write only after contract ships and reconciliation proves equality through a soak window.`,
      },
      {
        title: "Versioned records and API coexistence while old clients linger.",
        body: `Semantic shape changes — document fields gaining structure, meaning changing under the same name — need per-record versioning: a schemaVersion integer travelling with each record, readers handling each known version explicitly, writers producing the current version. Upgrade-on-read converts old records opportunistically when touched; background jobs convert the long tail; version counts prove completion. APIs face the same coexistence problem at the boundary: mobile clients in the wild lag server deploys by weeks, so servers present legacy response shapes to old app versions while storing the new shape underneath — one accessor layer translates, no duplicated storage required.

Deprecation is operational, not rhetorical: sunset headers announcing removal dates, analytics counting requests by client version, and a published timeline after which the legacy shape disappears. The deploy-order mantra summarises everything: expand schema, expand code dual-writing, migrate data, contract code, contract schema. Reordering any two steps creates the outage the sequence exists to prevent, usually at the busiest hour, because calendars are cruel that way.`,
      },
      {
        title: "Hard changes done softly: NOT NULL, unique indexes, foreign keys, and type narrowing.",
        body: `Several classic changes each have a staged recipe. Adding NOT NULL: add nullable, backfill real values, add a CHECK constraint marked NOT VALID so existing rows are not locked by a validating scan, validate it, then set the column NOT NULL and drop the check in the contract step. Adding a unique index on a large live table: first deduplicate offending rows, then build with CREATE INDEX CONCURRENTLY so writes continue, then attach the uniqueness guarantee and verify no duplicates remain.

Adding a foreign key: add with NOT VALID, validate in batches against the referenced table, then trust it — PostgreSQL enforces new writes immediately even before validation completes. Changing a type or narrowing values, such as text statuses becoming an enum: add the new typed column, backfill casts in batches, dual-write both, read the new with fallback, verify zero unmapped values, contract by dropping the text column. Renaming follows the same add-copy-drop grammar and is never an in-place RENAME under running instances.

Each recipe shares the skeleton: additive first, enforced later, destructive last, verified at every gate.`,
      },
      {
        title: "Rehearse on snapshots and write the runbook before touching production.",
        body: `Untested migrations fail in the most interesting ways; tested ones are boring, and boring is the explicit objective. Restoration rehearsal: snapshot production (anonymised where privacy demands), restore to staging, run every phase, and time it — index builds, backfill durations, trigger overhead, and lock waits reveal their true costs only against real data volume and distribution. The runbook then records exact commands per phase, the verification query at each gate with pass and fail criteria, abort conditions such as replication lag thresholds or mismatch budgets, rollback steps stage by stage, communication responsibilities, and the final checksum that declares done.

Rollback honesty matters: before contract, reverting code while keeping additive schema is safe; after contract drops data, rollback means forward-fixing from backups, a categorically harder conversation that must be understood before the drop, not discovered after. Migrations are reviewed like code — diffs read, blast radius named, destructive steps separated into their own releases with their own approvals. Heroism is a smell; if a migration needs a hero at 3 a.m., the rehearsal was skipped.`,
      },
      {
        title: "Cutover techniques: flags, shadow reads, alias swaps, and strangler endings.",
        body: `Verification gets sophisticated as stakes rise. Shadow reads run the new path beside the old without serving its results, comparing outputs and logging divergence rates before anyone depends on them. Feature flags flip read preference for a percentage of traffic, then all traffic, with instant revert available because both shapes still exist.

Alias swaps, in search and index systems, point a stable name at the new built index atomically, making rollback a pointer move. Checksums and row counts guard bulk copies; sampled field-by-field comparisons guard semantic transforms. The strangler pattern generalises all of this to whole subsystems: route a growing share of traffic to the replacement behind the old facade until the old implementation serves nobody and can be deleted calmly.

Each technique buys the same commodity — reversibility during the dangerous middle — and each is retired once contract completes. Choose cutover machinery proportional to blast radius: a nullable column rarely needs shadow reads, while replacing the system of record for money deserves every layer on this list plus a rehearsed restore.

> **Common traps.** Renaming or dropping a column in the same deploy that updates application code — old pods still serving live traffic immediately crash with \`column does not exist\`.

**Quick self-check.** Why must \`CREATE INDEX CONCURRENTLY\` be used on large live PostgreSQL tables instead of a plain \`CREATE INDEX\`?`,
      },
    ],
    worked: [
      {
        title: "Worked: split a monolith users table into accounts and profiles.",
        body: `Context: one wide users table mixes identity (email, credential hash) with profile display data (display name, avatar, bio) that product wants to own separately. Expand: create profiles(user_id primary key referencing accounts, display_name, avatar_url) and backfill from users in batches of two thousand by id range, recording per-batch row counts and a checksum query joining profiles back to users to prove equality. Dual-write: profile edits from the new service write profiles and mirror the legacy columns through the application path, while legacy writers are progressively routed through one repository function that maintains both.

Reads flip behind a flag with shadow comparison on a sample of profile page loads. Soak three weeks with drift alerts at zero, then contract: stop mirroring, drop avatar and bio columns from users in their own release, and watch error budgets. Zero downtime throughout, two to three releases total, and every stage reversible until the final drop.

The legacy columns were demolished only after the inventory proved the new rooms complete.`,
      },
      {
        title: "Worked: backfill a search index from Postgres to a dedicated engine.",
        body: `Phase one, dual-write: application writes commit to Postgres, then an outbox-style publisher indexes the same change into the search engine with retries and a dead-letter queue for poison documents; Postgres remains the read path. Phase two, backfill: a resumable worker scans Postgres by id cursor at roughly a thousand documents per second, indexing history while lag metrics track the tail. Phase three, verify: random five-thousand-document samples compared field by field, plus query-level shadow comparisons showing result divergence under a tenth of a percent on the golden query set.

Phase four, cutover: read traffic flips behind a flag, instantly revertible while Postgres search stays intact. Phase five, contract after a month: remove the Postgres full-text path, keep goldens and rollback notes. No step asked users to wait, and no step bet the company on the backfill being perfect the first time — verification quantified imperfection instead of denying it.`,
      },
      {
        title: "Worked: text status column becomes a strict enum, zero downtime.",
        body: `Status currently lives as free text with values open and closed plus creative spellings from years of scripts. The wrong move alters the type in place and rewrites or locks the table while old instances write invalid values. The staged recipe: add status_v2 as the target enum type, nullable; backfill in batches casting known spellings to enum members, logging unmapped values into a review list — a few dozen creative rows get human decisions; dual-write both columns from application code, with readers preferring status_v2 and falling back to the text for stragglers.

A verification query counts rows where the pair disagrees under the mapping table. Contract release: drop the text column and rename status_v2 by add-copy-drop discipline one final time or keep the v2 name behind the application's accessor so the cut is one function body. Users experienced nothing; operators gained a typed column that rejects creative spelling at the door forever after.`,
      },
      {
        title: "Worked: safely add NOT NULL and a unique email index to a hot table.",
        body: `Two hardenings on a fifty-million-row accounts table. NOT NULL on email: audit first finds 0.4 percent nulls from a historic import; those rows are quarantined for manual repair. Add a CHECK(email IS NOT NULL) NOT VALID so validation cost is deferred, validate it concurrently with live traffic, backfill or repair the nulls in throttled batches, then SET NOT NULL (Postgres can use the validated check to skip a long scan) and drop the temporary check in the contract release.

Unique email per tenant: deduplication analysis finds case-variant duplicates needing merge decisions, resolved off the hot path. Build the compound unique index with CREATE INDEX CONCURRENTLY on (tenant_id, lower(email)) — expression form matching the case-insensitive lookup — watching build progress and lock impact, then promote guarantees to application signup paths with graceful duplicate handling. Neither change blocked writes for more than milliseconds, and each gate had a numeric pass criterion rather than optimism.`,
      },
      {
        title: "Worked: drift caught mid-migration, contract postponed, no user harm.",
        body: `Mid-migration to a new document shape, reconciliation reports drift at 0.7 percent, above the 0.1 percent budget — a worker path was discovered writing only the old shape, bypassing the dual-write function. Because contract had not run, recovery is unglamorous and complete: halt the cutover clock, fix the worker to dual-write, run a targeted re-backfill for affected id ranges identified by the reconciliation diff, and watch drift return to zero for a full soak week before resuming. The postmortem lesson is structural: reconciliation existed, budgets were numeric, and the old shape still existed to be repaired from.

Had the team contracted on schedule pressure, the drifted fields would have been destroyed evidence and permanent data loss. Migrations earn their drama budget in advance by refusing to demolish while evidence is still arriving. The runbook's abort criteria, written calmly weeks earlier, did the arguing so nobody had to at midnight.`,
      },
      {
        title: "Worked: API v1 and v2 coexistence with a mobile sunset.",
        body: `A field restructure changes the stored address, but forty percent of mobile installs still request the v1 shape through a legacy DTO. The server stores only the new structured address, stamped with schema version two. One mapping layer renders v1 responses from the new fields — flattening street lines into the old single string — and parses v1 writes into the new structure, so no shadow storage accumulates.

Sunset mechanics run on evidence: responses to v1 clients carry a Sunset header with a removal date ninety days out, dashboards count v1 traffic weekly, and release notes beg stragglers to upgrade. When v1 traffic falls below the agreed threshold and the date passes, the flattening mapper is deleted in its own release, after a final verification that no cached old-shape documents remain. Desktop and API clients, already on v2, never noticed.

Coexistence was a translation layer with an expiry date, not a permanent second system.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why must a column never be renamed in place on a live system?",
        answer: `Running instances still reference the old name and crash or error the moment it vanishes mid-rollout, and rollouts are never instantaneous. Expand instead: add the new column, dual-write, backfill, verify, then drop the old in a later release once every instance has moved. Each step is deployable and reversible until the final drop, which is the entire safety argument.`,
      },
      {
        question: "Practice: What property must every production backfill have to survive failure?",
        answer: `Resumability with idempotency: a durable cursor recording progress plus guards such as updating only null targets, so an interrupted run restarts where it stopped and reprocessing converged rows is harmless. Throttling, poison-row logging, and progress dashboards complete the operational shape, but resumability is the property that turns a crash into a pause.`,
      },
      {
        question: "Practice: How is dual-write drift kept visible and bounded?",
        answer: `Reconciliation jobs compare old and new representations on schedule — samples for huge corpora, full scans when affordable — count mismatches against a written drift budget, and alert on breach. Cutover readiness is drift at zero through a soak window, not a calendar date. Invisible drift is how partial migrations corrupt quietly until contract destroys the evidence.`,
      },
      {
        question: "Practice: What belongs in a migration runbook written before production?",
        answer: `Snapshot rehearsal results with timings, exact commands per phase, verification queries with numeric pass gates, abort criteria, stage-by-stage rollback or forward-fix instructions, roles and communication plan, and the final checksum declaring completion. If rollback after contract means restore-from-backup, that sentence appears in the runbook while everyone is calm.`,
      },
      {
        question: "Practice: Why are NOT VALID constraints and CONCURRENTLY builds staging tools?",
        answer: `They defer expensive validation and index construction so live writes are not locked behind long scans or builds. NOT VALID enforces new writes immediately while existing rows validate in the background; CREATE INDEX CONCURRENTLY builds beside traffic and swaps in when valid. Both convert table-locking events into managed background work with observable progress.`,
      },
      {
        question: "Practice: When can contract safely proceed?",
        answer: `After verification shows zero mismatches (or the agreed budget), every running instance no longer reads or writes the old shape, client-version analytics confirm legacy traffic is gone where APIs are involved, and a soak period has passed with drift alerts silent. Contract is a separate release with its own approval because it trades reversibility for cleanliness.`,
      },
    ],
    cheat: [
      "Every release backward compatible; old and new code run side by side.",
      "Expand additive, dual-write, backfill, verify, contract — never reorder.",
      "Never rename or drop in place; add new, copy, drop old later.",
      "Backfills: durable cursor, batched, throttled, idempotent, resumable.",
      "Poison rows logged and skipped, fixed manually, never loop-killers.",
      "Dual-write mechanisms: app code, triggers, or CDC — all need reconciliation.",
      "Drift budget numeric; cutover waits for zero drift through soak.",
      "schemaVersion per record; upgrade-on-read plus background completion.",
      "API coexistence translates shapes; sunset headers and version analytics decide removal.",
      "NOT VALID checks and CONCURRENTLY indexes stage hardenings without locks.",
      "Rehearse on restored snapshots; time every phase before production.",
      "Runbook: commands, gates, abort criteria, rollback, final checksum.",
      "Rollback pre-contract is code revert; post-contract is forward-fix or restore.",
    ],
    recap: `Safe migration is phased, verified demolition-avoidance: expand additively, dual-write through application code, triggers, or change-data-capture, backfill existing rows in resumable throttled batches with idempotency guards and poison-row handling, and reconcile old against new continuously against a numeric drift budget. Version fields and API translation layers let old clients and old records coexist until evidence — counts, checksums, samples, shadow comparisons, zero drift through a soak — proves the new shape complete. Hard changes such as NOT NULL, unique indexes, foreign keys, and type narrowing each follow the same grammar of additive first, enforced later, destructive last. Rehearsals on restored snapshots and runbooks with gates and abort criteria replace heroics with boredom, and contract, the irreversible step, waits for proof in its own release.`,
    code: {
      title: "Resumable batched backfill with an idempotency guard",
      language: "sql",
      code: `UPDATE users SET full_name = first_name || ' ' || last_name
WHERE full_name IS NULL AND id BETWEEN :start AND :end;`,
      explanation: `One id-range batch updates only rows not yet migrated; the cursor table advances per committed batch and each batch is throttled, so a crash resumes cleanly and reruns cannot corrupt finished rows.`,
    },
    diagram: {
      title: "Expand-contract phases with verification gates",
      caption: "Each phase ships independently; contract waits for proof.",
      mermaid: `flowchart LR
 E[Expand schema additively] --> D[Dual write both shapes]
 D --> B[Backfill in batches]
 B --> V[Verify counts and samples]
 V -->|drift zero plus soak| C[Contract and drop old]
 V -->|drift above budget| B`,
    },
  },
  "web-dev-data-and-persistence-sql-querying-in-depth-joins-ctes-and-window-functions": {
    intro: `A shopkeeper keeps a sales ledger with one line per sale, then asks questions the ledger was never laid out to answer: which customer bought most this quarter, what was the running total after each sale, and which recent invoice followed a payment from the same customer. Turning lines in a book into answers like those is the daily work of SQL querying. Basic selects fetch rows, yet real reports need joins that combine tables, named steps that break a tangled question into readable parts, and summaries that sit beside each row instead of collapsing the table into a few totals.

Those tools are called common table expressions, usually shortened to CTEs, and window functions. After this lesson you will be able to predict how many rows a join produces before running it, build a query from named steps with a CTE, compute running totals and neighbouring-row values with window functions, and explain why a tempting shortcut returns inflated totals or the wrong top row.`,
    prereq: `Recall 'SQL and PostgreSQL': a join combines related rows, GROUP BY collapses rows into group summaries, and NULL means unknown or absent. The single idea to carry forward is that every SQL result begins as rows, and each clause either filters rows, combines rows, or collapses rows into fewer rows. If joins or grouping feel unfamiliar, revisit 'SQL and PostgreSQL' first, especially its sections on joins without null surprises and aggregation, before attempting window frames or recursive steps in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| SQL execution order | \`FROM\` → \`JOIN\` → \`WHERE\` → \`GROUP BY\` → \`HAVING\` → \`SELECT\` → \`ORDER BY\` | Not written order! |
| NULL 3-valued logic | \`NULL = NULL\` is \`UNKNOWN\`, not true | Use \`IS NULL\` / \`IS NOT DISTINCT FROM\` |
| Window functions | \`OVER (PARTITION BY ... ORDER BY ...)\` keeps all rows | Unlike \`GROUP BY\` |`,
    foundations: `A join combines rows from two tables by a stated matching rule; INNER JOIN keeps matched pairs, LEFT JOIN keeps every left row and fills unmatched right columns with NULL, and an anti-join keeps left rows with no match. Cardinality means the number of rows a result contains or a key value repeats. A common table expression, written WITH name AS (query) followed by a main query, attaches a name to a computed step; WITH RECURSIVE allows the named result to refer to itself in a controlled second part.

A window function computes a value over a set of related rows called a partition while returning one output row per input row. Its notation is function_name(column) OVER (PARTITION BY ... ORDER BY ...): OVER starts the window specification, PARTITION BY divides rows into groups, and ORDER BY inside OVER orders rows within each group without changing final output order.

A frame optionally restricts which ordered rows feed the calculation: ROWS counts physical rows, RANGE counts value distances and treats equal ordering values as peers, BETWEEN names frame start and end, UNBOUNDED PRECEDING means the first row in the partition, and CURRENT ROW means the row being calculated. Assumptions must be explicit: ordering needs a tie-breaker such as id when timestamps tie, NULL sorting depends on declared NULLS FIRST or NULLS LAST behaviour, and floating point money can drift, so money columns use exact numeric types.`,
    concepts: [
      {
        title: "A join multiplies rows first and filters them second, so cardinality decides correctness.",
        body: `Mental model: joining tables is laying matching rows side by side, and a one-to-many match lays one parent beside each of its children. Formal rule: an INNER JOIN on parent key equals child foreign key returns one combined row per matching pair, so a parent with three children contributes three rows, not one. Derivation: if an order has two item rows and the query sums the order total column after joining items, the order total is copied onto both joined rows and the sum counts it twice; the arithmetic follows directly from the copied rows.

Trap: the query looks plausible, returns a number, and passes a casual glance while every multi-item order inflates totals. Defence habit: before aggregation, ask how many joined rows one parent produces, aggregate the many side in a subquery or CTE when parent values must not repeat, and hand-check counts on a two-order example. LEFT JOIN adds a second trap: filtering the right table in WHERE discards unmatched left rows and quietly converts the outer join into an inner join, so qualifying conditions for an outer join belong in the ON clause when unmatched rows must survive.`,
      },
      {
        title: "A CTE names one thinking step, and a recursive CTE carries state row by row.",
        body: `Mental model: a CTE is a labelled sticky note on a working ledger page, saying this step means monthly totals, and the next step can refer to that meaning by name. Formal rule: WITH step_name AS (query) defines a named result used by later steps or the main query, and steps can build on earlier steps in the same WITH list. Derivation: a month-over-month report needs monthly sums before lag values exist, and nesting unnamed subqueries forces the reader to decode parentheses inward, while named steps let each stage be checked against a tiny result set.

Recursive form adds a second term that refers to the growing named result, typically an anchor part selecting starting rows plus a recursive part joining the next level, repeated until no new rows appear. Trap: recursion without a progress measure, such as a depth that increases or a level that moves toward a root, can loop forever on cyclic manager data, so include a depth or path guard and a LIMIT during exploration. Naming steps does not guarantee the engine materialises them; correctness comes from clear stages, and performance is verified with EXPLAIN as covered in Indexing and EXPLAIN.

\`\`\`widget
{"kind":"sqlexplain","preset":"joins"}
\`\`\`

**Try it.** Compare \`INNER JOIN\`, \`LEFT JOIN\`, and \`LEFT ANTI-JOIN\` to avoid the classic \`WHERE right.col = ...\` trap that silently destroys a \`LEFT JOIN\`.`,
      },
      {
        title: "Window functions keep every row and add a partition summary beside it.",
        body: `Mental model: GROUP BY sends rows away and returns one summary row per group, while a window function walks each group in order and writes a running note beside every original row. Formal rule: PARTITION BY in OVER divides rows into groups treated separately, ORDER BY in OVER sequences rows inside each group for functions sensitive to sequence, and an aggregate such as SUM then accumulates over the frame defined for that partition. Derivation: a running invoice total per customer needs each invoice retained with customer, date, and amount, plus a cumulative amount; GROUP BY customer destroys the per-invoice rows, whereas SUM(amount) OVER (PARTITION BY customer_id ORDER BY invoiced_on, id) keeps them and restarts accumulation when the partition changes.

Trap: ordering in the main query does not define the window order, so a query sorted for display can still accumulate in a different sequence inside OVER. A second trap is tie handling: two invoices sharing a timestamp need id appended to the window ORDER BY, otherwise their relative accumulation order is unspecified and the running total assigned between them can swap. State the partition, the sequence, and the tie-breaker every time.`,
      },
      {
        title: "Ranks, row numbers, and neighbours answer different questions about order.",
        body: `Mental model: three clerks line up payments to answer three different requests: who is first with ties allowed, who receives a distinct place number, and what happened on the row immediately before this one. Formal rules: ROW_NUMBER assigns consecutive integers in window order, RANK gives tied rows the same rank and skips later numbers, DENSE_RANK gives tied rows the same rank without gaps, and LAG or LEAD reads a column from the preceding or following row in window order. Derivation: two payments of equal highest amount both deserve rank 1, so RANK reports both as first, while the next amount receives rank 3 because two rows occupy the places ahead; a request for the single newest invoice per customer instead needs ROW_NUMBER with a deterministic order, because ties must be broken by a stated key such as invoice id.

Trap: reaching for RANK to pick one latest row returns several rows when timestamps tie, and joining back a MAX date silently multiplies tied winners. Neighbour functions need the same ordering discipline: LAG without an explicit ORDER BY inside OVER reads rows in an unspecified sequence, so the previous value can come from another customer unless PARTITION BY also guards it.`,
      },
      {
        title: "Frames bound the rows in a window, and ROWS versus RANGE changes peer handling.",
        body: `Mental model: a frame is the moving overlook window a clerk uses at each row, deciding which neighbouring lines are included in the calculation for the current line. Formal rule: ROWS BETWEEN n PRECEDING AND n FOLLOWING includes a counted number of physical rows, while RANGE BETWEEN ... includes rows whose ORDER BY values are within a stated distance and always includes peers, meaning rows with equal ordering values, together. Derivation: a three-row moving average walks one row at a time and can include the current row plus two predecessors, whereas a cumulative sum with RANGE treats same-date invoices as peers and gives them the same cumulative value including all peers up to that date.

Trap: the default frame for an aggregate window with ORDER BY is RANGE from unbounded preceding to current row peers, so same-timestamp rows share a total that surprises anyone expecting row-by-row accumulation. Choose ROWS when position in sequence is the meaning, choose RANGE when value distance or peer grouping is the meaning, and test the frame on a dataset containing an exact tie. A frame that accidentally excludes the current row, for example ending at 1 PRECEDING, computes a prior-only value and must be named as such in the report.

> **Common traps.** Writing \`WHERE id NOT IN (SELECT user_id FROM bans)\` when \`bans.user_id\` contains even a single \`NULL\` — SQL 3-valued logic makes the entire query silently return ZERO rows! Use \`NOT EXISTS\`.

**Quick self-check.** Why does putting a filter on the right-hand table inside \`WHERE\` instead of \`ON\` turn a \`LEFT JOIN\` into an \`INNER JOIN\`?`,
      },
    ],
    worked: [
      {
        title: "Worked: a join inflates an order total, then a pre-aggregated step fixes it.",
        body: `Tiny dataset: orders are (id 10, customer 1, order_total 100) and (id 11, customer 1, order_total 10). Order items are (order 10, amount 60), (order 10, amount 40), and (order 11, amount 10), where item amounts sum to each order total. A tempting query joins orders to items and writes SUM(o.order_total), expecting 110.

Step one, inspect joined rows: order 10 appears beside its two items, and order 11 appears beside its one item, giving three joined rows. Step two, sum the copied order totals across those rows: 100 plus 100 plus 10 equals 210, which is wrong. Fix: aggregate items first in a CTE named item_totals that groups by order_id and sums amount, giving order 10 equals 100 and order 11 equals 10 with one row per order.

Step three, join orders to item_totals and sum either order_total or the pre-aggregated amount; both give 110. The repair works because the many side was collapsed before any parent value was summed.`,
      },
      {
        title: "Worked: running invoice totals per customer with a tie-breaker.",
        body: `Tiny dataset of invoices (id, customer_id, invoiced_on, amount): (101, 7, 2026-01-05, 10000), (102, 7, 2026-01-20, 5000), (103, 7, 2026-02-02, 20000), (201, 9, 2026-01-07, 7000), and (202, 9, 2026-01-07, 3000), amounts in cents. Query intent: keep every invoice and add a running total per customer. CTE step one selects the five invoice rows unchanged.

Step two applies SUM(amount) OVER (PARTITION BY customer_id ORDER BY invoiced_on, id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW). Walk customer 7: invoice 101 accumulates 10000; invoice 102 accumulates 15000; invoice 103 accumulates 35000. Walk customer 9: invoice 201 on 2026-01-07 accumulates 7000; invoice 202 shares the date, and id order places it second, so it accumulates 10000.

Without the id tie-breaker, invoices 201 and 202 could accumulate in either sequence because their dates tie. The final result has five rows, one per invoice, with partition restarting at each customer.`,
      },
      {
        title: "Worked: a recursive CTE lists an organisation tree with depths.",
        body: `Tiny dataset of employees (id, name, manager_id): (1, Ada, NULL), (2, Ben, 1), (3, Cy, 1), (4, Di, 2), (5, Eli, 2), and (6, Fay, 4). Intent: show every employee with reporting depth below Ada. Anchor step: select id, name, and depth 1 from employees where manager_id IS NULL, returning Ada alone.

Recursive step: select each employee whose manager_id equals an id already in the growing result, with depth increased by one. First iteration adds Ben and Cy at depth 2. Second iteration adds Di and Eli at depth 3 because their manager Ben is present, and no new row for Cy because Cy has no reports in the dataset.

Third iteration adds Fay at depth 4 under Di. Fourth iteration finds no employees managed by Fay, so recursion stops. Final named result lists six rows ordered by depth then name if the main query asks for that display order. Guard added for safety during learning: a depth below a stated bound, because cyclic manager data in broken production data would otherwise repeat forever.`,
      },
    ],
    exam: [
      {
        question: "Scenario: Finance asks for the single most recent invoice per customer, including its amount. A teammate joins a MAX(invoiced_on) subquery back to invoices and returns extra rows on busy days. Diagnose and give the correct approach.",
        answer: `Diagnosis: several invoices can share the maximum date per customer, and joining on date alone keeps every tied invoice, so the result contains more than one row per customer and disagrees with the single-invoice requirement. Correct approach: define the ordering completely, newest invoiced_on first and highest id as a stated tie-breaker, compute ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY invoiced_on DESC, id DESC) in a CTE, then filter to row number 1 in the main query. The wrong approach fails because MAX answers when, not which row; the window rank answers which row under an explicit tie policy, and the tie policy must be agreed with finance before coding.`,
      },
      {
        question: "Scenario: A deduplication job must keep the earliest copy of each imported invoice, identified by external_reference, and list later copies for review. A teammate uses SELECT DISTINCT external_reference and loses amounts and import times. Give the correct approach.",
        answer: `Correct approach: in a CTE, compute ROW_NUMBER() OVER (PARTITION BY external_reference ORDER BY imported_at, id) over all imported invoices, where imported_at is the import timestamp and id breaks ties deterministically. The main query selects row number 1 as the keeper list and a separate query selects row numbers above 1 as duplicates for review. Wrong approaches fail for distinct reasons: DISTINCT collapses rows anonymously and discards the columns needed to identify any specific copy, while GROUP BY with MIN(imported_at) cannot recover the whole earliest row without a further join that again admits ties. The partition states the identity rule and the order states the keeper rule explicitly.`,
      },
      {
        question: "Scenario: Operations wants each daily revenue row enriched with the previous day total for the same store, showing a gap day as no previous value rather than borrowing another store value. A teammate self-joins on yesterday date and misses month boundaries. Give the correct approach.",
        answer: `Correct approach: first build a daily CTE with one row per store and day, summing revenue and including gap handling agreed with operations, such as generating calendar days per store or leaving absent days absent. Then apply LAG(daily_revenue) OVER (PARTITION BY store_id ORDER BY day) to read the preceding row within the same store sequence. A missing calendar day produces NULL from LAG when the prior row is a gap marker, or the prior present day when gaps were intentionally omitted, and that choice is documented. The self-join fails because date arithmetic across month ends and store boundaries must be encoded by hand for every gap pattern, while the window form states partition and sequence once and applies the boundary rule uniformly.`,
      },
    ],
    cheat: [
      "Join cardinality first: one-to-many copies parent values onto each child row.",
      "Aggregate the many side before summing parent totals, or totals inflate.",
      "Outer-join qualifying filters belong in ON when unmatched rows must survive.",
      "CTE = named step; WITH RECURSIVE needs anchor, recursive step, stop guard.",
      "Window keeps rows: OVER (PARTITION BY group ORDER BY sequence, tie-breaker).",
      "ROW_NUMBER breaks ties; RANK shares and skips; DENSE_RANK shares without gaps.",
      "LAG and LEAD read neighbours inside partition order, never across partitions.",
      "ROWS counts physical rows; RANGE includes peers with equal order values.",
      "Default cumulative frame is RANGE to current-row peers; state ROWS explicitly when row-by-row is meant.",
      "Hand-check joins on three rows before trusting aggregates over thousands.",
    ],
    recap: `Advanced SQL querying becomes reliable when row counts are predicted: joins multiply rows through matching pairs, so parent values must be aggregated on the many side before summing. CTEs turn tangled questions into named, checkable steps, and recursive CTEs walk hierarchies until a guard stops them. Window functions keep every row while adding partition summaries, neighbouring values, and ranks, when partition, ordering, and tie-breakers are explicit.

Frames bound which rows feed each calculation, with ROWS counting rows and RANGE grouping peers by ordering value. These tools answer running-total, latest-row, and month-over-month questions without surprises.`,
    code: {
      title: "Running total per customer, kept beside each invoice",
      language: "sql",
      code: `WITH ranked AS (
  SELECT id, customer_id, invoiced_on, amount_cents,
         SUM(amount_cents) OVER (
           PARTITION BY customer_id
           ORDER BY invoiced_on, id
           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
         ) AS running_total
  FROM invoices
)
SELECT id, customer_id, invoiced_on, amount_cents, running_total
FROM ranked
ORDER BY customer_id, invoiced_on, id;`,
      explanation: `PARTITION BY restarts the sum per customer, ORDER BY invoiced_on and id makes sequence deterministic on tied dates, and the ROWS frame accumulates one physical row at a time; every invoice row survives with its running total beside it.`,
    },
    diagram: {
      title: "From rows to named steps to windowed rows",
      caption: "CTEs stage the work; windows enrich without collapsing.",
      mermaid: `flowchart LR
 A[Base tables] --> B{Join cardinality check}
 B --> C[CTE named steps]
 C --> W[Window functions per partition]
 W --> R[One row per input row, enriched]`,
    },
  },
  "web-dev-data-and-persistence-indexing-and-explain-reading-postgresql-query-plans": {
    intro: `A library without a catalogue forces visitors to walk every shelf for one known book, and as the collection grows the walk becomes the visit. A table without a suitable index forces PostgreSQL to read every row for a selective question, and growth turns a tolerable scan into a page that waits while the database searches. An index is a catalogue structure inside the database that maps starting values to row locations, and EXPLAIN is the tool that shows which catalogue, if any, the planner actually used.

This lesson teaches you to read a PostgreSQL query plan as evidence, decide which index shape matches one real query, and prove the improvement with measured rows and time. After it, you will be able to distinguish a harmless full scan from a harmful one, order composite index columns from query predicates, spot stale statistics behind bad estimates, and remove indexes that charge write cost while serving no query.`,
    prereq: `Recall 'SQL and PostgreSQL': a B-tree index is a sorted shortcut, EXPLAIN shows the chosen plan, and EXPLAIN ANALYZE runs it with real timing. The single idea to carry forward is that the planner chooses a strategy from statistics and index availability, then the executor pays for that strategy row by row. If composite indexes or plan vocabulary feel unfamiliar, revisit 'SQL and PostgreSQL' first, especially its sections on indexes as sorted shortcuts and reading EXPLAIN ANALYZE like a story, before comparing scan types in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| B-Tree order | Keys sorted left-to-right in balanced tree leaves | O(log N) lookup + fast range scans |
| Selectivity | Indexes win when returning a small fraction of rows | Postgres rightly prefers Seq Scan for 50% of table |
| EXPLAIN ANALYZE | Shows estimated vs actual rows & buffer hits | Watch for huge est/actual mismatches |`,
    foundations: `A heap is the table storage holding rows in pages, where a page is a fixed-size block of data, commonly eight kilobytes in PostgreSQL configuration. An index is a separate sorted structure containing key values and pointers to heap rows; a B-tree keeps keys in sorted order across leaf pages linked for range walks, with internal pages guiding descent. A composite index contains several key columns in one declared order, and queries benefit following the leftmost-prefix rule: leading columns can be constrained alone, later columns help when earlier columns are constrained or ordered.

Selectivity describes how few rows a predicate keeps, stated here as an estimated fraction or count. The planner is the component that chooses scan and join strategies from statistics, meaning collected facts about value distribution such as histograms and most-common-value lists refreshed by ANALYZE. EXPLAIN prints the plan tree without running it; EXPLAIN ANALYZE runs it and adds actual rows, loops, timing, buffer counts, and memory or spill notes.

Each plan node shows a type such as Seq Scan or Index Scan, an estimated cost written as startup cost dot dot total cost in arbitrary planner units, estimated rows, and average row width. Assumptions: estimates depend on statistics freshness, index-only scans depend on the visibility map recording which heap pages contain only visible rows, and cost units compare plans within one database rather than measuring elapsed seconds directly.`,
    concepts: [
      {
        title: "An index trades write and storage cost for ordered jumps to matching rows.",
        body: `Mental model: the catalogue cards are sorted, so a librarian jumps near a surname instead of walking every shelf, and adding a new book requires filing a card in the right place. Formal rule: a B-tree index stores keys in sorted order pointing to heap rows, so equality lookup descends internal pages to a leaf neighbourhood, and range lookup then walks neighbouring leaves. Derivation: without an index, finding the few rows where customer_id equals one value requires visiting every heap page because rows are unordered by that value; with an index on customer_id, descent steps and leaf visits grow with tree depth rather than table size, which is why selective predicates improve sharply.

Trap: every insert and relevant update must also maintain each index, so a table carrying several unused indexes pays momentum on writes and storage while gaining nothing on reads. A second trap is expecting an index to rescue a query returning most of the table: when selectivity is low, reading the heap in order can beat scattered index lookups, and the planner correctly chooses a sequential scan. Judge an index by rows avoided and time removed on its target query, not by its mere existence.`,
      },
      {
        title: "Composite order follows the query: equality first, then range or sort, tie-breaker last.",
        body: `Mental model: catalogue cards sorted by surname then first name help every surname search and every full-name search, but not first-name searches alone, because filing begins with surname. Formal rule: in a composite B-tree, keys sort lexicographically by declared column order, so an index on (status, created_at, id) serves status equality alone, status equality with created_at range or ordering, and the full ordering with id breaking created_at ties. Derivation: lexicographic order groups all rows for one status together, inside that group orders by created_at, and inside equal timestamps orders by id; a predicate on created_at alone cannot jump to one group because many status groups each contain that date.

Trap: column order copied from table layout rather than query shape leaves the leading column unconstrained in the hot query, so the index exists yet the plan still scans. Put equality columns first in the order the query constrains them, place the range or sort column next, and append a deterministic tie-breaker when the sort can tie. Verify the choice with EXPLAIN ANALYZE on production-like statistics rather than asserting it from memory.

\`\`\`widget
{"kind":"sqlexplain","preset":"explain"}
\`\`\`

**Try it.** Toggle No Index, Composite \`(tenant_id, created_at DESC)\`, and Covering \`INCLUDE (total)\` to see \`Seq Scan\` drop from 412 ms to \`0.21 ms\`.`,
      },
      {
        title: "Read a plan from scan to join to sort, comparing estimated rows with actual rows.",
        body: `Mental model: a plan tree is a work order read from the leaves upward, asking at each station what was fetched, how pieces were combined, and where the hours went. Formal procedure: identify the scan type at the leaves, then join types combining inputs, then any sort or aggregate above them; at each node compare estimated rows with actual rows, inspect loops, and note buffers read from disk versus buffer hits in memory. Derivation: a nested loop performs its inner scan once per outer row, so total inner work multiplies by loops, while a hash join builds a hash table once for one side and probes it for the other; the same result can therefore carry very different costs depending on input sizes the planner estimated.

Trap: an estimated ten rows against an actual forty thousand means the planner reasoned about a different dataset, usually because statistics are stale after a bulk load, and index or join choices made on that estimate deserve distrust until ANALYZE refreshes the histograms. Fix order matters: refresh statistics first, re-read the plan, and only then add indexes or rewrite the query, because a fresh plan often chooses an existing index correctly.`,
      },
      {
        title: "Seq Scan is a diagnosis, not a verdict, and join choice follows input size and order.",
        body: `Mental model: walking every shelf is sensible when visitors want most of the collection, when the room is tiny, or when shelves are already in the needed order; it is wasteful when one known shelf mark would do. Formal rules: a Seq Scan reads the heap from start to finish, an Index Scan follows B-tree order and fetches heap rows, an Index Only Scan answers from index entries when stored columns cover the query and the visibility map allows it, and a Bitmap Heap Scan collects matching heap locations from an index then fetches pages in bulk. Derivation: for a small table the whole heap may be one page, so any index descent costs more than reading that page, and for a filter keeping half the rows, sequential page access beats random fetches.

Join choice follows the same economics: nested loops suit small outer inputs with indexed inner lookups, hash joins suit large unsorted inputs, and merge joins suit inputs already sorted on the join key. Trap: adding an index to eliminate every Seq Scan can slow small-table queries and still lose to the planner choice on large-table scans that return most rows.`,
      },
      {
        title: "Partial, covering, and expression indexes shape hot subsets instead of indexing everything.",
        body: `Mental model: a catalogue drawer holding only open tickets lets clerks ignore the archive of closed history, while a drawer card carrying every needed detail avoids a second trip to the shelf. Formal rules: a partial index includes only rows satisfying its WHERE predicate, so the query predicate must imply the index predicate for the planner to use it; a covering index adds INCLUDE columns stored at leaf level without participating in sort order, enabling index-only answers when visibility allows; an expression index stores a computed value such as lower(email) so a predicate applying that same expression can use the sorted shortcut. Derivation: open tickets may be a small fraction of all tickets, so indexing all rows charges storage and write cost for history nobody queries, while the partial structure stays small and cache-friendly.

Trap: a query whose predicate does not imply the partial predicate cannot use the index even when the shapes look similar, and case-insensitive lookup on lower(email) cannot use a plain email index because stored order follows original case. Build large indexes with CREATE INDEX CONCURRENTLY so reads and writes continue during construction, verify validity afterward, and prune indexes whose absence changes no plan on recorded hot queries.

> **Common traps.** Wrapping an indexed column in a function (\`WHERE LOWER(email) = $1\` or \`WHERE DATE(created_at) = ...\`) — Postgres cannot use a plain B-Tree index unless you create an expression index or use a range (\`created_at >= ... AND created_at < ...\`).

**Quick self-check.** For \`WHERE tenant_id = 7 ORDER BY created_at DESC\`, why should the composite index be \`(tenant_id, created_at DESC)\` and NOT \`(created_at DESC, tenant_id)\`?`,
      },
    ],
    worked: [
      {
        title: "Worked: turn a sequential scan on overdue invoices into an index jump.",
        body: `Query shape: SELECT id, due_date, total FROM invoices WHERE customer_id = 41 AND status = 'overdue' ORDER BY due_date LIMIT 50, against a large invoices table in this worked example. Step one, run EXPLAIN ANALYZE: the illustrative plan shows Seq Scan on invoices with a filter on both predicates, then Sort, then Limit, meaning the engine reads every row, keeps the matches, sorts all matches, and returns fifty. Step two, read the shape: customer_id equality, status equality, then due_date ordering, so the candidate index is on (customer_id, status, due_date).

Equality columns lead, the sort column follows, and due_date ties remain acceptable here because the query accepts any order among equal dates. Step three, build with CREATE INDEX CONCURRENTLY idx_invoices_customer_status_due ON invoices (customer_id, status, due_date), then run ANALYZE on invoices. Step four, re-run EXPLAIN ANALYZE: the example plan now walks the index in due_date order within the matching customer and status section and stops at the limit.

Proof is the changed node types plus rows removed by filter falling to near zero, not a claim remembered from elsewhere.`,
      },
      {
        title: "Worked: stale statistics choose the wrong join until ANALYZE repairs the estimate.",
        body: `Scenario step one: a nightly bulk import loads millions of waiting orders, then a dispatch report joins orders to customers and runs slowly. EXPLAIN ANALYZE in this worked example shows estimated rows near 200 for the waiting-orders side while actual rows are in the hundreds of thousands, and the planner picked a nested loop strategy suited to a small outer side. Step two, identify the cause before changing SQL: rows estimate versus actual rows diverge by orders of magnitude immediately after a bulk load, which points to stale histograms rather than a missing index.

Step three, run ANALYZE orders and re-run EXPLAIN ANALYZE unchanged otherwise. The refreshed statistics describe the waiting distribution, estimated rows move close to actual rows, and the planner selects a hash join for the large unsorted inputs. Step four, verify with buffers and execution time in the new plan and add a monitoring note: run ANALYZE after future bulk imports, or confirm autovacuum and autoanalyze settings match import volume.

The wrong first move would have been building an index to compensate for a planner that was reasoning about yesterday data; statistics repair removed the false premise underneath every later choice.`,
      },
      {
        title: "Worked: a partial index for open tickets and a covering index for a status list.",
        body: `Two query shapes share a tickets table with tenant_id, status, created_at, id, title, and requester_email. Shape one filters tenant_id equality and status equals open, ordered by created_at with id tie-breaker, over a history where most rows are closed. Candidate: CREATE INDEX CONCURRENTLY idx_tickets_open ON tickets (tenant_id, created_at, id) WHERE status = 'open'.

Step one, confirm the query predicate implies the partial predicate by including status equals open; step two, build concurrently; step three, EXPLAIN ANALYZE shows an index scan confined to the open section, and closed history no longer occupies this structure. Shape two is a status endpoint returning id, status, and created_at for one tenant. Candidate covering design: index on (tenant_id, status, created_at, id) with no extra columns because the index keys already contain every returned field.

EXPLAIN ANALYZE may show Index Only Scan after pages are marked all-visible by vacuum activity; before that marking, heap fetches can appear and are not proof the design failed. The lesson pairs efficiency with honesty: the plan node plus Heap Fetches together report whether memory answers came from the index alone.`,
      },
    ],
    exam: [
      {
        question: "Scenario: A hot query filters only on created_at, yet the team points at an existing index on (status, created_at) and expects relief. The plan still scans. Explain and fix.",
        answer: `Explanation: the index sorts first by status, so created_at values are grouped separately inside every status; a created_at-only predicate matches a slice in each status group and cannot jump to one contiguous section, following the leftmost-prefix rule. Fix options follow the real query inventory: if the query can honestly add status equality, keep the composite and constrain status; otherwise build an index leading with created_at, or leading with tenant when tenant equality is present, placing created_at next. The wrong approach fails because index existence is not index usability; order is usability. Confirm the fix by checking that rows removed by filter collapse and the scan node changes, rather than by noting that an index with the column somewhere now exists.`,
      },
      {
        question: "Scenario: After a weekend import, a report plan estimates 12 rows and runs a nested loop over a side that actually returns 90000 rows; times explode. What is the first move, and what move must wait?",
        answer: `First move: run ANALYZE on the affected tables and re-run EXPLAIN ANALYZE with no other change. A three-order estimate gap after bulk loading signals stale histograms and most-common-value statistics, so the planner sized joins for a dataset that no longer exists. Waiting move: adding indexes or rewriting joins must wait until the refreshed plan is read, because the fresh estimate may select a hash join or an existing index without new structures.

The premature index move fails because it spends write cost against a false premise and can mask the statistics pipeline fault that will recur after the next import. Record the estimate-versus-actual gap and the import time in the incident note so the recurrence is recognised quickly.`,
      },
      {
        question: "Scenario: A table carries nine indexes, writes are slowing, and the team proposes adding a tenth for a new dashboard query. How do you decide what to add or remove?",
        answer: `Decision procedure: list every index with its columns and predicate, map each to recorded hot queries from EXPLAIN ANALYZE evidence, and flag indexes with no serving query, near-duplicate leading columns, or partial predicates no query implies. For the dashboard query, design one index from its equality, range, and sort columns, build it concurrently, and prove the node change on that query. Removal candidates are dropped one at a time in reviewed releases while watching plans and write latency, because an index unused by sampled queries may serve a monthly job. The wrong approach, adding the tenth index while keeping all nine, fails because write maintenance is paid per index on every insert and update; relief for one read path bought with permanent write tax on every writer is the arithmetic that created the complaint.`,
      },
    ],
    cheat: [
      "Index = sorted B-tree shortcut to heap rows; writes pay maintenance per index.",
      "Composite order: equality first, then range or sort, id tie-breaker when sorts tie.",
      "Leftmost prefix: (a, b) serves a alone and a+b, not b alone.",
      "EXPLAIN = plan only. EXPLAIN ANALYZE = executed rows, loops, time, buffers.",
      "Compare estimated rows vs actual rows at every node; big gaps mean stale stats.",
      "Refresh with ANALYZE after bulk loads before adding indexes or rewriting SQL.",
      "Seq Scan is correct for tiny tables and filters keeping most rows.",
      "Partial indexes serve hot subsets when query predicate implies index predicate.",
      "Covering INCLUDE and index-only scans need visibility; check Heap Fetches.",
      "Expression indexes match predicates such as lower(email); build large indexes CONCURRENTLY and prune orphans with plan proof.",
    ],
    recap: `PostgreSQL work starts by reading the plan as evidence. A B-tree index gives jumps to matching heap rows, composite order follows equality then range or sort with a tie-breaker, and the leftmost-prefix rule explains which predicates each structure can serve. EXPLAIN ANALYZE reveals scan type, join strategy, estimated versus actual rows, loops, buffers, and sorts or spills, once stale statistics are repaired by ANALYZE.

Sequential scans suit small tables and filters, while partial, covering, and expression indexes shape subsets. Build indexes concurrently, prove changes in the plan, and remove structures taxing writes without serving queries.`,
    code: {
      title: "Build one queried index concurrently and prove it in the plan",
      language: "sql",
      code: `CREATE INDEX CONCURRENTLY idx_invoices_customer_status_due
  ON invoices (customer_id, status, due_date);
ANALYZE invoices;
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, due_date, total
FROM invoices
WHERE customer_id = 41 AND status = 'overdue'
ORDER BY due_date
LIMIT 50;`,
      explanation: `Equality columns customer_id and status lead, due_date supplies the requested order, CONCURRENTLY keeps the live table writable during the build, and EXPLAIN ANALYZE with BUFFERS proves whether the scan changed and where rows were removed.`,
    },
    diagram: {
      title: "Reading a plan node by node",
      caption: "Scan, join, sort: estimates versus actuals at each level.",
      mermaid: `flowchart TD
 L[Limit] --> S[Sort if needed]
 S --> J[Join strategy]
 J --> SC[Scan nodes]
 SC --> E[Estimated vs actual rows]`,
    },
  },
  "web-dev-data-and-persistence-mongodb-modelling-patterns-embed-or-reference": {
    intro: `Packing for a trip teaches a modelling lesson before any database is opened: clothes worn together go in one bag opened once, while shared equipment stays in a communal locker that many travellers use and update on separate schedules. MongoDB modelling asks the same packing question at record scale, because a document can carry nested copies inside it or point by identifier to a record elsewhere. The wrong packing shows up as screens waiting on extra fetches, counters drifting from their source lists, or one ever-growing document that every writer must contend over. After this lesson you will be able to decide embed versus reference from observed access patterns and lifecycles, apply subset, bucket, and computed-field patterns where a straight choice fails, design references that indexed queries can follow without surprises, and name the owner responsible for refreshing every copied value.`,
    prereq: `Recall 'MongoDB and Document Data': a collection holds documents, embedding nests a sub-document inside its parent, referencing stores an identifier, and single-document writes are atomic. The single idea to carry forward is that the aggregate boundary, meaning the group changed together, should follow how data is read and written together. If document shape, validation, or aggregation feels unfamiliar, revisit 'MongoDB and Document Data' first, especially its sections on modelling around read patterns and the aggregate as consistency boundary, before weighing unbounded growth in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Document basics | 16 MB max doc, atomic single-doc writes | Review MongoDB and Document Data |
| Cardinality | 1-to-few (embed) · 1-to-many (ref) · 1-to-squillions (parent ref) | Bucket time-series data |
| Read vs write ratio | Duplicating read-heavy fields speeds reads but costs fan-out writes | Extended Reference pattern |`,
    foundations: `A document is one BSON record in a collection, where BSON is MongoDB binary JSON-like storage with typed values such as ObjectId identifiers and Date values; _id names the document and is unique within its collection. Embedding stores a sub-document or array inside a parent document so one read returns the whole structure; referencing stores the target _id value in a field and requires a separate fetch or an application join. An aggregate is the set of data designed to be read and changed as one unit, and MongoDB guarantees atomicity for a single document, meaning readers see the state before a write or after it, never a half-written document.

A document has a hard size ceiling of sixteen megabytes in MongoDB, treated here as a design signal rather than a target, because arrays that grow without bound eventually approach operational limits and slow updates. An index is a B-tree structure over field values, with multikey behaviour for array fields creating entries per element, following precedence order like SQL composite indexes. Assumptions: referenced identifiers do not have database-enforced foreign-key action unless application code or validators maintain them, embedded copies can go stale until refreshed, and arrays intended for equality membership differ from arrays intended for ordered history.

Validators and indexes should reflect the chosen boundary, because structure alone cannot keep copied summaries honest across every writer path.`,
    concepts: [
      {
        title: "The access pattern draws the boundary, and entity purity does not.",
        body: `Mental model: packing follows the trip itinerary, so items needed together at one stop travel together even when a warehouse catalogue would file them apart. Formal rule: list the hottest reads and writes first, record which fields each operation needs together, and place data sharing that togetherness inside one aggregate unless growth or sharing forbids it. Derivation: an order confirmation screen fetches order, shipping address, and line items on every view, so embedding those items saves repeated fetches and lets one atomic write create the whole purchase record; a reporting entity diagram drawn without those operations often separates the same facts into three collections and then pays lookup or round-trip cost on every screen.

Trap: copying a relational entity list into collections one-for-one recreates joins MongoDB modelling exists to avoid on hot paths, while the opposite trap, embedding everything that mentions a parent, creates documents carrying years of history nobody reads together. Evidence discipline settles disputes: name the operation, its fields, its frequency, and its change moments, then draw the document around answers that recur. Revisit the boundary when access patterns change, because a boundary drawn for checkout may be wrong for a later analytics screen.`,
      },
      {
        title: "Embed when data is bounded, co-read, and co-written; one read and one atomic write follow.",
        body: `Mental model: clothes in one bag are opened, worn, and repacked together, so the bag is the natural unit of handling. Formal conditions: embed a sub-document when it is read with its parent in the dominant operations, changed at approximately the same moments by the same actors, and bounded by a business rule that caps its size, such as the lines on one order or the address snapshot attached to one shipment. Derivation: one indexed fetch returns parent and embedded children in a single document read, and one conditional update can modify parent fields and embedded array elements atomically, eliminating a class of half-applied changes that a two-collection write would need transactions or repair jobs to handle.

Trap: bounded is a promise that must be enforced, not a hope attached to current data volume; a comments array described as small today becomes a contention and size problem once a popular post attracts years of replies. Name the bound, enforce it with validation or trimming rules where the business allows, and monitor document size growth for embedded arrays. When any condition fails repeatedly, move that part to a reference and keep only a deliberate summary inside the parent.

\`\`\`widget
{"kind":"txisolation","preset":"mongo"}
\`\`\`

**Try it.** Apply the Embed-vs-Reference rule to bounded 1-to-few vs unbounded 1-to-many access patterns.`,
      },
      {
        title: "Reference when data is unbounded, shared, or independently alive; pointers transfer the work.",
        body: `Mental model: shared equipment in a communal locker serves many travellers, each checking it out on separate schedules, so ownership and return rules matter more than carrying convenience. Formal conditions: reference a record when its count can grow without a dependable bound, when many parents point at the same record, or when it follows its own lifecycle of creation, pagination, moderation, deletion, and audit. Derivation: a product catalogue entry renamed once must appear renamed everywhere, so storing catalogue facts once in their own collection and referencing product id from orders prevents hundreds of stale embedded copies; likewise a comment collection indexed by post id and creation time serves paging without reading an entire post document.

Trap: references carry no automatic foreign-key action in ordinary MongoDB modelling, so deleting a referenced product can strand order pointers unless application code, validators, or cleanup jobs enforce the rule. Cost also moves rather than vanishes: hot screens need indexed reference lookups, batches fetched with one query for many ids, or deliberate summaries, and code must state which mechanism each screen uses. Reference is correct when lifecycle independence outweighs the extra fetch discipline.`,
      },
      {
        title: "Subset, bucket, and computed patterns rescue designs where one extreme fails.",
        body: `Mental model: when a full bag is too heavy and a locker trip is too slow, travellers carry a small kit for the day and leave bulk equipment stored, returning to refill the kit from the locker. Formal patterns: the subset pattern embeds a bounded latest few items plus a maintained count while the full collection remains the source; the bucket pattern groups many small events into bucket documents keyed by owner and time window, each holding a bounded entries array; computed fields store maintained totals such as comment counts beside the parent. Derivation: embedding all comments fails on growth, yet a post listing needs only the newest three and a count for most views, so latest-three plus count answers the hot path while the comments collection answers paging and moderation.

Bucketed sensor readings similarly turn thousands of tiny documents into bounded daily buckets that range queries scan efficiently. Trap: every hybrid copy needs a named refresh rule, executed in the same operation or by a proven background job, plus reconciliation checks, because an ownerless copied count drifts silently. Choose the pattern from the failure being repaired: subset for preview speed, bucket for many small events, computed fields for totals read far more often than the underlying list changes.`,
      },
      {
        title: "Many-to-many and polymorphic references need index and validation discipline from the first schema.",
        body: `Mental model: a communal locker system needs a sign-out ledger, because many members borrow many shared items and any borrower may affect any item record. Formal rules: model many-to-many links either as reference identifiers on one side with an index supporting the dominant lookup direction, as a dedicated link collection when the link itself carries facts such as role or granted-at, or as bounded identifier arrays when membership stays small and is read with the parent. Derivation: querying all tags on one post favours tag identifiers stored on the post with a multikey index, while querying all posts for one tag additionally needs an index beginning with the tag field or a link collection indexed in both directions.

Trap: embedding an unbounded followers array on a user document makes every follow operation rewrite a growing document and eventually threatens size limits, whereas referencing follower documents indexed by followed user id scales by adding records. Polymorphic references, where one field can point at different collections by type, need an explicit type field beside the identifier and validation that the pair is coherent. Design the dominant lookup direction first, index that direction, and document the costly reverse direction as a deliberate job or a second maintained structure.

> **Common traps.** Blindly normalizing MongoDB into 12 SQL-style collections and running \`$lookup\` joins on every request — paying join overhead without relational foreign-key guarantees.

**Quick self-check.** In an e-commerce app, why is it smart to embed the \`priceAtPurchase\` snapshot inside each \`order.items[]\` rather than referencing \`products.currentPrice\`?`,
      },
    ],
    worked: [
      {
        title: "Worked: a blog post embeds a preview and references the full comment stream.",
        body: `Access patterns first: the feed reads posts with author display name, comment count, and newest comments; the article page pages comments oldest-first; moderators delete individual comments. Dataset sketch: one post document carries _id, title, author summary as an embedded object with id and displayName, commentCount 128, and recentComments holding the newest three comment summaries. Full comments live in a comments collection with fields postId, author displayName, body, and createdAt, indexed by { postId: 1, createdAt: 1 }.

Step one, feed read: one indexed post fetch returns count and preview with no comment collection query. Step two, add comment: insert the comment document, increment commentCount on the post, and push the new summary into recentComments trimmed to three, recording that the writer performs these steps as one application operation with a repair path if interrupted. Step three, article paging: query comments by postId sorted by createdAt with a limit, never loading the post history.

The boundary follows lifecycle: preview data bounded and co-read stays embedded, unbounded independently moderated comments are referenced in full.`,
      },
      {
        title: "Worked: an order embeds purchase-time snapshots and references the live catalogue.",
        body: `Access patterns: checkout creates an order once; order history shows what was bought and at which price; catalogue prices and names change for future buyers without rewriting history. Design: an orders document carries customerId as a reference to the customers collection, shipping address embedded as captured at purchase, and items embedded as an array of snapshots, each with productId, product name as sold, quantity, and unit price in integer cents. The products collection remains the live source for currently listed name, price, and stock status.

Step one, checkout writes one order document atomically with snapshots copied from the catalogue at that moment. Step two, history reads one order document and prints snapshot values, correctly preserving a discontinued name spelling. Step three, a catalogue rename updates only the product document; old orders keep their historical snapshot by design, and reports needing current catalogue state join by productId deliberately.

Wrong alternative considered: referencing products for every order-history field would rewrite history whenever merchandising edits a name, while embedding live stock counts would go stale immediately. Snapshot purpose, not habit, decides each field.`,
      },
      {
        title: "Worked: bucketed readings turn thousands of tiny events into bounded day documents.",
        body: `Access pattern: a device emits a reading every minute, dashboards read one device-day at a time, and clinicians export a date range. The unbounded alternative stores one document per reading, giving 1440 tiny documents per device per day before any growth in fleet size. Bucket design: a readings bucket document carries deviceId, day as a date value, and an entries array whose elements hold minute offset, heart rate, and battery percent; a schema rule bounds entries to the minutes in one day.

Step one, ingestion finds or creates the bucket for device and day with an upsert keyed by a unique compound index on deviceId and day. Step two, appends push an entry and update array size implicitly through the same document write, keeping each day to one indexed fetch for dashboard reads. Step three, range export queries buckets by deviceId and day range, then streams entries in stored order.

Trade-off recorded: writing a bucket contends among rapid appends to the same day document more than separate documents would, accepted here because read locality and document count dominate, with monitoring on write conflicts. If append contention rose, smaller buckets by hour would be the next refinement.`,
      },
    ],
    exam: [
      {
        question: "Scenario: A team embeds every comment inside its post document because early posts had few replies. A viral post now renders slowly and follow-up writes time out. Diagnose and redesign.",
        answer: `Diagnosis: comments proved unbounded and independently paged and moderated, violating the conditions for embedding; every comment write rewrites a growing post document, reads drag full history for preview screens, and size limits approach as replies accumulate. Redesign: move full comments to a comments collection indexed by postId and createdAt, keep commentCount and the newest three summaries embedded on the post as the subset pattern, and iterate a migration that copies existing embedded comments in batches while dual-reading or counting during transition. The wrong repair, raising timeouts or trimming old comments away, fails because it preserves the boundary error and destroys data the article page legitimately needs. Lifecycles, not early volume, decide the boundary.`,
      },
      {
        question: "Scenario: Support reports that a renamed product still shows its old name on some past orders, while finance insists order history must show the price actually charged. Resolve the apparent conflict in the model.",
        answer: `Resolution: separate snapshot fields from live fields deliberately. Embed on each order the name as sold and unit price charged, because history and billing must preserve purchase-time values; reference productId for current catalogue state such as availability or present name when a screen truly needs the live value, fetched or displayed in a clearly labelled current field. The conflict dissolves because the two questions were different: what did the buyer see and pay, versus what is true in the catalogue now.

Wrong approaches fail symmetrically: embedding live price corrupts billing history when prices change, while referencing live name for history rewrites receipts whenever merchandising edits a label. Paid amounts stay in integer minor units inside the snapshot.`,
      },
      {
        question: "Scenario: A user document embeds followerIds array, and accounts with many followers suffer slow updates and looming size trouble. Give the redesign and its query consequences.",
        answer: `Redesign: store follow relationships in a follows collection with followerId, followedId, and createdAt, backed by indexes in the directions the product queries, such as followedId for listing an account audience and followerId for listing whom a user follows. User documents keep only bounded summaries such as followerCount maintained by the follow and unfollow operations. Query consequence: audience screens pay an indexed follows query instead of reading one huge user document, and counts come from the maintained field or an indexed count query agreed with product. The embedded-array approach fails because growth lives inside the most-written document, every follow rewrites all prior followers, and the sixteen-megabyte ceiling becomes a scheduled outage for popular accounts.`,
      },
    ],
    cheat: [
      "List hot reads and writes first; togetherness draws the aggregate boundary.",
      "Embed when bounded, co-read, co-written; enforce the bound explicitly.",
      "Reference when unbounded, shared, or independently alive; index the lookup direction.",
      "Subset pattern: bounded latest few plus maintained count; collection holds truth.",
      "Bucket pattern: bounded time-window documents for many small events.",
      "Computed fields need a named refresh owner and reconciliation check.",
      "Snapshots preserve purchase-time facts; references serve live current state.",
      "References have no automatic foreign-key action; application rules must maintain them.",
      "Unique compound indexes guard bucket keys; monitor document size and contention.",
      "Many-to-many direction decides index order; reverse lookups may need link collection.",
    ],
    recap: `MongoDB modelling is packing by access pattern and lifecycle rather than by entity catalogue. Embedding delivers locality and single-document atomicity for data that is bounded, co-read, and co-written. Referencing fits unbounded, shared, and independently alive records, at the price of indexed lookups and pointer integrity.

Subset, bucket, and computed-field patterns handle previews, event volume, and totals through copies with named refresh owners and reconciliation. Purchase-time snapshots belong in orders while catalogue facts stay referenced, and many-to-many designs index the dominant direction first. Document size, contention, and copies are monitored, so boundaries move with access patterns.`,
    code: {
      title: "Create an order with embedded snapshots and a customer reference",
      language: "javascript",
      code: `const order = {
  customerId: customerObjectId,
  status: 'placed',
  shippingAddress: { city: 'Leeds', postcode: 'LS1 1AA' },
  items: [
    { productId: productObjectId, nameAsSold: 'Trail Shoes', quantity: 2, unitPriceCents: 4999 }
  ],
  totalCents: 9998,
  placedAt: new Date()
};
await db.collection('orders').insertOne(order);`,
      explanation: `Shipping details and purchase-time item snapshots travel inside the order document for one atomic create and faithful history, while customerId references the live customer record owned elsewhere.`,
    },
    diagram: {
      title: "Embed, reference, or hybrid by lifecycle",
      caption: "Bounded and co-written embeds; independent lifecycles reference; previews hybridise.",
      mermaid: `flowchart LR
 Q[Access pattern] --> B{Bounded and co-read?}
 B -->|yes| E[Embed in aggregate]
 B -->|no| R[Reference by identifier]
 B -->|preview need| H[Subset plus source collection]`,
    },
  },
  "web-dev-data-and-persistence-redis-in-depth-data-structures-eviction-and-cache-stampedes": {
    intro: `A workshop wall holds pegboards where each tool hangs on a shaped hook: wrenches on wrench hooks, clamps on clamp rails, and a labelled bin for screws, because the right holder makes the right tool reachable in one motion. Redis is that wall for shared application state, offering several shaped structures rather than one generic shelf. Trouble arrives in three familiar costumes: a value stored in the wrong structure forces slow whole-value transfers, a memory limit silently evicts the wrong keys, and a popular cached answer expiring at once sends a crowd to the database together. After this lesson you will be able to choose a Redis structure from the operation it must perform, set expiry and eviction policy per role instead of per server habit, and break a cache stampede with coordinated refill behaviour that the database can survive.`,
    prereq: `Recall 'Redis and Caching': Redis commands run atomically on one thread, strings hold counters and payloads, sorted sets order by score, streams persist events, and cache-aside reads database truth on a miss. The single idea to carry forward is that the structure must match the server-side operation, while TTL, meaning time to live, bounds how long a derived value may be trusted. If cache-aside, TTL, or lock vocabulary feels unfamiliar, revisit 'Redis and Caching' first, especially its sections on choosing structures by operation and cache-aside stampede control, before weighing eviction duties in this lesson.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Redis basics | O(1) hash/string ops, O(log N) sorted sets | Review Redis and Caching |
| Eviction policies | \`allkeys-lru\` / \`allkeys-lfu\` for caches; \`noeviction\` for queues | Never mix cache & queue in one Redis! |
| Stampede defense | Singleflight mutex + TTL jitter + probabilistic early refresh | Prevents DB meltdowns |`,
    foundations: `A key is a string name addressing one Redis value, and commands execute on a single-threaded command loop so each individual command runs without interleaving from another command. Strings store one value and support atomic increment operations; hashes store field-value pairs for one logical record and support reading one field; lists store ordered elements for queues and capped feeds; sets store unique members for membership and intersection tests; sorted sets store unique members each with a numeric score, ordered by score then member, supporting rank and range-by-score queries; streams store append-only entries with identifiers and consumer groups tracking delivery. TTL is an expiry duration in seconds or milliseconds after which Redis deletes the key; EXPIRE sets it and PERSIST removes it.

Eviction occurs when memory reaches the configured maxmemory limit; policies include noeviction refusing writes, allkeys-lru and allkeys-lfu choosing among all keys by recency or frequency, volatile-lru, volatile-lfu, volatile-random, and volatile-ttl choosing only among keys carrying TTLs, and allkeys-random ignoring usage. LFU means least frequently used. Assumptions: one-command atomicity does not make a multi-command sequence atomic, approximate structures such as HyperLogLog trade exactness for memory, and eviction policy applies server-wide unless roles are separated by instance, memory budget, or key discipline.

Key naming should encode tenant, role, and resource so operators can audit families during incidents and targeted fixes remain possible under pressure.`,
    concepts: [
      {
        title: "Choose the structure by the server-side operation and its cost, never by storage habit.",
        body: `Mental model: a wrench hook works because torque, shape, and reach match the tool, while the same wrench in a screw bin forces digging through unrelated parts. Formal rule: name the operation first, then pick the structure whose native command performs that operation on the server, such as HGET for one hash field, ZREVRANGE for top leaderboard members by score, SINTER for members present in several sets, and INCR for an exact string counter. Derivation: downloading a whole hash or sorted set, mutating it in application memory, and uploading it back pays transfer cost proportional to size and opens an interleaving window where another instance changes the value, whereas the native command computes inside Redis and returns only the answer.

Trap: storing a leaderboard as a list updated by application sorting collapses as membership grows, because every score event drags the whole board across the network. A second trap is treating every record as a JSON string: field-level hash access becomes impossible, and partial updates rewrite whole payloads. Cost awareness completes the choice: sorted sets need a score chosen as the ordering quantity, sets need membership semantics, and streams need consumer discipline, so the operation statement must include ordering, uniqueness, and durability needs before any command is written.`,
      },
      {
        title: "Expiry is a load policy: TTL, jitter, and stale grace decide who visits the database and when.",
        body: `Mental model: library notices expire on stated dates, and a wise desk staggers renewal dates so the morning queue never contains every borrower at once. Formal rules: every derived cache key carries a TTL sized to staleness tolerance, jitter adds a per-key random offset inside a stated range, and stale grace keeps the previous value readable for a short extra period while one refill proceeds. Derivation: keys written together with identical TTLs expire together, converting one fill event into a synchronized miss wave; spreading expiry across a jitter window turns that wave into a thin stream of independent refills the database absorbs gradually.

Trap: extending TTL to avoid expiry merely postpones synchronization and sells stale answers longer than the business accepted, while omitting TTL lets dead keys accumulate until eviction chooses victims under pressure. A measured pattern sets base TTL from change frequency, adds jitter proportional to fill cost, serves stale value only inside a declared grace bound with a visible metric, and deletes the key on write so the next read refills from fresh truth. Expiry arithmetic belongs in runbooks alongside hit ratio and fill latency, because a cache whose expiries collide is a scheduled database incident with a known timestamp.

\`\`\`widget
{"kind":"txisolation","preset":"stampede"}
\`\`\`

**Try it.** Toggle Plain Cache-Aside vs Singleflight Lock + TTL Jitter to see how request coalescing protects Postgres when a hot key expires.`,
      },
      {
        title: "A stampede is a coordinated miss, and one elected refiller breaks the coordination.",
        body: `Mental model: when the notice board goes blank, every office worker walks to the archive together unless one runner is sent and the others wait at the board with the old copy. Formal mechanisms: single-flight elects one filler through a short lock key acquired by SET with NX and PX options plus a unique token, losers wait briefly, poll for the filled value, or serve stale grace data; probabilistic early refresh lets a near-expiry read trigger refill before the key vanishes. Derivation: without election, N concurrent misses launch N identical database computations and N writes of the same value, multiplying load at the exact moment the cache proves most valuable; with election, database work collapses to one computation while waiting requests pay a bounded delay instead of duplicate queries.

Trap: lock expiry shorter than refill duration lets a second filler start mid-computation, so the lock TTL must exceed expected fill time with margin, and release uses a compare-and-delete script so an expired holder never deletes a successor token. Trap two: waiting without a timeout converts a database outage into hanging requests, so waiters fall back to stale data or a capped direct query with clear metrics. Election reduces duplicate work; it does not make the underlying query fast, which still needs its own index and budget.`,
      },
      {
        title: "Eviction policy decides what memory pressure sacrifices, so separate roles before choosing it.",
        body: `Mental model: a storage room cleared during a rush must know which shelves may be emptied, because discarding labelled reference binders during a fire drill differs from discarding yesterday fair flyers. Formal rules: allkeys policies may evict correctness keys such as locks, sessions, and rate-limit counters when memory fills, volatile policies evict only keys carrying TTLs, and noeviction refuses new writes rather than dropping data. Derivation: a pure cache instance benefits from allkeys-lru because every key is rebuildable from the database, while a shared instance hosting locks without TTL discipline can lose a lock key silently under cache pressure, breaking mutual exclusion with no error in application logs.

Trap: setting maxmemory by habit and discovering the policy during an incident, when eviction counts rise while dashboards labelled only Redis health stay green. Professional separation gives each role a contract: cache instances sized generously with allkeys-lru and alerting on evictions, correctness keys either TTL-attached under a volatile policy or isolated on a noeviction instance with durable persistence, and every key family carrying an explicit TTL or persistence decision. Size memory so steady state stays below the limit; eviction is an emergency valve for caches, never a quiet storage plan for state the business cannot rebuild.`,
      },
      {
        title: "Persistence and replication protect roles differently, and neither replaces a backup or a correct lock.",
        body: `Mental model: a corkboard photograph helps reconstruct the board after a fall, while a courier ledger proves what was actually sent; confusing the photograph with the ledger causes disputes. Formal rules: RDB snapshots periodically save memory state to disk and favour fast restart with possible loss since the last snapshot, AOF append-only file logging records writes with fsync choices bounding loss, replication copies commands to replicas for failover, and backups produce restorables copies tested by restore drills. Derivation: a cache can lose everything and refill from the database, a session store losing state logs users out visibly, and a stream carrying jobs must not acknowledge work it cannot recover, so one persistence setting for all roles misallocates cost and risk.

Trap: believing a replica is a backup, when a mistaken FLUSHALL or corrupt write replicates in the same manner as honest traffic, and believing a lock survives eviction or failover, when expiry races and key loss can free the protected section early. Correctness for locks lives in the protected resource through conditional transitions, unique constraints, idempotency keys, or fencing tokens checked by that resource. Choose persistence per role, rehearse restore for the roles that need it, and state in writing what may be lost when Redis restarts, so operators meet the planned behaviour instead of inventing it during the outage.

> **Common traps.** Putting both ephemeral cache keys and durable job queues in the same Redis instance with \`allkeys-lru\` eviction — under memory pressure, Redis silently evicts queued payment jobs!

**Quick self-check.** Why does adding \`±15%\` random jitter to cache TTLs prevent periodic latency spikes?`,
      },
    ],
    worked: [
      {
        title: "Worked: commands for a weekly leaderboard, a capped feed, and exact versus estimated counts.",
        body: `Tiny dataset: during a contest week, player Ana scores 120, Ben scores 95, and Cy scores 95, with a later event raising Ben by 10. Step one, ZADD contest:week with score-member pairs puts Ana at 120, Ben at 95, and Cy at 95 in one sorted set. Step two, ZINCRBY contest:week 10 Ben raises Ben to 105 server-side in one command.

Step three, ZREVRANGE contest:week 0 2 WITHSCORES returns Ana 120, Ben 105, then Cy 95 for the podium, where equal scores order by member name under Redis sorted-set rules and display code must not invent a tie-break the structure does not promise. Step four, feed duty uses a list: LPUSH feed:tenant7 with each event text, then LTRIM feed:tenant7 0 99 caps memory at the newest one hundred entries, and LRANGE reads a page without transferring older history. Step five, distinct entrants for a rough banner use PFADD on a HyperLogLog key per event and PFCOUNT for an estimate within the structure error band, while prize payout counts require an exact set or database count because payment cannot spend an estimate.

Each structure earned its place from the operation named before storage.`,
      },
      {
        title: "Worked: expiry arithmetic and single-flight refill for a hot dashboard key.",
        body: `Scenario: a tenant dashboard summary key is filled at 10:00 with base TTL 300 seconds and is read by many instances. Step one, jitter: the filler adds random jitter from 0 to 60 seconds, giving this key an actual expiry between 10:05:00 and 10:06:00, while other summaries filled at the same moment spread across other seconds in that minute. Step two, at expiry, suppose forty requests arrive before any refill completes.

Step three, election: the first request performs SET dashboard:tenant7:lock with a unique token, NX, and PX 8000, expecting refill work under eight seconds; the token attempt succeeds for one request and returns not OK for the rest. Step four, losers either serve the stale grace copy kept under a sibling key if policy allows, or poll the main key at short intervals up to a two-second budget before falling back to a capped database query. Step five, the elected filler loads the summary, SETs the main key with a newly jittered TTL, and releases the lock through a token-checked script.

Database computations for the burst fall from forty identical loads to one elected load in this scenario accounting, and metrics record waiters, stale serves, and lock contention so operators can tune the wait budget from evidence.`,
      },
      {
        title: "Worked: an eviction incident on a shared instance, repaired by role separation.",
        body: `Incident reconstruction: one Redis instance hosts cache summaries, login sessions, payout locks, and rate-limit counters. Cache volume grows after a launch, memory reaches maxmemory, and allkeys-lru evicts least recently used keys across every family. Step one, symptoms: users are logged out in waves, two payout attempts run concurrently, and limiter counters reset, while application logs show no Redis errors because eviction is silent.

Step two, evidence check: evicted_keys metrics climb, keyspace inspection shows lock and session families shrunk, and cache hit ratio falls as collateral damage. Step three, immediate containment: raise maxmemory where host capacity honestly allows, pause the cache population growth if needed, and inspect which families carry TTLs. Step four, structural repair: move sessions, locks, and limiters to a separate instance or instance class with volatile policy discipline or noeviction plus persistence matched to role, keep the large cache instance on allkeys-lru with alerting, and give cache keys jittered TTLs.

Step five, correctness follow-through: payout safety now also rests on database conditional transition and provider idempotency key, so a future lock loss degrades to duplicate prevention at the resource rather than duplicate payment. The wrong repair, raising TTLs everywhere, fails because locks must expire for crash recovery and sessions must expire for security, while cache pressure remains unbounded.`,
      },
    ],
    exam: [
      {
        question: "Scenario: A hot key expires and database CPU spikes as hundreds of instances recompute one summary. The team proposes doubling TTL and adding client retries. Explain why that response fails and give a sound design.",
        answer: `Why the proposal fails: doubling TTL delays the next collision without breaking coordination, and client retries multiply simultaneous misses against the same unfilled key, raising load precisely when the database is weakest. Sound design: keep TTL sized to staleness tolerance with per-key jitter, elect one filler with a token lock whose PX exceeds expected refill time, let losers serve declared stale grace or poll briefly with a bounded fallback, and refresh popular keys before expiry through probabilistic early refill when telemetry shows synchronized demand. Release uses token compare-and-delete.

Wrong alone, TTL length is a calendar decision; stampede control is a coordination decision, and only election plus jitter plus bounded waiting changes burst behaviour. Metrics must show DB computations per expiry falling toward one.`,
      },
      {
        question: "Scenario: Operators find payout locks occasionally vanishing on a busy shared Redis server, and duplicate payout attempts begin. Name the mechanism and design the fix.",
        answer: `Mechanism: memory pressure under an allkeys eviction policy evicted lock keys regardless of role, silently breaking mutual exclusion while logs stayed clean. Fix in layers: separate correctness keys from the bulk cache by instance or memory budget and policy, attaching TTLs under a volatile policy or choosing noeviction with persistence matched to the data, size memory below the limit in steady state, and alert on evicted keys by family. Deeper correctness fix: guard the payout resource itself with a database conditional status transition and a provider idempotency key, plus fencing where the resource supports token checks, so lock loss causes a rejected duplicate attempt instead of a duplicate payment. Raising TTL alone fails because locks require expiry for crash recovery and pressure can evict any key an allkeys policy owns.`,
      },
      {
        question: "Scenario: A developer stores a per-leaderboard hash of every player score as JSON in one string, downloads it for each score update, edits locally, and uploads it back. Production slows and scores occasionally revert. Diagnose with structure reasoning.",
        answer: `Diagnosis: the operation is score-ordered ranking with frequent point updates, but storage forces whole-value transfer per update and an interleaving window between download and upload where a concurrent update is overwritten by the later upload, explaining reverted scores. Correct structure: a sorted set keyed by contest, ZINCRBY for score events, and ZREVRANGE or ZREVRANK for podium and personal rank, all computed server-side returning only requested slices. The JSON-string approach fails on cost and atomicity together: bytes moved grow with player count, and read-modify-write across instances has no protection. Hashes would suit compact per-player records read field by field; ranking by score remains sorted-set territory because score is the ordering key.`,
      },
    ],
    cheat: [
      "Structure follows operation: INCR counter, HGET field, ZREVRANGE ranking, SINTER sets.",
      "Native commands compute server-side; downloading whole values breaks cost and atomicity.",
      "Every derived key carries TTL; jitter spreads synchronized expiries.",
      "Stale grace is declared, bounded, and metered, never an accident.",
      "Stampede fix: one elected filler by SET NX PX token, losers wait briefly or serve stale.",
      "Lock TTL must exceed refill time; release only by token compare-and-delete.",
      "allkeys-lru fits rebuildable caches; it can silently erase locks and sessions.",
      "Volatile policies evict TTL keys only; noeviction refuses writes under pressure.",
      "Separate roles by instance, budget, or policy; alert on evicted keys per family.",
      "Persistence per role: RDB, AOF, replication, tested backups; correctness lives in resource constraints and idempotency.",
    ],
    recap: `Redis depth is choosing structures by the operation performed, from counters and hashes to rankings, sets, lists, and streams. Expiry becomes load policy through TTLs sized to staleness tolerance, jitter that spreads synchronized deaths, and stale grace. Electing one refiller breaks a stampede with a token lock, bounded waiting, and early refresh, not by retries or TTLs.

Memory pressure makes eviction policy a safety decision, separating rebuildable caches from locks, sessions, and limiters whose loss corrupts coordination. Persistence, replication, and backups protect roles, while correctness lives in guarded resources and idempotency, not cache keys.`,
    code: {
      title: "Cache-aside refill with one elected filler",
      language: "javascript",
      code: `const compareDeleteScript = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";
const key = 'dashboard:tenant7:summary';
const cached = await redis.get(key);
if (cached) return JSON.parse(cached);
const token = 'filler-' + process.pid + '-' + Date.now();
const won = await redis.set(key + ':lock', token, 'NX', 'PX', 8000);
if (won) {
  try {
    const fresh = await loadSummaryFromDb();
    const ttl = 300 + Math.floor(Math.random() * 61);
    await redis.set(key, JSON.stringify(fresh), 'EX', ttl);
    return fresh;
  } finally {
    await redis.eval(compareDeleteScript, 1, key + ':lock', token);
  }
}
await sleep(150);
const retried = await redis.get(key);
return retried ? JSON.parse(retried) : loadSummaryFromDb();`,
      explanation: `A hit returns immediately; on a miss one token holder refills with a jittered TTL and releases by compare-and-delete, while other callers poll once briefly before a bounded fallback load instead of all hitting the database together.`,
    },
    diagram: {
      title: "Stampede control around one hot key",
      caption: "Jitter spreads expiry; election collapses refill work to one filler.",
      mermaid: `flowchart LR
 R[Many reads] --> H{Hit?}
 H -->|yes| V[Return value]
 H -->|no| E[One token holder refills]
 E --> S[SET with jittered TTL]
 R2[Other reads] --> W[Brief poll or stale grace]`,
    },
  },
};
