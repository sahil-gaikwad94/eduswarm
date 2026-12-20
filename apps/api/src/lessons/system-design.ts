import type { TopicLesson } from "../topicLessons.js";

/**
 * System Design — 12 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const systemDesign: Record<string, TopicLesson> = {
  "web-dev-system-design-system-design-fundamentals": {
    intro: `Imagine designing a restaurant before knowing whether it serves 20 lunches a day or 2,000, whether guests need food in five minutes or can wait for a slow tasting menu, and whether the kitchen must never run out of rice. Drawing ovens first would be guessing. System design works the same way: a city traffic planner first asks how many cars arrive each hour, which roads must stay open during a crash, and how quickly an ambulance must pass, and only then chooses lanes, lights and detours.

This topic teaches that order of thinking. Requirements come first, then rough capacity arithmetic, then the API contract and data model, then components, then deep dives on the hardest parts and honest failure analysis. Boxes and arrows are the visible end of reasoning, not a substitute for it.

By the end you should be able to take a vague prompt such as design a link shortener or a feed, pin down users and traffic with numbers, sketch a defensible architecture, and state exactly where it breaks and what degrades first.`,
    prereq: `This chapter begins the System Design module, so it assumes no earlier chapter here. Recall one idea from Performance and Scaling: a request spends time travelling to a server, waiting in queues, and being processed, and adding identical servers raises total throughput. If latency, throughput, or server capacity feel unfamiliar, revisit Performance and Scaling before continuing. With that picture in place, this chapter turns vague wishes into numbers, contracts, and components.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| 4-step framework | Clarify scope → Estimate scale → High-level design → Deep dives | Never jump straight to Kubernetes |
| Tradeoffs | Latency vs consistency · throughput vs cost · simple vs distributed | Name what you give up |
| Power-of-10 math | 1 day ≈ 86,400 s ≈ $10^5$ s; 1M req/day ≈ 12 QPS | Peak ≈ 3× average |`,
    foundations: `A distributed system is a collection of independent processes communicating over a network, and this matters because a network call is not a local function call: it can be slow, duplicated, reordered, or fail after the remote side committed, leaving the caller unsure whether the operation happened (Notion AdvancedBackEnd 37). Functional requirements say what users can do, in verbs: post, follow, read feed. Non-functional requirements say how well: availability such as 99.9 percent, meaning about 43 minutes of downtime in a 30-day month because 30 times 24 times 60 times 0.001 equals 43.2 minutes; latency budgets such as p95 under 300 ms, where p95 means 95 of 100 requests finish within that budget; consistency needs, durability, security and cost.

Capacity estimation converts users into machine language: average queries per second equals events per day divided by 86,400 seconds in a day; peak is usually average times 3 to 10; storage equals rows per day times bytes per row times days retained; bandwidth equals events times bytes per response times 8 bits per byte divided by seconds. These are order-of-magnitude estimates with stated assumptions, meant to prune impossible designs, not to predict the third decimal place. The interview and real-world loop is requirements, estimation, API, data model, high-level components, deep dives, bottlenecks, failure modes and trade-offs said aloud.`,
    concepts: [
      {
        title: "Requirements first: the objective function every box must serve",
        body: `Write functional requirements from the user viewpoint: a user posts, follows, searches and reads; a moderator hides content; a system sends a receipt. Then write non-functional requirements as numbers a reviewer can test. Availability 99.9 percent allows roughly 43 minutes down per month, while 99.99 percent allows about 4.3 minutes, so that extra nine is a tenfold engineering bill and must be justified by revenue or safety.

Latency: a feed that feels instant targets p95 under 300 ms, while a nightly report can tolerate minutes. Consistency: your own post must appear immediately (read-your-writes), other people may see it seconds later, and a payment balance must never be stale. Durability: zero committed orders lost.

Security, privacy retention and legal holds belong here too, not as an afterthought. Constraints are requirements as well: budget, team size, deadline, and managed services allowed. A restaurant analogy helps: twelve seats and walk-ins need a different kitchen from a 300-seat banquet hall with preorders.

Mis-scoped requirements are the root of most surprise outages, because traffic, consistency or retention that nobody wrote down arrives anyway. Contest the numbers early, while changing them costs a sentence rather than a migration.`,
      },
      {
        title: "Capacity estimation: five minutes of arithmetic that prunes impossible designs",
        body: `Use round numbers and show every formula so anyone can challenge an assumption. Suppose 100 million daily active users, 20 million posts per day and 2 billion reads per day. Average write QPS equals 20,000,000 divided by 86,400, which is about 231 writes per second; peak at five times average is about 1,157 writes per second.

Average read QPS equals 2,000,000,000 divided by 86,400, about 23,148 reads per second; peak at four times average is about 92,593 reads per second. Storage: at 600 bytes per post including metadata and indexes in round terms, 20 million times 600 bytes equals 12 GB per day; over three years, 12 times 1,095 days equals about 13,140 GB, roughly 13 TB before replication. Bandwidth: 2 billion reads times a 2 KB response equals 4 TB of egress per day; converting, 4 times 10 to the power 12 bytes times 8 divided by 86,400 seconds is about 370 megabits per second average, and about 1,480 megabits per second at four times average.

Those three lines already tell you a single small server is not the design, media needs object storage and a CDN, and reads need caching or replicas. Being wrong by a factor of two rarely changes the architecture; being wrong by a factor of one hundred does, which is why orders of magnitude matter more than precision.

\`\`\`widget
{"kind":"distributedsim","preset":"capacity"}
\`\`\`

**Try it.** Slide DAU from 1M to 100M to practice instant 10-second back-of-the-envelope QPS and 3× peak traffic math (\`1 day ≈ 10^5 seconds\`).`,
      },
      {
        title: "API design: write the contract before the components",
        body: `An API is a promise other teams and mobile apps will build against, so design it while change is cheap. Resources are nouns: posts, users, feeds, follows. Verbs are the HTTP methods: POST to create a post, GET to read a feed, POST to follow a user. Request and response shapes should be minimal and explicit: creating a post sends text and media identifiers, and returns the new post identifier and server timestamp.

Writes that can be retried need idempotency keys, a unique client-supplied value such that sending the same request twice has the same effect as sending it once; this is how a timeout after commit does not create a duplicate charge or post. Lists need cursor pagination, meaning the client sends back the last item identifier seen and receives the next page, which stays stable when new items arrive at the head, unlike page numbers that shift. Version the URL or media type when breaking changes are unavoidable, return one uniform error shape with a machine-readable code, and state rate limits in the contract.

Ask who the consumers are: a mobile app wants batched calls and small payloads, a partner integration wants webhooks and stable identifiers, an internal admin tool wants filters. Freezing an API before asking those questions exports confusion into every client.`,
      },
      {
        title: "Data model before boxes: entities, access patterns and invariants",
        body: `A data model is where requirements become enforceable truth. List entities and the questions the system must answer fast: posts by author newest first, feed for a user, followers of a user, likes by post. Each access pattern suggests a key shape. If the hot query is posts by author in time order, store or index by author identifier then timestamp.

If the hot query is a user timeline, the timeline can be a derived list of post identifiers, rebuilt from source data. Invariants are statements that must always hold: a post has exactly one author, a follow pair exists at most once, a follower cannot see posts from an account that blocked them. Some invariants are enforced by a database constraint, some by a transaction that changes several rows atomically, and some by application code plus a reconciling job; saying which is which is real design.

Notion 18 stresses starting from invariants and access patterns rather than from a favourite database: relational tables model relationships and constraints explicitly, documents embed data read together, and unbounded embedded arrays are a trap because a document has finite size and grows with every write. Size the model too: bytes per row times rows per day times retention is the storage line from estimation, now attached to a named table instead of a guess.`,
      },
      {
        title: "High-level design: walk left to right with no gaps and no single points of failure",
        body: `Draw the request path in order: client, DNS, CDN for static and media, load balancer, stateless application servers, cache, primary database with read replicas, object storage, queue for asynchronous work, and search if querying needs indexes. Every box must answer what it stores or decides, and every arrow is a protocol with its own failure behaviour: HTTPS can time out, SQL can be slow, a queue delivery is at-least-once unless designed otherwise. Stateless means an application server keeps no essential state in its own memory, so any healthy instance can serve any request; sessions and rate-limit counters then live in a shared store.

Redundancy is drawn per tier, not wished for: at least two application instances behind health checks, a database replica that can be promoted, caches that can fail and fall back to the origin. Add autoscaling notes, meaning instances are added when traffic or CPU rises and removed when it falls. This diagram is a communication tool for a tired engineer at 3 a.m., so it must be readable in 90 seconds.

Clutter hides single points of failure, and a single point of failure is any component whose loss takes the whole system down; naming them on the diagram is the first step to removing or accepting them deliberately.`,
      },
      {
        title: "Deep dives: spend your minutes where the amplification and risk live",
        body: `After the overview, pick the two or three hardest components and go deep, because interviewers and incident reviews both probe there. In a feed, the hard part is fan-out: writing a post identifier into every follower timeline costs one write per follower, while merging at read time costs work per read. In a chat system, the hard part is ordering and reconnect replay.

In a payment flow, it is unknown outcomes after a timeout. Amplification means one user action causing many internal operations: 10 million posts per day times an average of 200 followers equals 2 billion timeline pushes per day, which is 2,000,000,000 divided by 86,400, about 23,148 pushes per second average and about 115,741 per second at five times average. That is feasible for pipelined queue workers.

But if 100,000 celebrity posts per day each had 2 million followers and were pushed, that is 100,000 times 2,000,000 equals 200 billion pushes per day, about 2.3 million per second, which is not feasible, so celebrities switch to pull-at-read. The deep dive also covers hot keys, meaning one key receiving a huge share of traffic, sharding choices, and cache stampedes when many entries expire together. State the choice and its price aloud: push trades cheap reads for expensive writes, pull trades the reverse.

A design that cannot say where it is expensive has not yet located its bottleneck.`,
      },
      {
        title: "Failure modes and graceful degradation: design the bad day, not only the good day",
        body: `Partial failure is the normal state of distributed systems: some components work while others are slow, down or unreachable, and each user journey degrades differently (Notion 37). Enumerate failures per tier. Application instance dies: the load balancer stops sending it traffic within seconds.

Cache dies: reads fall through to the database, so either the database is sized for that day or you shed load, serve stale data, or return a clear busy response rather than cascading into total collapse. Database primary dies: promote a replica, accepting some replicated-write loss if replication was asynchronous, or pay replication latency for synchronous safety. Network partition, meaning two halves cannot talk, forces the CAP choice: refuse writes to stay consistent, or accept writes and reconcile later.

Graceful degradation means choosing in advance what gets worse first: hide recommendations before search, serve stale prices with a timestamp before wrong prices, queue notifications before dropping them. Mechanisms that support degradation are timeouts on every call, bounded retries with jitter, circuit breakers that stop calling a failing dependency, bulkheads that reserve capacity per tier, and load shedding that rejects cheap-to-reject excess work early. A design with no discussed failure modes is a diagram, not a design, because production will supply the missing chapter.`,
      },
      {
        title: "Trade-offs stated aloud: consistency, latency, cost and simplicity",
        body: `Every meaningful design choice buys one property with another, and naming the exchange is the senior-engineer skill. CAP says that during a network partition a system must choose consistency (refuse or delay operations that might disagree) or availability (keep answering, risking divergence); it does not say everything else is free the rest of the time. PACELC adds that even without partitions, lower latency usually trades against stronger consistency.

Latency versus throughput: batching and pipelining raise total work per second while making each individual item wait longer. Cost versus performance: synchronous replication and multi-region active-active designs cost more and complicate operations. Buy versus build: a managed database or queue removes operational toil and charges rent; building it yourself buys control and hires an on-call burden.

Simplicity is a real axis: a modular monolith with one database often beats twelve services until independent scaling, deployment or failure isolation is actually measured (Notion 12 and 38). For each choice, finish the sentence: we choose X because requirement Y matters more here, accepting cost Z, and we would revisit if metric M crossed threshold T. That last clause turns an opinion into an engineering decision with a tripwire.

> **Common traps.** Drawing Kafka, Cassandra, and 14 microservices for a 50 QPS app that a single PostgreSQL database + Redis handles effortlessly for years.

**Quick self-check.** If an app has 10M daily active users making 5 requests/day each, what are the approximate average and 3× peak QPS?`,
      },
    ],
    worked: [
      {
        title: "Worked: size a social product from asks to machines",
        body: `Requirements: 100 million daily users, post and read a feed, follow accounts; feed p95 under 300 ms; your own post visible instantly, others within seconds. Estimation: 20 million posts per day divided by 86,400 is about 231 writes per second average, times five for peak is about 1,157 writes per second. Reads: 2 billion per day divided by 86,400 is about 23,148 reads per second average, times four is about 92,593 at peak.

Storage: 20 million posts times 600 bytes per post is 12 GB per day, about 13 TB over three years before replicas and media. Bandwidth: 2 billion reads times 2 KB is 4 TB egress per day, about 370 megabits per second average and about 1,480 at peak. API: POST a post with an idempotency key, GET feed with a cursor, POST follow.

Data model: posts keyed by author and time, follow edges unique per pair, timeline as a derived identifier list capped per user. Components: CDN for media, two or more stateless app instances behind a load balancer, Redis for hot posts and timelines, Postgres primary with replicas for reads, queue workers for fan-out, object storage for media. Bottleneck and failure: fan-out is the write bottleneck, handled in the hybrid design; cache loss degrades to replica reads with load shedding; primary loss promotes a replica.

Conclusion: no single component is exotic, because estimation killed the single-server option before drawing it.`,
      },
      {
        title: "Worked: estimate a paste service and choose storage from the numbers",
        body: `Requirements: create a paste up to 10 MB, fetch by short link, optional expiry, no accounts required. Scale assumption: 5 million new pastes per day. Average write QPS equals 5,000,000 divided by 86,400, about 58 writes per second; peak at five times is about 289 writes per second.

Reads at one hundred times writes: 500 million reads per day divided by 86,400 is about 5,787 reads per second average, about 28,935 at five times peak. Storage: average paste 8 KB of content times 5 million equals 40 GB per day; with one year retained that is 40 times 365 equals 14,600 GB, about 14.6 TB, before replication. That size says object storage for blobs, a small metadata table keyed by short identifier, and a cache for hot pastes, rather than large text columns on the primary database.

API: POST create returns a short URL, GET resolves it; expiry stored as a timestamp so a background sweeper and the read path can both enforce it. Bottleneck: hot pastes, solved by cache; failure: metadata store down means new creates fail but cached reads continue, which is the right degradation order for a read-heavy service. The numbers chose the architecture in four lines.`,
      },
      {
        title: "Worked: find the single points of failure in a two-tier stack",
        body: `Start with one app instance and one Postgres primary, no cache. Traffic assumption: peak 3,000 requests per second, average response 20 KB, so egress at peak is 3,000 times 20,000 bytes times 8 divided by 1,000,000, about 480 megabits per second, already beyond a small instance network allowance. Failure one: the single app instance dies at peak and availability is zero, so run at least two instances behind a load balancer with health checks; required instances equal peak QPS divided by safe QPS per instance, and if one instance safely serves 400 requests per second at 70 percent utilisation, then 3,000 divided by 400 divided by 0.7 is about 11 instances, rounded up with headroom.

Failure two: the primary database dies and writes stop, so use a managed failover replica or synchronous standby and test promotion. Failure three: a deploy restarts the only instance and drops in-flight requests, so drain connections before shutdown. Failure four: no cache means every spike lands on the database, so add a cache for the hottest reads and size it from the working set in the caching topic.

Each fix maps to a named failure with a number attached, which is what turns a diagram review into an engineering review.`,
      },
      {
        title: "Worked: fan-out arithmetic decides push versus pull for a feed",
        body: `Assume 10 million posts per day and an average of 200 followers for ordinary accounts. Push cost equals 10,000,000 times 200 equals 2,000,000,000 timeline writes per day. Divided by 86,400 that is about 23,148 writes per second average, and at five times peak about 115,741 per second.

A pool of fan-out workers each doing 500 pipelined Redis writes per second needs 115,741 divided by 500, about 232 workers at peak, or fewer with faster pipelining; expensive but bounded. Now the celebrity counterexample: 100,000 posts per day from accounts averaging 2,000,000 followers would be 100,000 times 2,000,000 equals 200,000,000,000 pushes per day, about 2,314,815 per second average, which no reasonable worker pool absorbs. So the rule is hybrid: push for accounts under a follower threshold such as 10,000, pull and merge their recent posts at read time for accounts above it.

Read-side cost of pull is small because only followers of that celebrity pay it, and only a merged list of the latest tens of post identifiers, cached for seconds. The threshold itself is a capacity decision: move it down when worker cost rises, move it up when read cost dominates, and measure both queues. Arithmetic, not taste, drew the line.`,
      },
      {
        title: "Worked: availability arithmetic decides how much redundancy to buy",
        body: `A requirement of 99.9 percent availability in a 30-day month allows downtime of 0.001 times 30 times 24 times 60, which equals 43.2 minutes. A requirement of 99.99 percent allows 4.32 minutes. If one application instance has 99 percent availability on its own, meaning about 432 minutes down in that month, two independent instances behind a health-checked load balancer fail together only when both are down: 0.01 times 0.01 equals 0.0001, which is 99.99 percent for the pair, before counting shared dependencies.

That multiplication is why redundancy works and also why it stops helping: once two app instances are fine, the single database at 99.9 percent becomes the ceiling, so the next spend goes to database failover, not a third app server. Latency budget check: if feed p95 must stay under 300 ms and network to the region costs 40 ms, cache lookup 2 ms, database query 25 ms at p95, and rendering 150 ms, the sum is about 217 ms, leaving roughly 80 ms of headroom for queueing; if rendering grows past that, the budget forces caching of rendered fragments. Availability and latency arithmetic together tell you where the next engineering dollar belongs.`,
      },
    ],
    exam: [
      {
        question: "Practice: why start with requirements instead of boxes and arrows, and what breaks if you do not?",
        answer: `Requirements are the objective function: storage, replication, caching and API shape all derive from users, rates, latency and consistency needs. Starting with components optimises for nothing in particular. Without written scale and freshness needs, teams build a system that is either too weak for peak traffic or too expensive for the actual load, and the missing requirement surfaces later as an outage or a rewrite.`,
      },
      {
        question: "Practice: a service expects 50 million events per day at 1 KB each. Compute average and peak QPS at five times average, and yearly storage.",
        answer: `Average events per second equals 50,000,000 divided by 86,400, about 579 per second; peak at five times is about 2,894 per second. Storage per day equals 50,000,000 times 1,000 bytes, which is 50 GB; per year 50 times 365 equals 18,250 GB, about 18 TB before replication and indexes. State those assumptions aloud so reviewers can contest the 1 KB or the five-times peak.`,
      },
      {
        question: "Practice: what does order-of-magnitude estimation buy you if it can be wrong by a factor of two?",
        answer: `It prunes impossible architectures. A factor of two rarely changes choices, while a factor of one hundred does: tens of thousands of reads per second rules out one small server, terabytes per day rules out local disk as the store of record, and sub-second latency budgets rule out synchronous cross-region fan-out. Estimation constrains the feasible region before detailed design begins.`,
      },
      {
        question: "Practice: latency and throughput are both goals. Give one design move that helps throughput and hurts latency, and one that does the reverse.",
        answer: `Batching helps throughput by amortising per-request overhead, but each item waits for the batch to fill, hurting latency. Reserving capacity and answering from cache helps latency for hot items while capping how much total fresh computation the system completes. State both goals as numbers, because they trade against each other and against cost.`,
      },
      {
        question: "Practice: why is a design without named failure modes incomplete even if every component is redundant?",
        answer: `Redundancy on paper does not say what users experience when a tier is lost, nor which degradation is acceptable. Naming failures forces choices: stale reads or errors, queued writes or rejected writes, partial features or full outage. Production supplies failures regardless; a design that enumerated them degrades on purpose instead of collapsing by surprise.`,
      },
    ],
    cheat: [
      "Restaurant rule: seats, wait time and rice stock first, ovens second; requirements before boxes.",
      "Availability: 99.9 percent allows about 43 minutes down per 30 days; 99.99 allows about 4.3.",
      "QPS: events per day divided by 86,400 for average; peak is average times 3 to 10.",
      "Storage: rows per day times bytes per row times retention days; bandwidth: events times bytes times 8.",
      "API: noun resources, idempotency keys on retries, cursor pagination, uniform errors.",
      "Data model: access patterns plus invariants first; derived timelines and caches are rebuildable.",
      "HLD path: client, DNS, CDN, load balancer, stateless apps, cache, stores, queues, search.",
      "Every box owns a decision; every arrow is a protocol that can time out or duplicate.",
      "Deep-dive the hardest 2 to 3 parts; locate amplification before it locates you.",
      "Name single points of failure and the degradation each one causes.",
      "Timeouts, bounded retries with jitter, circuit breakers, load shedding.",
      "State each trade-off with its price and the metric that would change your mind.",
    ],
    recap: `System design is requirement-first architecture under uncertainty. Quantify users, traffic, storage and bandwidth with explicit formulas; design APIs and data models around access patterns and invariants; connect clients through CDN, load balancer, stateless services, caches, stores and queues with redundancy per tier; then spend depth on amplification hotspots such as fan-out, rehearsing failure modes and stating every trade-off with its price. Estimation prunes infeasible designs early, and explicit degradation separates a plausible diagram from an operable system.`,
    code: {
      title: "Capacity worksheet you can run",
      language: "javascript",
      code: `function qps(perDay, peakFactor) {
  const avg = perDay / 86400;
  return { avg: Math.round(avg), peak: Math.round(avg * peakFactor) };
}
function storageGB(rowsPerDay, bytesPerRow, days) {
  return rowsPerDay * bytesPerRow * days / 1000000000;
}
console.log(qps(20000000, 5));
console.log(qps(2000000000, 4));
console.log(storageGB(20000000, 600, 1095));`,
      explanation: `Running this prints 231 average and 1157 peak writes per second, about 23148 average and 92593 peak reads per second, and about 13140 GB over three years. The point is not the decimals; it is that every assumption is visible and contestable in one line each.`,
    },
    diagram: {
      title: "The design loop end to end",
      caption: "Requirements to estimation to components to failures.",
      mermaid: `flowchart LR
 R[Requirements] --> E[Estimation]
 E --> A[API and data model]
 A --> H[High-level components]
 H --> D[Deep dives]
 D --> F[Failures and trade-offs]`,
    },
  },
  "web-dev-system-design-load-balancing-and-cdns": {
    intro: `Picture city traffic on a Saturday: one narrow bridge with a single toll booth snarls everything, while a ring road with several lanes, traffic lights that watch each lane, and signs sending drivers to the fastest route keeps the city moving. A load balancer is that ring road for requests, and a CDN is the network of neighbourhood warehouses that stock popular goods close to home so trucks do not cross the city for every parcel. This topic covers both.

You will learn the difference between fast dumb layer 4 forwarding and intelligent layer 7 routing, algorithms such as round-robin, least connections and consistent hashing, health checks and connection draining that make deploys invisible, and how CDN cache keys, TTLs and stale-while-revalidate turn origin servers from a bottleneck into a back-office. The worked examples put numbers on instances, handshakes, egress and cache offload so these choices stop being slogans.`,
    prereq: `This chapter assumes System Design Fundamentals. Recall one idea from that chapter: application servers stay stateless, meaning any healthy copy can answer any request, so traffic can move between copies freely. If stateless design, capacity estimates, or single points of failure feel unfamiliar, revisit System Design Fundamentals. With interchangeable servers in mind, this chapter adds doorway machinery that spreads requests across them and serves repeated content near users.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| L4 vs L7 LB | L4 routes TCP/IP fast; L7 inspects HTTP path/headers/TLS | L7 enables path routing & retries |
| Health checks | Active probes remove dead backends automatically | Drain in-flight connections cleanly |
| CDN edge | Caches static & edge-cacheable content near users | Cuts RTT and origin load |`,
    foundations: `A load balancer distributes requests across healthy backend instances so no single node is a capacity ceiling or a single point of failure. Layer 4 works at the TCP and UDP level: it sees IP addresses and ports, forwards bytes quickly, and cannot inspect HTTP paths. Layer 7 understands HTTP: it can route by path, host or header, terminate TLS, apply web application firewall rules, retry safe requests and emit per-request metrics.

Algorithms decide placement: round-robin cycles evenly, least-connections picks the instance with fewest in-flight requests, weighted variants favour bigger machines, and consistent hashing maps keys onto a ring so adding or removing a node moves only about one nth of the keys. Health checks probe instances, failed checks remove them, and slow start reintroduces them gradually. Connection draining stops new traffic to a departing instance while in-flight requests finish.

A CDN caches content at edge locations near users: cache keys are usually scheme plus host plus path plus selected vary dimensions, fingerprinted static assets can be immutable for a year, and public dynamic responses use shared TTLs with stale-while-revalidate so expiries never stampede the origin. TLS termination at the edge concentrates certificate work (Notion 38 covers gateways, health-aware routing and draining in this same traffic path).`,
    concepts: [
      {
        title: "Layer 4 versus layer 7: fast forwarding or HTTP intelligence",
        body: `Layer 4, such as a network load balancer in TCP mode, forwards connections with kernel-level speed and almost no per-request CPU. It suits raw throughput, long-lived connections and non-HTTP protocols such as game servers, database proxies or WebSocket tunnels where parsing every frame would add cost and latency. Its blindness is real: it cannot route /api to one pool and /assets to another, cannot add an authenticated header, and cannot tell a cheap health probe from an expensive export request.

Layer 7, such as an application load balancer, NGINX, Envoy or a CDN edge, pays parsing cost per request and buys routing by path and host, weighted canary splits, header-based policy, WAF integration, request-level retries for idempotent calls and metrics per route. Little law sizes the layer 7 cost: at 30,000 requests per second with an average service time of 25 ms, concurrent in-flight requests equal 30,000 times 0.025, which is 750 requests being processed at any instant across the fleet. If parsing adds even 1 ms of CPU per request, that is 30,000 times 0.001, or 30 CPU cores of pure parsing at peak.

Default to layer 7 at the HTTP edge and layer 4 where protocol forwarding or connection volume dominates, and write down which layer makes which decision so nobody pays parsing cost twice by accident.`,
      },
      {
        title: "Algorithms: match placement policy to what varies between requests",
        body: `Round-robin is right when instances are homogeneous and requests cost roughly the same: each instance receives an equal share and utilisation maths stays simple. Least-connections or least-outstanding-requests is right when request costs vary, because it sends the next request to the currently emptiest instance rather than blindly cycling into a busy one; its caveat is that an open WebSocket connection counts as one connection while doing almost no work, so connection counts mislead for long-lived protocols. Weighted round-robin fits mixed fleets and gradual rollouts, for example new larger instances taking twice the share of old ones.

IP-hash or consistent hashing fits sticky needs such as cache shards, where the same key must land on the same node while the fleet is unchanged. Consistent hashing places nodes and keys on a ring by hash value; a key belongs to the next node clockwise. Removing one of four nodes remaps only the keys previously owned by that node, roughly one quarter, as the worked example and runnable sketch show at about 21 to 22 percent in a 10,000-key sample, while modulo hashing key mod n reshuffles nearly everything when n changes.

Virtual nodes, many ring points per physical node, smooth the imbalance that fifty or one hundred and fifty points per node still leave. Bounded-load variants cap how far above average one node may rise when a celebrity key appears.

\`\`\`widget
{"kind":"ratelimiter","preset":"hashring"}
\`\`\`

**Try it.** Adjust the cluster size slider to see how Consistent Hashing remaps only \`1/N\` keys when adding a server vs ~75% cache misses under \`hash(k) % N\`.`,
      },
      {
        title: "Health checks, slow start and connection draining: the mechanics of no-downtime change",
        body: `A process can accept TCP connections while being useless: event loop wedged, database pool exhausted, or a dependency down. Health checks must therefore be deeper than port-open. A shallow check proves the process is listening; a readiness check proves it can serve, often by touching its critical local dependencies without hammering them.

Typical cadence is a probe every 2 to 5 seconds, removal after a small number of consecutive failures, and re-addition only after consecutive successes. Slow start then ramps the returning instance share gradually, because a cold instance hit with full traffic instantly can be knocked over by the very traffic it was brought back to absorb, and its caches are empty. Draining is the deploy-time twin: mark the instance deregistering, stop new connections, let in-flight requests finish up to a timeout such as 30 seconds, then terminate.

Skipping drainage is how rolling deploys lose uploads that started seconds before termination. Readiness should flip to failing slightly before shutdown begins so the balancer drains the node while it can still answer. The operational proof is boring by design: zero dropped requests during a deploy hour, measured, with alerts if health-check failures cluster.

Treat deployment as a user-facing feature, because users experience it as one.`,
      },
      {
        title: "Sticky sessions are a smell: prefer stateless instances and shared state",
        body: `Sticky sessions, also called persistence, pin one client to one instance so in-memory session state works. They are sometimes unavoidable for a legacy app, but they tax scaling: load becomes uneven when pinned clients are heavier than average, deploys must drain long-lived pinned sessions, and losing the pinned instance logs everyone out anyway. The scalable posture is stateless application instances.

Authentication tokens are verified cryptographically per request with no server lookup, or sessions live in a shared store such as Redis with a TTL, so any instance can serve any request. Rate-limit counters likewise belong in the shared store with atomic operations, because five instances each enforcing a limit of 100 per minute separately allow 500, a classic scale-out bug from Notion 38. WebSocket gateways are the honourable exception: a socket lives on one process by definition, so routing uses a broker or pub-sub layer to reach the process holding each user, rather than pinning HTTP sessions.

Size the shared state honestly. If 2 million concurrent WebSocket connections each hold 32 KB of state in round terms, that is 2,000,000 times 32,768 bytes, about 65 GB across the gateway fleet, before buffers; spread over 40 gateways that is about 1.6 GB of connection state each, which decides memory per node. Statelessness is not a slogan; it is the property that lets the balancer treat instances as interchangeable.`,
      },
      {
        title: "CDN cache design: keys, TTLs and the origin shield decide your hit ratio",
        body: `A CDN hit is a request answered at the edge without touching origin; the hit ratio, hits divided by total requests, is the headline metric. Cache keys decide hits before TTLs do. The default key is scheme, host and path, plus query parameters you deliberately include, plus selected vary dimensions such as language.

A vary header of star, or including an irrelevant cookie or tracking parameter in the key, multiplies variants until almost every request is a miss. Fingerprinted static assets, whose file names contain a content hash, can carry immutable year-long shared TTLs because the URL itself changes when content changes. Public dynamic pages use a shared TTL measured in tens or hundreds of seconds plus stale-while-revalidate: after expiry the edge serves the stale copy instantly while one background request refreshes it, so users never queue behind regeneration and the origin gets smooth rather than spiky load.

Private content uses signed URLs or cookies with short TTLs and per-user keys, never a shared key. An origin shield is a designated intermediary cache that revalidates with the origin once while other edge locations pull from it, collapsing miss storms across regions. Purge by surrogate keys or tags lets one publish invalidate exactly the affected listings.

Worked arithmetic: 100 million asset requests per day at 80 KB each is 8 TB of egress per day, about 741 megabits per second average and about 2,222 at a peak factor of three; at a 95 percent hit ratio the origin sees only 0.4 TB per day and the CDN absorbs 7.6 TB.`,
      },
      {
        title: "TLS, HTTP versions and edge policy: concentrate expensive work where it scales",
        body: `TLS termination at the edge load balancer or CDN means handshakes happen once at the edge tier instead of on every origin instance, and certificates are managed in one place with automated rotation. Size it: 12,000 handshakes per second at peak times 0.5 ms of CPU per handshake in round terms equals 6 CPUs busy just on handshakes, which is trivial for a managed edge and wasteful to replicate on every small origin behind it. HTTP/2 multiplexes streams over one connection, reducing connection churn for pages with many assets; HTTP/3 runs over QUIC on UDP, which can resume faster on lossy mobile networks and avoids head-of-line blocking at the transport layer.

Compression such as Brotli trades CPU for bytes, worthwhile for text at the edge where it is computed once and cached. Edge policy beyond TLS includes WAF rules that drop obvious attack patterns before origin, bot management, rate limiting per client at the door, and request normalisation so cache keys stay canonical. The tradeoff to state aloud: layer 7 and edge processing cost per-request CPU and add a hop, so the win must be measured in origin offload, latency saved by proximity, and attacks stopped early.

When the edge cache hit ratio is 95 percent, that CPU buys a twentyfold origin reduction; when hit ratio is 40 percent, reconsider keys and TTLs before blaming the origin tier.`,
      },
      {
        title: "Global traffic steering and regional failover: rehearsed, not hoped for",
        body: `DNS-based steering sends users to the nearest healthy region using latency or geography routing, and health-aware records flip traffic when a region fails. The flip speed is bounded by DNS TTL: a TTL of 300 seconds means some resolvers keep sending users to a dead region for minutes, while a TTL of 60 seconds or less converges faster at the cost of more DNS queries. Continuity numbers make the choice concrete: at a peak of 30,000 requests per second, five minutes of users pointed at a dead region is 30,000 times 300, or 9 million failed requests, which is why failover drills matter more than failover diagrams.

Active-passive designs keep a standby region ready and accept minutes of degraded capacity while traffic shifts and data promotes. Active-active designs serve from multiple regions continuously, paying for cross-region replication, conflict handling and data-residency care, and gaining both latency and survival. Connection draining and client retry with jitter smooth the transition so clients do not synchronise their retries into a second outage.

Queued and replayable writes, such as outbox events in the queue topic, survive regional flips that synchronous calls do not. Define recovery point objective, how much data may be lost, and recovery time objective, how long recovery may take, per tier, then run game days that actually kill a region quarterly. Untested failover is a hypothesis with a runbook attached.`,
      },
      {
        title: "Sizing the balancer fleet itself: instances are a capacity equation, not a guess",
        body: `Size application instances from peak demand divided by safe per-instance capacity, then divide by target utilisation for headroom. Example: peak 30,000 requests per second, and one instance safely serves 200 requests per second at target utilisation once database latency and CPU are measured, not guessed. Required instances equal 30,000 divided by 200, which is 150 instances delivering capacity exactly at the limit, so divide by a 0.7 target utilisation headroom factor and the fleet is about 214 instances.

Round to 220 for AZ balance across three zones, roughly 74 per zone, so losing one zone leaves 146 instances, still able to serve 146 times 200 times 0.7, about 20,440 requests per second, roughly two thirds of peak, which may mean shedding low-priority traffic during a zone loss by design. Bandwidth check: 30,000 responses per second at 50 KB each times 8 bits is 12,000 megabits per second, about 12 gigabits per second of egress at peak, which must fit the load balancer and instance network allowances with headroom. Concurrency check with Little law: 30,000 requests per second times 0.025 seconds average service time equals 750 in flight, spread across 220 instances is under 4 per instance on average, so connection pools per instance of 20 to 30 are ample and the database sees at most 220 times 30, about 6,600 possible connections, still worth capping with a pooler.

Every one of those numbers is measurable in staging and should be, because the balancer faithfully delivers whatever traffic the fleet cannot survive.

> **Common traps.** Using naive \`hash(key) % N\` across a pool of cache servers — when one node crashes or scales up, almost every key hashes to a new server, triggering a total cache-miss stampede on the database.

**Quick self-check.** Why do consistent hashing rings assign 100–200 virtual nodes per physical server instead of just 1 point on the ring?`,
      },
    ],
    worked: [
      {
        title: "Worked: cut origin traffic with CDN keys, TTLs and an origin shield",
        body: `Baseline: 100 million asset requests per day and public pages served entirely from origin. Asset payload 80 KB each gives 100,000,000 times 80,000 bytes, which is 8 TB per day of potential egress, about 741 megabits per second average and 2,222 at three times peak. Fix one: fingerprint static file names and set immutable shared TTL of one year, so repeat views hit the edge.

Fix two: public HTML gets shared TTL 60 seconds plus stale-while-revalidate 30 seconds, and cacheable JSON lists get shared TTL 5 seconds with surrogate-key purge on publish. Fix three: trim vary to encoded language only, normalise tracking query parameters out of the key, strip irrelevant cookies at the edge, and enable an origin shield. Result target: 95 percent hit ratio means origin egress falls to 8 TB times 0.05, which is 0.4 TB per day, and origin request rate falls twentyfold.

Median time to first byte falls because most users are served from a nearby edge instead of a distant origin. Verify by hit ratio per URL class, not one global number: images at 99 percent and personalised shells at near zero are different problems needing different fixes. The cost conversation follows from the arithmetic: CDN cost scales with delivered terabytes while origin cost scales with compute and requests avoided.`,
      },
      {
        title: "Worked: rolling deploy with draining and slow start, zero dropped requests",
        body: `Fleet: application instances behind a load balancer, health check every 2 seconds, removal after 3 consecutive failures, so a dead instance leaves rotation in about 6 seconds while its share, at peak 30,000 requests per second over 220 instances, is about 136 requests per second to redistribute. Deploy steps: new instances pass readiness, join with slow start over 60 seconds so a cold instance ramps from a small share to full while its caches warm; old instances are marked deregistering, receive no new connections, and finish in-flight requests up to a 30-second drain timeout. At 136 requests per second per departing instance and average service time 25 ms, in-flight at deregistration is about 136 times 0.025, roughly 3 to 4 requests, so a 30-second drain is generous for HTTP and mostly matters for long uploads and streaming responses, which is exactly where skipping drain hurt us before.

Assertions in staging: run a deploy during a 5,000-requests-per-second synthetic load, count 5xx responses and dropped connections, and require zero. One past incident lost 40 in-flight uploads when drain was skipped; the fix was configuration plus this load test in continuous integration, not vigilance.`,
      },
      {
        title: "Worked: consistent hashing rescues a cache shard after node loss (runnable sketch)",
        body: `Scenario: a four-node cache using hash of key modulo 4. Removing one node changes the modulus to 3, so nearly every key remaps, hit ratio collapses, and the database inherits the full read load at the worst moment. With consistent hashing and 150 virtual nodes per physical node, removing node d remaps only the keys d owned.

The runnable sketch in the code panel was executed with 10,000 keys over four nodes: distribution was about a 2,406, b 2,768, c 2,724 and d 2,102 keys, roughly even with virtual nodes doing their smoothing job. After removing d, 2,102 keys moved, which is 21.0 percent, close to the expected one quarter for four nodes. Those moved keys miss once and repopulate; the other 79 percent keep hitting.

Capacity consequence: if the database can absorb a 21 percent miss wave but not a 100 percent reshuffle, the ring is the difference between a blip and an outage. Add bounded-load thinking for celebrity keys: cap any node at, say, 125 percent of average share and spill overflow keys clockwise, accepting a tiny hit cost to prevent one hot node melting. Rehearse node removal in staging with the same 10,000-key measurement so the team trusts the ring before production tests it.`,
      },
      {
        title: "Worked: size the fleet and the zone-loss story from peak numbers",
        body: `Given peak 30,000 requests per second, safe capacity 200 requests per second per instance at 0.7 target utilisation, and three availability zones. Instances needed equal 30,000 divided by 200 divided by 0.7, about 214; deploy 220, split 74, 73 and 73 across zones. Losing one zone removes 74 instances, leaving 146, whose safe output is 146 times 200 times 0.7, about 20,440 requests per second.

That is 68 percent of peak, so the zone-loss plan must either autoscale the surviving zones quickly or shed low-priority traffic deliberately, for example disabling recommendations and deferring exports behind queues. Bandwidth: peak responses 30,000 per second times 50 KB times 8 bits equals about 12 gigabits per second, split across zones and load balancer capacity. In-flight concurrency by Little law: 30,000 times 0.025 seconds equals 750 requests in flight, about 3.4 per instance at 220 instances.

TLS handshakes: if 40 percent of peak requests are new connections, that is 12,000 handshakes per second; at 0.5 ms CPU each, 6 CPUs at the edge tier. Each number names an owner: fleet size owns request capacity, edge owns handshakes, network allowance owns gigabits, and the shedding plan owns the zone-loss gap.`,
      },
      {
        title: "Worked: choose layer 7 routing for canary, auth offload and per-route limits",
        body: `Requirement: ship a new checkout flow to 5 percent of traffic, keep the old flow for everyone else, and protect expensive search from abuse. Layer 7 routing by header or cookie sends the canary cohort to the new pool; weighted splits at 5, 25, 50 and 100 percent make rollback a routing change measured in seconds. Capacity check: peak 30,000 requests per second, checkout is 8 percent of traffic, so canary at 5 percent of checkout is 30,000 times 0.08 times 0.05, about 120 requests per second initially, trivial for the new pool, while full rollout is 2,400 requests per second, which the pool must be sized for before the final weight flip.

Per-route limits at the edge: search capped per client at 20 requests per minute while ordinary reads allow 600 per minute, because search costs roughly 30 times a cached read in database time in this scenario. Auth offload: the edge verifies token signature and freshness once, adds a trusted user header, and origins still authorise the specific resource, because edge authentication answers who, not what they may touch. Metrics per route and per pool version let the canary be judged on error rate and p95 latency against the old pool at the same traffic mix.

Rollback criteria written in advance, such as error rate above 1 percent for 5 minutes, turn a brave deploy into a reversible experiment.`,
      },
    ],
    exam: [
      {
        question: "Practice: when do you choose layer 4 over layer 7 at the entry layer?",
        answer: `Choose layer 4 for raw TCP or UDP forwarding at very high connection rates, non-HTTP protocols, and long-lived tunnels where per-request parsing cost and latency dominate. Choose layer 7 for HTTP services needing path routing, canary weights, WAF rules, auth offload, retries and per-request metrics. The deciding question is what decision the tier must make per request, and whether bytes alone or HTTP semantics carry that decision.`,
      },
      {
        question: "Practice: compute fleet size for peak 12,000 requests per second, 150 safe requests per second per instance, target utilisation 0.75. Then state the zone-loss capacity with three equal zones.",
        answer: `Instances equal 12,000 divided by 150 divided by 0.75, which is about 107, so deploy 108, or 36 per zone. Losing one zone leaves 72 instances, serving 72 times 150 times 0.75, about 8,100 requests per second, roughly two thirds of peak, so the plan needs autoscaling headroom or deliberate shedding of low-priority work during a zone loss.`,
      },
      {
        question: "Practice: what problem does consistent hashing solve, and what fraction of keys moves when one of four nodes is removed?",
        answer: `It minimises key reshuffling when the fleet changes: keys and nodes share a ring by hash, and a key belongs to the next node clockwise, so removal remaps only that node's arc, about one quarter of keys for four nodes. The runnable 10,000-key sketch moved 2,102 keys, 21.0 percent. Modulo hashing changes the divisor for every key and reshuffles nearly all of them, collapsing cache hit ratios.`,
      },
      {
        question: "Practice: why must health checks be deeper than port open, and what two ramp behaviours protect a returning instance?",
        answer: `A socket can accept connections while the process is wedged, its pool exhausted or a dependency down, so readiness must prove the instance can actually serve. Slow start ramps a returning instance share gradually while caches warm, preventing a thundering herd onto a cold node. Draining is the mirror at departure: stop new connections, finish in-flight work up to a timeout, then terminate with zero dropped requests.`,
      },
      {
        question: "Practice: asset traffic is 8 TB per day at peak factor three. A CDN reaches 95 percent hit ratio. How much does the origin still serve, and how much is absorbed?",
        answer: `Origin serves 8 TB times the 5 percent miss fraction, which is 0.4 TB per day. The CDN absorbs 8 times 0.95, which is 7.6 TB per day. Average bandwidth for 8 TB per day is about 741 megabits per second and about 2,222 at three times peak, which is why offload ratio, not raw origin size, decides whether staying at the edge is cheaper.`,
      },
    ],
    cheat: [
      "Traffic metaphor: ring road lanes plus neighbourhood warehouses; balancer routes, CDN stocks near users.",
      "Layer 4: fast forwarding by IP and port; layer 7: HTTP routing, WAF, auth, metrics, canary weights.",
      "Round-robin for uniform cost; least-connections for skewed cost; weighted for mixed fleets.",
      "Consistent hashing: add or remove moves about 1/n keys; virtual nodes smooth imbalance.",
      "Little law: concurrency equals QPS times service time; 30,000 times 0.025 s equals 750 in flight.",
      "Fleet size equals peak QPS divided by safe per-instance QPS divided by target utilisation.",
      "Health: deep readiness probes every 2 to 5 s; slow start on re-add; drain before terminate.",
      "Stateless instances and shared session or counter stores; sticky sessions are a smell.",
      "CDN keys: scheme plus host plus path; minimal vary; normalise tracking parameters.",
      "Fingerprinted assets immutable for a year; public pages shared TTL plus stale-while-revalidate.",
      "Origin shield collapses cross-region misses; signed URLs for private content.",
      "DNS failover speed is bounded by TTL; rehearse region loss or it does not exist.",
      "Measure hit ratio per URL class and origin offload, not one global vanity number.",
    ],
    recap: `Load balancing and CDNs are the traffic tier of every serious system. Layer 4 forwards raw flow, layer 7 makes HTTP decisions, consistent hashing keeps caches and shards stable through change, and deep health checks with draining and slow start make deploys and failures boring. CDNs with disciplined keys, TTLs, stale-while-revalidate and an origin shield push bytes to the edge, turning origin capacity into a back-office concern. Size fleets from peak QPS, service time and utilisation targets, and rehearse regional failover, because the door is where every user arrives and where every outage announces itself.`,
    code: {
      title: "Consistent hashing sketch (executed in node)",
      language: "javascript",
      code: `function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; }
class Ring {
  constructor(nodes, vpn) { this.points = []; this.owner = new Map(); for (const n of nodes) this.add(n, vpn); }
  add(n, vpn) { for (let i = 0; i < vpn; i++) { const p = hash(n + ":" + i); this.points.push(p); this.owner.set(p, n); } this.points.sort((a, b) => a - b); }
  remove(n) { for (const p of [...this.owner.keys()]) if (this.owner.get(p) === n) this.owner.delete(p); this.points = this.points.filter((p) => this.owner.has(p)); }
  get(key) { const h = hash(key); for (const p of this.points) if (p >= h) return this.owner.get(p); return this.owner.get(this.points[0]); }
}
const ring = new Ring(["a", "b", "c", "d"], 150);
console.log(ring.get("user:42"));`,
      explanation: `Executed over 10,000 keys this ring assigned roughly a 2406, b 2768, c 2724 and d 2102 keys, and removing d remapped 2102 keys, 21.0 percent, close to the expected one quarter. That stability is the whole point versus modulo hashing.`,
    },
    diagram: {
      title: "Request path through traffic tiers",
      caption: "Client to edge to load balancer to healthy origins.",
      mermaid: `flowchart LR
 U[User] --> D[DNS steering]
 D --> C[CDN edge cache]
 C --> L[Layer 7 load balancer]
 L --> S[Healthy app fleet]
 S --> DB[(Stores and queues)]`,
    },
  },
  "web-dev-system-design-caching-at-scale": {
    intro: `Think of a busy warehouse: fast-moving goods sit on shelves by the packing bench, slower stock lives in the back, and almost nothing is fetched from a distant supplier for a routine order. Caching is that shelf logic for data. A request answered from a browser, edge cache or Redis instance never reaches the database, much as a picked item never starts a truck journey.

This topic designs the whole shelf system, layer by layer, from browser to database buffer pool, with the hazards named: eviction when shelves fill, thundering herds when a popular entry expires, stale copies that mislead, and private data leaking through a shared shelf. Notion 24 frames Redis as a shared toolbox whose each use, cache, session, rate limit or stream, needs its own consistency and failure policy. By the end you should size a cache from its working set, choose TTLs and eviction deliberately, and prove with hit-ratio arithmetic that the database load actually fell.`,
    prereq: `This chapter assumes System Design Fundamentals and Load Balancing and CDNs. Recall one idea shared by both: a copy stored near the request can answer without travelling to the origin, and a time-to-live, often shortened to TTL, says how long that copy may be trusted. If cache keys, hit ratios, or origin offload feel unfamiliar, revisit Load Balancing and CDNs. With trusted copies defined, this chapter extends the same shelf logic through every layer.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Cache patterns | Cache-aside · Read-through · Write-through · Write-behind | Cache-aside is the 90% default |
| Eviction | LRU (recency) vs LFU (frequency) | Set memory limits & TTLs |
| Failure modes | Stampede (hot key expires) · Penetration (missing keys) · Avalanche (mass expiry) | Use locks, null-caching, jitter |`,
    foundations: `Layers by proximity: browser cache controlled by max-age and validators, CDN or edge cache controlled by shared TTLs, in-process memory for tiny hot dictionaries, a distributed cache such as Redis or Memcached, and the database buffer pool. Each layer trades freshness for speed and cost, and the design question is which layer may serve which data given staleness tolerance and read-to-write ratio. Patterns: cache-aside, where the application checks cache, loads from the database on a miss and populates the cache; read-through, where the cache itself loads on a miss; write-through, where writes update cache and database together; write-behind, where writes are queued and flushed later.

Hit ratio is the health metric and miss storms are the failure mode. Expiry uses TTLs with jitter, stale-while-revalidate serves stale while refreshing, and request coalescing or singleflight collapses concurrent identical misses into one origin load. Negative caching stores a short-lived miss marker so repeated lookups of absent keys do not hammer the database.

Eviction policy, allkeys LRU, volatile TTL variants or noeviction, must match data semantics: correctness keys are not evictable filler. Key design encodes identity, tenant and version, and cardinality must be bounded so attackers cannot mint infinite keys.`,
    concepts: [
      {
        title: "The hierarchy: push every byte as far left as its contract allows",
        body: `Allocate data to layers by two axes: how often it is read compared with written, and how stale readers may be. Fingerprinted static assets and their immutable year TTL live in the browser and CDN, costing the origin nothing per repeat view. Public pages and list responses live at the CDN with short shared TTLs plus stale-while-revalidate.

Hot entities read thousands of times per write, such as product summaries, pricing and feature flags, live in Redis with TTLs of tens to hundreds of seconds. Tiny lookup tables that every instance needs can live in process memory for seconds, saving a network hop, provided a stale-read window of seconds is acceptable. The cost ladder is steep: a browser hit costs the origin zero requests, an edge hit costs pennies per thousand, a Redis hit costs a sub-millisecond network round trip, and a database hit costs the slowest and most contended resource.

Arithmetic makes the ladder concrete: 20,000 reads per second at a 95 percent hit ratio sends only 1,000 reads per second to the database, while 99 percent sends 200. That is why the first cache question is never which product, but which reads may legally be stale and how hot they are. Private per-user data stops at private layers unless keys include the user and authorisation is checked before serving; a shared key collision here is a privacy incident, not a performance bug.`,
      },
      {
        title: "Cache-aside mechanics and the dual-write gap you must close",
        body: `Cache-aside flow: read the cache; on a hit return it; on a miss load from the database, store the value with a TTL, and return it. Writes go to the database first, then delete or update the cache key; deleting is usually safer than updating because a concurrent reader cannot repopulate a stale value between your database commit and a cache update in the same way, though a race remains where a reader loaded the old value just before the write and stores it just after your delete. Close that gap with versioned keys: every write bumps a version, readers request the value under the current version, and old versions expire harmlessly.

Tenant scope belongs in the key, for example tenant identifier plus entity identifier plus version, and in Redis Cluster the tenant part doubles as a hash tag so related keys land on one slot. Notion 24 works exactly this pattern for a tenant-scoped project summary: define freshness, include authorisation scope in the key, decide the Redis-down behaviour, and test isolation by requesting another tenant's key directly. Read-through hides the load step inside the cache client and shines for simple key-value sources, while cache-aside keeps population logic visible for complex object graphs.

Either way, state the staleness budget on the artefact: which fields may lag, for how long, and what user-visible lie that could produce if the budget is exceeded.

\`\`\`widget
{"kind":"txisolation","preset":"stampede"}
\`\`\`

**Try it.** Compare Plain Cache-Aside vs Singleflight Mutex + TTL Jitter under a 500 req/s hot-key expiry burst.`,
      },
      {
        title: "Eviction and memory sizing: the working set must fit, with headroom",
        body: `Size a cache from its working set, not from a default instance size. Example: 500,000 hot keys averaging 2 KB of value equals 1,000,000,000 bytes, about 1.0 GB of values; add Redis per-key overhead, fragmentation and headroom of 40 percent and provision about 1.4 GB, rounded to a 2 GB instance class. A catalogue of 2 million items at 3 KB each is 6 GB of values before overhead, which may exceed one small instance and argues for sharding or caching only the hot fraction, since read popularity is usually skewed: a small top slice serves most requests.

Eviction decides what happens above capacity. Allkeys LRU evicts least-recently-used keys of any kind and fits a pure cache where a miss is merely slow. LFU fits skewed popularity by retaining frequently used keys. Volatile variants evict only keys with TTLs. Noeviction rejects writes and is right for sessions, counters and locks where a silently evicted entry changes correctness, wrongly logging users out or resetting rate limits.

Separate instances by concern when policies conflict: sessions on a small noeviction instance with short TTLs, rate counters likewise, and the general cache on allkeys LRU. Monitor evicted_keys per second and memory fragmentation as first-class alerts; evictions during a traffic spike are the cache telling you the working set outgrew the shelf.`,
      },
      {
        title: "Expiry storms and stampedes: jitter, stale-while-revalidate and singleflight",
        body: `Fixed TTLs synchronise death: keys written together during a deploy or a traffic surge expire together, and thousands of concurrent readers then miss at once and each query the database for the same hot item. That is a stampede, and it can take down an otherwise healthy database in seconds. Three defences compose.

First, jitter: set TTL to a base value plus or minus roughly 20 percent random spread, so expiries smear smoothly instead of cliff edges. Second, stale-while-revalidate: after expiry, serve the stale value immediately and refresh asynchronously, bounding staleness by design while keeping latency flat. Third, singleflight or request coalescing: concurrent misses for the same key share one origin computation, implemented as an in-flight map per process, a proxy lock, or a shared short-lived lock with a token-checked release.

Arithmetic shows the stakes: 5,000 requests per second arriving during a 60-second expiry window with no protection can trigger up to 300,000 redundant origin loads for the same keys, while singleflight reduces that to one load per key, for example 1,000 hot keys meaning about 1,000 loads instead of 300,000. Negative caching adds a fourth defence for absent keys: store the miss for 30 to 60 seconds so scanners and buggy clients cannot force repeated database probes. Warm the top keys after deploys from a snapshot task so the first user wave does not pay the cold-start bill.`,
      },
      {
        title: "Invalidation strategies: TTL, version bump, event bust and purge tags",
        body: `Invalidation is returning a cached copy to honesty, and there are four standard tools. TTL expiry is simplest and bounds staleness to the chosen window; it suits data that changes continuously and where a one-minute-old copy is harmless. Versioned keys flip atomically on write: bump the version, readers fetch under the new version, and old entries age out, which avoids delete races at the cost of keys not cleaned until expiry.

Event-driven busting publishes an invalidation event from the write path, through the outbox if necessary, so caches delete precisely the affected keys within milliseconds; ordering matters because a slow invalidation can arrive after a fresh repopulation, so carry versions in events and ignore older ones. CDN surrogate keys or tags group many URLs under one purgeable name, such as one per product listing, so a single publish clears a whole page fragment. Choose by data semantics: prices and stock need event or version strategies because staleness is money; recommendations tolerate TTLs.

Measure invalidation lag as a metric, because an invalidation that arrives an hour late is a correctness bug wearing a performance costume. Test purges in a production-like environment before relying on them in an incident, and keep a manual global flush under break-glass procedure for the day a bad value spreads everywhere at once.`,
      },
      {
        title: "CDN specifics at the edge: shield, keys and personalisation boundaries",
        body: `The CDN is the cache layer with the widest reach and the strictest key discipline. Hit ratio there is decided by keys: scheme plus host plus path, plus deliberately chosen vary dimensions such as language, minus tracking parameters and irrelevant cookies normalised away at the edge. A vary header admitting everything, or a cookie that bypasses caching for every logged-in user even on public fragments, can quietly halve the hit ratio while dashboards still show green elsewhere.

The origin shield, one designated edge cache revalidating with origin while regional edges pull from it, collapses the miss amplification where twenty edge locations would otherwise each fetch the same expiring object at once. Personalisation splits bytes into a cacheable shell and private fragments: the shell is edge-cached for everyone, private, user-specific fragments are fetched or computed at the edge with the user key, and no shared cache ever serves one user the bytes keyed for another. Image optimisation at the edge, resizing and format conversion once per variant, converts origin CPU into edge hits.

Bandwidth arithmetic at cache scale: avoiding 19,000 database reads per second of 5 KB responses saves 19,000 times 5,000 times 8 divided by 1,000,000, about 760 megabits per second of origin egress in round terms, before counting request-processing CPU saved. Report hit ratio per URL class and per purge path, because a global average hides the one class, usually HTML, where the money is.`,
      },
      {
        title: "Failure policy: what happens the day the cache is down or lying",
        body: `Decide cache failure behaviour per route before Redis fails in production. Cache-aside with a dead cache degrades to database reads: correct but expensive, so pair it with load shedding, stale-if-error responses where freshness permits, and a circuit breaker that stops hammering a recovering cache. Sessions have the opposite policy: losing the session store logs users out, so session Redis needs persistence settings, replication or a durable fallback, and must never share an eviction policy that drops sessions under memory pressure from cache work.

Rate-limit counters failing open allow abuse during the outage; failing closed locks out legitimate users; the rate limiter topic assigns that choice per route by blast radius. A cache that returns wrong-but-plausible data is worse than a cache that is down, because errors are invisible: guard with versioned keys, checksums where corruption is plausible, and spot reconciliation jobs comparing cached summaries against source rows. Game-day the dead-cache scenario quarterly at production-like read rates, because the database capacity question, can it absorb 20,000 reads per second that normally become 1,000, is answered only by measurement.

Document each cache's owner, staleness budget, eviction policy and failure mode in one page; an undocumented cache is an unowned liability that pages someone at random.

> **Common traps.** Letting requests for non-existent IDs (\`GET /user/-999\`) bypass the cache on every hit ("cache penetration") — an attacker can hammer your DB with random IDs unless you cache negative/not-found results briefly or add a Bloom filter.

**Quick self-check.** What is the difference between a cache stampede (thundering herd) and cache penetration, and how do you mitigate each?`,
      },
    ],
    worked: [
      {
        title: "Worked: take a product listing from 1.2 s to interactive with layered caching",
        body: `Baseline: listing page p75 latency 1.2 seconds, origin serves every request. Step one, images: pre-resized variants behind fingerprinted URLs with immutable one-year shared TTL at the CDN; image bytes, usually most of page weight, never reach origin again per variant. Step two, HTML shell: shared TTL 120 seconds plus stale-while-revalidate 30 seconds, purge by listing tag on publish.

Step three, catalogue JSON fragment: Redis cache-aside with 60-second jittered TTL; measured hit ratio 94 percent in the scenario, so database reads for that fragment fall to 6 percent of request rate: at 20,000 requests per second, 1,200 database reads per second instead of 20,000. Step four, database query behind the cache: composite index on tenant and updated-at so misses are cheap. Result: p75 about 60 ms in the scenario, origin CPU down roughly 70 percent, because the remaining origin work is misses, writes and uncacheable personalisation.

Invalidation: publish webhook bumps the listing version and purges the tag; rollback serves the previous HTML version by version parameter during incidents. Verify with hit ratio by layer, evicted_keys flat, and a forced cache flush in staging showing the database absorbing peak without errors before this posture ships.`,
      },
      {
        title: "Worked: stop a deploy-triggered stampede with jitter, SWR and singleflight",
        body: `Incident maths: a deploy refreshed about 40,000 hot keys at once, all with a fixed 300-second TTL. Five minutes later they expired together. At 5,000 requests per second hitting those keys, an unprotected expiry approaches 5,000 times 60, or about 300,000 redundant origin queries inside the first minute, and database CPU pinned at 100 percent.

Fixes applied together: TTL jitter of plus or minus 20 percent, so 300 seconds becomes a spread from 240 to 360 seconds and expiries smear over two minutes; stale-while-revalidate of 30 seconds, serving stale instantly while one refresh runs; singleflight in the handler, so 100 concurrent misses for one key produced exactly 1 origin load in the runnable test; and a warming task that re-seeds the top 500 keys after each deploy. Expected origin load for 1,000 expiring hot keys falls from up to 300,000 queries to about 1,000 loads plus background refreshes. The next release wave passed with no database blip.

Lesson recorded: expiry is a designed event with a load budget, not a timer default, and every cache owner should be able to state the worst-case origin queries per second when their hottest key expires at peak.`,
      },
      {
        title: "Worked: split Redis by concern after eviction logged everyone out",
        body: `Failure: one Redis instance under memory pressure with allkeys LRU evicted roughly 30 percent of session keys and rate-limit counters during a campaign spike; users were logged out mid-checkout and limits reset. Sizing the fixes: sessions, say 3 million active sessions at 1 KB each, need about 3 GB of values plus overhead, provisioned on a dedicated instance with noeviction and short TTLs so writes fail loudly instead of sessions silently vanishing; counters, 5 million active keys at roughly 150 bytes fully loaded, need about 0.75 GB, on another noeviction instance because a reset counter is a policy violation; general cache, 500,000 hot keys at 2 KB, about 1 GB of values, or 1.4 GB with 40 percent headroom, on allkeys LRU where an eviction is merely a miss. Alerts now fire on evicted_keys above zero for the correctness instances, where the healthy value is exactly zero.

Runbook for memory pressure: read-only stale serving for cache proper, fail-open only for known-safe read routes, and page the owner before the OS ends the process. The general lesson is that one Redis brand name hides three different contracts, and merging them merges their failure modes.`,
      },
      {
        title: "Worked: size the cache from the working set and prove the database saving",
        body: `Catalogue scenario: 2 million product items, average cached summary 3 KB, so full catalogue values equal 2,000,000 times 3,000 bytes, which is 6 GB before overhead and fragmentation. Read traffic 20,000 requests per second. If popularity is skewed and the hottest 25 percent of items serve 95 percent of requests, cache only the hot slice: 500,000 items times 3,000 bytes equals 1.5 GB of values; add 40 percent headroom for overhead and growth, about 2.1 GB, so a 4 GB instance class leaves comfortable margin and keeps evictions near zero.

Hit ratio 95 percent sends 20,000 times 0.05, or 1,000 reads per second, to the database instead of 20,000; at 5 KB per response that also avoids about 19,000 times 5,000 times 8 divided by 1,000,000, roughly 760 megabits per second of origin egress. If the hit ratio only reached 80 percent in measurement, database reads would be 4,000 per second, four times the plan, which is why the acceptance test is a measured hit ratio under production-like traffic, not the design spreadsheet. Cold items beyond the hot slice are simply not cached, or cached with short TTLs on a read replica path, because evicting hot entries to store cold ones is negative work.`,
      },
      {
        title: "Worked: negative caching and coalescing against a 404 probe storm",
        body: `Observation: scanners probe random identifiers, each producing a unique-key database lookup that finds nothing, at a measured 8,000 misses per second during an attack wave. Without negative caching the database absorbs 8,000 pointless point queries per second, 8,000 times 60, or 480,000 wasted queries per minute, competing with real misses. Fix: store a negative marker for absent keys with a 30-second TTL and jitter.

During the first 30 seconds the database sees at most one probe per distinct key, and repeated probes against the same guessed key collapse; truly random keys still each miss once, so pair negative caching with edge rate limiting per client on 404 responses and a WAF rule for probe patterns. The 30-second window is the correctness budget: a key created milliseconds after a negative marker would be hidden for up to 30 seconds, so creation paths delete or version-bump the key, and 30 seconds remains short enough that a missed delete self-heals quickly. Coalescing protects the positive side simultaneously: legitimate concurrent misses for one hot key share one load via singleflight.

Combined effect in the scenario: pointless database probes fall by orders of magnitude for repeated keys, legitimate hot-key load collapses to one query, and the database returns to serving real work, which is the entire job description of a cache.`,
      },
    ],
    exam: [
      {
        question: "Practice: request coalescing collapses what, and what does the origin see instead?",
        answer: `It collapses many concurrent identical cache misses into one origin computation; every other caller waits on the same result. The origin sees one load per key per wave instead of one load per request. In the runnable test, 100 concurrent calls for one hot key produced exactly 1 origin invocation, which is the arithmetic that makes flash crowds survivable.`,
      },
      {
        question: "Practice: why jitter TTLs, with numbers for a 300-second base TTL at plus or minus 20 percent?",
        answer: `Fixed TTLs expire cohorts together because keys written together die together, creating a miss storm. Jitter of plus or minus 20 percent on 300 seconds spreads expiry from 240 to 360 seconds, smearing regeneration over two minutes and flattening origin load. Combined with stale-while-revalidate and singleflight, users rarely observe the refresh at all.`,
      },
      {
        question: "Practice: read traffic is 20,000 requests per second. Compare database reads at 95 percent and 99 percent hit ratios, and the egress avoided at 5 KB per response for the 95 percent case.",
        answer: `At 95 percent, database reads equal 20,000 times 0.05, or 1,000 per second. At 99 percent, 20,000 times 0.01, or 200 per second. Avoided database responses at 95 percent are 19,000 per second, times 5,000 bytes times 8 bits, about 760 megabits per second of origin egress saved, before counting database CPU avoided.`,
      },
      {
        question: "Practice: cache-aside versus read-through: what is the real difference, and when does each win?",
        answer: `Cache-aside puts population logic in the application: miss, load from source, set cache. Read-through makes the cache load on miss itself. Cache-aside fits complex object graphs and explicit freshness control; read-through fits simple key-value sources with one uniform path. Both must answer the same questions: TTL, invalidation on write, tenant scope in the key, and behaviour when the cache is down.`,
      },
      {
        question: "Practice: why is sharing private per-user responses in a shared cache tier an incident waiting to happen?",
        answer: `Shared caches serve by key. If the key does not include the authorised user, or authorisation is not checked before serving, one user receives another user's bytes, a privacy breach at cache speed. Private data needs private layers or per-user keys with authorisation evaluated first. Milliseconds saved never justify serving the wrong person's data.`,
      },
    ],
    cheat: [
      "Warehouse rule: hot goods by the bench; browser and CDN shelves first, Redis second, database last.",
      "Hit ratio is the metric: 95 percent at 20,000 reads per second means 1,000 database reads per second.",
      "Cache-aside: miss, load, set; writes hit database first, then delete or bump the version.",
      "Key equals tenant plus identity plus version; hash tags co-locate tenant keys in a cluster.",
      "Working set sizing: keys times value bytes plus overhead plus 40 percent headroom.",
      "Eviction by contract: allkeys LRU for cache, noeviction for sessions and counters.",
      "Jitter TTLs plus or minus 20 percent; SWR serves stale while refreshing.",
      "Singleflight: 100 concurrent misses become 1 origin load per key.",
      "Negative cache misses for 30 to 60 seconds; creation deletes the marker.",
      "Invalidation: TTL, version bump, event bust with versions, CDN surrogate tags.",
      "Origin shield collapses regional misses; trim vary and normalise tracking parameters.",
      "Warm top keys after deploys; game-day the dead-cache day at full read rate.",
      "Every cache has an owner, a staleness budget and a written failure policy.",
    ],
    recap: `Caching at scale is a layered freshness budget, not a Redis box. Push bytes to browser and edge where contracts allow, keep the measured hot working set in Redis with headroom, and defend expiry with jitter, stale-while-revalidate and singleflight so regeneration never stampedes the origin. Match eviction to data semantics, encode tenant and version in keys, invalidate by TTL, version or event according to the cost of staleness, and rehearse cache loss, because the day the cache dies the database inherits the whole read load. Measure hit ratio per layer and per URL class; that number, more than any product choice, decides whether the system breathes.`,
    code: {
      title: "Singleflight coalescing (executed in node)",
      language: "javascript",
      code: `const inflight = new Map();
async function load(key, fn) {
  if (inflight.has(key)) return inflight.get(key);
  const p = fn().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
let calls = 0;
const results = await Promise.all(Array.from({ length: 100 }, () => load("hot:key", async () => { calls++; return 42; })));
console.log(calls, results.every((x) => x === 42));`,
      explanation: `Executed in node, 100 concurrent callers for one key produced exactly 1 origin invocation and all 100 received the same value. That one-to-one-hundred collapse is the stampede defence, independent of TTL tuning.`,
    },
    diagram: {
      title: "Cache hierarchy with coalescing at the miss path",
      caption: "Hits stop left; misses coalesce before the database.",
      mermaid: `flowchart LR
 B[Browser] --> E[CDN edge]
 E --> R[Redis cache]
 R --> C[Coalesced miss loader]
 C --> DB[(Database)]`,
    },
  },
  "web-dev-system-design-sql-vs-nosql-at-scale": {
    intro: `A city warehouse again: invoices, deeds and money belong in a fireproof ledger room where every entry balances and nothing is lost, while daily parcels flow through open shelves designed for speed and volume. SQL versus NoSQL is choosing which room each kind of record lives in. The ledger room offers transactions, constraints and joins, and grows by bigger rooms and photocopied reading copies; the parcel shelves scale by adding aisles in parallel, happily accepting that a shelf tag may lag the ledger by a moment.

This topic teaches the choice by workload, not fashion: when strong relational guarantees are non-negotiable, when horizontal write scale wins, how sharding and replication actually behave, what quorum maths W plus R greater than N buys, and how change-data-capture keeps derived stores honest. Notion 18 supplies the modelling discipline, invariants and access patterns first, embedding only bounded data, while Notion 37 supplies the partition and consistency trade-offs behind every replica.`,
    prereq: `This chapter assumes System Design Fundamentals and Caching at Scale. Recall one idea from System Design Fundamentals: design starts from access patterns and invariants, the questions data must answer and statements that must always hold. If modelling relationships, transactions, or replication lag feel unfamiliar, revisit System Design Fundamentals, then Caching at Scale for copied reads. This chapter uses that discipline to choose between relational ledgers and partitioned shelves.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Replication | Primary-Replica scales reads; async lag causes stale reads | Sync replication costs write latency |
| Sharding | Horizontal partitioning scales writes beyond 1 machine | Cross-shard joins & tx are painful |
| CAP / PACELC | During network partition choose Consistency or Availability; normally Latency vs Consistency | Pick per workflow |`,
    foundations: `SQL databases such as Postgres and MySQL offer schemas, ACID transactions (atomicity, consistency, isolation, durability), joins and strong consistency per node, scaling vertically first, then with read replicas, partitioning and finally sharding. NoSQL families differ by shape: documents such as MongoDB embed read-together data, key-value stores such as DynamoDB and Redis serve predictable single-key access, wide-column stores such as Cassandra and Scylla absorb massive append-heavy writes, and graph stores traverse relationships. Replication copies data for availability and read scale: a leader accepts writes, followers lag by milliseconds to seconds under async replication, or not at all under synchronous replication at higher write latency.

Leaderless quorum systems tune reads and writes with W, copies that must acknowledge a write, R, copies consulted per read, and N, total copies; W plus R greater than N means quorums intersect and read-your-writes holds. CAP governs behaviour during a network partition: choose consistency or availability. PACELC extends it: even without partitions, latency trades against consistency.

Sharding splits data across nodes by a shard key, hash for evenness, range for locality, directory lookup for flexibility, each with hot-key risks.`,
    concepts: [
      {
        title: "When SQL is not negotiable: money, inventory and enforceable invariants",
        body: `Choose Postgres or MySQL when correctness is expressed relationally: a payment either settles or it does not, stock cannot go negative, an order and its ledger entry commit together or not at all. Transactions let several writes sharing one invariant succeed or fail as a unit, unique constraints make duplicates impossible at the storage layer rather than by hopeful application code, and foreign keys keep orphan rows from accumulating silently. Scale numbers are kinder than folklore suggests: scenario orders of 5 million per day average 5,000,000 divided by 86,400, about 58 transactions per second, peaking at six times average around 347 per second, comfortably inside one well-tuned primary with pooling, indexes and partitioning.

Storage: an order plus line items at about 2 KB per order gives 5,000,000 times 2,000 bytes, which is 10 GB per day, about 3.65 TB per year and about 11 TB over three years before indexes and replicas, a size one primary plus archives handles routinely. Exhaust the cheap scale steps first: connection pooling, missing indexes, query rewrites, vertical sizing, read replicas, partition pruning and archiving cold rows. Shard SQL only on measured write saturation, because sharding spends your joins, cross-row transactions and sometimes foreign keys, the very guarantees you chose SQL to keep.`,
      },
      {
        title: "When NoSQL earns its place: append scale, flexible shapes and predictable keys",
        body: `Wide-column stores earn their place on write-heavy append workloads: events, telemetry and clickstream arriving faster than relational row updates enjoy, where each write touches one partition by design and old data expires by TTL. Scenario: 200 million events per day at 800 bytes each equals 160 GB per day of raw event bytes, averaging 200,000,000 divided by 86,400, about 2,315 events per second and peaking near 11,574 per second at five times average; that is a deliberate wide-column or log-shaped workload, partitioned by time bucket and entity so the hot day bucket can be pre-split. Document stores fit shapes that evolve and are read whole: product catalogues with varying attributes, profiles updated by many teams, content blocks rendered as one unit, with validators keeping shapes sane.

Key-value stores fit sessions, carts, feature flags and counters where the access pattern is get-by-key in single-digit milliseconds at predictable cost. Timescale-style extensions keep time-series queries inside Postgres when SQL ergonomics matter more than raw node count. The consistency price must be stated per store: eventual copies may lag, last-writer-wins may drop a concurrent update, and counters merge only with designed operations.

Keep the ledger in SQL, derive everything else, and let each store be judged by the access pattern it was hired for.

\`\`\`widget
{"kind":"distributedsim","preset":"sharding"}
\`\`\`

**Try it.** Inspect the Read-Your-Own-Writes anomaly caused by async replica lag and how session-pinned primary reads solve it.`,
      },
      {
        title: "Modelling discipline from Notion 18: invariants, access patterns, bounded embedding",
        body: `Start every store choice from entities, relationships, cardinalities and invariants, then from the queries that must be fast. Organisations have members through a membership relationship, projects belong to organisations, tasks belong to projects; that many-to-many membership deserves its own table or collection because both sides query it and permission checks depend on it. Relational modelling makes relationships and constraints explicit and normalises to prevent update anomalies: store a fact once, join at read time, and let constraints reject nonsense.

Document modelling embeds data read together and bounded in size, such as a billing address snapshot on an invoice, while referencing data that grows or is queried from many sides. The hard limit enforces humility: a MongoDB document caps at 16 MiB, and before that limit, unbounded embedded arrays degrade every update by rewriting larger documents and locking larger working sets, so one organisation document must never contain every task it will ever spawn. Aggregate boundaries decide atomicity: data changed together in one invariant belongs in one aggregate, data changed independently belongs apart, because that boundary is where transactions can honestly promise all-or-nothing.

Denormalisation is copying facts on purpose for a measured read pattern, with a written owner for refreshing each copy, never by accident in five services.`,
      },
      {
        title: "Replication topologies and replica lag: reads are a consistency decision",
        body: `Single-leader replication keeps one writer and many followers. Writes commit on the leader; async followers apply them moments later, so follower reads can be stale by the lag, which is a measurable number with an SLO, not a vibe. Route bulk reads, reports and lists to followers to relieve the leader, and route writes plus read-your-writes reads to the leader, or use a short leader-sticky window per session after a mutation.

The phantom-cart failure makes this vivid: a user adds an item, refreshes against a follower lagging 3 seconds, sees an empty cart, and concludes the shop lost their work; the fix is consistency routing for that endpoint plus lag alerts above, say, 500 ms, not optimism. Synchronous replication removes loss on failover by waiting for a follower acknowledgement, paying write latency and availability coupling for the guarantee. Multi-leader replication accepts writes in several regions for latency and partition survival, then pays in conflict resolution: last-writer-wins, vector-based merge, or application-level rules, each of which must be named before data collides.

Leaderless quorums sidestep a leader: with N equals 3 replicas, W equals 2 acknowledgements and R equals 2 reads, W plus R equals 4, greater than N equals 3, so read and write quorums always overlap in at least one node and the reader sees the latest write; raise W for durability or R for freshness and pay in latency and availability under partition.`,
      },
      {
        title: "Sharding strategies and hot keys: the price of splitting the ledger",
        body: `Sharding divides one logical dataset across nodes by a shard key, and every strategy buys evenness with something. Hash sharding spreads keys evenly and scales writes smoothly, but destroys range scans, local joins and time-ordered queries that range locality used to give you. Range sharding keeps neighbours together, perfect for time-series by day or orders by month, until today’s range becomes a hotspot that one node cannot serve faster no matter how it is tuned.

Directory-based sharding looks up the shard per key, gaining flexibility and rebalance control at the cost of an extra hop and a directory to keep available. Consistent hashing softens growth by moving about one nth of keys per added node instead of reshuffling all. Hot keys are the celebrity problem in storage clothing: one shard key receiving a disproportionate share, such as a viral post counter or today’s partition.

Mitigations include salting the key with a bucket suffix from 0 to 9 and summing buckets at read time, caching the hot key in Redis in front of its shard, splitting the entity into read replicas, and pre-splitting known hot ranges. Resharding live uses the expand-contract discipline: dual-write or capture changes, backfill history, verify counts and samples, flip reads per shard, then retire the old layout. Numbers govern the decision: at about 13 TB over three years in the fundamentals scenario, 64 hash shards hold roughly 0.2 TB each, trivial per node, which proves sharding was never needed for storage there; only measured write throughput or single-node limits justify paying its query price.`,
      },
      {
        title: "Polyglot persistence and CDC: one truth, many derived readers",
        body: `Real systems blend stores by workload: Postgres for the ledger and orders, Redis for sessions and hot cache, object storage for blobs, a wide-column or log store for events, a search index for fuzzy queries, and an analytics store for aggregations. The architecture risk is not variety but divergence: two writers updating two stores by hand will eventually disagree in a crash window. Change data capture closes the hand-off honestly.

The source database commits, its write-ahead log streams changes, a connector such as Debezium publishes them to a log such as Kafka, and each derived store consumes idempotently by primary key and version, upserting or deleting. Because the log replays, a corrupted search index is rebuilt by re-reading from an offset, exactly the replay pattern in the queue topic. Ordering is per source key within the stream, and consumers must ignore stale versions arriving late, so every captured row carries a monotonic version or timestamp discipline.

Migration between stores follows the same orbit: shadow-write the new store, backfill, compare sampled reads and aggregate counts, flip reads behind a flag, keep the old path until verification is boring, then clean up. Document per store its consistency model, owner and reconciliation job; an architecture page that cannot state each store guarantee in one line is where split-brain incidents are drafted.`,
      },
      {
        title: "CAP and PACELC in practice: choose behaviour per partition, per dataset",
        body: `CAP is often recited as pick two of three, which misleads: partitions are not optional in a wide-area system, they are the condition the choice is about. During a partition between copies, a store either refuses writes that might diverge, choosing consistency and sacrificing availability on the minority side, or accepts writes on both sides, choosing availability and accepting reconciliation later. Money chooses the first branch per account shard even at the price of slower or unavailable writes during a partition, because a reconciled double-spend may be unrecoverable.

Social counters choose the second: a like count that converges seconds later harms no invariant worth outages. PACELC adds the everyday branch: else, even without a partition, latency trades against consistency, so a cross-region synchronous write that costs 80 ms round trips buys freshness with user-perceived delay, while an async local write buys speed with replica lag. Make the choice per dataset and write it into the API contract: read-your-writes sessions, stale-tolerant lists, linearisable balance checks.

Latency budgets then audit the choice: if the balance endpoint promises reads under 100 ms but quorum reads across regions cost 160 ms at p95, the promise and the topology contradict each other, and one of them is fiction. Revisit choices when traffic geography changes, because a consistency model that was cheap in one region becomes the bottleneck in three.`,
      },
      {
        title: "Sizing replicas, retention and archives: storage arithmetic per store",
        body: `Every store gets a retention number before it gets a tier. Orders: 5 million per day at 2 KB equals 10 GB per day, about 3.65 TB per year; keeping three years hot means about 11 TB of primary data before indexes, which commonly double the footprint, so budget roughly 22 TB per copy and multiply by replica count for fleet totals. Events: 200 million per day at 800 bytes equals 160 GB per day; a 30-day hot window is 4.8 TB raw per copy, after which columnar compression and object-storage archives can hold years at a fraction of hot-storage cost because event queries rarely need random access to last year.

Sessions: 30 million live sessions at 1 KB equals about 30 GB of values, small enough for a replicated Redis pair, and crucially the TTL deletes them continuously so the working set is bounded by concurrent users, not history. Replication bandwidth check: a 12 GB-per-day write stream averages 12 times 10 to the power 9 times 8 divided by 86,400, about 1.1 megabits per second, trivial until a backfill or index rebuild moves terabytes, which is why migrations are throttled and scheduled. Archive cold partitions by range, verify row counts and checksums during the move, and keep the archive queryable enough for auditors and legal holds.

Storage design is retention design; the database you cannot afford to keep is the database that deletes your evidence under pressure.

> **Common traps.** Sharding by monotonically increasing \`created_at\` or auto-increment ID — 100% of new writes land on the newest shard ("write hotspot") while every other shard sits idle.

**Quick self-check.** After a user edits their profile, they immediately refresh and see their old bio. Why did that happen in a Primary-Replica setup, and how do you fix it?`,
      },
    ],
    worked: [
      {
        title: "Worked: choose stores for an e-commerce rebuild with numbers per workload",
        body: `Workloads and sizes: orders and payments at 5 million per day, about 58 orders per second average and 347 at six-times peak, each order with items about 2 KB, so 10 GB per day and 3.65 TB per year; ledgers here take Postgres with serializable-enough transactions for stock decrements guarded by conditional updates, unique constraints on payment references, and daily reconciliation against the payment provider. Catalogue reading is read-heavy and shape-variable, so documents or relational tables behind a search index; the search index itself is derived by CDC from the catalogue source, never dual-written by hand. Sessions and carts for 30 million live sessions at about 1 KB total roughly 30 GB in Redis with TTLs, rebuilt from the database of record if lost.

Clickstream events at 200 million per day, 160 GB per day, about 2,315 per second average and 11,574 peak, flow to a log and a columnar analytics store partitioned by day, with 30 days hot at about 4.8 TB raw per copy. Media goes to object storage behind a CDN. Guarantees page: Postgres synchronous-commit for money paths with async followers for reports, Redis eventual with database truth for carts, analytics eventually consistent by design.

Each store is defensible in one line because each workload produced its number first.`,
      },
      {
        title: "Worked: shard a growing events table live without downtime",
        body: `Problem: one events table reaching 160 GB per day, 4.8 TB per 30 days, with today’s partition absorbing all write pressure. Plan by expand-contract. Step one, define new layout: range by month for archive locality, each month hash-sharded by event type and user across 64 sub-shards, so no single month or entity owns the write path.

Step two, dual-write through the application with change capture as the safety net, starting with the current month; capture guarantees no committed row is missed if the app path stumbles. Step three, backfill older months into the new layout at throttled rates so replication and serving stay healthy, verifying per-month row counts, sampled payloads and aggregate sums against the old table. Step four, flip reads month by month behind flags, watch p95 by shard, and pre-split today’s ingress into seven hourly buckets so the hot range is born already divided.

Step five, freeze the old table read-only, keep it for a rollback window, then archive and drop it with audit evidence retained. The whole migration is dull weekends precisely because each step is reversible until the final drop, and arithmetic, 160 GB divided across 64 shards is about 2.5 GB per shard per day, proves no shard is a hero.`,
      },
      {
        title: "Worked: fix phantom carts caused by replica lag",
        body: `Symptom: adding to cart then refreshing shows an empty cart intermittently. Diagnosis: cart reads routed to async followers; replication lag measured at up to 3 seconds during write bursts, so the read-your-writes expectation broke on one read in several. Fixes in order of honesty: route cart reads that follow a mutation to the leader for a short per-session window, say 5 seconds, using a session stickiness marker rather than pinning forever; or perform quorum or synchronously replicated reads for the cart endpoint specifically, paying latency only where the invariant lives.

Add lag as an SLO with alerts at 500 ms and automatic reader demotion when a follower exceeds it, so stale followers leave the read pool instead of serving wrong carts. Verification: synthetic script performs write-then-immediate-read against every follower endpoint continuously; any empty read pages before users do. Cost check: cart endpoint traffic is a small fraction of total reads, so leader-routing cart reads costs little while protecting the one journey where staleness looks like data loss.

General principle: consistency is an API property per endpoint, and the endpoint that promises your action is visible must be engineered to keep that promise under measured lag.`,
      },
      {
        title: "Worked: quorum maths for a leaderless store (N=3, W=2, R=2)",
        body: `Setup: N equals 3 replicas, a write must be acknowledged by W equals 2 copies, a read consults R equals 2 copies. Since 2 plus 2 equals 4, greater than 3, any read quorum and the latest write quorum intersect in at least one node, so the reader sees the newest value if timestamps or versions order copies correctly. Availability during one replica loss: writes still need 2 of the remaining 2, so they proceed; reads likewise proceed with 2 of 2, meaning the system tolerates one failure at full operation.

During two replica losses, neither W nor R can be met, so the store chooses unavailability for that partition over divergent answers, which for session or profile data may be right and for a public counter wasteful. Latency price: write latency is the second-fastest acknowledgement, effectively the slower of the two fastest replicas; raising W to 3 forces waiting for the slowest live replica and forfeits one-failure write availability. Version discipline matters as much as counting: copies carry version vectors or hybrid timestamps so the intersecting node can identify the latest value, and read repair pushes the winner back to stale copies.

The runnable check is trivial arithmetic, 2 plus 2 greater than 3 is true, but stating W, R and N per dataset turns consistency from a brochure word into a tunable with prices.`,
      },
      {
        title: "Worked: prevent oversell and double charge across a polyglot checkout",
        body: `Checkout spans Redis stock hints, Postgres ledger, a payment provider and search. Truth assignment: Postgres owns stock and money, Redis holds only hints, the provider holds settlement, and every other store is derived. Oversell prevention: reserve stock with a conditional atomic update in Postgres, decrement only where quantity is at least the requested amount, inside the same transaction that creates the order in a pending state.

Redis may display an approximate count flagged as confirming, but it never authorises a sale. Double-charge prevention: the client generates an idempotency key per checkout attempt; the API stores key plus request hash and resulting order identifier in Postgres under a unique constraint; retried submissions return the original order instead of creating a second; the provider call carries the same key so a provider-side retry returns the original capture. State transitions are conditional, pending to captured only from pending, so racing workers cannot both capture.

A nightly reconciliation compares Postgres captures, provider settlements and refunds, reporting mismatches as incidents rather than letting approximate displays become approximate money. Numbers keep the design honest: at 347 peak orders per second, the conditional-update transaction is the measured hot path, and if its p95 exceeds budget, the fix is sharding by product or partitioning orders, not weakening the invariant that prevents oversell.`,
      },
    ],
    exam: [
      {
        question: "Practice: what does W plus R greater than N guarantee, and what does it not guarantee by itself?",
        answer: `With N equals 3, W equals 2 and R equals 2, the sum 4 is greater than 3, so read and write quorums intersect and a read sees the latest write, giving read-your-writes for that dataset. It does not by itself guarantee causal ordering across different keys, monotonic reads across sessions, or correct conflict merging when concurrent writes race; versions and merge rules must still be designed and stated.`,
      },
      {
        question: "Practice: an events stream produces 200 million records per day at 800 bytes. Compute average rate, peak at five times, daily gigabytes and a 30-day hot window.",
        answer: `Average rate equals 200,000,000 divided by 86,400, about 2,315 records per second; peak at five times is about 11,574 per second. Daily volume equals 200,000,000 times 800 bytes, which is 160 GB per day. Over 30 days that is 4,800 GB, about 4.8 TB raw per copy, before compression, indexes and replication, which is the number that sizes retention tiers.`,
      },
      {
        question: "Practice: why is sharding SQL usually the last resort rather than the starting posture?",
        answer: `Sharding breaks or complicates joins, foreign keys and multi-row transactions across shards, and pushes routing, rebalancing and cross-shard aggregation into the application for years. Exhaust pooling, indexes, query fixes, vertical scaling, read replicas, partitioning and archiving first. Shard only on measured saturation, with the shard key chosen by access pattern and hot-key handling designed in advance.`,
      },
      {
        question: "Practice: when is eventual consistency acceptable around money, and where must it never appear?",
        answer: `Never for the ledger itself: balances, captures and stock reservations that authorise value movement need strong, conditional transitions. Acceptable for derived displays clearly reconciled against the ledger, such as an approximate balance marked confirming, loyalty summaries, or recommendation counters. The user interface must not present derived numbers as settled truth, and reconciliation jobs must prove the copies converge to the ledger.`,
      },
      {
        question: "Practice: how does change data capture replace risky dual writes to a search index?",
        answer: `The application commits once to the source database. Its write-ahead log streams the change to a broker, and the search indexer applies it idempotently by primary key and version. A crash after commit cannot lose the event, because the log retains it, and the index can be rebuilt by replaying from an offset. Dual writes from application code, by contrast, lose the second write whenever the process dies between the two stores.`,
      },
    ],
    cheat: [
      "Ledger room versus parcel shelves: guarantees by workload, never by fashion or brand.",
      "SQL first for money and invariants; exhaust pool, index, vertical, replicas, archive before sharding.",
      "NoSQL by shape: documents read whole, key-value by key, wide-column for append scale.",
      "Model from invariants and access patterns; embed only bounded data, reference the growing kind.",
      "The 16 MiB document ceiling punishes unbounded arrays long before size alone does.",
      "Quorum: W plus R greater than N makes read and write quorums intersect; tune W and R per dataset.",
      "Replica lag is an SLO: route read-your-writes to the leader or quorum, alert past about 500 ms.",
      "Hash shard for evenness, range for locality, directory for flexibility; salt hot keys.",
      "Reshard live: dual-write or capture, backfill, verify counts, flip reads, then retire.",
      "CDC keeps derived stores honest and replayable; never hand dual-write money paths.",
      "CAP chooses behaviour during partitions; PACELC prices latency against consistency daily.",
      "Retention is sizing: orders, events and sessions each get hot windows and archives by number.",
      "Document each store guarantee in one line; undocumented consistency is future incident.",
    ],
    recap: `SQL versus NoSQL at scale is guarantee matching. Relational transactions, constraints and joins hold money, inventory and invariants until measured write saturation argues otherwise, while document, key-value and wide-column stores serve flexible shapes, predictable keys and append-heavy streams. Model from invariants and access patterns, embed only bounded data, treat replica lag and quorum settings W, R and N as explicit per-dataset choices, shard by access pattern with hot-key defences, and keep every derived store honest through change data capture and replay. The best architecture page lists, per store, what it promises, how big retention makes it, and which reconciliation proves the promise.`,
    code: {
      title: "Quorum and sharding arithmetic (executed in node)",
      language: "javascript",
      code: `function quorumOk(n, w, r) { return w + r > n; }
function perShard(totalGB, shards) { return totalGB / shards; }
console.log(quorumOk(3, 2, 2));
console.log(perShard(13140, 64));
console.log(5000000 * 2000 / 1000000000);`,
      explanation: `Executed in node this prints true for N=3, W=2, R=2 because 2 plus 2 is greater than 3, then about 205 GB per shard for 13,140 GB over 64 shards, and 10 GB per day for 5 million orders at 2 KB. Three lines turn consistency and sharding debates into arithmetic reviewers can rerun.`,
    },
    diagram: {
      title: "Polyglot persistence with CDC truth flow",
      caption: "One source of truth streams to every derived store.",
      mermaid: `flowchart LR
 P[(Postgres ledger)] --> CDC[Change data capture]
 CDC --> E[Search index]
 CDC --> A[Analytics store]
 P --> R[Redis sessions and cache]`,
    },
  },
  "web-dev-system-design-message-queues-and-streaming": {
    intro: `A good restaurant kitchen never makes a waiter stand at the stove: orders go on tickets, cooks work the queue in order, and a ticket is marked done only when the dish leaves the pass. A message queue is that ticket rail for software, and a streaming log such as Kafka is the rail plus a kept copy of every ticket ever issued, so a mistake can be re-cooked from history. This topic chooses between simple managed queues, routed task queues and durable event logs; confronts delivery semantics honestly, because at-least-once means duplicates are normal; solves the dual-write problem with the transactional outbox; and sizes partitions, consumers and backlogs with numbers.

Notion 27 stresses that accepted is not completed and that worker capacity is a system-wide budget, while Notion 28 separates commands from facts and insists consumers dedupe through an inbox. The restaurant rule carries the whole lesson: tickets absorb a rush, but only if the kitchen is staffed and nobody serves the same dish twice.`,
    prereq: `This chapter assumes System Design Fundamentals and SQL vs NoSQL at Scale. Recall one idea from System Design Fundamentals: a network call can succeed on the far side yet look failed to the caller, so retries may duplicate work. If unknown outcomes, idempotency keys, or replication lag feel unfamiliar, revisit System Design Fundamentals. With duplicates expected, this chapter builds ticket rails and durable logs that absorb bursts without losing orders.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Queue vs Log | SQS/RabbitMQ delete on ack; Kafka retains partitioned append-only log | Kafka supports replay & multi-consumers |
| Delivery guarantees | At-most-once · At-least-once · Effectively-once (= at-least-once + idempotency) | True network exactly-once is a myth |
| Ordering | Guaranteed only WITHIN a single partition key | Partition by \`order_id\` or \`user_id\` |`,
    foundations: `A queue holds messages until consumers pull and acknowledge them; a visibility timeout redelivers unacknowledged work, retries handle transients, and a dead-letter queue retains poison messages for inspection. Kafka instead is a partitioned append-only log: producers append to topic partitions chosen by key, consumer groups track offsets independently and parallelise across partitions, retention can be long or effectively permanent, and ordering is guaranteed only within a partition. SQS is a managed queue with at-least-once delivery and minimal operations; RabbitMQ adds exchanges, routing rules and priorities at lower throughput; Kafka adds replay, multi-consumer fan-out and stream processing.

Delivery semantics name the duplicate promise: at-most-once may lose, at-least-once may duplicate, and effectively-once narrows broker-internal duplicates without removing side effects outside. The transactional outbox writes the business change and its event row in one database transaction, then a relay publishes, making the hand-off atomic. Backpressure is queue depth made visible: scale consumers on lag, shed load early at the door, and bound producer buffers.`,
    concepts: [
      {
        title: "Choose the broker by replay, routing and operations, not by fashion",
        body: `Start from the simplest tool that meets the semantics. A managed queue such as SQS fits one-shot decoupling: enqueue an email, a resize, a webhook retry, with zero broker operations and at-least-once delivery. RabbitMQ fits richer topology: routing by exchange and binding key, priorities for urgent work, and acknowledgement finesse, at moderate throughput.

Kafka fits when history itself is an asset: many independent consumer groups reading the same events, replay to rebuild a projection, retention measured in weeks, or stream processing with windows and joins. NATS offers lightweight subject-based messaging with a durable JetStream tier, and Redis Streams sit between: persisted entries with consumer groups inside infrastructure many teams already run. Notion 28 warns that topic, exchange, subject, partition and consumer group are not synonyms; each broker pairs a routing shape with a consumption shape, and confusing them produces architectures that fight the tool.

Ask four questions before choosing: must events be replayable, how many independent consumers need the same stream, what throughput and ordering scope are required, and who operates this at 3 a.m. Do not Kafka a cron job, because log retention and partition planning are real costs; do not SQS an event-sourcing backbone, because deletion-on-ack destroys the replay you will eventually beg for.`,
      },
      {
        title: "Delivery semantics and idempotent consumers: assume duplicates, design for them",
        body: `At-most-once commits the offset before processing, so a crash loses the message silently; it suits metrics that may drop samples. At-least-once processes first and commits after, so a crash between effect and acknowledgement redelivers, and duplicates are therefore part of the contract, not an anomaly. Effectively-once, through idempotent producers and transactions inside Kafka, removes broker-level redelivery duplicates for internal consumption, yet any side effect outside the broker, an email sent, a payment captured, a warehouse label printed, still needs its own protection.

The consumer pattern is an inbox: record the message identifier, ideally in the same transaction as the business effect, and skip work whose identifier is already recorded; upserts by natural key achieve the same for state copies. Provider calls carry idempotency keys derived from the logical operation, so a retry asks the provider for the original result instead of performing the operation again. Notion 27 puts it plainly for background jobs: a retry may send a duplicate, so handlers must be designed for repeated execution with unique business-operation records and conditional state transitions.

Test by deliberately delivering every message twice in staging, and in production orderings too, because reordering beyond the partition guarantee is a when, not an if.

\`\`\`widget
{"kind":"authflow","preset":"webhooks"}
\`\`\`

**Try it.** Step through idempotent consumers, exponential backoff, and Dead-Letter Queues — the exact primitives that make at-least-once queues safe.`,
      },
      {
        title: "The transactional outbox: one transaction for business truth and its event",
        body: `The dual-write problem: an order must be committed to the database and published to the broker, but doing both from application code creates a crash window. Commit then publish, and a crash between loses the event forever; publish then commit, and a rollback emits a fact about an order that never existed. The outbox closes the window by writing the event row into an outbox table in the same database transaction as the business change, so atomicity comes from the database you already trust: either both rows persist or neither does.

A relay then publishes unpublished rows and marks them sent: either a polling publisher scanning with appropriate indexes, or change data capture reading the write-ahead log with near-zero latency and no polling load. Consumers still dedupe, because relay publication is at-least-once across broker acknowledgements. Ordering per aggregate follows from partitioning by aggregate identifier, so all events for one order stay in one partition sequence.

Cleanup deletes or archives sent rows by retention, and relay lag becomes an alertable SLO. Notion 28 traces TaskCompleted exactly this way: command validated, business change plus outbox row committed together, publisher confirms to the broker, each consumer applies its own effect through its inbox. That sentence is the smallest honest event-driven architecture.`,
      },
      {
        title: "Backpressure, depth and worker capacity: the queue is a budget, not a sponge",
        body: `A queue absorbs bursts by turning excess arrivals into waiting time, which is a loan with a due date: if sustained arrival rate exceeds sustained processing rate, depth grows without bound until storage, latency or patience exhausts. Size with rates. Scenario: 2 million orders per day average 2,000,000 divided by 86,400, about 23 orders per second; a flash sale multiplies arrivals by ten for a burst, about 231 per second, or roughly 13,889 orders per minute against a payment capture capacity throttled to 1,000 per minute by the provider.

Net backlog growth during the burst is 13,889 minus 1,000, about 12,889 orders per minute, and the queue is precisely what makes that survivable: customers see a confirming state while capture drains at provider pace. Drain arithmetic: 20 workers at 10 jobs per second each give 200 jobs per second of capacity; against steady inflow of 23 per second, net drain is about 177 per second, so a 1 million-job backlog clears in 1,000,000 divided by 177, about 5,650 seconds, roughly 1.6 hours. Notion 27 warns worker concurrency multiplies downstream pressure: ten workers at concurrency 50 present 500 simultaneous database or provider calls, so the safe limit is set by pool sizes and quotas, not by enthusiasm.

Autoscale consumers on depth and lag, shed at the edge with 429 and Retry-After before the queue melts, and alert on oldest-message age, which users feel more directly than depth counts.`,
      },
      {
        title: "Kafka partitioning, ordering scope and consumer groups",
        body: `A Kafka partition is an ordered, durable sequence on specific brokers; key choice decides placement, so key by aggregate identifier such as order identifier or user identifier when per-entity order matters, and accept that ordering holds only inside the partition. Partition count caps parallelism for a consumer group: more partitions than consumers leaves some partitions idle, fewer partitions than consumers leaves consumers idle, so provision partitions with headroom, commonly two to three times peak intended consumers, because increasing partitions later is possible but reshapes key-to-partition mapping and ordering conclusions. Hot keys defeat partitioning mathematics: one celebrity identifier hashing to one partition recreates a single-threaded bottleneck inside a distributed log, countered by salting sub-keys and reassembling order application-side where the business allows, or by isolating the hot aggregate onto its own handling path.

Consumer groups rebalance when members join or leave: partitions pause, assignments move, and processing stutters; cooperative sticky rebalancing minimises movement in churny fleets. Lag per partition is the operative metric: total lag hides the one stuck partition that is actually the incident. Storage arithmetic for retention: 2 million messages per day at 1 KB each is 2 GB per day; 90 days retention is 180 GB per replica set copy, times replication factor 3 is about 540 GB of broker disk, which is the real price of replayability and must appear in capacity reviews.`,
      },
      {
        title: "Stream processing, schemas and replay: history as a recovery tool",
        body: `Simple consumers transform one event at a time; stream processors such as Kafka Streams or Flink keep state across events to compute windows, joins and aggregations, for example counts per minute, sessionised behaviour or fraud features, with exactly-once guarantees inside the framework boundary. The schema is the contract that keeps this safe: a registry enforces compatibility, producers evolve payloads additively, fields are never removed or repurposed silently, and consumers code defensively for optional fields. Malformed or poison messages, those that crash every handler, go to a dead-letter topic with the original payload, error and offset preserved, and an alert fires because a silent DLQ is a data-loss announcement nobody read.

Replay is the strategic dividend: rewind a consumer group or start a new one from an offset to rebuild a search index, recompute analytics after a bug fix, or backfill a new projection, turning corruption incidents into mechanical re-reads. Version topics or envelope fields, publish both versions during migration, and cut consumers over behind flags. Retention, compaction and tiered storage decide how far back replay can honestly reach, and that reach must be a stated business number, such as 30 days of analytics rebuild or permanent audit, priced in broker disk as the storage arithmetic above shows.`,
      },
      {
        title: "Scheduling, retries and poison messages: deliberate failure policy for background work",
        body: `Background jobs add time to the design: delayed jobs, recurring schedules, retry backoff and ordering windows. Classify failures before choosing retries. Transient errors, time-outs, throttling responses and brief dependency outages deserve bounded exponential backoff with jitter, because immediate retries synchronise a herd against a recovering dependency.

Permanent errors, invalid payloads, missing entities and rejected credentials deserve dead-lettering after a small attempt count plus an alert and a repair path, because retrying nonsense twenty times only delays its burial. Schedules need single-instance discipline as workers multiply: leader election, database advisory locks, or the scheduler service guarantee one firing per interval, with missed-fire policy stated, skip, catch up once, or catch up all, since a monthly invoice job catching up twelve times is a different incident than skipping eleven. Notion 27 models job state explicitly, queued, running, succeeded, failed, with status as an authorised resource separate from download or result permissions, because users poll status, not internals.

Poison handling completes the loop: cap attempts, preserve payload, surface the message in a tool a human can replay or discard, and measure DLQ depth as an SLO. A queue without a stated retry and poison policy is a duplicate generator with a delay fuse.

> **Common traps.** Assuming a Kafka topic with 12 partitions preserves global ordering across all events — ordering holds ONLY inside each individual partition, so related events must share the same partition key.

**Quick self-check.** Why do engineers say "effectively-once" is built from at-least-once delivery plus an idempotent consumer?`,
      },
    ],
    worked: [
      {
        title: "Worked: replace a synchronous email call with an outbox and a queue",
        body: `Before: signup waited about 2 seconds on the mail provider, timed out into user-visible errors during provider browning-outs, and retries sent duplicate welcome mails. Design: the signup transaction inserts the user row and an outbox event, user-welcome-requested, in one commit; the HTTP request returns in about 40 ms at p95 in the scenario, because no provider call remains on the request path. A relay publishes the event to a managed queue; an email worker sends with idempotency key derived from user identifier plus event identifier, so redelivery cannot duplicate the mail at the provider boundary where supported.

Sizing: 500,000 signups per day average about 6 per second; a 3-hour provider outage accumulates about 6 times 10,800 seconds, roughly 62,500 queued sends, which the queue holds trivially and drains after recovery at worker pace. Failure policy: transient provider errors retry with exponential backoff and jitter up to four attempts, then the dead-letter queue with an alert; permanent mailbox rejections prune the address and close the job. The same pattern absorbed invoice generation and partner webhooks within the week.

The queue did not make email faster; it moved email failure off the signup critical path, which is the actual product improvement users felt.`,
      },
      {
        title: "Worked: absorb a flash sale ten times normal with a log and bounded workers",
        body: `Scenario: normal inflow 2 million orders per day, about 23 per second. Flash sale multiplies arrivals tenfold, about 231 orders per second or 13,889 per minute, while payment capture remains throttled to 1,000 captures per minute, about 17 per second, by the provider. Intake design: edge rate limiting admits bursts into a durable log rather than rejecting customers outright; the API writes each order as pending in Postgres plus its outbox event atomically, then returns confirming-payment immediately.

Orders publish to a topic with 48 partitions keyed by order identifier, preserving per-order sequence while allowing parallel consumption. Workers scale toward the capture constraint, not toward arrival rate: effective throughput is min of worker capacity and provider allowance, so 24 workers at 2 captures per second each would propose 48 per second against a 17-per-second provider cap, and the token bucket in front of the provider is the real governor. Backlog grows by about 12,889 orders per minute during the burst, all durably stored; when arrivals fall back to 23 per second, 17-per-second capture still lags, so the honest plan either negotiates a higher burst allowance in advance or communicates confirming states for the drain duration, sized by backlog divided by net drain rate.

Analytics consumers read the same topic independently, proving the log earns its storage: at 2 GB per day of 1-KB messages, 90-day retention costs about 540 GB replicated, cheap insurance for replay and multi-consumer truth.`,
      },
      {
        title: "Worked: rebuild a corrupted search index by replaying three days of events",
        body: `Incident: a mapping change dropped the price field from new documents for 3 days. Because the source of truth is Postgres and every change was captured to the log, recovery is a re-read, not a rescue. Steps: fix and deploy the mapping; start a backfill consumer group replaying the product topic from the offset three days back; upserts are idempotent by product identifier and version-stamped, so replayed events repair old documents and cannot resurrect stale prices over newer ones when ordering discipline is respected.

Verification: compare document count and field completeness against a Postgres scan, sample price fields across categories, and watch replay lag shrink to zero. Storage prerequisite: retention must cover the repair window; at 2 GB per day, three days is only about 6 GB of log, well inside a 90-day retention costing about 540 GB replicated across the cluster. Downtime: none for writes, because the index was wrong-but-serving during repair and becomes right progressively; reads can bias toward the old index until sampled checks pass.

Counterfactual with a delete-on-ack queue: the three days of events are gone, and the only recovery is a full database scan and reindex under load. Replayability is therefore not a Kafka feature checkbox; it is the difference between a two-hour mechanical rebuild and a weekend of archaeology.`,
      },
      {
        title: "Worked: size partitions, retention and drain time for an order event log",
        body: `Inputs: 2 million messages per day at 1 KB average, peak factor ten for bursts, worker service rate 10 messages per second per consumer, planned peak consumer group size 48. Partition count: provision at least peak consumers with headroom, so 96 or 144 partitions rather than exactly 48; against peak inflow of about 231 messages per second, 96 partitions average only about 2.4 messages per second per partition, so throughput per partition is not the constraint, parallelism headroom and hot-key distribution are. Retention: 2,000,000 times 1,000 bytes equals 2 GB per day; 90 days is 180 GB before replication, and times replication factor 3 is about 540 GB of broker storage, which must fit disk headroom alongside compaction and segment churn.

Drain: workers at 20 consumers times 10 per second give 200 messages per second capacity; steady inflow is about 23 per second, so net drain is about 177 per second and a 1 million-message backlog clears in about 1.6 hours. Alert thresholds follow: lag older than the business tolerance, for example 5 minutes for order events, pages before depth does, because depth depends on message size mix while age is what users experience. Every number here is recomputable from three inputs, which is precisely what a capacity review should demand.`,
      },
      {
        title: "Worked: task queue versus event log for three different jobs",
        body: `Job one, send a password-reset email: one-shot, single consumer, no replay value, delay tolerance seconds. Verdict: managed queue with visibility timeout, three retries, dead-letter queue; Kafka machinery would be ornamentation. Job two, resize uploaded images and notify: routed work with priorities and per-tenant fairness while uploads burst.

Verdict: task queue with routing, or a log topic plus a worker pool enforcing per-tenant concurrency caps, because fairness is the requirement and neither broker grants it magically. Job three, order lifecycle facts consumed by fulfilment, analytics, search and fraud: many independent consumers, replay after bugs, retention obligations. Verdict: durable partitioned log with schema registry, outbox publishing, per-consumer offsets and inbox dedupe.

The sizing contrasts follow the verdicts: job one needs depth alerts only; job two needs per-tenant in-flight caps so one tenant at 80 percent of inflow cannot starve others, arithmetic performed by counting active leases per tenant against worker slots; job three needs the retention and partition arithmetic from the previous worked example. Choosing per job, with the rejected alternatives named, is what senior design reviews sound like. The tool follows the semantics, every time.`,
      },
    ],
    exam: [
      {
        question: "Practice: why is at-least-once the default contract, and what must consumers do because of it?",
        answer: `Brokers favour not losing messages, so a crash or acknowledgement timeout redelivers, producing duplicates by design. Consumers must therefore be idempotent: inbox records keyed by message identifier, upserts by natural key, conditional state transitions, and provider idempotency keys for external effects. Design every handler to survive receiving every message twice, in any order the guarantee permits.`,
      },
      {
        question: "Practice: orders average 23 per second but burst to 231 per second while capture allows 17 per second. How fast does backlog grow per minute in that burst?",
        answer: `Burst inflow is about 231 times 60, roughly 13,889 orders per minute. Capture drains 17 times 60, about 1,000 per minute. Net growth is about 12,889 orders per minute, all durably queued. That number, not optimism, sizes the confirming-state user experience and the retention the log must hold until arrivals subside.`,
      },
      {
        question: "Practice: what does the transactional outbox guarantee, precisely?",
        answer: `It guarantees the business write and its event row commit atomically in one database transaction: both persist or neither does. A relay then publishes reliably, and consumers dedupe broker-level redeliveries. It does not magically make downstream effects exactly once; it eliminates the lost-event window between database and broker that dual writes from application code create.`,
      },
      {
        question: "Practice: when does Kafka beat a managed queue decisively, in one breath?",
        answer: `When multiple independent consumer groups need the same events, when retention and replay must rebuild derived state after bugs or schema repairs, when throughput exceeds simple queue comfort, or when stateful stream processing with windows and joins is on the roadmap. Absent those, a managed queue wins on operational simplicity, which is a real feature at 3 a.m.`,
      },
      {
        question: "Practice: 2 million messages per day at 1 KB, retention 90 days, replication factor 3. Compute broker storage, and state why partition count needs headroom over peak consumers.",
        answer: `Daily volume is 2 GB; 90 days is 180 GB per copy; times 3 replicas is about 540 GB. Partition count caps consumer parallelism, so provision roughly two to three times peak group size, because reshaping partitions mid-flight changes key mapping and ordering assumptions, and an under-partitioned topic throttles scale-out permanently.`,
      },
    ],
    cheat: [
      "Kitchen rule: tickets absorb the rush, but only staffed kitchens and no double-served dishes.",
      "Managed queue for one-shot jobs; routed queue for priority and topology; log for replay and fan-out.",
      "At-least-once everywhere by default: duplicates are contract, idempotent consumers are mandatory.",
      "Inbox pattern: record message ID with the effect, or upsert by natural key.",
      "Transactional outbox: business row plus event row in one DB transaction, relay publishes.",
      "Backpressure equals depth and oldest-message age; autoscale consumers, shed at the edge early.",
      "Worker concurrency times count equals downstream pressure; cap by pools and provider quotas.",
      "Kafka order lives inside one partition; key by aggregate ID; salt celebrity keys.",
      "Partitions at two to three times peak consumers; lag per partition is the operative metric.",
      "Retention prices replay: messages per day times bytes times days times replication factor.",
      "Schema registry, additive changes only; poison messages to a DLQ with payload preserved.",
      "Retries bounded with backoff and jitter for transients; dead-letter permanents fast.",
      "Replay rebuilds projections: rewind offsets instead of archaeology through a queue.",
    ],
    recap: `Queues turn brittle synchronous coupling into durable asynchronous flow, and streaming logs add replayable history on top. Choose the broker by replay, routing and operations; assume duplicates and build idempotent consumers with inboxes and provider keys; hand off atomically with the transactional outbox; partition by aggregate with headroom; govern throughput with depth, age and downstream quotas; and version schemas so replay stays safe. Sized honestly, a queue is a capacity plan with a due date, and a log is the closest thing distributed systems offer to a time machine.`,
    code: {
      title: "Inbox dedupe guard for consumers (logic executed in node)",
      language: "javascript",
      code: `const seen = new Set();
function handle(event) {
  if (seen.has(event.id)) return "duplicate-skipped";
  seen.add(event.id);
  return "applied:" + event.id;
}
console.log(handle({ id: "evt-1" }));
console.log(handle({ id: "evt-1" }));
console.log(handle({ id: "evt-2" }));`,
      explanation: `Executed in node this prints applied for the first delivery of evt-1, duplicate-skipped for its redelivery, and applied for evt-2. In production the seen set is a database inbox row written in the same transaction as the business effect, not process memory.`,
    },
    diagram: {
      title: "Transactional outbox to durable log to consumers",
      caption: "One commit, then fan-out with independent offsets.",
      mermaid: `flowchart LR
 DB[(Database plus outbox)] --> RELAY[Relay or CDC]
 RELAY --> K[Kafka partitions]
 K --> C1[Consumer group one]
 K --> C2[Consumer group two]`,
    },
  },
  "web-dev-system-design-designing-a-url-shortener": {
    intro: `A coat-check ticket is the perfect everyday model: you hand over a bulky coat and receive a tiny numbered stub, and later the stub, not the coat, travels through the crowd to retrieve it. A URL shortener issues stubs for web addresses. The bulky long URL is stored once, the short code is what gets shared, and every click presents the stub to fetch the real destination.

Design it like production from the start: requirements and scale numbers, a collision-free key strategy, a redirect path measured in single-digit milliseconds, asynchronous analytics, expiry and abuse defences, because a shortener is trust infrastructure whose links may live in printed documents and security warnings. The sections that follow build the whole system end to end, starting with the coat-check question of who prints stub numbers without ever printing two alike.`,
    prereq: `This chapter assumes System Design Fundamentals and Caching at Scale. Recall one idea from System Design Fundamentals: estimation turns daily events into queries per second, storage, and bandwidth before any component is chosen. If dividing by seconds per day, sizing rows, or protecting a hot read path feels unfamiliar, revisit System Design Fundamentals. With rates and storage sized, this chapter issues collision-free short codes and keeps redirects fast under load.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Base62 encoding | 7 chars of \`[0-9a-zA-Z]\` = 3.52 trillion unique codes | No collisions with range-allocated counters |
| 301 vs 302 | 301 caches in browser (saves origin, loses click analytics); 302 hits origin every time | Pick based on analytics requirement |
| Read-heavy caching | 80/20 rule: cache hot short codes in Redis/CDN | Sub-10 ms redirects |`,
    foundations: `Functional requirements: create a short link from a long URL, redirect a visitor to the destination with low latency, support optional expiry and custom aliases, and show basic click analytics. Non-functional requirements: redirect p99 under about 30 ms, high availability for reads, abuse prevention at creation, and durable storage of mappings. Scale scenario used throughout: 10 million new links per day and a read-to-write ratio near 100 to 1, giving writes averaging 10,000,000 divided by 86,400, about 116 per second with peaks near 579 per second at five times average, and reads averaging 1 billion per day divided by 86,400, about 11,574 per second with peaks near 34,722 per second at three times average.

Key space: base62 with 7 characters offers 62 to the power 7, which is 3,521,614,606,208, about 3.5 trillion codes, enough for roughly 965 years at 10 million links per day. Redirect status matters: 301 is permanent and browser-cached, blinding analytics; 302 is temporary and preserves measurement, so 302 is the usual default. Clicks are counted asynchronously through a log, never with a synchronous counter update on the redirect path.`,
    concepts: [
      {
        title: "Requirements and estimation: a read-heavy redirect service in disguise",
        body: `Write the scope before the schema. Users create links, optionally with a custom alias or expiry; anyone with a link follows it; owners view clicks, referrers, geography in aggregate and device class. Explicit non-goals matter: this design does not host landing pages, cloak destinations, or guarantee link immortality.

Estimation drives every later choice. Writes: 10 million per day is about 116 per second average and about 579 at five-times peak, a trivial write rate for one well-indexed table. Reads: at 100 reads per write, 1 billion redirects per day average about 11,574 per second and peak near 34,722 per second, a serious but cache-friendly read rate.

Storage: at roughly 500 bytes per link row including index share in round terms, 10 million times 500 bytes equals 5 GB per day, about 18 TB over 10 years before replicas, comfortably one partitioned Postgres or a managed key-value store. Bandwidth: 1 billion redirects times a roughly 300-byte response header block is about 0.3 TB per day, only about 28 megabits per second average, trivial against media services. Analytics volume surprises everyone: 1 billion click events per day at 200 bytes each is 200 GB per day into the analytics store, about 6 TB per 30 days before compression, dwarfing the link table itself.

Conclusion the numbers dictate: optimise reads to the edge, keep writes boring, and treat analytics as a separate streaming system.`,
      },
      {
        title: "Key generation: counter ranges, precomputed pools and the birthday trap",
        body: `Keys must be unique or links corrupt, and the three sound strategies differ in coordination cost. Counter ranges: a small allocator service leases blocks of identifiers, say 1 million consecutive numbers per app server, from a database sequence. Each server encodes its next number in base62 locally with no per-link coordination, renews its lease at half exhaustion, and wastes at most one range on crash, which a 3.5-trillion space absorbs invisibly.

The runnable encoder was executed: 0 encodes to 0, 61 to Z, 62 expands to two characters, and 62 to the power 7 minus 1 encodes to seven Z characters, confirming the space math. Precomputed pools: a background generator fills a keys table with random unused codes, and creation atomically claims one row; collisions are impossible by construction, at the price of running and monitoring the filler. Hashing the long URL to a short code gives natural deduplication, same URL same link, but collisions between different URLs arrive by birthday arithmetic far earlier than intuition: at 10 million random codes in a 3.5-trillion space, expected colliding pairs are roughly n squared divided by 2N, which is 10 to the power 14 divided by about 7 times 10 to the power 12, roughly 14 collisions, so hash-and-hope needs a collision-resolution path from day one.

Never generate random codes without a uniqueness mechanism; the unique constraint retry loop belongs in every strategy as belt and braces.

\`\`\`widget
{"kind":"distributedsim","preset":"capacity"}
\`\`\`

**Try it.** Use the capacity estimator to size read/write QPS (100:1 read-heavy ratio) and Base62 keyspace (\`62^7 ≈ 3.5 trillion\` URLs).`,
      },
      {
        title: "Data model and API: links, aliases, expiry and the redirect contract",
        body: `Table links needs: short code as unique key, long URL as text, owner identifier nullable for anonymous links, created and expiry timestamps, a disabled or flagged flag for abuse, and click count only as a derived rollup, never updated synchronously on reads. An index on the short code serves point lookups in logarithmic time and is the entire hot path. APIs: POST create with long URL, optional alias and expiry, returning full short URL and code; GET redirect by code, which is the hot path and returns 302 with a Location header for live links, 410 for expired, and a warning interstitial for flagged destinations; GET analytics by code for owners; DELETE or disable for owners and moderators.

Idempotency: creation accepts an idempotency key so a retried mobile request does not mint two codes for one intent, or deliberately returns the original code for the same key and owner. Validation: URLs must parse, scheme forced to http or https, length capped, alias validated against a pattern such as letters, digits, hyphen and underscore between 3 and 32 characters, reserved words blocklisted, and alias uniqueness enforced by the same unique constraint as generated codes. Expiry reads check the timestamp on the redirect path and cache payloads carry it too, so an expired link stops redirecting within cache TTL honesty, and tombstone rows are kept rather than recycled, because recycled codes in printed material become someone else's trap.`,
      },
      {
        title: "Redirect hot path: edge, cache, database and asynchronous clicks",
        body: `The read path is a cascade ordered by distance and cost. Tier one, edge key-value at the CDN: the hottest codes resolve at the edge with short TTLs around 60 seconds, answered without touching origin; a viral link shared on a front page is absorbed here. Tier two, Redis: a positive cache with code to destination and expiry, hit ratio target 99 percent for link traffic in aggregate.

Tier three, database: about 1 percent of peak reads, roughly 347 per second from the 34,722 peak reads per second baseline at 99 percent hit, trivial for one indexed table. Click handling never blocks the redirect: emit a click event to a log with code, timestamp, referrer category, country from IP geolocation and device class, then answer 302 immediately. At 1 billion clicks per day, that event stream is about 11,574 events per second average, the same rate as redirects, which the log and stream processor absorb, rolling hourly aggregates per code into the analytics store.

Privacy is designed in: raw IP addresses are truncated or hashed and discarded within a day, satisfying the spirit of data-minimisation rules while still producing country-level statistics. Negative caching stores misses for 30 to 60 seconds, protecting the database from scanner probes, and creation inserts through to cache or bumps a version so a fresh link is not hidden behind a stale negative marker. Measured targets: p50 redirect about 6 ms, p99 about 12 to 30 ms in the worked design below, with the origin almost decorative for hot links.`,
      },
      {
        title: "Analytics pipeline: rollups, dashboards and honest counting",
        body: `Analytics answers owner questions without taxing the redirect path. Raw click events land in the log once per redirect; a stream processor aggregates per code per hour counts, unique-ish visitor estimates, top referrers and country splits, writing rollups to a columnar store alongside the raw events for replay and audit. Volume arithmetic: 1 billion events per day at 200 bytes is 200 GB per day raw, about 6 TB per 30 days before compression, columnar compression commonly reducing this several-fold, while rollups are tiny by comparison because 10 million codes times hourly buckets still collapses most clicks into counters.

Dashboards per code show totals over time, referrer breakdown, geography and device, with the caveat printed on the chart: browser-cached permanent redirects would be invisible, which is why the design defaults to 302. Bots pollute counts, so filtering rules, user-agent and rate heuristics, and sampled raw data disclosure belong in the methodology note beside the numbers. Retention: raw events 30 to 90 days, rollups indefinitely per code, because storage is cheap and owner history is the product.

Cost per billion redirects is the business metric: at the bandwidth and compute rates above, the redirect path costs pennies per billion once cached, while analytics storage dominates, which argues for aggressive rollup and sampled raw retention. Counting honestly, with stated bot policy and privacy handling, is what separates a measurement feature from a vanity counter.`,
      },
      {
        title: "Abuse prevention and takedown: trust infrastructure, operated like it",
        body: `Shorteners are abused for phishing and malware precisely because the destination hides behind a trusted stub. Defence operates at three times. At creation: rate limits per IP and per account, starting low for anonymous creation, reputation checks against safe-browsing style lists, destination heuristics for freshly registered domains and URL shortener chains, and CAPTCHA escalation on suspicious velocity.

At redirect: flagged codes serve a warning interstitial stating the destination and a proceed-or-not choice, or a hard block for confirmed malware, so one bad link cannot harm while review completes. At report: a report flow feeding a moderation queue with a takedown SLA, evidence preservation, and repeat-offender bans on accounts, keys and payment instruments where applicable. Velocity arithmetic shows why creation limits bind: at 116 average writes per second legitimately, one abusive key attempting 10,000 creations per minute is 167 per second, instantly visible against per-key caps of, say, 10 per hour anonymous and tiered limits for verified API customers.

Scanner defence on reads: the 3.5-trillion key space makes brute force infeasible, and negative caching plus per-client 404 rate limits blunt probing anyway. Transparency completes trust: publish takedown counts and median response times. A shortener's brand is its abuse response time, because users judge the stub by where it took them once.`,
      },
      {
        title: "Availability, expiry lifecycle and multi-region shape",
        body: `Reads must survive the primary: with 99 percent of redirects answered at edge or cache, a database primary failure degrades creation first and hot redirects almost not at all, which is the correct injury order for this product. Deploy multi-AZ read replicas for the cold tail, point-in-time recovery backups for the table, and a cache that can serve stale mappings during database trouble, accepting that a link disabled mid-outage may redirect until caches turn over, a window stated in the abuse runbook. Expiry lifecycle: timestamps enforced on read, background sweeper deletes or tombstones expired rows after a grace period for owner recovery, caches expire with the mapping, and expired codes return 410 with a branded page offering legitimate re-creation by the owner.

Multi-region shape when latency or data-residency demands it: regional caches and read replicas everywhere, with writes either funnelled to one primary region or accepted regionally under a partitioned key strategy, such as reserving code ranges per region from the allocator, which preserves global uniqueness without cross-region coordination per link. Click counts converge eventually across regions by log shipping, accepting last-writer or summed-counter semantics per region and reconciling in rollups. Disaster drill: kill the primary in staging during synthetic peak redirect load and assert p99 and error budget, because the cascade design is only proven when the origin tier is actually dead.

> **Common traps.** Using HTTP \`301 Moved Permanently\` when product requires accurate click-count analytics — browsers cache \`301\` permanently and never notify your server on repeat clicks.

**Quick self-check.** How many unique short URLs can a 7-character Base62 code represent, and why is a pre-allocated counter range cleaner than hashing + collision retries?`,
      },
    ],
    worked: [
      {
        title: "Worked end-to-end: full design from requirements to failures",
        body: `Requirements: create short links from long URLs, redirect in single-digit milliseconds at p99 under 30 ms, optional expiry and custom alias, per-link click analytics, abuse screening; non-goals are landing-page hosting and destination cloaking. Estimation: 10 million creates per day is about 116 writes per second average, 579 peak at five times; 1 billion redirects per day at 100-to-1 ratio is about 11,574 reads per second average, 34,722 peak at three times; storage at 500 bytes per row is 5 GB per day, about 18 TB over 10 years; redirect bandwidth is about 0.3 TB per day, roughly 28 megabits per second average; click events are 200 GB per day into analytics. API: POST create with idempotency key returns code and short URL; GET code returns 302 to destination, 410 when expired, interstitial when flagged; owner analytics endpoint reads rollups.

Data model: links keyed by unique code with long URL, owner, timestamps, expiry and flag; leases table for counter ranges; click rollups by code and hour. Components: CDN edge key-value for hot codes, Redis positive and negative cache, Postgres primary with replicas for metadata, allocator service leasing 1-million ranges, log for clicks, stream processor into columnar analytics, object storage unnecessary because destinations are external URLs. Bottlenecks: none at origin by design, since 99 percent edge and cache hits leave about 347 database reads per second at peak; the real bottleneck is analytics ingestion at 11,574 events per second average, sized for the log.

Failures: allocator down pauses new leases but servers holding ranges keep creating; cache down sends reads to replicas with load shedding on cold codes; primary down stops creates, hot redirects continue; abuse spike trips per-key creation caps and interstitials. Every phase of the framework appears with its number, which is what end-to-end means.`,
      },
      {
        title: "Worked: build the counter-range key service and prove the encoding",
        body: `Allocator design: a leases table with server identity, range start and end, issued-at timestamp; a Postgres sequence or locked counter row hands each lease of 1,000,000 identifiers. A server holding a range encodes successive numbers locally with the executed base62 function: 0 gives character 0, 61 gives Z, 62 gives the two-character sequence 10, and 62 to the power 7 minus 1 gives seven Z characters, confirming 7-character codes span about 3.5 trillion values, roughly 965 years at 10 million per day because 3,521,614,606,208 divided by 3,650,000,000 links per year is about 965. Fleet arithmetic: peak creation 579 per second across, say, 12 app servers is about 48 creations per second per server; a 1-million lease lasts 1,000,000 divided by 48, about 20,800 seconds, roughly 5.8 hours, so renewal at half lease means a lease request every few hours per server, negligible allocator load.

Crash behaviour: a server dying mid-lease wastes its unissued remainder, at most 1 million codes, invisible in a 3.5-trillion space. Insert uses the unique constraint with on-conflict do nothing semantics only as a belt-and-braces guard: a conflict there means a bug or a colliding custom alias path, alerts fire, and the create retries with the next counter value. Zero coordination per link, deterministic codes, and an allocator that can be down for hours without stopping creation: the boring properties production actually needs.`,
      },
      {
        title: "Worked: hit 34,722 peak redirects per second at interactive latency",
        body: `Cascade budget at peak: 34,722 redirects per second total. Edge key-value absorbs the viral head, assume in this design the top codes produce 90 percent of clicks, leaving about 3,472 per second to origin tiers. Redis at 99 percent hit on that remainder sends about 35 per second to the database for hot-path misses plus cold codes, and negative caching absorbs scanner misses for 30 to 60 seconds.

Even if assumptions halve, database reads stay in the hundreds per second, because each tier multiplies down. Latency budget: edge lookup about 6 ms p50 in the scenario, Redis about 1 to 2 ms, database point lookup about 5 to 15 ms, so blended p99 stays under the 30 ms requirement with margin for network variance. Click emission is fire-and-forget into the log at the same 34,722-events-per-second peak rate, requiring log ingestion sized for roughly 35,000 small messages per second with headroom, while the redirect response does not wait for it.

Bandwidth: 1 billion responses per day at about 300 bytes of headers is 0.3 TB per day, about 28 megabits per second average, so even a complete cache failure at peak, 34,722 times 300 bytes times 8, is only about 83 megabits per second of redirect headers; the scarce resource under failure is database reads, which is why negative caching and edge absorption are sized before bandwidth. The design makes the common case boring at three tiers of defence.`,
      },
      {
        title: "Worked: neutralise a phishing campaign through the shortener",
        body: `Signal: user reports for a small set of codes spike within minutes, and creation velocity from related accounts jumps beyond per-key caps. Pipeline response: creation-time reputation screening had already queued the destination domain for review; on corroboration the codes flip to flagged state in the table, cache entries version-bump, and the edge tier receives the flag within its 60-second TTL or via purge for confirmed malware. Redirects for flagged codes serve an interstitial naming the destination domain and warning, not an outage page, so legitimate links in the same campaign neighbourhood are untouched.

Arithmetic of exposure during the window: if a flagged code drew 50,000 clicks per hour before the flip, each minute of delay is about 833 clicks reaching the phishing page, which is why the flag flip is a database update plus cache purge measured in seconds, and the runbook pre-authorises on-call staff to flip first and document second for confirmed categories. Follow-through: reporter notified with outcome, destination domain blocklisted for future creations by any account, abusive accounts and payment instruments banned, and the campaign reviewed for sibling codes created from the same infrastructure signals. Preventive tightening after: creation screening latency budget of about 200 ms at p95 is acceptable because creation is only 579 peak writes per second, so synchronous reputation checks cost little against the 116-per-second average traffic they protect.

Trust, measured in minutes of exposure, is the product.`,
      },
      {
        title: "Worked: custom aliases, expiry and year-ten storage behaviour",
        body: `Aliases share the code space and constraints: pattern letters, digits, hyphen and underscore, 3 to 32 characters, reserved brand words blocked, uniqueness by the same constraint, so an alias can never collide with a generated code that later reaches that string; generated codes are 7 characters and alias registration may include them, guarded by the constraint and a retry that mints the next counter value for generated requests. Year-ten behaviour: at 5 GB per day of rows, ten years is about 18 TB before replicas; partition links by creation month so old partitions archive to cheaper storage while the code index for live links stays hot, and tombstone expired codes instead of recycling, because a printed code resolving to a stranger's destination years later is a security incident the storage saving cannot justify: 18 TB is cheap, betrayed trust is not. Expiry reads: cache payloads carry expires-at, edge TTLs cap at min of 60 seconds and remaining lifetime concepts, and the sweeper tombstones after a grace window, say 30 days for owner recovery, then purges rows partition by partition.

Analytics retention in the same horizon: raw click events at 200 GB per day roll to compressed columnar storage, 30 days raw is about 6 TB before compression, rollups persist per code. The design trades a few terabytes, bought deliberately, for link permanence guarantees users can print on paper.`,
      },
    ],
    exam: [
      {
        question: "Practice: why 302 by default instead of 301, and what does each choice cost?",
        answer: `A 301 permanent redirect is cached indefinitely by browsers, so later clicks never reach the server and analytics, referrer data and takedown control go blind. A 302 temporary redirect passes through the stack on every counted click while remaining briefly cacheable at the edge for performance. The cost of 302 is marginally more origin-tier traffic, absorbed by edge and Redis caches; the cost of 301 is permanent loss of measurement and abuse control.`,
      },
      {
        question: "Practice: compute the base62 seven-character space and its lifetime at 10 million links per day. Why do random codes still collide?",
        answer: `The space is 62 to the power 7 equals 3,521,614,606,208, about 3.5 trillion codes; at 10 million per day that is about 965 years. Random generation collides by birthday arithmetic much earlier than the space suggests: at 10 million codes the expected colliding pairs are roughly 14, so systems use counter ranges or precomputed claimed pools instead of hoping.`,
      },
      {
        question: "Practice: reads peak at 34,722 per second. With edge and Redis absorbing 99 percent combined, what database read rate remains? Why count clicks asynchronously?",
        answer: `Database reads are about 34,722 times 0.01, roughly 347 per second. Clicks are emitted to a log and rolled up asynchronously because a synchronous counter update would put a write dependency and its latency and failure modes onto the hottest path; redirects must stay single-digit milliseconds even while analytics is down.`,
      },
      {
        question: "Practice: what does negative caching protect, and what TTL and creation interaction does it need?",
        answer: `It protects the database from repeated misses, scanner probes and crawler floods for absent codes. A 30-to-60-second TTL absorbs abuse waves while self-healing quickly, and creation must delete or version-bump the marker, otherwise a brand-new link hides behind a stale not-found until the marker expires.`,
      },
      {
        question: "Practice: a code is flagged for phishing. Walk the response in order and name the exposure arithmetic.",
        answer: `Corroborate or provisionally flip the flag, version-bump caches and purge edge entries, serve an interstitial or hard block, notify the reporter, blocklist the destination, and ban repeat creation infrastructure. Exposure accrues per minute: at 50,000 clicks per hour the rate is about 833 per minute, so flip speed in seconds is the metric that decides harm, with documentation following the protective action.`,
      },
    ],
    cheat: [
      "Coat-check rule: stub travels, coat stored once; shortener is read-heavy trust infrastructure.",
      "Scale: 10M writes per day is about 116 per second; 1B reads per day peaks near 34,722 per second.",
      "Keys: counter ranges or precomputed claimed pool; unique constraint always as guard.",
      "Base62 seven characters is about 3.5 trillion codes, roughly 965 years at 10M per day.",
      "Random codes collide early: about 14 expected pairs at 10M draws in that space.",
      "Redirect 302 default; 301 blinds analytics and takedown forever.",
      "Cascade: edge key-value, Redis positive and negative cache, then indexed database.",
      "Clicks via log to rollups; never a synchronous counter on the redirect path.",
      "Analytics volume dwarfs link storage: 200 GB per day of click events at 1B clicks.",
      "Expiry by timestamp plus sweeper tombstones; never recycle codes from printed material.",
      "Abuse at three times: creation screening, flagged interstitial, report SLA with purge.",
      "Primary down stops creates; hot redirects continue from edge and cache by design.",
      "Measure redirect p99 and flagged-flip minutes; exposure per minute is the harm metric.",
    ],
    recap: `A URL shortener is a collision-free key service attached to a ruthlessly cached redirect path. Counter ranges or precomputed pools mint codes that cannot collide, a link table indexed by code serves a cascade of edge, Redis and database tiers, and clicks flow asynchronously into rollups that dwarf the link storage itself. Expiry, aliases and abuse handling are designed lifecycle features, not patches, under the governing metric that a shortener's brand is uptime plus takedown speed. Numbers decide the shape: hundreds of writes per second are boring, tens of thousands of reads per second belong at the edge.`,
    code: {
      title: "Base62 counter encoding (executed in node)",
      language: "javascript",
      code: `const chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
function enc(n) { if (n === 0) return chars[0]; let out = ""; while (n > 0) { out = chars[n % 62] + out; n = Math.floor(n / 62); } return out; }
function dec(s) { let n = 0; for (const c of s) n = n * 62 + chars.indexOf(c); return n; }
console.log(enc(0), enc(61), enc(62), enc(dec("ZZZZZZZ")));`,
      explanation: `Executed in node this prints 0, Z, 10 and the round trip for seven Z characters, confirming that 62 to the power 7 minus 1 fits exactly seven characters. Counter ranges lease integer blocks and this pure function mints codes locally with zero coordination per link.`,
    },
    diagram: {
      title: "Create, redirect and analytics flows",
      caption: "Allocator to table; edge to cache to table; clicks to log.",
      mermaid: `flowchart LR
 CR[Create request] --> AL[Allocator ranges]
 AL --> DB[(Links table)]
 RD[Redirect request] --> EC[Edge and Redis]
 EC --> DB
 RD --> LG[Click log]
 LG --> AN[Rollups and analytics]`,
    },
  },
  "web-dev-system-design-designing-a-social-feed": {
    intro: `A morning newspaper is either printed once per subscriber address, which is fast to deliver but ruinous for a celebrity columnist with ten million subscribers, or assembled at each doorstep from a shared wire of stories, which is cheap to publish but slow on every doorstep. Social feeds live between those extremes. Ordinary posts are pre-delivered into each follower timeline, celebrity posts are merged in at read time, and a ranker then decides which of hundreds of candidates deserve the top of the screen.

This topic builds that whole machine ends to end: posting and fan-out arithmetic, timeline storage sized in gigabytes, hybrid push and pull, ranking with guardrails, cursor pagination, cold starts and the failure drills that keep a flushed cache from becoming an empty product. The restaurant translation: regulars get their usual plated in advance, the famous chef's specials are fetched from the pass when ordered, and a menu engineer decides what the specials board shows first.`,
    prereq: `This chapter assumes System Design Fundamentals, Caching at Scale, and Message Queues and Streaming. Recall one idea from System Design Fundamentals: one user action can amplify into many internal operations, such as one post becoming writes for every follower. If amplification, queues, or timeline caching feel unfamiliar, revisit System Design Fundamentals. This chapter prices push against pull with that arithmetic and builds a hybrid timeline that survives celebrities.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Fan-out on write | Pre-compute follower timelines in Redis on post | Fast O(1) reads; huge write amplification for celebs |
| Fan-out on read | Query & merge followed users at read time | Zero write amplification; slower reads |
| Hybrid model | Push for < 100k followers; merge celebrity posts at read | Best of both worlds |`,
    foundations: `Requirements: post content, follow and unfollow accounts, read a personalised feed in reverse-chronological or ranked order, and receive new-post signals. Scale scenario for this topic: 50 million daily active users, 10 million posts per day, each user reading a feed about 20 times per day, and an average of 200 follows per user. Derived rates: posts average 10,000,000 divided by 86,400, about 116 posts per second; reads total 50,000,000 times 20, which is 1 billion feed reads per day, about 11,574 per second average and about 57,870 at five-times peak.

Fan-out on write pushes each post identifier into every follower timeline list at posting time, making reads a simple list fetch, at a cost of one push per follower. Fan-out on read merges followed accounts recent posts at query time, making writes cheap and reads expensive. The hybrid used in production pushes for ordinary accounts and pulls celebrity accounts at read time.

Timelines store post identifiers only, capped per user, with bodies fetched from a posts cache. Ranking sits after candidate generation and can fall back to chronological order at any time.`,
    concepts: [
      {
        title: "Requirements and estimation: reads dominate, celebrities dominate writes",
        body: `Pin the product scope before touching fan-out. Core verbs: post, follow, read feed, like and repost as engagement signals, mute and block as safety signals. Latency requirement: feed p95 under about 300 ms end to end, because the feed is the product surface users open dozens of times daily; freshness requirement: your own post visible instantly, followed ordinary posts within seconds.

Estimation from the scenario: 50 million daily users reading 20 times daily gives 1 billion reads per day, about 11,574 per second average and 57,870 at five-times peak. Posts at 10 million per day are only about 116 per second average, yet their fan-out is the write story: at an average of 200 followers, ordinary pushes total 10,000,000 times 200, which is 2 billion timeline writes per day, about 23,148 per second average and about 115,741 at five-times peak. Storage of posts: at 2 KB per post including text and metadata in round terms, 10 million times 2,000 bytes equals 20 GB per day, about 7.3 TB per year before media, which lives in object storage as usual.

Ranking arithmetic warns against scoring everything: scoring 1,000 candidates per read at peak 57,870 reads per second means 57,870,000 candidate scorings per second, so candidate generation must prefilter to roughly 200 serious candidates per read, about 11.6 million scorings per second, or the ranker itself becomes the outage. The numbers pick the architecture: cheap cached reads, bounded push writes, celebrity exception, and a ranker with a strict candidate budget.`,
      },
      {
        title: "Fan-out on write for ordinary accounts: mechanics and its real cost",
        body: `Push path step by step: the post row commits; an event enters the log; fan-out workers read the follower adjacency for the author; each worker pipeline-writes the post identifier onto timeline lists for its slice of followers; each list is trimmed to a cap such as 800 entries. A read is then a list range plus fetching post bodies by identifier from cache, no merging, no graph traversal, which is why p95 stays low. Cost per ordinary post equals follower count, so the 40,000-follower account costs 40,000 pipelined writes completing in about 2 seconds in the worked scenario, invisible against read rates.

Aggregate cost was computed above: 2 billion pushes per day, about 23,148 per second average, about 115,741 at five-times peak. A worker doing 500 pipelined writes per second implies roughly 232 workers at peak for that throughput, or fewer with larger pipelines, and queue lag on the fan-out topic is the autoscaling signal. The author always gets write-through into their own timeline for instant self-visibility.

Follow-graph storage is an adjacency keyed by user for fan-out and by author for reads, updated on follow events, with timeline rebuilds lazy on cache miss. Push wins wherever follower counts are ordinary because read cost is paid billions of times more often than post cost, and the arithmetic rewards moving work to the cheaper side.

\`\`\`widget
{"kind":"ratelimiter","preset":"fanout"}
\`\`\`

**Try it.** Toggle Normal User (500 followers) vs Celebrity (5M followers) to see why real social feeds use Hybrid Fan-out (push for normals, pull-merge for celebrities).`,
      },
      {
        title: "The celebrity problem and the hybrid threshold: pull where push explodes",
        body: `Push cost grows linearly with followers, so celebrities invert the economics: 100,000 posts per day from accounts averaging 2,000,000 followers would demand 100,000 times 2,000,000, which is 200 billion pushes per day, about 2,314,815 per second average, an absurd worker fleet for content a tiny fraction of users read in any given second. The hybrid rule: accounts below a follower threshold, such as 10,000, push eagerly; accounts at or above it skip push entirely. At read time, the feed service merges a cached celebrity list: for each celebrity the reader follows, fetch their latest roughly 30 post identifiers, a list itself cached with a TTL of about 2 seconds in the scenario, then union-merge with the pushed timeline and sort by identifier or timestamp.

Merge cost per read is small: fetching tens of identifiers per followed celebrity, deduped and merged in memory, tens of milliseconds at most and cacheable. Runnable merge logic was executed: pushed identifiers plus star-list identifiers dedupe by set membership and sort descending correctly even when the same post appears in both sources. Threshold tuning is capacity management: lower the threshold when fan-out queue lag grows, raise it when celebrity merge cost dominates read latency, and measure both sides per read.

The threshold is not a magic number; it is the crossover where push writes per post exceed pull cost per read times reads per follower, and it should move as product ratios move.`,
      },
      {
        title: "Timeline storage: identifier lists, caps and memory arithmetic",
        body: `Timelines store identifiers, not bodies: at 8 bytes per identifier in a compact list encoding in round terms, a cap of 800 entries per user for 50 million users is 50,000,000 times 800 times 8 bytes, which is 320 GB of raw identifier data across the fleet. Real list overhead multiplies that, roughly two to three times in the scenario planning, so budget around 640 to 960 GB of Redis memory, sharded across many nodes, for the full timeline working set. Dropping the cap to 200 entries cuts raw data to 80 GB, about 160 to 240 GB with overhead, at the cost of shorter history before a rebuild is needed; cold users timelines can also be evicted entirely and regenerated on demand, since feeds are projections, not archives.

Post bodies live in a separate posts store sharded by author, with a hot-post cache in front; a feed read fetches a page of identifiers then multi-gets bodies, mostly cache hits. Deleted or hidden posts are tombstone-filtered at read time with a cheap set lookup, so deletion does not require rewriting billions of timeline entries. Cache-loss recovery is lazy rebuild per user on access with singleflight: fetch followees recent posts in parallel, merge, refill the list.

Popular users rebuild in minutes, the long tail on their next visit, and the system degrades per user rather than globally. Monitor timeline memory, hit ratio and rebuild queue age as first-class capacity signals.`,
      },
      {
        title: "Ranking beyond chronological: candidates, features, guardrails and fallback",
        body: `Ranking is a budgeted funnel, not a sort of everything. Stage one, candidate generation: pushed timeline page plus celebrity merges, several hundred to about 2,000 identifiers. Stage two, filtering: blocks, mutes, already-seen stale items, safety classifiers. Stage three, prefilter to roughly 200 candidates for scoring, because scoring 1,000 per read at 57,870 peak reads per second is about 57.9 million scorings per second, while 200 candidates is about 11.6 million, still large enough to demand a fast model and feature cache.

Features include author affinity between reader and author, recency decay, predicted engagement from a trained model, media presence, conversation depth, and negative signals such as hides and blocks weighted heavily. Stage four, diversity re-ranking so one author cannot occupy the first screen: a maximal-marginal-relevance style pass or simple author caps per page. Latency budget: end to end p95 under 300 ms, with ranking allotted roughly 120 ms and a hard timeout falling back to reverse-chronological order, which is predictable and dependency-free.

Training data comes from logged impressions and clicks with position-bias correction and a small exploration fraction, or the model learns its own past choices forever. Guard metrics are hides, mutes and unfollows per impression, because optimising clicks alone rewards outrage. Roll out in shadow mode first: score without serving, compare against chronological outcomes, then cohort flags with holdouts before any global switch.`,
      },
      {
        title: "Pagination, freshness signals and the cold-start user",
        body: `Feeds paginate by cursor, usually the smallest post identifier or timestamp seen on the current page, because new posts arriving at the head would shift offset pages and cause repeats or gaps. The client sends the cursor, receives the next older page, and merge logic on the server keeps pushed identifiers, celebrity identifiers and tombstone filtering consistent across pages. Freshness has two channels: the pushed timeline itself updates within about a second for ordinary accounts, and a per-user version counter or lightweight push signal tells clients that new posts exist, driving the new-posts pill without polling expensive merges.

The authors own post is write-through so creators never experience their own invisibility. Cold start is a product feature disguised as an edge case: a new user follows nobody, so the empty timeline would be the entire first impression. Onboarding suggests accounts by interest and social graph seeds, the feed backfills with popular posts from followed topics as a temporary pull source, and first-session ranking favours recognisable high-engagement content until follows exist.

Measure time to first meaningful feed, because retention often decides there. Returning inactive users are the mirror case: their timeline lists may have expired from cache, so the lazy rebuild path runs on first read and the user sees a reconstructed feed rather than an empty one. Pagination, freshness and cold start are where hybrid fan-out meets actual humans.`,
      },
      {
        title: "Storage layout for posts and the follow graph",
        body: `Posts storage is keyed by author and time on the write side, because fan-out and profile pages both read an authors recent posts in order; sharding by author identifier spreads writers, with celebrity authors handled by read replicas and cache since their rows are hot but their writes are ordinary-rate. Post bodies carry text, media references, timestamps and engagement counters maintained asynchronously; counters are eventually consistent rollups from the event stream, never synchronous increments on the read path. The follow graph needs two directions: followers of an author for fan-out, and followees of a user for rebuilds and merge lists.

Both are adjacency lists updated on follow and unfollow events, versioned so timeline rebuilds use a consistent snapshot. Graph size arithmetic: 50 million users averaging 200 follows is 10 billion follow edges; at even 16 bytes per edge in compact storage that is 160 GB before indexes, which is why adjacency lives in a sharded store with careful encoding rather than a relational table queried by joins at read time. Privacy and safety reads need blocked and muted sets per user, also cached, because filtering at ranking time must be a fast set lookup, not a graph traversal.

Deletion and blocking propagate as tombstone events consumed by read paths within seconds, with the staleness window stated in the safety documentation.`,
      },
      {
        title: "Failure modes: hot celebrities, fan-out storms, stampedes and region loss",
        body: `Enumerate the bad days. Celebrity posts at pull time: the star lists are hot keys; cache them with 2-second TTLs and singleflight so ten thousand readers merge one fetch, and pre-warm on detected velocity spikes. Fan-out storms: a mass follow-back or viral ordinary post multiplies pushes; the fan-out topic lag is the signal, workers autoscale, and if lag exceeds freshness tolerance, trim push depth for low-value accounts first rather than dropping the authors own timeline.

Cache stampede on timeline rebuild: singleflight per user key, negotiated earlier, plus jittered TTLs on star lists. Regional loss: timelines and posts replicas serve reads read-only, writes queue or fail with clear retry semantics, and ranking falls back to chronological when feature services are unreachable across regions. Ranker failure is designed, not feared: timeout to chronological fallback within the 300 ms budget, circuit breaker after repeated timeouts, alerting on fallback rate because a silent permanent fallback hides a broken model.

Cost failure: timeline memory is the bill; optimisation levers are cap reduction for inactive users, identifier encoding, and eviction of cold timelines, each traded against rebuild latency. Every failure names its user-visible effect and its first mitigation, which is the difference between an operations plan and a hope.

> **Common traps.** Using pure fan-out-on-write for a celebrity with 10 million followers — a single tweet queues 10 million Redis writes, delaying timelines for everyone else on the platform.

**Quick self-check.** In a hybrid social feed, what happens when a normal user posts versus when a celebrity with 5 million followers posts?`,
      },
    ],
    worked: [
      {
        title: "Worked end-to-end: design the feed from requirements to failure drills",
        body: `Requirements: users post, follow, and read a feed whose p95 latency stays under 300 ms; own posts appear instantly, others within seconds; ranking improves over chronological without ever being required for correctness. Estimation: 50 million daily users at 20 reads each make 1 billion reads per day, about 11,574 per second average and 57,870 peak; 10 million posts per day at 200 average followers make 2 billion pushes per day from ordinary accounts, about 115,741 per second peak; celebrity push would be about 2.3 million per second for just 100,000 posts per day at 2 million followers each, so celebrities pull. API: post creation with idempotency key, feed read by cursor, follow and unfollow, engagement events emitted asynchronously.

Data model: posts by author and time in a sharded store with media in object storage, follow adjacency both directions, timelines as capped identifier lists at 800 entries, star lists per celebrity with 2-second cache, engagement counters as stream rollups. Components: log for post and engagement events, fan-out worker pool autoscaling on lag for push accounts, feed service merging push lists with star lists, candidate filter and ranker with chronological fallback, posts cache for bodies. Bottlenecks: fan-out write throughput, timeline memory at roughly 320 GB raw identifiers for 50 million users at cap 800, and ranker candidate scoring, prefiltered from 1,000 to about 200 candidates so peak scoring is about 11.6 million per second rather than 57.9 million.

Failures: cache flush triggers lazy per-user rebuilds; ranker timeout serves chronological; celebrity velocity warms star lists; region loss serves replicated reads read-only. The design is complete when each number has an owner and each failure has a rehearsed first step.`,
      },
      {
        title: "Worked: push a 40,000-follower post, pull a 9-million-follower post",
        body: `Ordinary case: account with 40,000 followers posts. Fan-out reads the follower adjacency, workers pipeline the identifier onto 40,000 timeline lists. At, say, 20,000 writes per second per worker slice in this scenario planning, the slice completes in about 2 seconds, and followers see the post within roughly 3 seconds including event propagation.

Aggregate check: at 116 posts per second average across the service, follower-weighted pushes are the 23,148-per-second average computed earlier, so a 40,000 push burst is a rounding error against worker capacity with queue headroom. Celebrity case: account with 9,000,000 followers posts. Push is skipped; the post appears in the authors recent-posts list, which feed readers merge.

Each reader who follows the celebrity fetches the cached star list of the latest about 30 identifiers, a fetch shared across all readers by a 2-second TTL cache, then dedupes against their pushed timeline. If even 1 percent of those 9 million followers read the feed during the 2-second cache window, that is 90,000 reads sharing cached star data rather than 9 million pushes for one post. Per-read cost is a small merge measured in tens of milliseconds, paid only by followers, only when they read.

The asymmetry, pay proactively per follower for the small, pay lazily per reader for the huge, is the entire hybrid insight in one comparison.`,
      },
      {
        title: "Worked: rebuild timelines after a cache flush without a global outage",
        body: `Incident: timeline cache tier flushed by an operational mistake. Service stays up; individual users opening the feed would see emptiness unless rebuild exists. Rebuild path per user on first read: fetch the users followees, about 200 on average, pull each author recent 200 posts from the posts store in parallel shards, merge by timestamp, keep the newest 800 identifiers, refill the list.

Fan-in arithmetic per rebuild: 200 authors times 200 posts is up to 40,000 candidate identifiers before trimming, an intentionally expensive but rare operation, guarded by singleflight so concurrent opens share one rebuild. Fleet behaviour: popular users rebuild within minutes because they open the app constantly; the long tail rebuilds on next visit, so total work spreads over days of natural traffic instead of one self-inflicted thundering herd. If all 50 million users returned simultaneously, rebuild demand would be unmeetable, which is why the flush runbook also enables read-only degraded mode: serve from the last merged celebrity and popular lists plus direct author recent posts for the top follows, and shed full rebuilds behind a queue with priority by user activity.

Verification after the real incident pattern: measure rebuild latency p95, timeline hit ratio recovering toward normal over hours, and zero empty-feed reports beyond the first-open cohort. Cache loss became a per-user blip with a queue, never a system outage, because timelines were always derivable projections.`,
      },
      {
        title: "Worked: launch ranking behind shadow mode with guardrail arithmetic",
        body: `Phase one, shadow: the ranker scores candidates on live reads but chronological order is served; log both orderings with impressions. Compare agreement and counterfactual engagement estimates on logged data: if the ranker top-10 overlaps chronological top-10 by, say, 70 percent, the remaining 30 percent is where value or risk lives. Phase two, cohort: 5 percent of users receive ranked order, holdout stays chronological.

Scenario outcomes to judge: engagement per session up 18 percent, session length up 9 percent, hides and mutes down 22 percent in the historical pattern this design mirrors. Guardrails with teeth: negative feedback per impression must not rise, author diversity floor of at least 3 distinct authors in the first 8 positions, block penalty multiplied heavily in scoring, and automatic rollback if hide rate crosses a pre-agreed threshold for 30 minutes. Latency check: candidate prefilter to about 200, scoring at peak across 57,870 reads per second is about 11.6 million scorings per second across the ranking fleet; if the fleet sustains 100,000 scorings per second per node in the scenario budget, that is about 116 nodes, a real cost line finance must approve against retention gains.

Phase three, gradual rollout over two weeks with the chronological fallback always one flag away. Ranking paid for itself when the guardrail metrics, not the click metrics, stayed green at scale.`,
      },
      {
        title: "Worked: cursor pagination under merges, deletes and celebrity pulls",
        body: `Read one: cursor empty, service returns merged page of 20 newest identifiers from pushed timeline plus celebrity star lists, tombstone-filtered, with the smallest identifier as next cursor. New posts arrive meanwhile; they belong above the cursor and do not disturb older pages, which is the stability offsets cannot give. Read two with cursor: service reads pushed timeline entries older than the cursor and celebrity recent posts older than the cursor, merges, dedupes, filters deleted identifiers, returns the next 20.

Deletion between pages: tombstones remove the identifier at read time, so the page may return 19 items and the client simply asks again with the new cursor; gaps in numbering are expected and harmless because identifiers are cursors, not counts. Celebrity list turnover: star lists cached for about 2 seconds can rotate between pages, but cursor discipline on identifier value bounds the risk to duplicates at page seams, removed by client-side dedupe on identifier. Bandwidth check: a page of 20 posts at 2 KB bodies is about 40 KB per read; at 57,870 peak reads per second that is about 2.3 gigabytes per second of response data fleet-wide in round terms, which is why bodies come from cache and media from CDN, and why prefetching the next page during dwell time is a latency feature worth its bandwidth.

Pagination correctness is invisible when it works, which is the goal.`,
      },
    ],
    exam: [
      {
        question: "Practice: why hybrid fan-out, with the push arithmetic for ordinary and celebrity accounts?",
        answer: `Push cost is one write per follower per post. Ordinary scenario: 10 million posts times 200 followers equals 2 billion pushes per day, about 23,148 per second average, feasible for worker pools. Celebrity scenario: 100,000 posts times 2 million followers equals 200 billion per day, about 2.3 million per second, infeasible. Pulling celebrity posts at read time concentrates cost on actual readers, so push below a threshold and pull above it.`,
      },
      {
        question: "Practice: timeline cap 800 for 50 million users, 8 bytes per identifier raw. Compute raw memory, and name the two levers when the bill hurts.",
        answer: `Raw identifier data equals 50,000,000 times 800 times 8 bytes, which is 320 GB across the fleet before list overhead, budgeted around 640 to 960 GB with overhead in the scenario. Levers: reduce the cap, for example to 200 entries cutting raw data to 80 GB, and evict cold or inactive timelines entirely for lazy rebuild, trading rebuild latency on next visit for memory saved every day.`,
      },
      {
        question: "Practice: reads peak at 57,870 per second. Compare ranker scoring load at 1,000 versus 200 candidates per read.",
        answer: `At 1,000 candidates, scoring demand is 57,870 times 1,000, about 57.9 million scorings per second, likely the outage. Prefiltering to 200 serious candidates cuts it to about 11.6 million per second, still fleet-scale but budgetable. Candidate generation and cheap filters must shrink the set before expensive scoring, or ranking latency budgets become fiction.`,
      },
      {
        question: "Practice: why is chronological order the correct fallback when the ranker fails?",
        answer: `It is computable from the same timeline data with no model, no feature store and no extra latency, so it degrades every dependency failure to a simpler product instead of an error. Predictability matters too: users understand newest-first during incidents. A ranker that cannot fall back within its latency budget is a single point of failure wearing machine-learning clothing.`,
      },
      {
        question: "Practice: what guard metric prevents a ranker from optimising itself into outrage bait?",
        answer: `Negative feedback per impression: hides, mutes, blocks and unfollows. Clicks alone reward provocation, while rising negative feedback says the ranking is trading long-term trust for short-term taps. Rollout gates and automatic rollback should key on those guardrails first, with diversity floors and block penalties as structural protections.`,
      },
    ],
    cheat: [
      "Newspaper rule: pre-deliver for regulars, merge celebrity wire at the door; hybrid is the optimum.",
      "Reads dominate: 1B per day is about 11,574 per second average, 57,870 peak in the scenario.",
      "Push cost equals posts times followers; pull cost equals reads times merged celebrities.",
      "Ordinary push example: 2B pushes per day, about 115,741 per second at five-times peak.",
      "Celebrity push counterexample: about 2.3M per second, so threshold by follower count.",
      "Timelines store identifiers only, cap about 800; bodies from posts cache, media from CDN.",
      "Memory check: 50M users times 800 times 8 bytes is 320 GB raw before overhead.",
      "Ranking funnel: candidates, filters, prefilter to about 200, score, diversity re-rank.",
      "Timeout to chronological fallback inside the 300 ms p95 budget, always.",
      "Cursor pagination by identifier; tombstone deletes filter at read time.",
      "Cold start: onboarding follows plus popular backfill; lazy rebuild with singleflight.",
      "Guard metrics are hides, mutes and unfollows, never clicks alone.",
      "Star lists cached about 2 seconds; fan-out lag is the autoscaling signal.",
    ],
    recap: `A social feed is personalisation under a latency budget with asymmetric costs. Ordinary accounts push identifiers into follower timelines so reads are trivial, celebrity accounts pull at read time so writes stay sane, and the follower threshold moves with measured queue lag and merge cost. Timelines are capped, rebuildable identifier lists, bodies and media live elsewhere, ranking is a prefiltered funnel with guardrails and a chronological fallback, and pagination rides cursors through inserts and deletes. Memory and scoring arithmetic, not cleverness, bound the design: every push, every candidate and every timeline gigabyte must be accounted before it is built.`,
    code: {
      title: "Hybrid feed merge with dedupe (executed in node)",
      language: "javascript",
      code: `function mergeFeed(pushIds, starIds) {
  const seen = new Set();
  const out = [];
  for (const id of [...pushIds, ...starIds]) {
    if (!seen.has(id)) { seen.add(id); out.push(id); }
  }
  return out.sort((a, b) => b - a);
}
console.log(mergeFeed([10, 8, 5, 3], [10, 9, 5, 1]));`,
      explanation: `Executed in node this prints 10, 9, 8, 5, 3, 1: pushed identifiers and celebrity star identifiers union without duplicates and sort newest first. That tiny merge is the read-side half of hybrid fan-out, tens of milliseconds against billions of pushes saved.`,
    },
    diagram: {
      title: "Feed write push and read merge",
      caption: "Ordinary posts push; celebrity posts merge at read time.",
      mermaid: `flowchart LR
 P[Post created] --> L[Event log]
 L --> F[Fan-out workers]
 F --> T[Timeline lists]
 S[Celebrity star lists] --> M[Feed merge and rank]
 T --> M`,
    },
  },
  "web-dev-system-design-designing-a-chat-system": {
    intro: `Chat feels like magic until you model it as a very fast postal service with unreliable roads: letters must arrive in order, exactly once as far as readers can tell, even when the recipient is offline, in a tunnel, or switching between phone and laptop. A restaurant analogy fits the moving parts: each table has a continuous conversation with the kitchen pass, order tickets carry sequence numbers so nothing is served twice or out of order, and a guest who steps away finds every missed ticket waiting in sequence when they return. This topic designs that postal service end to end: WebSocket gateways holding sockets, a broker routing between gateways, append-only message storage keyed by conversation and sequence, gap replay on reconnect, presence and typing as ephemeral signals, and group fan-out bounded by arithmetic. Notion 26 supplies the transport discipline, durable state first, sockets second, backpressure always, while Notion 37 supplies the unknown-outcome thinking that makes at-least-once delivery safe.`,
    prereq: `This chapter assumes System Design Fundamentals and Message Queues and Streaming. Recall one idea from Message Queues and Streaming: accepted work is not completed work until a worker acknowledges it, and duplicates are normal after retries. If acknowledgements, ordering, or replay feel unfamiliar, revisit Message Queues and Streaming. This chapter applies the same discipline to live sockets, per-conversation sequences, and reconnect gap replay for offline readers.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Stateful gateways | Map \`userId → gatewayServerId\` in Redis | Route messages via internal pub/sub |
| Ordering & IDs | Use Snowflake / ULID time-sortable IDs + per-channel sequence | Never trust client clocks |
| Multi-device sync | Track \`last_acked_msg_id\` per device | Pull missed messages on reconnect |`,
    foundations: `Architecture: clients connect over WebSocket or SSE to connection gateways, which are stateful processes holding sockets; authenticated messages are persisted by a chat service, then published to a broker keyed by conversation; the gateway holding each recipient forwards to local sockets. Message identity has two parts: a globally time-ordered identifier, such as a snowflake-style id combining timestamp, node and sequence, and a per-conversation sequence number assigned in commit order, which gives strict ordering and gap detection per chat. Delivery is at-least-once with client deduplication by identifier, producing an exactly-once user experience.

Offline and multi-device sync use per-device cursors: a reconnecting client announces the last sequence it applied per conversation, and the server streams the gap in order. Presence is heartbeat TTL state, typically refreshed every 15 to 30 seconds with expiry around 45 to 90 seconds; typing indicators are ephemeral events with short TTLs and no persistence. Storage is append by conversation key and sequence, partitioned by conversation hash, with media in object storage behind presigned URLs and message rows kept lean.`,
    concepts: [
      {
        title: "Requirements and scale: connections are the scarce resource first",
        body: `Scope the product before sockets: one-to-one and group messaging, offline delivery, multi-device sync, edits and deletes as revision events, read receipts as best-effort signals, media by reference not by inline bytes, end-to-end encryption explicitly out of scope for this design because server-side ordering and search change fundamentally under it. Scale scenario: 100 million daily users sending 30 messages each per day makes 3 billion messages per day, averaging 3,000,000,000 divided by 86,400, about 34,722 messages per second, peaking near 173,611 per second at five times average. Concurrent connections at peak, say 20 million simultaneous sockets, are the gateway sizing input: at 50,000 connections per gateway process fleet node in the scenario, that is 20,000,000 divided by 50,000, about 400 gateway instances, each holding roughly 50,000 sockets of kernel and application state.

Heartbeat load follows: 20 million connections pinging every 30 seconds generate about 666,667 heartbeat messages per second fleet-wide, small frames of roughly 100 bytes totalling about 533 megabits per second, which is affordable but must be counted before choosing 5-second heartbeats that multiply it sixfold. Message volume storage: 3 billion messages at 300 bytes each is 0.9 TB per day of payload, about 328 TB per year before indexes, copies and metadata overhead, which decides the storage engine and partition strategy. Connections, heartbeats and stored bytes, in that order, size this system.`,
      },
      {
        title: "Connection gateways and broker routing: sockets stay dumb, the broker knows the map",
        body: `A gateway process holds sockets, validates tokens at handshake, heartbeats, frames and unframes messages, and applies per-connection backpressure; it should know nothing about where any particular user lives. Routing belongs to the broker: the sending gateway publishes to the conversation channel, the chat service has already persisted the message, and each gateway subscribed for its local users receives copies addressed to sockets it actually holds. This decoupling is what makes gateways replaceable: drain a gateway, clients reconnect to any healthy gateway, resubscribe by conversation, and replay by cursor, with no placement directory to keep consistent.

Authentication happens at handshake and again at subscription time, because joining a conversation is an authorisation decision, not a socket property; Notion 26 is explicit that rooms are not authorisation and browsers must never choose arbitrary rooms. Slow clients are a gateway concern: bound outbound queues per socket, coalesce typing and presence updates, drop ephemeral signals first under pressure, and disconnect clients whose buffers exceed policy rather than letting one slow phone consume gateway memory. At 50,000 sockets per gateway with, say, 32 KB of unavoidable per-connection state in round terms, connection state alone is about 1.6 GB per gateway before message buffers, a number load tests must confirm because kernel socket buffers vary widely by tuning.

The gateway fleet exists to hold connections cheaply and forward faithfully; every other job lives elsewhere.

\`\`\`widget
{"kind":"distributedsim","preset":"capacity"}
\`\`\`

**Try it.** Estimate concurrent WebSocket connections and message throughput, noting why stateful gateway servers use Redis Pub/Sub or Kafka to route cross-server messages.`,
      },
      {
        title: "Ordering and identity: global ids for merging, per-chat sequences for truth",
        body: `Two ordering problems need two identifiers. Across conversations, an inbox list needs a global time order, supplied by k-sortable identifiers such as snowflake ids: timestamp bits, worker bits and a per-millisecond sequence, sortable by value. Within one conversation, strict order and gap detection need a per-chat sequence assigned at commit: every message, edit, delete and receipt event for chat 42 takes the next integer, so a client holding sequence 1183 and reconnecting knows exactly what it missed.

Assignment lives where atomicity lives: a database transaction or a single-writer partition per conversation in the log, never client clocks, which skew by seconds on real devices. Concurrent sends in a group are ordered by sequence at commit, defining conversation order rather than arrival order at any gateway. Edits append a revision event with a new sequence referencing the original message identifier; deletes append tombstone events; replies reference the parent sequence.

Client dedupe keeps a rolling window of recent identifiers, roughly a thousand entries in the scenario, so redelivered messages render once. The runnable gap logic was executed: a client that had seen sequences including message 3 applied only fresh messages 4 and 5 from a redelivered batch. Ordering is thus a storage-layer promise, and transport merely delivers candidates for it.`,
      },
      {
        title: "Persistence and fan-out inside the conversation: write once, deliver many",
        body: `Message storage is append-only by conversation and sequence: key chat identifier plus sequence, value sender, body or media reference, type, timestamp and revision pointers, partitioned by conversation hash so one hot group conversation concentrates on one partition while millions of direct chats spread evenly. Write cost is one row per message regardless of group size, because fan-out to members is a delivery problem, not a storage duplication; a 100-member group message stores once and delivers to about 100 sockets through broker subscriptions and gateway forwarding. Delivery arithmetic at peak: 173,611 message commits per second fleet-wide; if 1 percent target 100-member groups, their deliveries alone are about 173,611 times 0.01 times 100, roughly 173,611 extra deliveries per second, doubling delivery load from a small group fraction, which is why supergroups abandon per-member fan-out for channel reads.

Bandwidth: 3 billion messages per day at 300 bytes times an average recipient factor of 1.2 in the scenario is about 1.08 TB per day of delivered payload, only about 100 megabits per second average, trivial beside connection state and heartbeats, reminding us chat scale is connections and fan-out operations, not bytes. Unread counters are per member derived values, updated asynchronously and reconciled, because counting reads synchronously would put a write fan-out on the hot path. Media bodies never enter the message row: uploads go to object storage through presigned URLs, thumbnails and transcoding proceed asynchronously, and the message carries references.`,
      },
      {
        title: "Offline sync and multi-device cursors: reconnect is a designed protocol, not luck",
        body: `The reconnect handshake carries device identity and, per conversation, the last sequence that device applied. The server queries messages after that cursor in sequence order and streams them; the client dedupes by identifier, renders in order, then advances its cursor and sends receipts lazily through the normal path. A subway gap of 40 seconds producing 27 missed messages in the worked example costs 27 small frames and no user-visible seam.

Multi-device is the same protocol with one cursor per device: the phone that sent a message from laptop view has it as committed history, and each device converges by replaying gaps rather than trusting push completeness. Push notifications for offline users are a wake-up signal only, carrying at most conversation and count hints; the authoritative catch-up is always the cursor query, because push providers deliver late, duplicate and drop in ways chat correctness cannot depend on. Retention for replay is a business decision with storage price: keeping full history online is the 0.9 TB per day scenario growing to roughly a petabyte per year with indexes and copies, so retention tiers, archive tiers and legal deletion windows are set explicitly per deployment.

Sync also handles edits missed while offline, arriving as revision events in sequence, so a message edited and deleted during absence replays as both events and renders as deleted. The cursor is the contract; everything else is optimisation.`,
      },
      {
        title: "Presence, typing and receipts: ephemeral signals with honest budgets",
        body: `Presence states online because a heartbeat landed recently, and that approximation must be engineered and labelled as such. Gateways refresh presence keys every 15 to 30 seconds with TTLs around 45 to 90 seconds; a fleet of 20 million connections at 30-second heartbeats is about 666,667 refreshes per second, and presence fan-out on transitions only, batched per second per gateway, keeps subscriber load bounded. Worst case arithmetic shows why batching exists: 5 million online users each visible to 200 friends means a simultaneous flap would be astronomical, so presence deltas batch and subscribers pull on visibility rather than receiving every flicker.

Typing indicators are pure ephemera: publish an event with a 3-second TTL, no persistence, drop under load first, and never let typing compete with message delivery for gateway buffers. Read receipts and delivered ticks are asynchronous, eventually consistent counters per message or per conversation cursor, because receipt writes multiply message writes by participant count: a 50-member group turns one message into up to 51 receipt events if implemented naively, so large groups aggregate to counts or omit names. Battery and radio cost on mobile clients argues for the longer heartbeat end of the range with server-side timeout handling for aggressive OS killers.

Presence that lags 30 seconds in extremes is documented behaviour, not a bug, and the user interface copy should say last seen rather than pretend certainty.`,
      },
      {
        title: "Groups at scale and the supergroup boundary",
        body: `Ordinary groups, up to a few hundred members, use fan-out on write through the broker: one committed message, one delivery per online member socket, offline members catch up by cursor. Cost stays inside the delivery arithmetic above. Very large groups, thousands to millions of members, break per-member delivery budgets and receipt semantics simultaneously, so they switch models: the conversation becomes a channel, members read history by cursor like a feed topic, online notification is opt-in subscription rather than universal fan-out, and receipts collapse to aggregate view counts.

Moderation tooling, slow mode and sender-rate limits become structural at that scale, because one sender at peak rates could otherwise impose delivery load on every subscriber. Membership changes are events in sequence too: joins, leaves and permission changes order with messages so a removed member stops receiving from the removal sequence forward, and historical access follows stated policy rather than socket accidents. Sharding by conversation keeps hot groups from colliding with direct-chat traffic, and per-conversation rate limits protect gateways from a single abusive room.

Naming the supergroup boundary, with different delivery, receipt and moderation behaviour past it, prevents the classic failure of discovering at 100,000 members that team-chat assumptions were load-bearing.`,
      },
      {
        title: "Security boundaries: authenticate the socket, authorise every subscription",
        body: `Handshake authentication proves the connecting user once, with short-lived tokens refreshed outside the socket where possible; it does not authorise anything else. Each conversation subscription is checked against membership at join time and rechecked on membership events, because a user removed mid-session must stop receiving immediately, not at reconnect. Room or channel names are server-allocated from authenticated membership, never client-supplied strings trusted for routing.

Message sends are authorised per conversation, rate-limited per user and per conversation, and size-capped, with media references validated to belong to the sender's uploads before fan-out. Transport security is TLS on every hop worth protecting, including gateway-to-broker links inside the estate where policy requires it, and origin checks on browser handshakes limit cross-site socket hijacking. Audit logs of moderation actions, removals and administrative reads live outside the message stream with tamper-evident retention.

End-to-end encryption, if ever required, is a different product architecture: server ordering by sequence can survive it, but server search, multi-device key management and abuse reporting all change species, and that decision belongs to requirements, not to a gateway library flag. Security review for chat always asks the same three questions: who may subscribe, who may send, and who may read history, evaluated at the moment of the act.

> **Common traps.** Sorting chat messages by the sender's device clock (\`Date.now()\` on client) — phones with skewed clocks make replies appear above the question they answered.

**Quick self-check.** Why must a 1:1 / group chat system store messages in a durable database *before* pushing them over WebSockets, and how does a disconnected phone catch up?`,
      },
    ],
    worked: [
      {
        title: "Worked end-to-end: design the chat system from requirements to failures",
        body: `Requirements: one-to-one and group chat to a few hundred members, offline delivery, multi-device sync, edits and deletes as revisions, presence approximate, receipts best-effort; out of scope are supergroup channels and end-to-end encryption. Estimation: 3 billion messages per day is about 34,722 per second average and 173,611 peak; 20 million concurrent connections at 50,000 per gateway need about 400 gateways; 30-second heartbeats cost about 666,667 messages per second fleet-wide; payload storage is 0.9 TB per day, about 328 TB per year before indexes and copies. API and protocol: WebSocket connections authenticated at handshake; send message over socket or HTTPS fallback returns committed identifier and sequence; subscribe per conversation after membership check; reconnect hello carries per-conversation cursors.

Data model: messages keyed by conversation and per-chat sequence with global snowflake identifiers, memberships table, per-device cursor table, unread counters derived asynchronously, media references to object storage. Components: gateway fleet holding sockets, broker routing by conversation, chat service assigning sequences in the storage transaction, sharded append store partitioned by conversation hash, Redis presence with TTL, push wake-up service for offline devices. Bottlenecks: gateway connection memory, about 1.6 GB of connection state per gateway at 50,000 sockets and 32 KB each in round terms; broker delivery rate for group fan-out; hot conversation partitions.

Failures: gateway death causes mass reconnect and cursor replay storm, mitigated by jittered reconnect backoff and gateway connection caps ramping; broker lag delays delivery but persistence makes it recoverable; presence flapping is batched and pull-based. The design is proven when a killed gateway in staging produces reconnects, gap replay and delivered messages with no loss measured.`,
      },
      {
        title: "Worked: route one message across gateways and recover a tunnel gap",
        body: `Online path: Alice on gateway 1 sends to Bob on gateway 2. Gateway 1 authenticates the socket, forwards the send to the chat service, which appends the message under snowflake identifier and conversation sequence 98 in one transaction, then publishes to the broker channel for that conversation. Gateway 2, subscribed for Bob's conversations and holding his socket, receives and writes the frame; Bob's client dedupes by identifier and renders.

End-to-end online latency in the scenario is under 80 ms p99 cross-region including broker hop, dominated by network legs rather than processing. Offline path: Bob was disconnected; the committed message waits in the store keyed sequence 98 while his cursor sits at 97. Tunnel path: a phone drops for 40 seconds with cursor 1183, reconnects to any gateway, sends hello with chat 42 cursor 1183, server streams sequences 1184 through 1210, twenty-seven messages, in order, client renders after dedupe.

Executed logic verified the dedupe half: given already-seen identifiers, a redelivered batch applied only the fresh messages. Receipts flow back asynchronously after rendering, never blocking the stream. Total cost of the tunnel recovery is 27 small frames plus one indexed range query, which is why offline chat feels seamless when cursors are designed first and push is treated as a doorbell.`,
      },
      {
        title: "Worked: size gateways, heartbeats and gateway-death reconnect storms",
        body: `Fleet: 20 million peak connections divided by 50,000 per gateway equals 400 gateways. Heartbeat budget at 30 seconds: 20,000,000 divided by 30 is about 666,667 frames per second; at roughly 100 bytes per heartbeat counting framing in round terms, about 533 megabits per second fleet-wide, about 1.3 megabits per second per gateway, trivial against socket capacity. Choose 15-second heartbeats instead and every figure doubles to about 1.33 million frames per second and about 1,066 megabits per second, buying faster dead-socket detection at real cost, so battery-aware clients and server timeouts justify the 30-second choice with detection at missed intervals.

Gateway death: 50,000 clients reconnect at once. Unjittered, that is a 50,000-connection handshake storm against surviving gateways plus cursor replay queries. Mitigations measured in drills: exponential backoff with full jitter spreads reconnects over tens of seconds, new gateways accept connections at a ramped rate, presence keys from the dead gateway expire by TTL instead of being recomputed, and replay queries hit the append store by conversation range, which at 27 messages average per reconnect is about 1.35 million small reads spread over the backoff window.

Memory validation: load-test one gateway to 50,000 idle sockets and measure resident memory against the 32 KB per connection planning figure, adjusting instance counts from measurement rather than hope.`,
      },
      {
        title: "Worked: fan-out arithmetic for direct chats, groups and the supergroup tripwire",
        body: `Direct chats: recipient factor near 1, so peak deliveries are about peak commits, 173,611 per second in the scenario, spread across 400 gateways at roughly 434 deliveries per second per gateway, trivial for socket writing. Adding device factor, average 1.2 recipient devices, raises deliveries to about 208,000 per second, still trivial per gateway. Groups at 100 members: if 1 percent of peak messages target such groups, extra deliveries equal 173,611 times 0.01 times 100, about 173,611 per second, doubling system delivery load from one percent of traffic.

That multiplication is the tripwire: at 500-member groups the same 1 percent adds about 5 times current delivery load, and receipts would multiply similarly unless aggregated. Policy derived from arithmetic: groups up to about 500 use per-member fan-out with batched receipts; beyond that, switch to channel read-by-cursor with opt-in live subscription and aggregate view counts. Storage stays one row per message in all models, currently 0.9 TB per day of payload, about 328 TB per year, times index and copy factors the provider must budget explicitly.

Moderation and rate limits per conversation activate at the tripwire too, because one sender in a 100,000-member room at 10 messages per second imposes a million deliveries per second if fan-out is naive, an attack manufactured from arithmetic. The boundary is drawn where delivery multiplication breaks budgets, not where a marketing page stops saying group.`,
      },
      {
        title: "Worked: presence and receipts without the thundering herd",
        body: `Presence load: 20 million connections refreshing every 30 seconds is about 666,667 writes per second to the presence store if every refresh is a write, which is why gateways coalesce: local connection registries track liveness from heartbeats already flowing for socket health, and presence writes occur on online and offline transitions plus periodic summaries, not per heartbeat. Transition fan-out: users going online publish deltas batched per second per gateway; a user with 200 friends generates 200 lightweight updates, and with 5 million transitions per minute at flapping extremes, batched maps and pull-on-open keep subscriber cost bounded rather than about 16.7 million individual friend updates per second if every transition fanned out instantly, computed as 5,000,000 transitions times 200 friends divided by 60 seconds. Typing events: 3-second TTL, coalesced per user per conversation, dropped first under gateway load, never persisted; their cost is a choice to shed.

Receipts: per-conversation read cursors replace per-message receipts for groups; a member advancing their cursor implies read up to that sequence for display ticks, collapsing 50 receipt writes per message into occasional cursor advances. Single-chat receipts stay per message identifier for fidelity. Battery note filed with product: 30-second heartbeats over cellular radios cost wakeups, so mobile clients negotiate longer intervals with server-side staleness tolerance, accepting presence lag measured in tens of seconds.

Every ephemeral signal has a budget, a shedding order and a sentence in the product copy admitting approximation.`,
      },
    ],
    exam: [
      {
        question: "Practice: why both a global time-ordered identifier and a per-conversation sequence?",
        answer: `The global identifier sorts across conversations for inbox lists and merges, using timestamp, worker and sequence bits. The per-chat sequence, assigned at commit, gives strict order inside one conversation and exact gap detection on reconnect: a client at 1183 requests everything above 1183. Neither alone serves both masters; using both is the standard production answer.`,
      },
      {
        question: "Practice: 20 million connections, 50,000 per gateway, heartbeat every 30 seconds. Compute gateways and heartbeat rate.",
        answer: `Gateways equal 20,000,000 divided by 50,000, which is 400. Heartbeat traffic equals 20,000,000 divided by 30, about 666,667 frames per second fleet-wide. At roughly 100 bytes per frame that is about 533 megabits per second, and halving the interval to 15 seconds doubles both frame rate and bandwidth, which is the price of faster dead-socket detection.`,
      },
      {
        question: "Practice: how does at-least-once transport produce an exactly-once user experience?",
        answer: `The store commits each message once under a unique identifier and sequence. Transport may redeliver on retries and reconnects. Clients dedupe by identifier and render by sequence, so duplicates never appear twice and gaps trigger replay. The guarantee comes from identifiers and storage, never from a claim that the network sent anything once.`,
      },
      {
        question: "Practice: peak commits are 173,611 per second. If 1 percent are 100-member group messages, what extra delivery load appears?",
        answer: `Group commits are about 1,736 per second. Times 100 recipients each is about 173,611 deliveries per second, roughly doubling total delivery load from just 1 percent of messages. That multiplication is the arithmetic tripwire for switching large groups from per-member fan-out to channel reads with aggregated receipts.`,
      },
      {
        question: "Practice: why route through a broker instead of gateway-to-gateway mesh?",
        answer: `Gateways then need placement knowledge of who holds whom, coupling edge processes to fleet topology and breaking on every reconnect and drain. A broker keyed by conversation decouples location entirely: any gateway reaches any user through subscriptions, drains and autoscaling need no coordination protocol, and persistence plus cursors make delivery recoverable anywhere.`,
      },
    ],
    cheat: [
      "Postal rule: sequenced tickets survive bad roads; sockets deliver, storage remembers, cursors repair.",
      "Scale: 3B messages per day is about 34,722 per second average, 173,611 peak in the scenario.",
      "Connections size gateways: 20M sockets at 50,000 per gateway is 400 gateways.",
      "Heartbeats every 30 s at 20M connections is about 666,667 frames per second fleet-wide.",
      "Identity pair: snowflake-style global id plus per-chat sequence assigned at commit.",
      "At-least-once transport plus client dedupe equals exactly-once display.",
      "Reconnect hello carries per-device cursors; server streams the gap in sequence order.",
      "Push is a doorbell only; cursor query is the authoritative catch-up.",
      "Presence by heartbeat TTL, batched transitions; typing ephemeral with 3 s TTL.",
      "Receipts as per-conversation cursors in groups, per message only in direct chats.",
      "Write once per message; fan-out is delivery, never storage duplication.",
      "Supergroup tripwire where member multiplication breaks delivery and receipt budgets.",
      "Authorise every subscription at join and on membership change; rooms are not permissions.",
    ],
    recap: `Chat is ordered broadcast over unreliable realtime pipes made trustworthy by storage. Gateways hold sockets dumbly, a broker routes by conversation, the store assigns global identifiers and per-chat sequences atomically, and clients dedupe over at-least-once delivery while cursors replay every gap on reconnect, per device. Presence, typing and receipts are ephemeral or aggregated signals with explicit budgets, groups fan out until member multiplication forces channel semantics, and every subscription is authorised at the moment it matters. Size the system by concurrent connections and heartbeats first, message rate second, and bytes last; the reconnect path users never see is where the design earns its keep.`,
    code: {
      title: "Reconnect gap application with dedupe (executed in node)",
      language: "javascript",
      code: `function applyMissed(seen, missed) {
  const fresh = missed.filter((m) => !seen.has(m.id));
  for (const m of fresh) seen.add(m.id);
  return fresh;
}
const seen = new Set([1, 2, 3]);
console.log(applyMissed(seen, [{ id: 3 }, { id: 4 }, { id: 5 }]).map((m) => m.id));`,
      explanation: `Executed in node this prints 4 and 5: the redelivered message 3 is skipped by identifier, fresh messages apply in the order streamed. In production the seen set is bounded by sequence windows and the missed batch comes from the cursor range query.`,
    },
    diagram: {
      title: "Chat path from socket to store to other socket",
      caption: "Persist first, publish second, replay by cursor always.",
      mermaid: `flowchart LR
 A[Client A socket] --> G1[Gateway 1]
 G1 --> S[Chat service and store]
 S --> B[Broker by conversation]
 B --> G2[Gateway 2]
 G2 --> C[Client B socket]`,
    },
  },
  "web-dev-system-design-designing-a-notification-system": {
    intro: `Notifications are doorbell rings: doorbells are welcome when expected and maddening when rung forty-seven times for one visitor. A notification system is the building manager who decides which rings reach which rooms, at what hours, with what message, exactly once per delivery device, and who keeps the log when a carrier fails. This topic builds that manager end to end: event intake, preference and quiet-hour gates, collapse of repeated signals into one digest, localised templates, per-channel queues with provider quotas, idempotent sends with classified retries, inbox state, and measurement where unsubscribe rate outranks delivery rate.

Notion 27 supplies the queue discipline of accepted-versus-completed and duplicate-safe workers, and Notion 28 supplies event facts with outbox publishing, because a notification is usually a downstream effect of something that already happened. The scarce resource in this system is not throughput; it is the recipients' continued permission to be interrupted.`,
    prereq: `This chapter assumes System Design Fundamentals and Message Queues and Streaming. Recall one idea from Message Queues and Streaming: write the business change and its event in one transaction, then publish reliably, so downstream effects are never lost between steps. If outbox publishing, deduplication, or backpressure feel unfamiliar, revisit Message Queues and Streaming. This chapter turns those facts into permission-respecting doorbell rings across channels.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Channel isolation | Separate queues for OTP/Critical vs Marketing | Never let a newsletter delay a 2FA code |
| Preferences & rate cap | Check opt-out, quiet hours, and per-user frequency caps | Prevents notification fatigue |
| Provider failover | Abstract vendor SDKs (APNs/FCM/SES/Twilio) | Swap providers on outage |`,
    foundations: `Channels: mobile push through APNs or FCM, email through providers such as SES or SendGrid class services, SMS through aggregators, web push, and an in-app inbox that many teams underrate as the durable record. Pipeline: trigger event, normalise it, resolve recipients and preferences including per-channel opt-ins, quiet hours in recipient timezone, and frequency caps by class; deduplicate and collapse semantically identical signals inside a window; render a localised template constrained by channel, for example short push titles and SMS segment budgets; enqueue per channel; send with an idempotency key; track provider callbacks for delivered, bounced and invalid states; retry transient failures with backoff and dead-letter permanents. Priority classes separate transactional messages, such as password resets and fraud alerts that bypass caps and quiet hours because delay is harm, from engagement marketing that is capped per user per day. Device tokens are per user per platform, pruned on provider invalid-token responses.`,
    concepts: [
      {
        title: "Requirements and scale: almost a billion interruptions a day, by design or by accident",
        body: `Scope and numbers first. Scenario: 80 million users receiving 12 notifications per user per day makes 960 million notifications per day, averaging 960,000,000 divided by 86,400, about 11,111 per second and peaking near 44,444 per second at four times average. Channel split for planning: push 60 percent is 576 million per day, about 6,667 per second average; email 25 percent is 240 million per day, about 2,778 per second average; SMS 5 percent is 48 million per day, about 556 per second average, with the remainder in-app only.

Device tokens at 1.8 devices per user average mean about 144 million tokens to maintain, prune and refresh. Event record volume at 500 bytes per logical notification in round terms is 480 GB per day of pipeline records before payload copies, which sizes the log and inbox retention. SMS cost illustrates why caps are finance as well as manners: 48 million messages per day at even one cent each is 480,000 dollars per day in the scenario, so the 5 percent SMS share is a budget decision reviewed monthly.

Functional requirements: send by trigger, respect preferences, render per locale and channel, record status, and show an inbox for in-app delivery. Non-functional: transactional delivery in seconds, engagement delivery smoothed over hours, zero duplicate sends per device per logical notification, and opt-out honoured everywhere within seconds of being set.`,
      },
      {
        title: "Intake and preference resolution: the gate every notification must pass",
        body: `Events arrive from application services carrying user identifier, notification type such as order shipped or social follower gained, template variables, and an idempotency key from the producer. Intake persists the event, preferably through the producers outbox, so a crash cannot lose a promised notification. Eligibility then resolves in a fixed order.

User exists and account in good standing. Channel enabled for this type in the preference centre, where defaults differ by class and jurisdiction: transactional security mail usually cannot be opted out of entirely, marketing can and must. Quiet hours computed in the users timezone, deferred to window end rather than dropped for deferrable classes.

Frequency caps per user per class, for example at most 3 product pushes per week, enforced with counters that transactional classes bypass by policy. Locale and language resolved with fallback chains. Recipient expansion follows: one logical notification becomes sends per eligible channel and per device token for push.

Foreground suppression consults live presence: a user actively inside the app with a connected inbox session does not also get a push for the same item, eliminating the double-notify pattern users mock in reviews. Every skip writes a reason code, opted-out, quiet-hours, capped, suppressed-foreground, because silent drops become support mysteries and biased metrics. Administration overrides are audited with actor and reason.

\`\`\`widget
{"kind":"authflow","preset":"webhooks"}
\`\`\`

**Try it.** Apply idempotency keys, per-channel queues (Push/Email/SMS), exponential backoff, and DLQs to guarantee alerts never duplicate or drop silently.`,
      },
      {
        title: "Templates, locales and safe rendering: one fact, many channel dialects",
        body: `Each notification type owns templates per channel: push carries title, short body and deep link; email carries HTML and plain-text twin with a legally required unsubscribe footer in most jurisdictions; SMS is plain text budgeted by segments, commonly 160 GSM characters or 70 unicode characters per segment before concatenation costs apply; in-app carries structured payloads for native rendering. Variables are allowlisted per template and escaped for the channel, because a username containing markup must never become executable HTML in an email client or an offence in a push title. Localisation uses fallback chains from user locale to product default, with pluralisation handled by the localisation library rather than string concatenation.

Template versioning allows staged rollout: version two of the shipping template goes to a cohort, metrics compare, then promotes, with rollback by pointer flip. Snapshot tests render every template across locales and channels in continuous integration, catching overflow, missing variables and broken deep links before blast. Character budgets are enforced at render time with truncation that preserves meaning, such as sender name plus count, rather than slicing mid-word.

Preview tooling lets marketing see the actual device render. The design asset here is boring reliability: the same order-shipped fact becomes a respectful push, a complete email, a terse SMS and a structured inbox entry, each tested, none improvised by the sending worker.`,
      },
      {
        title: "Per-channel delivery queues, provider quotas and classified retries",
        body: `Queues separate by channel because rates, providers and failure modes differ: push workers sustain tens of thousands per minute in the scenario planning, email is quota-bound and reputation-sensitive, SMS is expensive and slow by comparison. Each send carries idempotency key hashed from event identifier, channel and device or address, so worker retries after timeouts ask the provider for the original outcome instead of duplicating, wherever the provider honours keys; where it does not, the pre-send record and conditional state transition provide the guard. Responses classify into permanent, invalid token or mailbox, prune the endpoint and close with no retry; transient, throttling and provider 5xx responses, retry with exponential backoff and jitter up to an attempt cap, then dead-letter with alerting; success, record provider identifier for callback correlation.

Campaign arithmetic: a 10-million-recipient email campaign sequenced over one hour is about 2,778 sends per second sustained, which must sit inside provider daily and hourly quotas negotiated in advance, not discovered during the blast. Provider failover is policy, not hope: error-rate circuit breakers switch SMS or email to a secondary provider for defined classes, with dual-send reserved for critical classes where a duplicate is cheaper than a loss. Status webhooks close the loop: delivered, bounced, complained and unsubscribed callbacks update records, prune dead endpoints and feed deliverability metrics, because accepted by the provider is not delivered to the human.`,
      },
      {
        title: "Deduplication, collapse keys and attention budgeting",
        body: `Two different repetition problems need two mechanisms. Deduplication prevents the same logical notification from sending twice: producer idempotency keys, worker idempotency and provider keys form the chain. Collapse prevents many distinct logical events from becoming many interruptions: semantically identical signals inside a window share a collapse key, for example user plus follower-count digest over 15 minutes, so 47 follows become one push reading 47 new followers with the full list in the inbox.

Collapse windows are per type policy, minutes for social counts, hours for digests, and the final send includes the accumulated count and top examples. Rate shaping then caps what remains: token buckets per user per class, global ceilings protecting downstream queues and providers, and campaign schedulers smoothing bursts across hours. Retry amplification must be budgeted too: scenario transients at 2 percent of 960 million daily notifications, with up to 3 extra attempts each, add about 57.6 million extra sends per day, a 6 percent load the quotas must pre-foresee.

Attention is the real budget being spent in every mechanism, and product dashboards should show notifications per user per day by class beside opt-out and uninstall signals. A system that collapses and caps visibly earns the right to interrupt for the transactional messages that matter.`,
      },
      {
        title: "Inbox as durable record, badges and measurement that guards trust",
        body: `The in-app inbox is the auditable copy customers and support can inspect: rows keyed by user with type, payload summary, deep link, state unread or read or acted, timestamps and channel outcomes, retained 30 to 90 days by policy. Retention arithmetic: 960 million logical notifications per day is too large a number to retain raw for every user at full payload, which is why inbox rows store compact summaries and link to source objects, and retention tiers expire rows by cohort and class; even at 500 bytes per compact row, 90 days of all classes would be 43.2 TB before indexes in the scenario, motivating per-class retention such as 90 days for transactional and 30 days for engagement. Badge counts live in counters with periodic reconciliation from the table, because counters drift under races and a wrong badge is a visible lie.

Measurement runs the full funnel per type and channel: sent, provider-accepted, delivered by callback, opened or clicked via tracked links, acted upon, and then the guard metrics, opt-out rate, spam complaints and notification-disable rate. The canary is unsubscribe rate: delivery can sit at 99.9 percent while trust quietly burns. Fatigue models feed back into caps automatically for cohorts whose engagement decays with volume.

A and B tests of copy run with holdouts and the same guard metrics, reviewed jointly by product and growth, because the notification system is a shared trust account every team spends from.`,
      },
      {
        title: "Failure modes: provider outages, callback storms and the bad blast",
        body: `Provider outage: per-channel queues absorb while circuit breakers keep workers from hammering a dead endpoint; transactional classes fail over to secondary providers by policy, engagement classes simply defer, and oldest-message age alerts page before customers notice silence. Callback storms: a provider delivering millions of status webhooks during recovery needs its own intake rate limiting, signature verification and idempotent application by provider identifier, because callbacks duplicate and arrive out of order. Bad blast: a template or targeting bug can send to millions wrongly in minutes; pre-blast controls are snapshot tests, cohort staging at 1 percent then 10 percent, kill switches per type and campaign, and a maximum send rate that makes human intervention possible.

Poison events, missing users, malformed variables and dead tokens dead-letter with payload preserved and a replay tool, never silent drops. Timezone and calendar edges are tested classes: quiet hours across daylight-saving transitions, campaign schedules in recipient local time, and leap dates in expiry logic. Support tooling closes the loop: given a user and timeframe, staff see every logical notification, its gate decisions, per-device sends, provider responses and callbacks, because the first question in every notification incident is what exactly did we send this person.

Failure in this system is measured in trust points, and the runbooks are written accordingly.

> **Common traps.** Putting password-reset OTPs and promotional digests into the same FIFO queue — a 1-million-user marketing campaign delays every login OTP by 20 minutes.

**Quick self-check.** Why must a notification system deduplicate by \`notification_id\` before calling SMS/Email providers?`,
      },
    ],
    worked: [
      {
        title: "Worked end-to-end: design the notification system from trigger to trust metrics",
        body: `Requirements: deliver transactional security and order notifications across push, email and SMS within seconds; deliver engagement notifications capped and collapsed per user; honour preferences, quiet hours and opt-outs everywhere; maintain an in-app inbox; measure delivery and trust. Estimation: 960 million logical notifications per day is about 11,111 per second average and 44,444 peak; push share 576 million per day, email 240 million, SMS 48 million; device tokens about 144 million for 80 million users at 1.8 devices average; pipeline records about 480 GB per day at 500 bytes each. API: producers emit events with idempotency keys through the outbox; intake persists, resolves eligibility with reason-coded skips, expands to channels and devices, renders templates, enqueues per channel.

Data model: notification rows with type, user, state and payload summary; device token table with provider health; preference and cap counter stores; provider send records keyed by idempotency hash; inbox rows compact per user. Components: intake service, preference gate, template renderer, per-channel queues and worker pools sized to provider quotas, provider failover handlers, callback ingestion, inbox service with badge counters, analytics pipeline and kill switches. Bottlenecks: email and SMS provider quotas, for example a 10-million campaign in one hour at about 2,778 sends per second must fit negotiated limits; retries add about 6 percent load at the scenario transient rate.

Failures: provider outage queues and fails over by class; bad blast contained by cohort staging and per-type kill switches; callback duplicates absorbed idempotently; token rot pruned by webhooks. Success metrics per class: transactional delivery in seconds with near-zero duplicates, engagement capped per user, and opt-out rate flat. The design spends most of its complexity where users feel it: permission.`,
      },
      {
        title: "Worked: ship password-reset notifications that bypass caps correctly",
        body: `Trigger: user requests reset; the account service emits security.password_reset with a signed, single-use, short-lived link reference and an idempotency key. Class policy: transactional bypasses quiet hours and frequency caps, because the user just asked for this interruption and delay creates account-takeover risk. Resolution still checks hard gates: address and tokens on file, account not locked by fraud rules, link token unconsumed.

Delivery fans out by policy: email primary, SMS and push where enrolled as defence in depth for account recovery, each send idempotency-keyed by event plus channel plus endpoint. Provider records show email accepted and SMS delivered timestamps seconds apart in the scenario, and the inbox entry exposes per-channel status to support without exposing the secret link itself. Expiry and single use are enforced by the account service token, not by the notification layer, so a re-sent mail cannot resurrect a consumed reset.

Rate protection around the class is account-based rather than channel-based: repeated reset requests throttle per account and per IP at the issuing endpoint, because bypassing notification caps must never mean bypassing abuse limits. Audit logs who triggered, which endpoints received, and provider outcomes for the security review trail. The bypass is narrow, reasoned and instrumented, which is what makes it safe to bypass with.`,
      },
      {
        title: "Worked: collapse 47 follower events into one respectful push",
        body: `Burst: a post spreads and one user gains 47 followers in 30 minutes. Naive delivery is 47 pushes and a likely notification-disable. Collapse policy for type social.follower_gained: collapse key is user identifier plus type plus rolling window bucket, window 15 minutes in the scenario.

First event renders and queues the digest slot; subsequent 46 events increment the pending count and update the inbox rows individually, since the inbox can list all 47 without interrupting anyone. At window close or at a count threshold, whichever policy fires first, one push sends with the accumulated count and the top follower names the template selects, deep-linking to the followers list. Arithmetic of saved interruptions: 47 sends become 1 interruption, a 98 percent reduction for this burst, and across a viral day the same mechanic converts dozens of per-user bursts into single digests.

Foreground suppression composes on top: if the user is actively viewing the followers screen, even the digest push is skipped and the in-app badge updates silently. Guard check after launch in the scenario pattern: opt-out rate for social pushes stays flat while follower notifications retained their click-through, demonstrating that collapse protects trust without deleting value. Thresholds are tuned per type by measured opt-out sensitivity, reviewed quarterly, because the right window for security alerts is effectively zero and for social counts is minutes to hours.`,
      },
      {
        title: "Worked: campaign pacing inside provider quotas and retry budgets",
        body: `Campaign: 10 million email recipients. Quota constraint: provider allowance negotiated at, say, 3,000 sends per second sustained for this class in the scenario; required pacing is 10,000,000 divided by 3,600 seconds, about 2,778 per second for a one-hour campaign, inside allowance with about 8 percent headroom, which is thin, so the scheduler plans 90 minutes at about 1,852 per second instead, buying headroom for retries. Retry budget: at a 2 percent transient rate with up to 3 extra attempts, expected extra sends across one day of 960 million logical notifications are about 57.6 million, roughly 667 extra sends per second average, which per-channel worker pools and quota counters must include or campaigns will breach limits exactly when providers are already unhappy.

Queue depth during pacing is intentional: the email queue holds the campaign backlog and drains at governor pace, with oldest-message age displayed to marketers as expected completion rather than a surprise. Suppression lists from bounces and complaints are checked at dequeue time, not only at enqueue time, because a campaign spanning hours must honour opt-outs made mid-flight. Kill switch drills: stopping mid-campaign leaves queued sends unsent by class state transition, with counts reported for the postmortem.

Quotas, retries and pacing are one arithmetic problem wearing three costumes, and the scheduler owns all three.`,
      },
      {
        title: "Worked: foreground suppression and token hygiene in daily operations",
        body: `Foreground case: user is inside the app reading the inbox over a live connection when a new in-app notification lands. Presence evidence is the gateway heartbeat plus an inbox subscription flag for that device, TTL seconds. Delivery consults it: push suppressed, in-app row highlighted instead.

Scenario effect: most in-app-triggered pushes to active users disappear, while backgrounded users, the ones who actually need the doorbell, still receive push within seconds. Token hygiene arithmetic: 144 million device tokens at 1.8 per user require continuous pruning, because providers return invalid-token errors on dead devices and every send to a corpse wastes quota and pollutes deliverability signals. Daily operations job computes tokens with no successful delivery in 90 days, providers confirm invalid status in bulk where APIs allow, and confirmed-dead tokens delete in batches with counts reported.

Callback intake applies the same hygiene from the other direction: hard bounces suppress the mailbox after provider thresholds, complaint callbacks suppress and feed sender-reputation dashboards. Measurement pairing: push delivery rate and invalid-token rate per app version surface client bugs where a release stopped refreshing tokens, catching a silent fleet-wide mute before support tickets do. Operations, not code paths alone, keep the address book of interruptions honest.`,
      },
    ],
    exam: [
      {
        question: "Practice: 80 million users get 12 notifications per day. Compute daily volume, average rate, and SMS volume at a 5 percent share with a one-cent scenario cost.",
        answer: `Daily volume equals 80,000,000 times 12, which is 960 million notifications. Average rate equals 960,000,000 divided by 86,400, about 11,111 per second, peaking near 44,444 at four times average. SMS at 5 percent is 48 million per day; at one cent each that scenario costs 480,000 dollars per day, which is why SMS share is a finance-reviewed policy, not a default.`,
      },
      {
        question: "Practice: why do transactional notifications bypass quiet hours and caps while marketing never may?",
        answer: `Transactional messages carry user-initiated safety meaning, such as resets and fraud alerts, where delay is harm and the user expects interruption now. Marketing under the same bypass trains users to ignore or disable the channel entirely, destroying even security delivery. Severity-scoped bypass preserves the scarcity that makes bypass meaningful, and hard abuse limits still apply at the issuing endpoint.`,
      },
      {
        question: "Practice: what is a collapse key and which failure does it eliminate?",
        answer: `A collapse key groups semantically identical events in a window, such as user plus follower digest over 15 minutes, into one interruption carrying an accumulated count, with details preserved in the inbox. It eliminates notification avalanches during event storms, converting 47 pushes into 1, protecting attention and preventing the opt-outs that follow notification abuse.`,
      },
      {
        question: "Practice: a 10-million email campaign must finish within a 3,000-per-second quota. Compute the one-hour rate and the safer paced plan.",
        answer: `One hour requires 10,000,000 divided by 3,600, about 2,778 sends per second, only about 8 percent under the 3,000 quota before retries consume headroom. Pacing over 90 minutes requires about 1,852 per second, leaving room for the roughly 6 percent retry amplification at the scenario transient rate, and suppression lists are rechecked at send time throughout.`,
      },
      {
        question: "Practice: why are provider status webhooks mandatory at scale?",
        answer: `Accepted by the provider is not delivered to the human. Webhooks report delivered, bounced, complained and invalid-token outcomes, enabling pruning of dead endpoints, accurate funnel metrics, provider failover when deliverability degrades, and sender-reputation protection. Without them the system flies blind after the send button and learns about problems from angry users and blocked domains instead.`,
      },
    ],
    cheat: [
      "Doorbell rule: expected rings welcome; budget interruptions like money, because they are attention.",
      "Volume check: 960M per day is about 11,111 per second average in the scenario.",
      "Intake to eligibility: preferences, quiet hours, caps, locale, then per-device expansion.",
      "Reason-coded skips for opted-out, quiet, capped and foreground-suppressed, never silent.",
      "Transactional bypasses caps and quiet hours narrowly; engagement never does.",
      "Templates per channel with escaped allowlisted variables, snapshots and staged rollout.",
      "Per-channel queues sized to provider quotas; idempotency key on every send.",
      "Classify permanent versus transient; backoff with jitter, then DLQ with payload kept.",
      "Collapse keys digest bursts: 47 follower events become 1 push plus inbox detail.",
      "Foreground suppression via live presence removes double-notify for active users.",
      "Webhooks prune tokens and mailboxes; accepted is not delivered.",
      "Inbox is the durable record; badges reconciled, retention by class.",
      "Opt-out rate is the canary metric; delivery rate only proves plumbing works.",
    ],
    recap: `A notification system is a fan-out engine spending a scarce trust budget. Events are persisted with idempotency, gated by preferences, quiet hours, caps and foreground presence with reason codes, collapsed when bursts would otherwise become harassment, rendered into tested per-channel templates, and delivered through quota-aware per-channel queues with classified retries and provider failover. Inbox rows and callbacks close the loop on truth, while opt-out and complaint rates guard the relationship itself. Throughput is easy to buy; permission, once burned, is not, and every mechanism in this design exists to spend it only where the interruption is worth more than it costs.`,
    code: {
      title: "Preference gate skeleton (logic executed in node)",
      language: "javascript",
      code: `function gate(ctx) {
  if (!ctx.enabled) return "skip:opted-out";
  if (ctx.quietNow && !ctx.transactional) return "defer:quiet-hours";
  if (ctx.overCap && !ctx.transactional) return "skip:cap";
  if (ctx.foreground && ctx.channel === "push") return "skip:foreground";
  return "send";
}
console.log(gate({ enabled: true, quietNow: false, overCap: false, transactional: false, foreground: false, channel: "push" }));
console.log(gate({ enabled: true, quietNow: true, overCap: true, transactional: true, foreground: false, channel: "email" }));
console.log(gate({ enabled: false, quietNow: false, overCap: false, transactional: false, foreground: false, channel: "push" }));`,
      explanation: `Executed in node this prints send, send and skip:opted-out. The order mirrors the trust contract: user control first, then context, then sanity caps, with transactional classes bypassing only deferrable gates and never the opt-out or hard safety checks in a real implementation.`,
    },
    diagram: {
      title: "Notification pipeline from event to trust metrics",
      caption: "Gate, render, deliver per channel, learn from callbacks.",
      mermaid: `flowchart LR
 E[Event] --> G[Preference and cap gate]
 G --> R[Template render]
 R --> Q[Per-channel queues]
 Q --> P[Providers]
 P --> T[Track callbacks and inbox]`,
    },
  },
  "web-dev-system-design-designing-a-rate-limiter": {
    intro: `A rate limiter is the velvet rope and clicker at a popular venue door: it admits guests at a pace the room can serve, lets members have a fair faster lane, and politely tells latecomers exactly when to try again instead of letting the crowd crush the entrance. Without it, one buggy client integration retrying in a tight loop can do more damage than a deliberate attack, because the door cannot tell enthusiasm from abuse. This topic designs that door properly: the algorithm zoo from fixed windows to token buckets with their boundary behaviours priced, atomic distributed enforcement in Redis, honest 429 signalling clients can schedule around, per-dimension and per-route policy where expensive endpoints cost more, and fail-open versus fail-closed choices made per route before an outage makes them for you. Notion 24 places rate limiting among Redis stored-state uses with TTL discipline, completing the picture of shared counters many instances obey at once.`,
    prereq: `This chapter assumes System Design Fundamentals and Caching at Scale. Recall one idea from Caching at Scale: many servers must share one counter in a common store, because private per-server counts multiply the real limit. If shared state, expiry, or atomic updates feel unfamiliar, revisit Caching at Scale. With one shared counter in mind, this chapter shapes admission, honest rejection, and per-route fairness under attack.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Algorithms | Token Bucket · Leaky Bucket · Fixed Window · Sliding Window | Fixed Window has 2× boundary burst |
| Atomic Redis Lua | Run check-and-decrement in one Lua script | Eliminates distributed race conditions |
| Client contract | Return \`429 Too Many Requests\` + \`Retry-After\` + \`X-RateLimit-*\` | Decide fail-open vs fail-closed |`,
    foundations: `A rate limiter admits at most a configured number of requests per identity per window or shaping rule, returning 429 with Retry-After when exceeded. Fixed window counts requests in absolute clock windows and suffers a boundary burst of up to twice the limit across the seam. Sliding window log stores timestamps and counts exactly over a trailing window at memory cost per request.

Sliding window counter blends the previous fixed window weighted by overlap, giving O(1) memory with no boundary cheat. Token bucket refills tokens continuously at rate r up to burst capacity b, admitting bursts within capacity and shaping sustained excess. Leaky bucket drains at a fixed rate regardless of input, smoothing egress and forbidding bursts.

Distributed enforcement shares counters in Redis with a Lua script performing check-and-increment atomically in one round trip, keys namespaced by dimension, route and identity with hash tags for cluster placement. Response headers advertise limit, remaining and reset; dimensions include per user, per IP, per API key, per route and global.`,
    concepts: [
      {
        title: "Algorithms priced honestly: windows, logs, counters and buckets",
        body: `Fixed window is the simplest counter: increment key:user:window, expire at window end. Its flaw is arithmetic: a limit of 100 per minute permits 100 requests in the last seconds of one window and 100 more in the first seconds of the next, 200 requests inside a few seconds at double the intended rate. Sliding window log is exact: store each timestamp, prune older than the window, count what remains; memory and CPU per hot key grow with allowed rate, which is why it suits low-volume sensitive routes such as login attempts rather than fleet-wide API limits.

Sliding window counter is the default compromise: estimate equals current window count plus previous window count times the fraction of the previous window still inside the trailing interval. Executed check: previous 80, current 30, elapsed fraction 0.8 through the current window, estimate equals 30 plus 80 times 0.2, which is 46. Token bucket shapes rather than counts: capacity 200 tokens refilling at 10 per second admits a 200-request burst instantly, then sustains 10 per second, and an empty bucket refills to full capacity in 200 divided by 10, 20 seconds.

Leaky bucket drains at the refill rate with effectively no burst storage, smoothing traffic into a downstream that hates spikes. Pick by burst semantics the product promises: strict counters for abuse-sensitive endpoints, token buckets for webhook and batch traffic with legitimate bursts, leaky shaping at egress to fragile providers.`,
      },
      {
        title: "Distributed atomicity: Lua check-and-increment or counts that lie",
        body: `Multiple application instances enforcing a shared limit with separate read-check-write sequences race: five instances can each read 99 against a limit of 100 and each admit one more, overshooting by design. The fix is atomicity at the store: a Redis Lua script reads the counters, computes the estimate or token state, increments if allowed, sets expiry, and returns the decision plus remaining quota, all as one indivisible execution on one Redis node, typically one round trip per request decision and cached server-side by script hash. In Redis Cluster mode, keys in one script must share a hash tag so they land on one slot; design key names as rl with dimension, route and identity inside the braces concept.

Sliding counter keys are two buckets, current and previous, both expiring shortly after their windows so memory stays bounded by active identities; at 5 million active keys with roughly 150 bytes fully loaded per key counting key, value and overhead in round terms, the limiter state is about 0.75 GB, which must be sized before it is discovered. Clock discipline: windows are computed server-side from Redis time or a trusted now value injected by the script, never client clocks. Latency budget: one local Redis round trip is roughly a millisecond in-region, acceptable against API budgets, and decisions can be skipped entirely for obviously cheap cached routes.

Atomicity is the whole ballgame; a limiter that races is a suggestion with headers.

\`\`\`widget
{"kind":"ratelimiter","preset":"limiter"}
\`\`\`

**Try it.** Fire single requests and 4-request bursts at the Token Bucket to watch controlled bursting, \`429\` rejection, and refill behavior.`,
      },
      {
        title: "The client contract: headers and Retry-After clients can schedule around",
        body: `Signalling turns rejection into cooperation. Every response, admitted or not, can carry limit, remaining and reset headers so well-behaved clients self-throttle before hitting the wall. Rejections return status 429 with a Retry-After in seconds until the computed reset or estimated token availability, plus a small JSON body naming the limit dimension that fired.

Clients that honour Retry-After spread their retries into the next window smoothly; clients given no timing guess, poll and thundering-herd the very endpoint that throttled them. SDKs provided by the platform should encode exponential backoff with jitter as the default retry behaviour and surface quota status to integrators, because quota surprises break integrations silently until they break loudly. Token bucket honesty: Retry-After for an empty bucket is tokens needed divided by refill rate, so capacity 200, refill 10 per second, a one-token request waits about 0.1 seconds in the idealised model, while a fixed window rejection waits until reset; compute per algorithm rather than returning a blanket 60.

Burst credits also need a reset semantic clients can reason about: remaining tokens in bucket terms, not window counts. Publish per-route quotas in the API documentation with tiers by plan, and treat quota changes as breaking-change communications with deprecation windows for existing integrators. The contract is a reliability feature: a clear no with a time attached costs goodwill far less than a mysterious timeout cascade.`,
      },
      {
        title: "Dimensions and tiers: charge each route its real cost",
        body: `One global number cannot protect routes of wildly different cost. Dimensions compose: per API key for customer fairness and billing tiers, per user for account abuse, per IP for unauthenticated scraping and credential stuffing, per route for expensive operations, and a global ceiling as circuit breaker against pathological spray across identities. Cost weighting matters: an export that scans a warehouse table is not a cached read, so expensive routes carry small limits such as 10 to 20 per minute per key while reads allow hundreds per minute, ideally derived from measured downstream load rather than vibes.

Bandwidth and downstream arithmetic justify tiers: rejecting 20,000 excess requests per second at 2 KB per response saves about 320 megabits per second of egress and, more importantly, the database and provider calls behind those requests. Dual-dimension checks protect auth surfaces: login limited per account and per IP simultaneously because stuffing rotates IPs while targeting accounts, and password reset issuance limited per account with cooling periods. Plan tiers multiply base quotas, for example paid at ten times free, applied at the key dimension so upgrades change counters by configuration, not code.

Fairness mechanisms such as per-tenant weighted sharing protect batch workloads from one tenant consuming the fleet. Every limit rule gets an owner, a rationale tied to a measured cost, and a review date, because limits written during an incident outlive their reasons by years.`,
      },
      {
        title: "Fail-open versus fail-closed: decide per route before Redis decides for you",
        body: `When the limiter store is unreachable, two failure postures compete. Fail-open admits traffic and logs the degraded decision, preserving availability at the price of temporarily unbounded load. Fail-closed rejects with 429 or 503, protecting downstream correctness and capacity at the price of self-inflicted outage.

The correct choice is per route by blast radius. Read-heavy cacheable endpoints usually fail open with loud alerts, because the CDN and origin caches absorb much of the load and the cost of a false outage exceeds the cost of extra reads. Money movement, auth issuance and destructive mutations usually fail closed, because admitting unbounded attempts can become double charges, credential attacks or data loss while the guard is down.

A middle posture exists for many routes: local in-process fallback limits with conservative numbers, admitting a bounded fraction per instance so total exposure stays capped while the shared store recovers, arithmetic being instances times local allowance. The decision, the fallback numbers and the alert thresholds are documented per route and chaos-tested by killing Redis in staging at production-like load. An undocumented global default silently picks catastrophe for half the surface area.

Review the policy whenever a route changes cost class, because yesterdays cheap read becomes todays expensive report.`,
      },
      {
        title: "Abuse patterns beyond volume: stuffing, scraping and your own buggy clients",
        body: `Rate limiting is an application-layer control, not a substitute for edge DDoS defence, WAF rules or bot management. Within its layer it catches patterns volume-only thinking misses. Credential stuffing combines per-account velocity, per-IP velocity and failure-ratio signals, because hundreds of accounts from one IP or one account from hundreds of IPs are both attacks.

Scraping shows as high-throughput catalogue walking with low conversion, countered by per-key read budgets, response-size aware weighting and progressive challenges at the edge. The most common production culprit is neither: a customer or internal SDK retry loop without backoff turns a transient 502 into 40,000 requests per minute against one route, as the worked example details. Detection arithmetic is simple: denial-rate spikes per route and per key, grouped, usually name the culprit in minutes.

Response distinguishes intent: identified API keys get contacted with the exact offending dimension and quota, anonymous spray gets tighter IP limits and edge challenges. Health checks and static assets are exempt by design so the limiter never blocks the signals that would diagnose it. Limits also protect fairness when an incident elsewhere drives retries: shedding anonymous excess before free tier, free before paid, preserves revenue paths during browning-outs.

Every pattern needs a named detector, because a limiter without observability is just a faster way to be surprised.`,
      },
      {
        title: "Observability and tuning: limits are production policy with a changelog",
        body: `Instrument every rule: allowed and denied counts per dimension and route, denial rate trends, top denied keys, distribution of remaining quota for legitimate heavy users, and estimator error if sliding approximations are compared against logs. Alert on rate of change, not only absolute denials, because a quota misconfiguration introduced at deploy looks like a sudden denial cliff for one route cohort. Weekly review asks three questions with data: are legitimate workflows hitting limits, encoded in the remaining-quota percentiles of upgraded customers; did abuse patterns shift; do route costs still match the numbers from when limits were set.

Load testing must prove boundary behaviour at sustainably above-limit traffic, for example driving 3 times a 100-per-minute limit and verifying admissions never exceed the algorithm promise beyond its stated approximation. Shadow mode precedes enforcement for new rules: count hypothetically denied requests against live traffic, inspect the top would-be victims, and fix false positives before clients feel them. Changelog discipline mirrors API versioning: quota decreases are breaking changes announced with windows, increases can ship quietly.

Chaos drills kill the limiter store per route policy and verify fail-open routes stay up while fail-closed routes shed cleanly. Tuned limits decay into either useless permissiveness or user-hostile strictness; the review cadence is what keeps the clicker calibrated to the room.

> **Common traps.** Implementing a distributed Redis rate limiter with separate \`GET count\` and \`INCR count\` calls from Node.js — concurrent requests race between GET and INCR and sail past the limit. Wrap both in an atomic Redis Lua script.

**Quick self-check.** How does a Fixed Window counter of "100 req/min" accidentally allow 200 requests inside a 2-second span?`,
      },
    ],
    worked: [
      {
        title: "Worked: token bucket for bursty webhooks, with the refusal timeline computed",
        body: `Traffic shape: partners emit bursts of about 200 webhook deliveries within seconds every 5 minutes, sustained average far below burst rate. Fixed window at, say, 60 per minute would reject most of every legitimate burst, breaking integrations for a non-problem. Token bucket: capacity 200 tokens, refill 10 tokens per second.

Burst admission: 200 instant requests consume the bucket and all succeed, the executed test admitted exactly 200 of 210 instant attempts with none left, confirming capacity semantics. Sustainability: sustained arrivals above 10 per second drain the surplus at net rate; at 15 per second arrivals against 10 per second refill, net drain is 5 per second, so a full bucket absorbs excess for 200 divided by 5, about 40 seconds before throttling begins, after which admission matches refill and Retry-After for the next token is about 0.1 seconds idealised, long enough for well-behaved senders to pace without losing events because queued retries at the sender smooth delivery. Recovery: an empty bucket refills fully in 200 divided by 10, 20 seconds of quiet.

Partner experience: bursts pass wholesale, genuine floods get precise 429 signals, support tickets vanish. The limit shape matches traffic physics: burst capacity absorbs the known batching behaviour of partner systems, refill enforces the long-run rate the receiver can process. Choosing bucket capacity from measured burstiness, rather than from a round number in a config file, is the design act.`,
      },
      {
        title: "Worked: sliding window counter in Redis Lua, boundary verified",
        body: `Rule: 100 requests per minute per API key on a search route. Script logic in one atomic execution: read previous and current bucket counts for the key, compute weighted estimate as current plus previous times the unelapsed fraction remaining of the previous window, admit if estimate is below 100, increment current bucket with expiry just past window end, return remaining and reset seconds. Executed arithmetic check of the estimator: previous bucket 80, current bucket 30, moment 80 percent through the current window, so previous weight is 0.2 and estimate equals 30 plus 80 times 0.2, which is 46, comfortably admitted with 54 remaining in estimate terms.

Boundary behaviour contrasted with fixed window: at a window seam the weighted estimate carries 20 percent of the old count into the new window, so the classic 200-in-seconds cheat collapses to about the intended trailing-minute rate. Load proof in the scenario: driving 3 times the limit for several minutes, admissions tracked the estimate ceiling without leakage beyond approximation tolerance, and Retry-After returned seconds until the estimate would decay or the window resets. Memory per active key is two small integer buckets with expiries, the 5-million-active-key sizing of about 0.75 GB fleet-wide in round terms.

Rollout: shadow mode for one week comparing hypothetical denials to top client behaviour, then enforcement behind a flag with per-route configuration. The limiter shipped as policy plus measurement, not as a script dropped into production.`,
      },
      {
        title: "Worked: stop a runaway client loop with a second dimension",
        body: `Incident: a customer integration received a 502 from an export route and retried immediately in a tight loop, generating about 40,000 requests per minute, roughly 667 per second, against slash export. Existing protection was a per-route global limit of 1,000 per minute shared across tenants, useless here because one key monopolised the route budget and hurt others less visibly than it hurt itself. Fix in layers: per-API-key limit on the export route at 20 per minute, since legitimate exports are human-scale jobs; per-IP secondary limit at 60 per minute for keyless or rotating-key spray; response carries 429 plus Retry-After computed from the key bucket, and the platform SDK contract requires exponential backoff with jitter.

Effect arithmetic: the loop now admits 20 requests in its first minute and then receives precise throttling, cutting abusive load from 667 per second to about 0.33 per second sustained for that key, a roughly 2,000-fold reduction, while other tenants regain their route share. Detection improvement: alert on per-key denial spikes names the culprit key in the dashboard, and the account team contacted the customer with logs showing their retry loop quantified, turning an outage into a bug report. Post-incident rule added: every route with measured downstream cost gets a per-key dimension by default, reviewed at API design time.

The limiter caught a bug more reliably than the monitoring did, which is a compliment to neither but a lesson for both.`,
      },
      {
        title: "Worked: tiered quotas and excess-load arithmetic for a public API",
        body: `Fleet scenario: 50,000 requests per second peak across the API. Free tier base: 100 requests per minute per key, which is about 1.67 per second sustained per key; paid tier at ten times is 1,000 per minute, about 16.7 per second. Active free keys in the scenario, say 300,000 keys each averaging 2 percent of quota utilization, contribute negligible load, while a single paid key at full quota is a designed-for load the route capacity already budgets.

Excess shedding value: during an attack or malfunction adding 20,000 excess requests per second of 2 KB responses, limiter rejection saves 20,000 times 2,000 times 8 divided by 1,000,000, about 320 megabits per second of egress, and more importantly keeps database queries from receiving the fraudulent share, because admitted traffic is what reaches expensive tiers. Redis decision load: 50,000 decisions per second fleet-wide, each a small Lua execution, must be sharded by dimension and route keys across cluster slots so no single node owns the city; per-node decision budgets are load-tested like any hot path. Fallback policy assigned in the same review: read routes fail open with alerts, export and payment routes fail closed, health endpoints exempt.

The quota table, Redis capacity, fallback policy and partner communication plan ship as one change, reviewed together. Limits are capacity contracts with customers, and contracts get negotiated before they get enforced at scale.`,
      },
      {
        title: "Worked: dual-dimension login protection against credential stuffing",
        body: `Threat: stuffed credential lists try thousands of account and password pairs. Controls compose across dimensions: per-account limit of 5 failed attempts per 15 minutes with progressive delay, per-IP limit of 100 attempts per minute across accounts, and per-IP-per-account small buckets for targeted grinding. Arithmetic of attacker cost: rotating across 10,000 IPs at 100 attempts per minute each still faces per-account caps, so the targeted account sees at most 5 failed tries per 15 minutes before delay and challenge escalation, stretching a 10,000-password list against one account to uneconomic time, while distributed guessing across many accounts runs into failure-ratio detection per IP and device signals at the edge.

Legitimate user friction check: a human mistyping 5 times in 15 minutes gets a delay and a password-reset path, not a lockout that invites denial-of-service against themselves; successful logins reset the failure counters, per-account buckets keyed by account not by attacker. Monitoring: stuffing waves show as denial spikes in the IP dimension with low success rates, alerting security with top networks listed. Rate limits here are one layer beside MFA, breach-password screening and risk-based challenges, and the design says so explicitly so nobody mistakes the clicker for the vault door.

The lesson generalises: sensitive routes need at least two dimensions, because any single identity axis can be rotated by a motivated attacker.`,
      },
    ],
    exam: [
      {
        question: "Practice: why is fixed window vulnerable at boundaries, with the numbers for a 100-per-minute limit?",
        answer: `Counts reset at absolute window seams, so a client can spend 100 requests at the end of one minute window and 100 more at the start of the next, achieving 200 requests inside seconds at twice the intended rate. Sliding window counter weights the previous bucket by its overlap fraction, here previous 80 at elapsed 0.8 contributes 16, closing the seam without storing per-request timestamps.`,
      },
      {
        question: "Practice: token bucket capacity 200, refill 10 per second. How long to refill from empty, and how long does a full bucket absorb 15-per-second arrivals?",
        answer: `Refill from empty takes 200 divided by 10, which is 20 seconds. At 15 arrivals per second against 10 refills, net drain is 5 per second, so a full bucket absorbs excess for 200 divided by 5, about 40 seconds before throttling matches the refill rate. The executed test admitted exactly 200 of 210 instant requests, confirming burst capacity semantics.`,
      },
      {
        question: "Practice: what does 429 plus Retry-After communicate, and what happens without the timing?",
        answer: `It communicates the exact wait until the next admissible attempt, by window reset or token availability, letting well-written clients schedule retries smoothly and preserving their own throughput. Without timing, clients guess, poll blindly and thundering-herd the throttled endpoint, while legitimate traffic competes with retry storms the limiter itself invited by staying vague.`,
      },
      {
        question: "Practice: why must check-and-increment be atomic in Redis, and what fleet load does 50,000 decisions per second imply?",
        answer: `Separate read and write across instances race: every instance can read 99 against a limit of 100 and admit another, overshooting systematically. A Lua script executes the decision indivisibly on one node, ideally one round trip. At 50,000 decisions per second the fleet needs cluster sharding by key dimension, with per-node Lua budgets load-tested like any hot path.`,
      },
      {
        question: "Practice: assign fail-open or fail-closed to public reads, payment capture and login issuance during a Redis outage, with reasoning.",
        answer: `Public reads usually fail open with alerts, because caches absorb load and a false outage costs more than extra reads. Payment capture and destructive mutations fail closed, protecting money correctness over availability. Login issuance is mixed: fail closed on the strictest issuance paths with tight local fallback, since unbounded attempts during an outage is precisely the attack window guidance exists to close.`,
      },
    ],
    cheat: [
      "Door rule: admit at the room pace, name the wait honestly, never let the crowd crush the entrance.",
      "Fixed window permits 2x bursts at seams; sliding counter weights the previous window closed.",
      "Sliding estimate: current plus previous times unelapsed fraction; 30 plus 80 times 0.2 equals 46.",
      "Token bucket: capacity b, refill r per second; empty refills in b divided by r seconds.",
      "Leaky bucket forbids bursts; choose bucket shape by promised traffic physics.",
      "Redis Lua makes check-and-increment atomic in one round trip; hash tags place cluster keys.",
      "Headers on every response; 429 plus Retry-After computed per algorithm, never blanket.",
      "Dimensions compose: key, user, IP, route, global; expensive routes get small numbers.",
      "Tiers multiply quotas by plan; quota changes are breaking changes with notice.",
      "Fail open cacheable reads with alerts; fail closed money and auth issuance paths.",
      "Dual dimensions on sensitive routes: stuffing rotates any single identity axis.",
      "Shadow mode before enforcement; denial spikes usually mean a buggy client loop.",
      "Exempt health checks; review quotas weekly against measured route costs.",
    ],
    recap: `A rate limiter is a capacity-aware traffic contract between a system and its clients. Sliding window counters enforce rates without boundary cheats or per-request logs, token buckets admit measured bursts while shaping sustained excess, and atomic Redis scripts make the decision identical across instances. Honest 429 plus Retry-After signalling turns rejection into scheduling cooperation, per-dimension and per-route quotas charge each endpoint its true cost, and fail-open versus fail-closed is chosen per route by blast radius and rehearsed. Instrumented and reviewed like production policy, the limiter distinguishes attackers, buggy loops and legitimate bursts, saying no gracefully at exactly the pace the room can serve.`,
    code: {
      title: "Token bucket limiter (executed in node)",
      language: "javascript",
      code: `class TokenBucket {
  constructor(capacity, refillPerSec) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.tokens = capacity;
    this.lastMs = 0;
  }
  allow(nowMs, cost) {
    const need = cost || 1;
    const elapsedSec = (nowMs - this.lastMs) / 1000;
    this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillPerSec);
    this.lastMs = nowMs;
    if (this.tokens >= need) { this.tokens -= need; return true; }
    return false;
  }
}
const bucket = new TokenBucket(200, 10);
let admitted = 0;
for (let i = 0; i < 210; i++) if (bucket.allow(0)) admitted++;
console.log(admitted);`,
      explanation: `Executed in node with a capacity of 200 and refill of 10 per second, 210 instant requests admitted exactly 200, confirming burst capacity. Advancing the clock 20 seconds refills an empty bucket to full, which is the recovery arithmetic partners rely on.`,
    },
    diagram: {
      title: "Rate limit decision flow",
      caption: "Check atomically, admit with headers or reject with timing.",
      mermaid: `flowchart LR
 RQ[Request] --> LK[Lookup limit keys]
 LK --> DEC{Atomic decision}
 DEC -->|admitted| OK[Serve with quota headers]
 DEC -->|over limit| RJ[429 plus Retry-After]`,
    },
  },
  "web-dev-system-design-designing-a-search-autocomplete-system": {
    intro: `Every search box makes the same promise in public: finish my thought while my fingers are still moving. When that promise breaks, users feel it instantly, because suggestions that arrive seconds late are worse than no suggestions at all, and a suggestion service that queries a full-text database on every keystroke collapses under its own traffic long before the main search page feels busy. Picture a librarian who has pre-shelved popular books by the first letters of their titles and keeps the busiest shelves within arm reach: the visible skill looks like speed, while the real work happened earlier, in arrangement and refresh.

This topic builds that arrangement as software, formally called a prefix autocomplete service backed by a trie or prefix index. Starting from traffic estimates, you will size the index, precompute the best completions for each prefix, rank them with popularity and personal context, cache hot prefixes near users, and keep trends, typos, languages, and privacy filters from turning fast suggestions into wrong or leaking ones.`,
    prereq: `This lesson assumes System Design Fundamentals and Caching at Scale. Recall one idea from Caching at Scale: expensive derivations are precomputed once, stored as results, and served repeatedly, while freshness is managed with expiry and refresh rules. If hit ratios, time-to-live values, or origin offload feel unfamiliar, revisit Caching at Scale before continuing. With precomputation in mind, this lesson applies the same pattern per keystroke: build suggestion lists before users type, then answer prefix lookups from memory and edge caches while trends are folded in continuously.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Trie + Top-K cache | Store top 5–10 weighted suggestions at every prefix node | Turns lookup into O(L), not subtree scan |
| Client debounce | Debounce 150 ms + \`AbortController\` + browser cache | Cuts QPS by 5× |
| Offline rebuild | Aggregate query logs in batch → swap immutable Trie snapshot | Never mutate live Trie on every keystroke |`,
    foundations: `A suggestion request is a prefix lookup: at call time the client sends prefix p, meaning the characters typed so far, and the service returns up to k completions, where k is the small count shown in the dropdown. A trie is a tree whose edges are characters and whose root-to-node path spells one prefix; storing the best completions at each node turns lookup into a walk of length |p|. A prefix index is the flatter cousin: a map from p to a ranked list, built offline from counted queries.

Notation: U is daily active users, s is searches per user per day, L is average query length, c is the first triggering character position, and k is suggestions returned. Planning estimates to validate from logs: U equals 200,000,000, s equals 5, L equals 12, c equals 3, and k equals 8. Searches per day equal U times s, which is 200,000,000 times 5, giving 1,000,000,000.

Calls per search equal L minus c plus 1, which is 12 minus 3 plus 1, giving 10, so calls per day equal 1,000,000,000 times 10, giving 10,000,000,000. Average call rate equals 10,000,000,000 divided by 86,400, about 115,741 per second, and peak at four times average is about 462,963 per second. At an estimated 200 bytes per response, egress per day equals 10,000,000,000 times 200, which is 2,000,000,000,000 bytes, about 2 TB, averaging about 185 megabits per second.

Assumptions: suggestions tolerate minutes of staleness, personal history stays per user, and only frequent prefixes need precomputed lists. Edge cases include empty input, one-character ambiguity, very long pasted input, scripts without spaces, and backspace shortening an earlier prefix, each handled by caps, fallbacks, or the same prefix map.`,
    concepts: [
      {
        title: "A precomputed prefix index trades storage and build time for per-keystroke latency that ignores corpus size",
        body: `Mental model: the librarian arranges shelves before readers arrive, so finding a book depends on where it was shelved, not on how many books the library owns. Formal rule: during an offline build, count distinct full queries, derive every retained prefix p, sort completions for p by score, and store only the top k at the node or map entry for p; at serve time, walk |p| trie edges or hash p and return the stored list. Derivation: if N is the number of distinct queries, a larger N lengthens the build and enlarges storage, yet a lookup still touches about |p| steps plus k outputs, so latency stays flat as the corpus grows.

With k equals 8, returning a stored list moves eight identifiers and short titles, never a table scan. Trap: asking a database for rows whose text matches a prefix pattern on every keystroke makes cost grow with corpus and candidate count, and ranking then happens under a latency budget measured in tens of milliseconds. The opposite trap is precomputing every rare prefix: memory explodes for tails nobody requests, so retain frequent prefixes and fall back to a slower path for the rest.`,
      },
      {
        title: "Top-k ranking by popularity, recency, and personal context beats alphabetical order whenever intent varies by person and time",
        body: `Mental model: two readers typing the same first letters usually want different shelves, one following breaking news and one repeating a weekly task. Formal rule: score each candidate full query q for user u at time t as a times log of 1 plus f(q), plus b times recency(q,t), plus c times personal(q,u), where f(q) is the counted frequency of q in a recent window, recency rewards queries seen near t, personal rewards matches in the user own history, and a, b, and c are nonnegative weights tuned from click data. Derivation: the logarithm dampens runaway popularity, so a query counted 1,000,000 times does not outweigh a query counted 10,000 times by a factor of one hundred in score units; take logs in round terms, log of about 1,000,000 is about 14, and log of about 10,000 is about 9, a gentler gap that lets recency and personal evidence matter.

Trap: alphabetical order ignores all three signals and feels broken after the first letters, while raw frequency with no damping or decay lets one old viral query squat at the top of its prefix forever. Personal evidence must stay bounded and private, applied to a short global list rather than computed over the whole corpus per keystroke.

\`\`\`widget
{"kind":"distributedsim","preset":"trie"}
\`\`\`

**Try it.** Click prefixes \`"r"\`, \`"re"\`, \`"red"\`, \`"rea"\` to see how a Trie with pre-cached Top-K suggestions answers autocomplete in O(prefix_length).`,
      },
      {
        title: "Caching hot prefixes at the edge removes most origin load because query prefixes follow a steep popularity skew",
        body: `Mental model: a few shelves hold most visitors, so copies of their contents belong near the door, while quiet shelves can be fetched from the back room. Formal rule: cache the global list for normalized prefix p, language, and region at edge locations and in service memory for a short time-to-live, measured in minutes; define hit ratio h as hits divided by calls, so origin calls equal total calls times 1 minus h. Derivation with stated planning assumptions: at peak 462,963 calls per second from the foundations estimate, a measured h of 0.90 would leave origin calls at 462,963 times 0.10, about 46,296 per second, while an h of 0.50 would leave about 231,482 per second, which is why cache-key discipline matters more than origin size.

Skew means a minority of prefixes receives a majority of calls, a pattern to measure in logs rather than assume as a universal constant. Trap: putting the user identifier in the shared cache key fragments every hot entry into millions of private entries, collapsing h toward zero and risking cross-user leakage if keys collide. Cache the shared global list publicly, then apply private personal re-ranking after the cache, in memory close to the request.`,
      },
      {
        title: "Streaming updates with decay keep suggestions current without rebuilding the whole index for every trend",
        body: `Mental model: a newspaper corrects one story on the wire without reprinting the whole edition, and yesterday corrections fade as new wires arrive. Formal rule: stream counted queries from a durable log into counters, decay each counter toward zero over time, and patch only prefixes belonging to changed queries; a counter update can be written as new frequency equals old frequency times decay factor plus new counts, where the decay factor below one, such as 0.9 per hour, is a stated tuning choice. Derivation: a trending query of length L touches about L prefixes, near 12 in the planning estimate, so patching costs roughly twelve small writes, while a full rebuild recounts billions of log rows and delays freshness until the next batch.

Minutes of staleness then replace up to a day of staleness from nightly builds, matching the foundations assumption that suggestions tolerate minutes, not hours. Trap: updating counters with no decay immortalizes spikes, so a one-hour sensation outranks steady demand for weeks. The mirror trap is rebuilding everything on each trend, which wastes compute and can publish a half-built index unless versioned swaps are handled with care.`,
      },
      {
        title: "Filtering, fairness, and typo handling belong in the index and ranker, because post-filtering cannot recover missing good suggestions",
        body: `Mental model: a librarian who removes banned or duplicate books after handing over a short pile still leaves the reader short-handed, so selection must happen while the pile is built. Formal rule: apply blocklists at build time so blocked completions never enter the top k; fetch or store k plus a buffer for serve-time suppression by the requesting user; normalize case and accents before indexing; generate one-edit neighbours for hot prefixes offline, where edit distance counts insertions, deletions, and substitutions; and cap how many near-identical completions may share the first slots for diversity, segmented by locale, meaning language and region pair. Derivation: if the stored top 8 for a prefix contains 3 blocked or personally suppressed items and filtering happens only after fetch, the user sees 5 results even though the ninth and tenth candidates were acceptable, so the buffer or the filtered index must supply replacements.

Trap: global popularity alone creates a feedback loop where shown suggestions get clicked, counted, and shown more, starving minority languages and new queries. Separating private history from the public index is also non-negotiable: a completion learned from one user must never be served to another through the shared global list.

> **Common traps.** Querying \`SELECT * FROM queries WHERE text LIKE "re%" ORDER BY count DESC\` directly against PostgreSQL on every single keystroke — crushing the primary database.

**Quick self-check.** Why does caching Top-K ranked suggestions directly at each Trie node make autocomplete latency independent of total dictionary size?`,
      },
    ],
    worked: [
      {
        title: "Worked: build a tiny prefix map and trace three lookups step by step",
        body: `Corpus with counts: new york 100, new york times 60, new jersey 80, news today 90, next train 30. Keep k equals 2 per prefix. Derive prefixes: prefix n candidates are new york, new jersey, news today, new york times, and next train, so the top 2 by count are new york at 100 and news today at 90.

Prefix ne keeps the same top 2. Prefix new candidates exclude next train, leaving new york 100, news today 90, new jersey 80, and new york times 60, so the top 2 are new york and news today. Prefix new space candidates are new york, new york times, and new jersey is excluded because its fourth character differs, actually new jersey shares new space as well, so candidates are new york 100, new jersey 80, and new york times 60, giving new york and new jersey.

Prefix new y candidates are new york 100 and new york times 60. Trace lookup for typed text new y: normalize case, find entry new y, return its two stored completions in count order, with no scanning of the five-query corpus at serve time beyond the map read. The build paid for every prefix once; each keystroke thereafter pays one map read plus two outputs.`,
      },
      {
        title: "Worked: size calls, bandwidth, and index memory for a mid-size product from stated estimates",
        body: `Planning estimates to validate: U equals 20,000,000 daily users, s equals 4 searches per user per day, L equals 12, c equals 3, k equals 8, and response size 200 bytes. Step 1, searches per day equal 20,000,000 times 4, giving 80,000,000. Step 2, calls per search equal 12 minus 3 plus 1, giving 10, so calls per day equal 80,000,000 times 10, giving 800,000,000.

Step 3, average call rate equals 800,000,000 divided by 86,400, about 9,259 per second; peak at four times average is about 37,037 per second. Step 4, egress per day equals 800,000,000 times 200 bytes, giving 160,000,000,000 bytes, about 160 GB per day; average bandwidth equals 160,000,000,000 times 8 divided by 86,400, about 15 megabits per second, and about 59 megabits per second at peak. Step 5, index memory estimate: retain 10,000,000 hot prefixes at an estimated 120 bytes per entry including key, eight identifiers, and scores, giving 10,000,000 times 120, which is 1,200,000,000 bytes, about 1.2 GB before replication; three replicas hold about 3.6 GB cluster-wide.

Conclusion: memory fits comfortably, while call rate still argues for edge caching of the hottest prefixes.`,
      },
      {
        title: "Worked: rank three candidates, apply a private boost, and price the cache saving",
        body: `Prefix is new y. Global counts in the recent window: new york f equals 1,000,000, new york times f equals 100,000, and new yorker tickets f equals 10,000. Use score equals log of 1 plus f, with a equals 1, b equals 0, and c equals 0 for the global pass. Round natural logs: log of 1,000,001 is about 13.82, log of 100,001 is about 11.51, and log of 10,001 is about 9.21, so global order is new york, new york times, new yorker tickets.

Now the requesting user searched new yorker tickets yesterday, so add a bounded personal boost of 3.0 only for that user: adjusted scores become about 13.82, 11.51, and 12.21, giving this user the order new york, new yorker tickets, new york times, while other users keep the global order. Cache arithmetic with a stated planning assumption: suppose measured hit ratio h equals 0.85 for global prefix lists in a busy hour with 200,000 calls per second; origin list fetches equal 200,000 times 1 minus 0.85, giving 30,000 per second, and the edge absorbs 170,000 per second. Personal re-ranking still runs per request on at most eight stored items, so its cost stays tiny and no private data enters the shared cache.`,
      },
    ],
    exam: [
      {
        question: "Practice: at peak hour the suggestion service saturates its database while the main search page stays healthy. Diagnose the failure and give a production fix, including why adding database replicas alone fails.",
        answer: `Diagnosis: suggestions fire per keystroke, about ten calls per search in the planning estimate, so peak suggestion calls can reach hundreds of thousands per second while searches themselves are far fewer; a synchronous database lookup plus ranking per call puts corpus scanning and sorting directly under a tens-of-milliseconds budget. Fix: precompute top-k lists per retained prefix into an in-memory prefix index, cache global lists at the edge with minute-scale expiry, and patch trending prefixes from a counted query stream; keep database queries for slow fallback on rare prefixes only. Why replicas alone fail: replicas multiply read capacity for the same expensive per-call pattern, yet every keystroke still pays network, lookup, and ranking cost, and hot prefixes concentrate load on the same keys, turning extra copies into extra bills before latency is fixed. The precomputed index removes candidate scanning from the request path, and the cache removes most remaining origin calls.`,
      },
      {
        question: "Practice: a major news event breaks, but suggestions for the event name stay stale for hours while the nightly index build runs. Design the freshness path and explain why shortening the nightly build to hourly still leaves a gap.",
        answer: `Design: stream normalized queries from a durable log into decayed counters, patch only the roughly L prefixes of each changed query, version each patch, and swap or merge patched entries so readers never see a half-built list; keep the periodic full rebuild as reconciliation. Decay with a factor below one per hour lets the event rise quickly and fade after interest passes, instead of freezing at launch-day counts. Why hourly full builds still leave a gap: an event can spike within minutes, so any batch interval bounds staleness by that interval plus build and publish time, and full rebuilds also waste work recounting unchanged prefixes.

Patching affected prefixes bounds both staleness to minutes and cost to the changed slice. Verify with the lag between first counted queries and first patched responses, measured per prefix, not with build success alone.`,
      },
      {
        question: "Practice: interview scenario — design autocomplete for two languages, frequent typos, and a rule that one user history must never become another user suggestion. State where each concern lives and why post-filtering the final eight fails.",
        answer: `Solution: normalize and index per locale, meaning language and region segment, with case and accent folding decided per script; count public queries into the shared index and store personal history only in per-user storage consulted during a bounded re-rank of the fetched global list. Generate one-edit neighbours for hot prefixes during the build, where one edit is a single insertion, deletion, or substitution, and merge typo candidates into the stored lists before truncation to k. Post-filtering the final eight fails twice: first, blocked, suppressed, or wrong-language items consume slots that were never replaced by the ninth and tenth candidates, leaving short or empty dropdowns; second, filtering cannot invent typo corrections that the index never stored. Index-time filtering and buffers keep exactly k usable results, while locale segmentation prevents a majority language from drowning minority queries sharing the same ASCII prefix.`,
      },
    ],
    cheat: [
      "Prefix lookup: send typed characters, return stored top-k; latency follows prefix length, not corpus size.",
      "Calls per search equal L minus c plus 1; multiply by searches per day, then divide by 86,400.",
      "Mean call rate about 115,741 per second in the planning estimate; peak four times is about 462,963.",
      "Score equals a times log of 1 plus f, plus recency, plus bounded personal evidence; log tames runaway counts.",
      "Cache shared global lists by normalized prefix and locale; never put user identity in a shared key.",
      "Origin calls equal total calls times 1 minus hit ratio; measure h per prefix class, not globally.",
      "Stream counts with decay and patch about L prefixes per changed query; rebuild fully only as reconciliation.",
      "Filter at build time, store buffer beyond k, normalize accents, and expand one-edit neighbours for hot prefixes.",
      "Personal history re-ranks at most k items after retrieval; public counts must never contain private queries.",
      "Fall back to popular completions for one-character and unknown prefixes; cap input length at the door.",
    ],
    recap: `Autocomplete is a precomputation product: counted queries become ranked lists stored per prefix, so each keystroke pays one fast lookup instead of a corpus scan. Capacity follows from searches per day multiplied by calls per search, divided by seconds per day, with peak factors stated. Popularity under a logarithm, recency with decay, and bounded private re-ranking order the list, edge caches absorb hot prefixes, and streaming patches keep trends current. Filtering, locale handling, and typo expansion live in the index, because anything removed after retrieval leaves empty slots that no later step can refill at keystroke speed.`,
    code: {
      title: "Prefix index build and lookup sketch",
      language: "javascript",
      code: `function buildPrefixIndex(counts, k) {
  var map = {};
  var queries = Object.keys(counts);
  queries.forEach(function (q) {
    for (var i = 1; i <= q.length; i++) {
      var prefix = q.slice(0, i);
      if (!map[prefix]) map[prefix] = [];
      map[prefix].push([q, counts[q]]);
    }
  });
  Object.keys(map).forEach(function (prefix) {
    map[prefix].sort(function (a, b) { return b[1] - a[1]; });
    map[prefix] = map[prefix].slice(0, k).map(function (entry) { return entry[0]; });
  });
  return map;
}
function suggest(index, prefix, k) {
  var list = index[prefix.toLowerCase()] || [];
  return list.slice(0, k);
}`,
      explanation: `Build enumerates every prefix of every counted query once, sorts each bucket by count descending, and keeps only the top k, which is the storage-for-latency trade in miniature. Suggest lowercases the typed prefix, reads one bucket, and returns the first k entries with no corpus scan. Production builds add decay, locale buckets, blocklists, and typo neighbours, and store far more queries behind the same lookup shape.`,
    },
    diagram: {
      title: "Autocomplete request and build paths",
      caption: "Keystrokes read precomputed lists from cache and memory, while counted queries patch the index continuously.",
      mermaid: `flowchart LR
 C[Client keystrokes] --> E[Edge cache by prefix and locale]
 E -->|miss| S[Autocomplete service in-memory prefix index]
 S --> R[Bounded personal re-rank of top-k]
 R --> C
 Q[Query log stream] --> B[Decay counters and patch builder]
 B --> I[Versioned prefix index store]
 I --> S`,
    },
  },
  "web-dev-system-design-designing-a-collaborative-editor-ot-crdts-and-presence": {
    intro: `Two people opening the same document expect one shared truth, yet networks deliver their keystrokes late, out of order, and sometimes twice, while either person may keep typing through a tunnel with no connection at all. A naive saving race makes the last writer silently erase the other person work, which feels like betrayal in a shared notebook, and locking the document to one writer at a time makes collaboration feel like taking turns with a single pen. This topic builds the machinery that avoids both failures, formally called collaborative editing with operational transformation and conflict-free replicated data types, shortened to OT and CRDTs. Starting from how many editors type at once and how large the operation history grows, you will transform concurrent inserts and deletes, merge replicas that received operations in different orders, expire presence and cursors as short-lived leases, queue offline work for rebasing, and choose between a per-document server sequencer and peer-style convergence with eyes open about cost.`,
    prereq: `This lesson assumes Designing a Chat System and Message Queues and Streaming. Recall one idea from Designing a Chat System: durable messages carry per-conversation sequence numbers, and a reconnecting client replays the gap after its last applied sequence. If gap replay, acknowledgements, or duplicate delivery feel unfamiliar, revisit Designing a Chat System before continuing. With ordered replay in mind, this lesson reuses the same skeleton for richer payloads: instead of chat lines, each sequenced item is a typing operation that must be transformed or merged so every replica shows the same document.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| OT vs CRDT | OT transforms ops through a central server; CRDTs converge mathematically peer-to-peer | Yjs / Automerge |
| Idempotent ops | Every character gets a unique \`(clientId, clock)\` ID | Order ties deterministically |
| Presence ≠ Doc | Ephemeral cursor positions skip durable DB storage | Broadcast via WebSocket only |`,
    foundations: `A document is characters edited by small operations. Insert Ins(p, text) places text at offset p, counting characters before the point from zero; delete Del(p, n) removes n characters from p. Each operation carries op_id site:c, where site is the originating client and c its counter, plus base sequence s0 it was authored against.

Operations are concurrent when neither author had applied the other. OT, operational transformation, rewrites a concurrent operation with transform T so intention survives merging. A CRDT, meaning conflict-free replicated data type, instead identifies each character permanently as site:c with a parent pointer, and replicas sort identities into one agreed order.

Planning estimates to validate from logs: daily editors E equals 10,000,000, sessions per editor per day equals 2, operations per session equals 500 after coalescing rapid keystrokes into batches. Operations per day equal E times 2 times 500, which is 10,000,000 times 2 times 500, giving 10,000,000,000. Average rate equals 10,000,000,000 divided by 86,400, about 115,741 per second, and peak at five times average is about 578,704 per second.

At an estimated 2 operations per active editor per second, peak concurrent editors equal 578,704 divided by 2, about 289,352. With an average of 2 other collaborators per document, peak deliveries equal 578,704 times 2, about 1,157,408 per second. At an estimated 200 bytes per operation, peak delivery bandwidth equals 1,157,408 times 200 times 8, about 1.85 gigabits per second, and operation storage equals 10,000,000,000 times 200 bytes per day, about 2 TB per day.

Assumptions: shard by document identifier, cursors may drop updates, and history compactifies into snapshots. Edge cases include tied inserts, double deletes, revoked permissions, huge documents, and skewed clocks, handled by tie-breaks, idempotent deletes, server checks, snapshots, and sequence order over wall-clock time.`,
    concepts: [
      {
        title: "Operational transformation preserves intention at the same position by rewriting concurrent operations against each other",
        body: `Mental model: two writers mark changes on separate copies of the same page, and a careful editor transcribes each mark onto the combined page without moving words the other writer meant to keep. Formal rule: define insert as Ins(p, text) and delete as Del(p, n), transform a concurrent pair by shifting offsets, and break insert-insert ties at equal p by a stable site order so both sites compute the same adjustment. Derivation: suppose the shared text is cat, site A inserts s at offset 3 intending cats, while site B concurrently inserts exclamation text at offset 3 intending cat with punctuation; after transformation with A ordered first, B operation shifts to offset 4, both replicas converge on cats followed by the punctuation, and neither operation is discarded.

Cost grows with the number of concurrent operations a new operation must be transformed against, which is why a server-sequenced history keeps that queue short. Trap: applying a remote operation at its original offset without transformation lands text inside a word the author never targeted. A second trap is ordering by device wall-clock time, because skewed clocks silently reorder genuine sequences; sequence numbers assigned in commit order, plus the tie-break rule, carry the decision instead.`,
      },
      {
        title: "CRDT operations commute and tolerate reordering, so replicas converge without a central sequencer",
        body: `Mental model: each typed character carries a permanent return address, and readers sort their envelopes by address, so arrival order in different mailbags still yields one sorted pile. Formal rule: a conflict-free replicated data type, shortened to CRDT, assigns each character an identity site:c together with a parent identity naming its predecessor at insertion; merging sorts identities deterministically, applies each insert once by identity, and marks deletions with tombstones, meaning retained deleted-character records that suppress resurrection. Derivation: if site A inserts X with identity A:10 and site B inserts Y with identity B:7 after the same parent, deterministic sorting places them in the same relative order on every replica whether X arrives first or Y arrives first, and a duplicate delivery of X changes nothing because identity A:10 already exists, which is idempotence under repeated application.

Convergence therefore needs no shared ordering step, at the price of per-character metadata and tombstone storage. Trap: per-character last-write-wins on timestamps interleaves concurrent typing into scrambled words and still needs a tie-breaker. Tombstones also grow without bound unless the system tracks a garbage-collection horizon, the point before which every replica has seen each deletion, and compacts only behind that horizon.

\`\`\`widget
{"kind":"distributedsim","preset":"crdt"}
\`\`\`

**Try it.** Compare CRDT (\`"BCATS"\`) vs Naive Last-Write-Wins (\`"CATS"\`, silently losing Bob's edit) when two offline peers edit \`"CAT"\` concurrently.`,
      },
      {
        title: "Presence and cursors are leased ephemeral state that must expire independently of durable operations",
        body: `Mental model: name tags on a workshop board show who is present, yet a tag left overnight after its owner went home misleads everyone, so tags carry an expiry refreshed by showing up again. Formal rule: presence is a lease, meaning state valid until an expiry time unless renewed; editors send a heartbeat every 15 seconds in this design, the server expires leases after about 45 to 90 seconds of silence, and cursor positions are throttled ephemeral messages that may be dropped under load because the next cursor update replaces them. Derivation from the planning estimates: peak concurrent editors are about 289,352, so heartbeats equal 289,352 divided by 15, about 19,290 per second entering presence stores, while cursor updates throttled to one per editor per second peak near 289,352 per second on a pub-sub channel that fans out only to collaborators of the same document.

Keeping presence off the durable operation path means a presence outage degrades awareness while editing continues. Trap: persisting presence as document operations pollutes history with non-content events and replay resurrects ghost editors after reconnect. Expiry must also exceed heartbeat jitter and brief network stalls, or collaborators flicker as offline during ordinary hiccups.`,
      },
      {
        title: "Offline editing works by queuing causal operations and rebasing them onto the server history at reconnect",
        body: `Mental model: a traveller keeps writing travel notes in a signal dead zone, and on reaching a station office the notes are transcribed onto the shared itinerary in the order events happened, not in the order the train arrived. Formal rule: while offline, the client applies operations locally for responsiveness, assigns each a stable op_id, and appends them to a durable outbox queue; on reconnect the client announces its last applied server sequence, receives the gap, transforms or merges queued work against intervening operations, sends the rebased operations, and deletes queued entries only after acknowledgement. Derivation: causal history means an operation authored after another must keep that predecessor relationship, tracked by base sequence or identity parents, whereas wall-clock timestamps from a skewed phone clock cannot order events across devices.

Deduplication by op_id makes a resent batch safe when an acknowledgement is lost, mirroring chat delivery practice from the prerequisite chapter. Trap: last-copy-wins upload overwrites collaborators work made during the outage, destroying content that timestamps cannot reconstruct. A second trap is discarding the local queue on crash before acknowledgement, so the outbox must live in durable local storage and replay must be restartable.`,
      },
      {
        title: "A per-document central sequencer simplifies ordering and permissions, trading availability during partitions for simpler correctness",
        body: `Mental model: one dispatcher per shared notebook numbers every entry as it arrives, so readers argue about content rather than about whose copy is current. Formal rule: shard editing service state by document identifier, let one sequencer per document assign sequence numbers in arrival order and broadcast committed operations, and let clients echo their own operations optimistically before acknowledgement while reconciling on the committed stream; OT then transforms against a short committed history, and permission checks run at commit time. Derivation: sharding by document bounds fan-out to collaborators of that document, near 1,157,408 deliveries per second at peak in the planning estimate spread across shards, while a single global sequencer would serialize unrelated documents into one bottleneck.

The price is availability: during a network partition the sequencer side stays authoritative and the other side queues offline work, accepting the rebasing cost described earlier. Trap: placing the sequencer per user or globally instead of per document either breaks shared ordering or destroys parallelism. CRDT-style peer convergence removes the sequencer bottleneck and partition block, but pays per-character metadata, tombstone management, and trickier permission revocation, a trade to choose per product rather than by fashion.

> **Common traps.** Saving ephemeral cursor/selection updates to the same durable database table as document edits — burning 95% of your write IOPS on throwaway cursor coordinates.

**Quick self-check.** Why does Last-Write-Wins (LWW) fail for collaborative text editing, and what mathematical properties let CRDTs converge without a central lock?`,
      },
    ],
    worked: [
      {
        title: "Worked: transform two concurrent inserts at one offset until both replicas agree",
        body: `Setup: shared text is cat with offsets c at 0, a at 1, and t at 2, so the end of text is offset 3. Site A, ordered before site B by the tie-break rule, creates operation Ins(3, s) intending cats. Site B concurrently, having applied operations only up to the same base, creates Ins(3, !) intending cat followed by punctuation.

Step 1, A receives its own insert and shows cats. Step 2, B receives its own insert and temporarily shows cat!. Step 3, A receives B operation authored at offset 3 against a base missing A insert; because the offsets tie and A sorts first, transformation shifts B insert to offset 4.

Step 4, A applies the shifted insert after s, showing cats!. Step 5, B receives A operation authored at offset 3; A sorts first at the tie, so A text belongs before B text, and B applies A insert at offset 3, pushing its punctuation to offset 4, also showing cats!. Step 6, both replicas match, and the operation identifiers A:1 and B:1 let either side recognize a duplicate redelivery and ignore it.

Intention survived because positions were rewritten, never because either writer waited.`,
      },
      {
        title: "Worked: converge two CRDT replicas that receive inserts in opposite orders, including a duplicate",
        body: `Setup: document starts as ab, where a has identity S:1 and b has identity S:2. Site A inserts character x after a with identity A:10 and parent S:1. Site B concurrently inserts character y after a with identity B:7 and parent S:1. Deterministic order for siblings sharing a parent sorts by site identifier, then counter, so A:10 precedes B:7 on every replica.

Replica 1 receives x first: applying parent-relative order places x after a and before b, giving axb, then y arrives and sorts after x, giving axyb. Replica 2 receives y first: it temporarily shows ayb, then x arrives, sorts before y by the same rule, and yields axyb. A duplicate copy of x delivered to replica 2 now finds identity A:10 already present, so application is a no-op and the text stays axyb.

Deletion works the same way: a tombstone for identity S:2 suppresses b on both replicas regardless of arrival order, and a later duplicate insert carrying S:2 cannot resurrect it. Convergence came from identities and sorting, with no central sequencer consulted.`,
      },
      {
        title: "Worked: size peak operations, deliveries, presence traffic, and thirty days of operation storage",
        body: `Planning estimates: E equals 10,000,000 daily editors, 2 sessions each, 500 coalesced operations per session, peak factor 5, collaborators per document averaging 3 people, operation size 200 bytes, and snapshot size 20 KB for each edited document per day with 10,000,000 documents edited. Step 1, operations per day equal 10,000,000 times 2 times 500, giving 10,000,000,000. Step 2, average rate equals 10,000,000,000 divided by 86,400, about 115,741 per second; peak equals about 578,704 per second.

Step 3, at 2 operations per active editor per second, peak concurrent editors equal 578,704 divided by 2, about 289,352. Step 4, deliveries to other collaborators equal 578,704 times 2, about 1,157,408 per second; bandwidth equals 1,157,408 times 200 bytes times 8 bits, about 1.85 gigabits per second. Step 5, heartbeat traffic equals 289,352 divided by 15, about 19,290 per second.

Step 6, operation storage per day equals 10,000,000,000 times 200 bytes, about 2 TB, so thirty days before snapshot compaction is about 60 TB. Step 7, snapshot ingest equals 10,000,000 times 20,000 bytes, about 200 GB per day. Conclusion: shard sequencing and storage by document, compact history into snapshots well before the thirty-day mark, and treat presence as a separate lightweight stream.`,
      },
    ],
    exam: [
      {
        question: "Practice: production scenario — a document editor lets two mobile users edit offline for an hour, then both reconnect and overwrite each other. Design the fix and state why last-copy-wins and device timestamps fail.",
        answer: `Fix: queue each offline operation locally with a stable op_id in durable storage, show local edits optimistically, and on reconnect exchange last-applied sequences; the server replays the gap to each client, transforms or merges queued operations against intervening history, commits rebased operations in sequence order, and acknowledges by op_id so retries deduplicate safely. Snapshots plus the operation tail bound replay cost for long outages. Why last-copy-wins fails: the later upload cannot distinguish its own hour of work from collaborator work made during that hour, so one person edits vanish without any record to merge from.

Why device timestamps fail: a phone clock minutes fast or slow reorders cause and effect across devices, resurrects deleted text, and breaks tie-breaks that sequence numbers and identities govern reliably. Correctness comes from causal identifiers and committed sequences, with timestamps used only for display and staleness hints.`,
      },
      {
        question: "Practice: interview scenario — choose between OT with a server sequencer and a CRDT with peer-style merging for a version of a docs product that must keep editing during long partitions. Compare costs and name the deciding surveillance question.",
        answer: `Choose by partition behaviour and metadata budget, stated aloud. OT with a per-document sequencer gives a short commit history to transform against, immediate permission revocation at the server, and compact operations, but the side away from the sequencer during a partition queues work and pays rebasing on reconnect. CRDT merging keeps both sides editing through partitions and converges by identity sorting, but pays per-character metadata, tombstone storage behind a collection horizon, and weaker instant revocation because deletions and edits merge before any server reviews them.

The deciding surveillance question is which failure the product fears more: blocked editing during partitions, or metadata growth plus delayed permission enforcement. A hybrid is defensible: CRDT identities inside documents with server sequencing when connected. Whatever the choice, measure divergence by comparing replica hashes over operation tails, and rehearse partition drills rather than trusting the design diagram.`,
      },
      {
        question: "Practice: during an all-hands editing event, cursor traffic spikes, gateway memory fills with stored presence, and hundreds of ghost collaborators appear after a network blip. Diagnose each symptom and give the redesign.",
        answer: `Diagnosis: cursors are ephemeral and replaceable, yet the gateways persist and fan them out without throttling, so replaceable chatter consumes durable-grade resources; presence without leases survives disconnects, so blips that exceed no expiry rule leave ghosts queued for replay. Redesign: carry cursors on a droppable pub-sub channel throttled to about one update per editor per second per document, never written to the operation log; store presence as leases refreshed by heartbeat every 15 seconds and expired after 45 to 90 seconds of silence, fanned out only within each document; on reconnect send a fresh presence snapshot instead of replaying history. Scale check from the planning estimates: about 289,352 peak editors generate near 289,352 cursor messages per second at the throttle and about 19,290 heartbeats per second, numbers a sharded pub-sub tier can budget for explicitly. Ghosts disappear because expiry is time-based, not disconnect-message-based.`,
      },
    ],
    cheat: [
      "Offset p counts characters before the insertion point; transform concurrent pairs before applying remotely.",
      "Insert-insert ties at one offset break by stable site order so every replica computes the same shift.",
      "CRDT character identity site:c plus parent pointer sorts deterministically on every replica.",
      "Duplicates change nothing: each identity applies once, and tombstones suppress deleted resurrection.",
      "Presence is a lease: heartbeat near 15 seconds, expiry near 45 to 90 seconds, cursor updates droppable.",
      "Offline outbox: stable op_id per operation, durable local queue, delete only after acknowledgement.",
      "Reconnect announces last applied sequence, replays the gap, then rebases queued operations in order.",
      "Sequence by document shard: peak about 578,704 operations per second in the planning estimate.",
      "Deliveries equal operations times other collaborators; heartbeat rate equals editors divided by interval.",
      "Compact operation tails into snapshots; garbage-collect tombstones only behind the collection horizon.",
    ],
    recap: `Collaborative editing separates three problems that naive save-overwrite conflates. Durable content converges either by transforming concurrent operations against committed history or by sorting permanent character identities with tombstoned deletions, and both paths need stable identifiers so duplicates and reordering stay harmless. Presence and cursors travel as expiring leases on droppable channels, never as document history.

Offline work queues durably and rebases by causal sequence rather than device clocks. Sizing follows from editors, sessions, and coalesced operations per session, sharded by document, with snapshots bounding how much history any replica must replay.`,
    code: {
      title: "Insert-insert transform sketch",
      language: "javascript",
      code: `function transformInsertVsInsert(a, b) {
  if (a.pos < b.pos) return a;
  if (a.pos > b.pos) return shrinkPos(a, b.pos, b.text.length);
  return a.site <= b.site ? a : shrinkPos(a, b.pos, b.text.length);
}
function shrinkPos(op, pos, len) {
  var moved = { pos: op.pos, text: op.text, site: op.site, id: op.id };
  if (op.pos >= pos) moved.pos = op.pos + len;
  return moved;
}
function applyInsert(doc, op) {
  return doc.slice(0, op.pos) + op.text + doc.slice(op.pos);
}`,
      explanation: `The sketch encodes the insert-insert tie-break: the operation from the site sorting first keeps its offset, while the other shifts right by the first text length, so both replicas converge. Production transform tables also cover insert-delete and delete-delete pairs, base sequences, and resilient identity checks. The important habit is explicit: remote operations are transformed onto local history before application, never spliced at their authored offsets blindly.`,
    },
    diagram: {
      title: "Collaborative editor request and sync paths",
      caption: "Committed operations broadcast by document shard, while presence rides a separate expiring channel.",
      mermaid: `flowchart LR
 A[Editor A client] --> G[Gateway]
 B[Editor B client] --> G
 G --> SEQ[Per-document sequencer and operation log]
 SEQ --> SNAP[Snapshot store]
 SEQ -->|committed operations| G
 G -. presence and cursor leases .-> P[Presence pub-sub with TTL]
 O[Offline outbox on client] -->|rebase on reconnect| SEQ`,
    },
  },
};
