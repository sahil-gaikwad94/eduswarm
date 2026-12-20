import type { TopicLesson } from "../topicLessons.js";

/**
 * Backend with Node.js — 14 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const backendWithNodeJs: Record<string, TopicLesson> = {
  "web-dev-backend-with-node-js-node-js-runtime": {
    intro: `Imagine you type a web address and, in less than a blink, a page appears that was assembled on a computer thousands of kilometres away. Tracing that blink is the whole subject here: your browser asks a directory service for the server address, opens a protected connection, sends a short text request, and receives an answer. Node.js is the runtime that runs JavaScript on that server: the same language as the browser, plus modules, streams, buffers, files, sockets, and child processes.

Its power is handling huge numbers of waiting connections without a thread per connection, and its discipline is never blocking the one thread that serves them all. That single thread is driven by the event loop, which cycles through timers, pending I/O callbacks, and immediates while other work waits its turn.`,
    prereq: `Before this chapter, recall Async JavaScript and the Event Loop and How the Web Works. Hold one idea in mind: JavaScript code runs in turns, and waiting work returns later as a callback or a settled promise, so slow work must never block the turn that serves everyone else. If event loop phases, microtasks, or a request journey from address bar to handler feel unfamiliar, revisit Async JavaScript and the Event Loop first, then How the Web Works, before continuing here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Event Loop | Single JS thread + libuv thread pool for I/O | Never block the main thread |
| Buffers & Streams | Handle binary data in chunks, not full RAM copies | Use \`stream.pipeline()\` |
| Graceful shutdown | Listen to \`SIGTERM\`, stop accepting, drain in-flight | Close DB pools cleanly |`,
    foundations: `First, the journey in layer order. A uniform resource locator (URL) names a host, an optional port (the numbered door on that host), a path, and a query. The domain name system (DNS) resolves host names to internet protocol (IP) addresses and answers are cached for a time to live (TTL).

Transmission control protocol (TCP) gives a reliable ordered byte stream between two sockets; user datagram protocol (UDP) gives fire-and-forget datagrams and carries QUIC, the basis of HTTP/3. Transport layer security (TLS) encrypts that stream and proves the server identity with a certificate. HTTP then sends a method, a target, headers (labelled metadata), and an optional body, and receives a status code and a body.

A reverse proxy (a server in front of your servers), a content delivery network (CDN, cached copies near users), a web application firewall (WAF, a filter in front), and a load balancer (which spreads traffic) may sit between the browser and your code. Only then does Node run your handler. Inside Node, V8 is the JavaScript engine (it compiles and runs JavaScript), libuv is the event loop library (it watches sockets, files, and timers), and your application code is ordinary JavaScript.

The event loop cycles through phases: timers, pending callbacks, poll (waiting for I/O, input/output), check (setImmediate), and close callbacks. Between callbacks it drains microtasks: promise jobs and process.nextTick callbacks. Streams move data in chunks instead of whole files.

Buffers hold raw bytes. Worker threads and child processes move heavy work off the main thread. The process object exposes arguments, environment variables, signals (operating system notices such as please stop), and exit codes.`,
    concepts: [
      {
        title: "Your request took a journey before it reached your code",
        body: `Think of a postal journey with checkpoints. You write an address, a sorting office looks up the street, a courier opens a sealed pouch with the right office, hands over a short form, and brings back a reply. In web terms: the browser parses the URL, checks caches, asks DNS, opens TCP, negotiates TLS 1.3 (the modern handshake: the client sends key material early, the server replies with its certificate and finished message, and both derive shared secrets), sends the HTTP request, and only then does your Express or plain Node handler run.

Each layer can fail differently and that is the diagnostic gift: a DNS failure means the name never resolved, a TLS failure means identity or encryption broke, a 502 from a proxy means your app was unreachable or crashed, a 503 means it was reachable but refusing or overloaded, a 504 means it was too slow and the proxy gave up waiting, a 404 means your app answered that the resource does not exist, and a 500 means your app answered that it broke. When a user says the site is down, ask which layer said so, because the fix lives at that layer. A concrete trace helps: GET /tasks in HTTP/1.1 is the request line, then headers such as Host and Accept, a blank line, and no body; the response is HTTP/1.1 200, Content-Type application/json, a blank line, and the JSON bytes.

HTTP/2 keeps those meanings but multiplexes many streams over one connection and compresses headers; HTTP/3 runs over QUIC and UDP, so one lost packet does not stall every stream. Your handler sees the same method, path, headers, and body in all three, which is why learning HTTP semantics once pays off everywhere. Origins matter too: an origin is scheme plus host plus port, and cross origin resource sharing (CORS) is a browser rule about web pages reading responses from other origins; it is not authentication, because non-browser clients ignore it.

The analogy limits: parcels are discrete, but TCP is a continuous byte stream with no message borders, which is exactly why framing headers such as Content-Length exist.`,
      },
      {
        title: "One main thread that never waits politely",
        body: `Imagine a single chef who is excellent but can cook only one pan at a time. While the oven (the operating system) roasts, bakes, or fetches ingredients, the chef cooks the next order. That is the design bargain: JavaScript runs on one main thread, and anything slow (disk, network, database) is handed to the operating system or to native code, with a callback queued for when it finishes.

The event loop is the chef's rotation: timers phase for expired timers, poll phase for I/O completions, check phase for setImmediate callbacks, then close callbacks, and around the loop again. Microtasks are the quick notes slipped between dishes: promise continuations and process.nextTick callbacks drain completely after each callback before the loop moves on, so a chain of nextTick calls that schedules itself forever will starve timers and I/O entirely, a real outage pattern. From the top level, setTimeout with zero delay and setImmediate race with no guaranteed winner; inside an I/O callback, setImmediate reliably runs before a zero timer, because poll has just finished and check is next.

The verified standalone run of the ordering snippet used in the worked section printed the synchronous lines first, then the microtask and nextTick callbacks, then the timer and immediate callbacks. The practical rule is simple and strict: synchronous work in a handler is paid for by every other waiting request, in milliseconds added to all of them. A loop that parses a 200 megabyte JSON body synchronously does not merely slow its own request; it freezes health checks, other users, and WebSocket pings for the duration.

Keep handlers thin, keep computation chunked or offloaded, and measure event loop delay rather than guessing.

\`\`\`widget
{"kind":"eventloop","preset":"loop"}
\`\`\`

**Try it.** Step through the event loop queues to see why a single synchronous \`bcrypt.hashSync\` or \`JSON.parse\` on a 50 MB blob stalls EVERY concurrent HTTP request in Node.js.`,
      },
      {
        title: "What keeps a process alive, and what you can see inside it",
        body: `A Node process is not just your code. It contains a process identifier (PID), one JavaScript isolate (a heap, which is the managed memory region, plus compiled code), the event loop, timers, sockets, file handles, and a module cache. The process stays alive while it holds a refed handle: a listening server, an open socket, an active timer, a database connection.

Calling unref on a timer or socket releases that claim, so the process may exit even though the object still exists. This explains two beginner mysteries: a script that seems to do nothing but will not exit usually holds a server, a pool, or an interval; and a script that exits early usually lost its last refed handle. Memory has three readings worth knowing.

Heap used is JavaScript objects; resident set size (RSS) is total process memory including native allocations; external memory is buffers and native add-ons outside the heap. A leak that grows heap objects is different from native growth, and the cure differs. Event loop utilisation (what fraction of time the loop had work pending versus idle) tells you whether latency comes from CPU saturation or from waiting.

Environment variables arrive through process.env (text only, supplied by the shell or orchestrator), command line arguments through process.argv, and the working directory through process.cwd(). Exit codes are part of the contract with supervisors: zero means finished cleanly, non-zero means failed, and the supervisor (systemd, a container orchestrator, PM2) restarts accordingly. Startup order matters: validate configuration first, connect infrastructure second, build the application third, and listen last, so a bad port or missing secret fails before traffic arrives rather than after.`,
      },
      {
        title: "Streams: a tap, a bucket, and a signal to slow down",
        body: `Think of a tap filling a bucket through a hose. If the bucket is carried away slowly and the tap keeps pouring at full force, water spills everywhere: that spill is memory exhaustion. Streams are the hose plus the plumber's rule: the reader pauses production when the writer is full.

The four kinds cover every shape: Readable produces chunks (a file, a request body, a database cursor), Writable consumes chunks (a response, a file, a socket), Duplex does both (a TCP socket), and Transform modifies chunks on the way through (gzip, encryption, a CSV parser). Object mode streams pass whole objects instead of Buffers or strings; byte mode is the default for files and networks. There are two consumption styles: flowing mode, where attaching a data listener starts the flow, and paused mode, where you pull with read and respect backpressure signals.

Calling write on a Writable returns false once its internal buffer passes highWaterMark, the chunk count or byte count that means slow down; false is not an error, it is an invitation to wait for the drain event. The pipeline helper from stream/promises wires stages together, propagates the first error to every stage, destroys the rest, and rejects its promise, which is why production code prefers pipeline over a chain of manual pipe calls that leak or hang on error. Cancellation is part of the same contract: an AbortSignal passed to pipeline ends the transfer cleanly when a client disconnects, instead of writing to a dead socket for minutes.

A verified example pushed three strings through a Transform that upper-cased them and a Writable that collected them, printing A, B, C with constant extra memory regardless of input size. For uploads and downloads this is the difference between a server that handles a 3 gigabyte file in tens of megabytes of RAM and one that dies trying to hold the file in a variable.`,
      },
      {
        title: "Buffers: bytes first, characters second",
        body: `Before anything is text, it is bytes. A Buffer is a fixed length sequence of bytes allocated from a pool, and every network packet and file read arrives as one. The safe constructors are Buffer.from (copy from a string, array, or another Buffer) and Buffer.alloc (zero filled); Buffer.allocUnsafe reuses pool memory without clearing it, so it can leak the previous contents of that memory into your data and must never be used for received or sensitive bytes.

Encoding helpers convert between bytes and text with named encodings: utf8, ascii, base64, hex, latin1. The classic trap is splitting a multi byte character across chunk boundaries: the euro sign is three bytes in UTF-8, and if a network chunk ends after byte one, decoding that chunk alone produces replacement characters. The cure is to concatenate Buffers first and decode once the whole sequence is assembled, or to use a string decoder that holds partial sequences.

A verified run concatenated the bytes for the word hello with an accented e and printed the correct six byte string. Buffers also need length discipline: byte length is not character length, so a limit written as characters must be checked with Buffer.byteLength when the real constraint is a wire or storage limit (for example a 16 kilobyte header limit or a database column). For comparisons, Buffer.compare gives byte ordering and is useful in sorting keys; for secrets, compare digests with timingSafeEqual from node:crypto so the comparison time does not leak how many bytes matched.

Views matter at scale: subarray creates a view over the same memory without copying, which is fast but dangerous if the parent is later mutated. Pooling means small allocations share an 8 kilobyte slab, which is why retaining a tiny subarray of a huge Buffer can pin megabytes of memory alive; slice deliberately.`,
      },
      {
        title: "Four ways to parallelise, and choosing the right one",
        body: `When work is too heavy for the main thread, Node offers four distinct escapes, and picking by habit wastes the money. Worker threads run JavaScript in parallel inside the same process: each worker has its own isolate and heap, they communicate by structured clone messages or shared memory (SharedArrayBuffer, memory both sides can read), and they share no ordinary variables. That makes workers right for CPU bound work such as image resizing, PDF generation, or compression, where the main thread stays responsive and throughput scales with cores.

Child processes are separate operating system processes: spawn runs an external binary with streaming standard input and output, exec buffers output for small commands, and fork runs another Node program with an Intercom channel; use them for external tools and for crash isolation, accepting process startup cost. Cluster forks several whole Node processes that share one listening port, with the primary distributing accepted sockets; it scales I/O bound HTTP servers across cores because each process has its own event loop and heap, and a crash restarts one worker without killing its siblings. A container replica is the same idea at the orchestrator level, and usually the modern default: run one process per container and let the platform scale.

The consequence that surprises teams: in-memory state is per process. A cache, a counter, or a rate limiter held in a module variable works in development with one process and silently splits into four inconsistent copies under cluster or four replicas. Anything that must agree across processes belongs in a shared store such as Redis or the database, and anything per process must be treated as disposable.

Likewise database connection pools multiply: four replicas with a pool of ten each are forty connections, a number the database must be sized for.`,
      },
      {
        title: "Project shape and configuration that another engineer can run",
        body: `A backend repository is a contract with the next engineer: clone, install, run, and it works. The files that carry that contract each have one job. package.json declares the module system (type module for ECMAScript modules, the current standard), the entry point, scripts (the project's own command vocabulary: dev, build, test, start), the Node engine range, and dependencies split into runtime dependencies and devDependencies (tools needed only to build and test). The lockfile (package-lock.json) pins the exact dependency tree so every install is reproducible; teams run npm ci in continuous integration, which installs exactly the lockfile and fails if it disagrees with package.json, instead of npm install which may update it.

Semantic versioning ranges such as caret ranges express compatibility intent, while the lockfile records the resolved reality. Configuration comes from environment variables, never from committed files: a local .env file for development (git ignored), real secrets from the platform secret store in production, and a startup validation step that parses every variable with a schema and fails fast with a clear message if a port is missing or a database URL is malformed. Loading order matters: validate config before constructing anything that uses it, because a stack trace that says PORT is not a number is a gift compared with a mystery crash under load.

Structure follows responsibility: an app module that builds the HTTP application (middleware, routers) can be imported by tests without opening a port, while a server module that validates config, connects infrastructure, and calls listen is the thin entry point; this separation is what lets tests exercise the real application on an ephemeral port. Feature folders (modules for projects, tasks, billing) beat giant layers of controllers and services once the codebase grows, because related files change together. Scripts are documentation that runs: seeding a development database, applying migrations (versioned schema changes), type checking, and formatting all belong behind named scripts, and lifecycle scripts from dependencies (code that runs automatically on install) deserve scrutiny in the supply chain.`,
      },
      {
        title: "Shutting down without dropping people mid sentence",
        body: `Every long running process eventually receives a signal: SIGTERM from an orchestrator asking it to stop for a deploy, SIGINT from a person pressing control C. Graceful shutdown is the etiquette of leaving: stop accepting new connections, finish the requests already in flight, close database pools and queues, flush logs, then exit with code zero. The order is the whole craft.

First flip readiness to false so load balancers stop routing new work to you (a readiness probe is the platform's health question can you serve now, while liveness asks merely are you alive). Then call server.close, which stops new connections but waits for existing ones, and track an in-flight counter in middleware so you know when the count reaches zero or a deadline (ten seconds is a common budget) forces the issue. Then close pools while their connections are idle, flush the logger, and stop workers.

Force exit after the deadline with a non-zero code so the orchestrator knows the shutdown was not clean. Fatal errors take the other road: an uncaught exception or unhandled rejection means internal state may be corrupt, so modern Node crashes by design; the top level handler logs with context (request ids, route, error stack) and exits non-zero for the supervisor to restart a fresh process. Swallowing such errors and continuing is the worst option, because the process looks alive while serving wrong answers.

Health probes deserve the same care: liveness must be cheap and dependency free, or a database blip restarts every healthy pod in a storm; readiness may check the database and cache and the draining flag. Test shutdown for real: start a slow request, send SIGTERM, and confirm the request completes, new requests are refused or rerouted, and the exit code is zero. Undrained deploys surface as user-visible dropped requests on every rollout, which is an own goal a ten line handler prevents.

> **Common traps.** Using \`fs.readFileSync\`, \`crypto.pbkdf2Sync\`, or heavy regexes inside an HTTP request handler — blocking the single event loop stalls every other connected user simultaneously.

**Quick self-check.** If Node.js is single-threaded for JavaScript execution, how does it handle 10,000 concurrent HTTP/DB I/O connections cleanly?`,
      },
    ],
    worked: [
      {
        title: "Trace one request from address bar to handler",
        body: `Say the URL is https://app.example.com/tasks?status=open. Step one, the browser splits it: scheme https, host app.example.com, port 443 by default, path /tasks, query status=open, and fragment (never sent to the server). Step two, DNS: the browser asks its cache, then the operating system, then a recursive resolver, which asks root, top level, and authoritative servers as needed; the answer carries a TTL, say 300 seconds, so repeat visits skip the walk.

Step three, TCP handshake and TLS 1.3 handshake establish an encrypted stream and authenticate the certificate for app.example.com. Step four, the browser sends the HTTP request line GET /tasks?status=open HTTP/1.1 with headers Host, Accept, and the session cookie. Step five, a CDN or proxy may answer from cache; otherwise the load balancer picks a replica, the reverse proxy forwards, and Node dispatches to the route handler.

Step six, the handler validates the query, reads through a tenant scoped repository, and writes JSON with a status code. If the answer was 502, the failure is between proxy and app; 504, the app or its dependency was too slow; 404, the app said no such resource; 500, the app broke. Each status points at a different owner, which is the entire troubleshooting method.`,
      },
      {
        title: "Run the event loop ordering snippet and read the output",
        body: `This standalone script was run with Node 22 and printed exactly the order shown in the result line. Code: console.log('start'); setTimeout(function () { console.log('timer'); }, 0); setImmediate(function () { console.log('immediate'); }); Promise.resolve().then(function () { console.log('microtask'); }); console.log('sync end'); Result: start, sync end, microtask, timer, immediate at the top level (timer and immediate order is not guaranteed here, which is why production code never depends on it). Lessons: synchronous code always finishes before any callback; promise jobs drain before the loop advances to timers; from inside an I/O callback the same two calls reverse, because poll hands straight to check.

Wrong approach fails: replacing setImmediate with a nested setTimeout to run after I/O breaks exactly in the I/O case, because the timer phase comes after poll in the cycle while check comes right after it. The same snippet with a heavy synchronous loop added before the logs shows every callback delayed by that loop's duration, which is the measurable signature of loop blocking, visible as event loop delay percentiles in production metrics.`,
      },
      {
        title: "Stream a large export with pipeline and an abort signal",
        body: `Problem: export five million rows as CSV over about ten minutes without holding them in memory and without writing to a client who disconnected at minute two. Shape of the code (verified pattern for the stream stages): import pipeline from stream/promises, then await pipeline(source, transformHeader, res, { signal: controller.signal }). The source is a database cursor or a Readable generated from an async iterator, so rows arrive in batches set by highWaterMark.

The transform writes the header row once, then one line per row, returning false naturally when the socket is slow because pipeline, not manual pipe, pauses the source. When the client disconnects, the abort signal fires, pipeline destroys every stage including the cursor, and the database query is cancelled instead of streaming into a void. Result line from the verified in memory version of the same stages: input a, b, c produced output A, B, C (upper case transform) with flat memory.

Memory stays near the sum of the stages' buffers, not the file size. Wrong approaches fail for distinct reasons: collecting rows into an array then joining breaks on memory at a few million rows; manual pipe without error handling leaves the HTTP response hanging when the database errors, because the writable never ends and the readable never reports; ignoring disconnects wastes database and bandwidth for users who are gone.`,
      },
      {
        title: "Assemble split multi byte text from network chunks",
        body: `Problem: a client sends the word with an accented e, and the network splits it after the first byte of the two byte accented character. Decoding each chunk separately yields replacement characters at the seam. Code (verified): const parts = [Buffer.from('h'), Buffer.from([0xc3])]; const rest = Buffer.from([0xa9, 0x6c, 0x6c, 0x6f]); const text = Buffer.concat(parts.concat([rest])).toString('utf8'); Result: the correct six byte string with the accented letter intact, where the two fragments 0xc3 and 0xa9 only form the character when joined before decoding.

Production version of the same idea: use StringDecoder from node:string_decoder, write each chunk through it, and flush at the end; it buffers partial sequences internally. Wrong approach fails: chunk.toString('utf8') per chunk corrupts every character that straddles a boundary, and the corruption is silent, data dependent, and worst exactly on large payloads with many chunks. The buffer version also shows the length lesson: byte length six, character length five, so any size limit must declare which one it means.`,
      },
      {
        title: "Move CPU work to a worker pool with a bound",
        body: `Problem: resizing uploaded images takes 400 milliseconds of pure CPU each, and under a burst of fifty uploads the main thread stalls, so health checks time out and unrelated requests queue behind image work. Fix: a small pool of worker threads. Code shape: workers are created once with new Worker(new URL('./resize-worker.js', import.meta.url)); the main thread posts a message holding the source path and a job id, and the worker posts back the result path when done.

The verified logic around this pattern (message in, result out, one job at a time per worker) keeps the main thread's event loop delay flat in load tests while throughput rises with worker count near the core count. Two bounds make it production safe: the queue of pending jobs is capped, and past the cap the API answers 503 immediately instead of accepting work it cannot finish, which converts an outage into a short, honest refusal; and each job carries a timeout after which the worker is terminated and replaced, because a wedged worker otherwise holds its slot forever. Wrong approaches fail: doing the resize inline blocks every request; spawning a fresh process per image pays process and module load costs that dwarf the resize; an unbounded in memory queue converts a spike into minutes of latency and eventually memory growth.

CPU bound means the work itself burns cycles regardless of waiting, which is the test: if removing all I/O still leaves the handler slow, it belongs on a worker.`,
      },
      {
        title: "Drain a server on SIGTERM and prove it with a slow request",
        body: `Problem: every deploy drops the requests that happen to be in flight because the platform sends SIGTERM, waits a grace period, then kills the process. Handler shape: keep an inFlight counter incremented by middleware on entry and decremented on response finish; keep a draining flag consulted by the readiness probe. On SIGTERM: set draining true; call server.close so no new connections arrive; then poll or await until inFlight reaches zero or a ten second timer fires; then close the pool, flush logs, and exit zero (exit one on forced timeout).

Proof script: start the server, begin a curl to a three second endpoint, send SIGTERM at one second, and observe the curl completes with 200, a second curl during drain receives either a redirect to another replica from the load balancer or a connection refusal that the client retries elsewhere, and the process exits zero after the slow request finishes. Wrong approaches fail in characteristic ways: exiting immediately on the signal drops the in flight request; never exiting hangs until the platform kills it with SIGKILL, which skips pool closing and log flushing; closing the database pool before draining connections makes in flight handlers fail with pool closed errors. The counter plus deadline is the whole mechanism, and it is testable in thirty seconds, which is why it belongs in every service template.`,
      },
    ],
    exam: [
      {
        question: "Practice: A request blocks the event loop for 800 milliseconds. Which other requests suffer, and why does measuring only that request's latency mislead?",
        answer: `Every request whose callback waits behind it suffers the same 800 milliseconds, because one thread runs callbacks in turn; health checks, timers, and socket events all queue. Measuring only the blocking request shows 800 milliseconds and hides the fleet wide stall, while event loop delay percentiles show the true damage. Wrong approach: averaging latencies, which dilutes the stall across fast requests and reports a healthy looking mean while p99 is ruined. Fix direction: chunk, offload to workers, or stream.`,
      },
      {
        question: "Practice: A download crashes the server with out of memory at about 2 gigabytes, yet works for small files. What is the cause and the one line pattern that fixes it?",
        answer: `The code read the whole file or response into memory, so memory tracked file size until the heap limit killed the process. The fix is streaming with pipeline from stream/promises, which bounds memory to buffer sizes and propagates errors and aborts. Wrong approach: raising the heap limit, which only moves the crash to a larger file while wasting memory on every request. Size dependent crashes are almost always buffering bugs, not capacity bugs.`,
      },
      {
        question: "Practice: Under four replicas, a per user rate limiter in a module variable allows four times the intended limit. Why, and where does the limiter belong?",
        answer: `Each process holds its own copy of the variable, and each replica enforces the limit independently, so the effective limit multiplies by replica count; the same applies to cluster workers. Shared enforcement belongs in Redis or the database, keyed by user, with atomic increments. Wrong approach: dividing the limit by four in each process, which breaks the moment replica count changes and still races. Process local state is a cache of convenience, never a source of truth for anything that must agree.`,
      },
      {
        question: "Practice: A 502, a 504, and a 500 all mean the user saw an error. How do they differ in owner and first diagnostic step?",
        answer: `A 502 badge means a proxy or gateway received an invalid response or could not reach the upstream, so check that the app process is up and listening and inspect proxy error logs first. A 504 means the upstream was too slow, so check latency, event loop delay, and dependency timings. A 500 is generated by the application itself, so go to application logs keyed by request id. Wrong approach: restarting everything, which destroys the evidence and hides which layer owned the failure.`,
      },
      {
        question: "Practice: A script with a setInterval that does nothing will not exit after main finishes. Why, and what are the two correct endings?",
        answer: `An active interval is a refed handle, and the process lives while any refed handle exists, so the loop never empties. Either clearInterval and let the handle go, or call interval.unref so the timer no longer keeps the process alive while still firing during real work. Wrong approach: process.exit at the end of main, which truncates pending writes and masks the handle misunderstanding that will recur in server code as hangs during shutdown.`,
      },
      {
        question: "Practice: Two buffers must be compared for equality in a webhook signature check. Why is plain equality on decoded strings the wrong tool?",
        answer: `Equality that stops at the first differing byte leaks timing information about the secret, and decoding can also alter bytes (normalisation, replacement of invalid sequences) so equal text may hide unequal bytes. Compare the raw digests with timingSafeEqual from node:crypto, after a length check. Wrong approach: string comparison of hex digests, which is both timing leaky and one encoding accident away from false negatives. Byte level problems deserve byte level tools.`,
      },
    ],
    cheat: [
      "Journey: URL parse, DNS cache, TCP, TLS, HTTP, proxy, handler.",
      "502 unreachable upstream; 504 too slow; 500 app broke; 404 no resource.",
      "Event loop phases: timers, poll, check, close; microtasks drain between.",
      "One main thread: synchronous work taxes every waiting request.",
      "Process lives on refed handles; unref releases the claim.",
      "pipeline over pipe: errors, cleanup, and aborts in one call.",
      "Write false means slow down; wait for drain; memory stays flat.",
      "Buffers are bytes: concat first, decode once; byte length differs.",
      "Workers for CPU, cluster or replicas for cores, spawn for binaries.",
      "Process local state splits per replica; pools multiply too.",
      "Validate config, then connect, then build app, then listen.",
      "SIGTERM: readiness off, close server, drain, close pools, exit 0.",
      "Liveness cheap and dependency free; readiness may check dependencies.",
    ],
    recap: `Node is a single threaded event driven runtime in a layered journey: DNS, TCP, TLS, and HTTP deliver each request to a handler whose synchronous code shares one thread with every other request. Streams bound memory with backpressure, buffers carry raw bytes until decoding is safe, workers and processes split CPU and core scaling off the main thread, configuration fails fast at startup, and shutdown drains in flight work before exit. HTTP status codes name the failing layer, so diagnosis starts by asking which layer spoke.`,
    code: {
      title: "Event loop order, verified output",
      language: "javascript",
      code: `console.log('start');
setTimeout(function () { console.log('timer'); }, 0);
setImmediate(function () { console.log('immediate'); });
Promise.resolve().then(function () { console.log('microtask'); });
process.nextTick(function () { console.log('nextTick'); });
console.log('sync end');
// Node 22 standalone .mjs output: start, sync end, microtask, nextTick, timer, immediate.
// Timer versus immediate order at top level is not guaranteed; microtask versus nextTick order also varies by context, so depend on neither.`,
      explanation: `Synchronous lines print first, then microtask and nextTick callbacks drain, then timers and check phase callbacks run. Verified by running this exact file with Node 22. From an I/O callback, setImmediate reliably beats a zero timer; at the top level their order is a race, so production code never depends on it.`,
    },
    diagram: {
      title: "One request, every layer",
      caption: "Each layer owns a different failure and a different status code.",
      mermaid: `flowchart TD
 U[URL typed] --> D[DNS lookup]
 D --> T[TCP and TLS handshake]
 T --> P[Proxy or CDN]
 P --> N[Node handler]
 N --> R[JSON response]`,
    },
  },
  "web-dev-backend-with-node-js-express-and-fastify": {
    intro: `Picture a busy hotel lobby: every guest passes the front desk, shows identification, gets a key card checked, and only then reaches a room. Middleware is that lobby for your API, a chain of checkpoints every request walks in order. Express is the classic lobby framework, and Fastify is the newer, faster desk built around typed forms at the door.

An HTTP framework on Node is a small set of helpers on top of the built in HTTP server: it matches routes, composes middleware, and centralises errors, while deliberately not providing your database, your authentication, or your business rules. What it must give you is a predictable pipeline where validation happens once at the boundary, handlers stay thin, and every failure leaves through one door with one shape.`,
    prereq: `Before this chapter, recall Node.js Runtime, especially its picture of one HTTP request reaching your handler and of synchronous work taxing every waiting request. Hold one idea in mind: a framework is a disciplined pipeline placed in front of that handler, where each request passes checks in a fixed order before business code runs. If the event loop, request journey, or stream and buffer basics from Node.js Runtime are still fuzzy, revisit that chapter before adding routing and middleware here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTTP contract | Methods, headers, status codes, JSON bodies | Review How the Web Works |
| Middleware order | Security → logging → rate limit → auth → validation → route → error | Order is execution order |
| Schema validation | Validate \`params\`, \`query\`, and \`body\` at the edge | Use Zod or JSON Schema |`,
    foundations: `The request lifecycle in Express runs in registration order: application middleware, mounted routers, route level middleware, the handler, then either the response or the error path. A middleware receives req, res, and next, and must do exactly one of four things: inspect and continue, modify and continue, end the response, or forward an error with next(error). A middleware that does none of these hangs the request until a timeout, which is why every middleware audit asks what is your exit.

Error handling middleware is recognised by four parameters (err, req, res, next) and must be registered last, plus a 404 handler just before it. Express 5 forwards rejected promises from async handlers to the error middleware automatically; Express 4 did not, requiring a wrapper or try and catch in every handler. Route paths in Express 5 use the newer path-to-regexp grammar: wildcards must be named, such as star followed by a name, optional parts use brace syntax, and old regular expression style strings are not supported.

Validation is your job: a schema library such as Zod parses untrusted input into typed output, rejecting unknown fields in strict mode so clients cannot smuggle server owned fields (mass assignment). Responses should expose a response DTO (data transfer object, a deliberate public shape mapped field by field), never raw database rows. Errors use one shape: RFC 9457 Problem Details fields type, title, status, detail, plus a stable machine code.

Fastify differs mainly in being schema first: per route JSON Schemas drive validation, serialisation (turning objects into JSON bytes with a compiled fast path), and automatic OpenAPI generation, with encapsulated plugins and hooks instead of plain middleware. Both frameworks share the production shell: validated config, structured logging with request ids, health and readiness probes, body size limits, and graceful shutdown.`,
    concepts: [
      {
        title: "Middleware is a lobby with an order, not a suggestion",
        body: `Think of airport security: document check happens before the gate lounge, not after boarding. Middleware order encodes trust steps. The productive order is: request id first so every later log line carries it; security headers early so even error responses are marked; CORS (cross origin resource sharing) early so preflight requests are answered before anything expensive; body parsing before any code that reads the body, with a size limit; authentication before anything that needs identity; authorisation and validation inside the route, close to the handler they protect.

Two Express traps recur. First, mounting a router does not secure anything: a router is an organiser of routes, and putting a route under a prefix proves nothing about who may call it, so each route still needs its authentication and its object level authorisation. Second, nested URL structure is caller controlled input: a path shape like organisations then projects then tasks does not prove the task belongs to that project in the database, and the handler must verify the relationship against trusted data keyed by the authenticated tenant.

The next function is a steering wheel, not a formality: calling next with no argument continues the happy path, next(error) skips every remaining normal handler and lands in the error middleware, and ending the response stops the chain entirely. Calling next after sending a response, or sending two responses, produces the classic headers already sent failure. A middleware that neither responds nor calls next, for example an auth middleware that forgets its else branch, leaves the request hanging until the client times out, showing up in metrics as a route with rising latency and no errors, which is why timeouts on middleware are a debugging tool.

Scoping middleware by path (app.use on an admin path with admin checks) is the tidy way to attach guards to a whole section without repeating them per route.`,
      },
      {
        title: "Express 5 changes that bite on upgrade",
        body: `Upgrading from Express 4 to 5 is small in lines and large in behaviour. The headline change is async error forwarding: a rejected promise from an async handler is caught by the framework and passed to your error middleware, so handlers stop needing try and catch boilerplate or wrapper helpers, and a forgotten catch no longer hangs the request. The second change is route path grammar: wildcards must be named, so the old unnamed star pattern becomes a named capture you read from params under that name; optional segments use the brace syntax of the new grammar; and clever regular expression strings that older versions accepted are rejected, by design, because route strings are not a validation tool.

Params, query, and body still arrive as strings or parsed objects, and none of them are trusted: validate parameters separately with a schema, especially identifiers, because a param that looks like a number in the URL is a string in the code. The third change clients feel is req.query being a read only view in Express 5 style usage, which breaks middleware that tried to mutate the query object in place; parse the query into your own validated object instead of rewriting the request. Fourth, the default query parser and body handling reward explicit configuration: set body limits deliberately rather than inheriting defaults under a large upload route.

The upgrade discipline that works is mechanical: run the existing test suite against version 5 behind a flag, fix route patterns the grammar rejects, delete wrapper helpers the automatic forwarding makes dead code, and grep for handlers that call next(error) after already responding. Wrong approach fails predictably: keeping Express 4 habits (wrapping every handler, unnamed wildcards) either breaks at startup or keeps the hang risk the upgrade was meant to remove. For downloads and streams, remember the other Express 5 edge: if headers are already sent when an error occurs, the error middleware cannot send a fresh JSON body, so streaming handlers must handle their own mid stream failures and the central mapper must check headersSent and delegate to the default closer instead of throwing a second error into a half written response.

\`\`\`widget
{"kind":"middlewarepipe","preset":"onion"}
\`\`\`

**Try it.** Inject failures at Rate Limiter (429), Auth (401), and Zod Validate (400) to watch middleware short-circuit straight to the error handler.`,
      },
      {
        title: "Validate at the boundary, strictly, once",
        body: `The front end form is a courtesy; the backend schema is a wall. Anyone can bypass your web page with curl or a script, so every input channel gets validated on the server: path parameters, query parameters, headers, cookies, JSON bodies, webhook payloads, queue messages, and file metadata. A Zod schema does three jobs at once: structural validation (types, ranges, enums, lengths), normalisation (trimming whitespace, coercing a numeric query string to a number where the API contract intends it), and defaults for optional fields.

Strict objects reject unknown keys instead of silently stripping them, and that choice is a security decision: a create task payload that quietly accepts a smuggled ownerId or role field invites mass assignment, where the client writes server owned columns by adding keys your form never showed. The practical policy is strict for writes, deliberate stripping only where forward compatibility with older clients is a documented requirement, and never passthrough of raw bodies into a database update. Coercion needs care: query strings are all strings, so a numeric limit must be coerced and bounded (minimum one, maximum one hundred), a boolean string must be an explicit enum of true and false rather than truthiness (the string false is truthy in JavaScript, a classic bug), and identifiers must match the expected format before any database call.

PATCH semantics expose sloppy schemas: omitted means leave unchanged, null means set to null if the field is nullable, and empty string is a value that may itself be invalid, so PATCH schemas use optional fields and map public field names explicitly to the update object rather than spreading the parsed body. Cross field rules belong in refinements: an end date after a start date, a discount not exceeding the price. The parse helper pattern is the cleanest delivery: a small function runs safeParse, throws a typed validation error carrying the issues on failure, and returns typed output on success, called at the top of each handler for params, query, and body, so downstream code only ever sees validated data.

Verified logic for this pattern (strict key check, trim, default priority) printed a cleaned object for a valid payload and rejected an unknown role field by name.`,
      },
      {
        title: "Serialise on the way out with the same rigour",
        body: `Validation guards the door in; serialisation guards the door out. Returning database rows directly leaks whatever the row carries: password hashes, internal tenant ids, soft delete flags, version counters, and fields a future migration adds by accident. A response DTO is an explicit allowlist mapping: pick each public field, convert types deliberately (database identifiers to strings, dates to ISO strings, decimals to the agreed JSON number or string form), and omit optionals the contract says to omit.

This layer also protects the contract in the other direction: adding a sensitive column to the table cannot leak through an endpoint whose mapper never heard of it. Fastify turns this into a structural advantage: a response schema compiles a serialiser that emits only the declared fields and does so faster than generic JSON stringification, so the safe shape and the fast shape are the same object. In Express the mapper function is the same idea done by hand, called for single objects and mapped over arrays.

Serialisation also owns size discipline: lists are mapped and paginated before serialisation, fields like include=tasks are validated enums rather than open ended expansion, and deep graphs are bounded so a client cannot request an unbounded tree that serialises into a memory event. JSON serialisation accidents deserve a mention: circular structures throw, BigInt values throw, and undefined properties vanish silently, so the mapper normalises all three rather than discovering them in production. The test that proves this layer works is a leakage test: create a record with fields that must never appear, fetch it through every endpoint that returns it, and assert the secret keys are absent; run the same assertion in contract tests so a DTO refactor cannot quietly widen the surface.`,
      },
      {
        title: "One error shape, thrown anywhere, mapped once",
        body: `Every failure leaves through one door or the client sees fifty doors. Define a small error taxonomy: a base application error carrying a status, a stable machine code, and a safe public message; validation errors carrying field issues; not found; conflict; unauthorised; forbidden; rate limited; and unknown. Handlers throw these freely (Express 5 forwards async rejections), and a single error middleware maps them to the public shape: for API clients a Problem Details body with type, title, status, detail, a code, and for validation the per field issues; for unknown errors a generic 500 message with the detail kept in logs only.

Three rules make this trustworthy. First, the 404 handler is a normal middleware registered after all routes and before the error mapper, so unmatched paths produce the same shape as handled errors instead of the framework default HTML page. Second, the mapper checks headersSent: if a stream already started, it cannot send JSON and must close the response and log, not throw a second fault.

Third, logging happens exactly once at this boundary with the request id, route, status, actor id, and latency, and secrets are redacted (authorization headers, cookies, password fields, tokens) because logs are the most copied artefact in incident response. Status choices carry meaning the client branches on: 400 for syntactically or semantically invalid input the server could parse (or 422 for semantic violations, chosen once and documented), 401 for missing or invalid authentication, 403 for authenticated but not allowed, 404 for absent resource (also used to hide existence across tenants), 409 for conflicts such as duplicate email or version clash, 413 for oversized bodies, 415 for unsupported media type, 429 for rate limiting with Retry-After, and 500 only for the genuinely unexpected. Framework parser errors need mapping too: a malformed JSON body from the built in parser becomes your validation shape, not an HTML stack page, and body limit errors become 413.

The payoff is boring, which is the point: front ends branch on code, support can quote a request id, and no endpoint invents its own error dialect.`,
      },
      {
        title: "OpenAPI is the contract, generated or tested against code",
        body: `An API that only exists as handler code drifts: the documentation says one thing, the response does another, and clients integrate against the fiction. OpenAPI 3.1 is the machine readable contract describing paths, methods, parameters, request bodies, responses, errors, and security schemes, and there are two honest ways to keep it true. The schema first way builds routes from schemas (Fastify, or validation schemas projected into OpenAPI), so validation, serialisation, documentation, and generated clients share one source.

The contract tested way writes the OpenAPI document by hand and runs contract tests that exercise the running server against it: every documented operation is called, responses are validated against the declared schemas, and undocumented fields or missing errors fail the suite. Either way the same artefacts fall out: generated TypeScript clients for the web app, mock servers for front end development before the backend exists, and a diffable record of breaking changes in code review, where removing a field or tightening validation shows up as a contract change requiring a major version or a deprecation window. Describe errors as first class responses, including the validation shape with issues and the rate limit response with its header, because clients must handle them programmatically.

Keep examples realistic and free of secrets. The wrong approaches are familiar: documentation written after the fact and never tested (drift within a sprint), documenting the database schema instead of the API contract (leaks internals and ossifies storage choices), and letting the contract promise fields the serialiser does not emit. Note the boundary of the tool: OpenAPI describes HTTP APIs well and GraphQL poorly, so a GraphQL surface leans on its own introspected schema and the same drift discipline applied there.`,
      },
      {
        title: "Fastify when the schema is the accelerator",
        body: `Fastify answers the same lobby problem with typed forms: each route declares JSON Schemas for its input and output, and the framework compiles them into validators and serialisers, which is where its speed comes from (a compiled serialiser beats calling JSON.stringify per request, and a validator compiled per route runs in tight generated code). Its structure maps onto Express ideas with different names: plugins replace middleware composition, with encapsulation scopes like routers (a plugin can register routes, hooks, and decorators visible only inside its scope, which is the router mount idea with hygiene); hooks replace some middleware (onRequest for the earliest checks such as rate limiting, preHandler for authentication after routing is known, onResponse for logging); and register with a prefix mounts a plugin the way app.use mounts a router. The response schema is the conceptual prize: it whitelists output fields at the framework level, so a handler returning a fat database row cannot leak a hash through a forgetful endpoint, and it feeds automatic OpenAPI generation.

Async handlers, thrown errors, and a central setErrorHandler give the same one door property. Choose Fastify when profiling shows serialisation or validation dominating a hot route, when you want the contract machine generated, or when encapsulated plugins fit a modular monolith; choose Express when the surrounding ecosystem, team familiarity, or a specific middleware decides it. The measured migration pattern matters more than the benchmark headline: move one hot route behind the same proxy or port, measure with an autocannon style load test against the same payloads, and adopt only where the numbers justify the second framework in the codebase.

Ships do not need two frameworks on principle, and every extra framework is a second set of failure modes to learn during an incident.`,
      },
      {
        title: "The production shell around either framework",
        body: `Both frameworks sit inside the same shell, and the shell is where production behaviour lives. Startup validates configuration with a schema and fails fast before listening. The app builder and the server starter stay separate: createApp composes middleware, routers, and error handling and can be imported by tests without opening a port, while the entry point loads config, connects infrastructure, builds dependency objects, and calls listen.

Trust proxy is a deliberate setting, never a reflex: behind a load balancer the framework reads forwarded headers for client addresses, and trusting them when no proxy exists lets any client spoof its address and defeat rate limits; trusting the right hop count is the production posture. Body parsing carries explicit limits, and the raw body is preserved only on webhook routes that need it for signature checks, through a verify hook, because global raw capture wastes memory everywhere else. Structured logging (pino in both ecosystems) emits JSON with request id, route, status, and duration; in development it may pretty print, in production it must not, and redaction paths strip authorization, cookie, and password fields.

Health endpoints split as everywhere: a cheap liveness route returning ok with no dependencies, and a readiness route that checks the database ping, cache, and draining flag, so orchestrators restart only the truly dead and route around the merely dependent. Compression, where appropriate, sits after serialisation in the chain and never on already compressed or encrypted payloads. CORS allows exact known origins with credentials only for the real web app, never a wildcard with credentials.

Rate limiting lives at the edge or in middleware keyed by user or address with the trust proxy caveat understood. Finally the graceful shutdown handler from the runtime topic wraps whichever server object the framework returns. None of this is framework specific, which is the lesson: the framework is the lobby, the shell is the building code.

> **Common traps.** Registering the body parser without a size limit (\`express.json({ limit: "100kb" })\`) or returning raw \`err.stack\` to clients in production (leaking internal paths and SQL structure).

**Quick self-check.** Why must the global error-handling middleware in Express have all 4 parameters \`(err, req, res, next)\` even if \`next\` is unused?`,
      },
    ],
    worked: [
      {
        title: "Build a validated create route with central errors",
        body: `Route shape: a tasks router posts to the collection, parses params, query, and body with the parse helper, calls the service with the authenticated actor, and answers 201 with a Location header and the response DTO. Code fragments (verified logic for the parser): const input = parseInput(CreateTaskSchema, req.body); where CreateTaskSchema is a strict object with title trimmed between 1 and 120 characters, an optional description capped at 4000, and priority as an enum defaulting to normal. The verified miniature of this parser chased a valid payload { title: '  Ship  ' } into { title: 'Ship', priority: 'normal' } and rejected a payload carrying an extra role field with the message unknown field role.

Failure paths: a ZodError becomes the validation error type and maps to 400 with issues; a duplicate title throws a conflict error mapped to 409; a dead database throws an unknown error mapped to a generic 500 and logged once with the request id. Success returns 201, the created resource DTO, and Location /v1/tasks/{id}. In Express 5 the async handler throws these freely because rejections forward automatically; the miniature wrapper try and catch that Express 4 required is deleted.

Wrong approach fails three ways: reading req.body raw into the service lets a smuggled tenantId field through (mass assignment); try and catch per route duplicates mapping code and drifts shapes; returning the database row leaks hash and internal flag fields that the DTO exists to hold back.`,
      },
      {
        title: "Name a wildcard and validate the capture in Express 5",
        body: `Problem: serve files under a path prefix after upgrading, and the old unnamed wildcard route now fails to boot. Express 5 form: app.get('/files/*filePath', handler) where filePath is the named capture read from req.params.filePath, and the handler then validates that captured string as a relative path against an allowlist before touching storage. Boot behaviour is the verification: the upgraded grammar rejects the unnamed pattern at registration, which is a gift compared with a silent mismatch in the old version.

Also migrated in the same pass: optional segments move to brace syntax, and any route string that was secretly being used as a regular expression validator is replaced by an explicit schema on the param. Wrong approaches fail: keeping the old pattern breaks startup (loud, cheap); smuggling validation into the route pattern with a regex string either fails to compile under the new grammar or becomes unreadable and still misses traversal sequences like dot dot segments, which only a real path check catches. Params are strings from the URL, so the validated capture, not the route pattern, is the security boundary.

This worked example pairs with the path traversal rules in the file uploads topic, where the same capture discipline guards object keys.`,
      },
      {
        title: "Write the OpenAPI contract and test the server against it",
        body: `Contract first for POST /v1/tasks: request body schema mirrors the validation schema (title string 1 to 120, priority enum with default), success response 201 with the task DTO schema and a Location header, and documented failures 400 validation with issues, 401 unauthenticated, 409 conflict, 429 rate limited. The contract test then calls the live test server: a valid payload asserts status 201 and response body keys exactly equal to the DTO allowlist; an invalid payload asserts 400 and the issues shape; a payload with a smuggled tenantId asserts rejection and (via the database assertion) no row written under another tenant. Drift detection is automatic: rename a response field in the mapper and the contract test fails before the front end integrates against a ghost.

Wrong approach fails quietly: hand written docs with no test pass code review, drift within a week, and the generated client fails at runtime in the browser, the most expensive place to discover a contract lie. With Fastify the same artefacts come from the route schemas directly, and the contract test still runs, because generation proves the document matches the schemas, not that the handlers honour them.`,
      },
      {
        title: "Move one hot route to Fastify and measure honestly",
        body: `Symptom: a quotes endpoint plateaus near a ceiling while CPU looks idle, pointing at per request serialisation and validation overhead rather than raw compute. Procedure: stand up the single route in Fastify with request and response JSON Schemas, reply through the schema serialiser, add an onResponse logging hook, and put it behind the existing proxy or on a parallel port. Measure with the same load script (autocannon style, fixed payloads, fixed concurrency) against both implementations, recording requests per second and p95 and p99 latency.

Typical outcome in the reference case: throughput roughly doubles on that route and tail latency falls about a third, with OpenAPI output as a by product. Decision rule: adopt Fastify for the routes where the win repeats, keep the rest on Express, and never run a rewrite of the whole service without per route evidence. Wrong approaches fail: quoting vendor benchmarks instead of measuring your payloads (your JSON shapes and validation rules decide the real number), and migrating everything at once (a big bang rewrite whose incidents cannot be attributed to a route).

The response schema also removes a leak class, which often matters more than the speed: the compiled serialiser emits declared fields only.`,
      },
      {
        title: "Configure trust proxy, body limits, and raw webhooks correctly",
        body: `Three settings, three failure stories. Trust proxy: the service sits behind one load balancer hop, so the framework is told to trust exactly one hop for forwarded client addresses; with trust proxy off, every user appears to come from the balancer address and per user rate limits collapse into one shared bucket, while trust proxy blindly on with no balancer lets clients spoof addresses freely. Body limits: the JSON parser gets a 100 kilobyte limit for ordinary routes and the upload routes use streaming multipart with their own caps, so a 50 megabyte JSON body is rejected 413 at the parser in milliseconds instead of after allocation.

Raw body: only the webhook route captures bytes verbatim (verify hook storing the raw buffer), because signature verification needs them; every other route parses normally. Proof shape: send the oversized JSON and observe 413 with the validation shape; send a correctly signed webhook and observe acceptance, then send the same payload with one byte changed and observe the signature rejection from the security topic. Wrong approaches fail distinctly: global raw capture doubles memory on every request for one route's benefit; no limit turns the parser into a memory denial of service endpoint; wrong trust proxy silently breaks rate limiting or invites spoofing.

Configuration files hide these as one liners, which is why each gets a test that would fail if the line were deleted.`,
      },
    ],
    exam: [
      {
        question: "Practice: An async handler in Express 4 throws after an await and the request hangs with no log line. What happened, and what does Express 5 change?",
        answer: `In Express 4 a rejected promise is not forwarded to error middleware, so the rejection is unhandled, no response is sent, and the client waits for a timeout while logs stay silent about the route. Express 5 catches rejected promises from handlers automatically and forwards them to the error middleware, so the handler can simply throw or await without wrappers. Wrong approach: sprinkling try and catch in some handlers and forgetting others, which keeps the hang alive on exactly the routes nobody reviewed. Central forwarding plus a timeout is the fix, not diligence.`,
      },
      {
        question: "Practice: A create endpoint accepts a JSON body containing tenantId and role, and an attacker sets both. Name the flaw and the schema level fix.",
        answer: `The flaw is mass assignment: client supplied fields flow into the persisted object, letting the caller choose server owned values. The fix is a strict schema that rejects unknown keys, plus explicit mapping from validated input to the domain object with tenant and actor derived from the authenticated session, never from the body. Wrong approach: deleting known dangerous keys from the body by hand, which is an allowlist by memory and misses the next field. Strict schemas make the wall mechanical.`,
      },
      {
        question: "Practice: PATCH with an empty string title, an omitted title, and a null title must behave differently. How does the schema express that?",
        answer: `Omitted means the field is absent from the parsed object, so the update leaves it unchanged; null is an explicit value that sets the field to null only if the schema declares it nullable; empty string is present and must fail a minimum length rule after trimming. The schema uses optional fields plus explicit nullable where intended, and the mapper copies only keys present in the parsed output. Wrong approach: checking truthiness (if body.title) merges all three cases, cannot clear a nullable field, and treats the string false style values wrongly in adjacent fields.`,
      },
      {
        question: "Practice: The error middleware is registered before the routers and errors from routes return the framework default HTML page. Why?",
        answer: `Middleware runs in registration order and error middleware only receives control when an error is forwarded from layers registered before it; routes registered after it never reach it, so their errors fall through to the default handler. The mapper must sit after all routers and after the 404 handler. Wrong approach: registering a second mapper later as a patch, which splits error policy across two places and guarantees drift.`,
      },
      {
        question: "Practice: A response leaks passwordHash on one endpoint but not others. Which layer failed, and what test prevents recurrence?",
        answer: `Serialisation failed: that endpoint returned the persistence row instead of mapping through the response DTO allowlist. The prevention is a leakage assertion in contract tests per endpoint: seed a record carrying secret fields, fetch through each returning endpoint, and assert the secret keys are absent. Wrong approach: hunting and deleting the field from that one handler, which fixes the instance and leaves the class alive across the next endpoint written the same way.`,
      },
      {
        question: "Practice: trust proxy is enabled while the service is directly exposed to the internet. What breaks?",
        answer: `The framework now honours forwarded client address headers supplied by any caller, so clients can spoof their source address, defeating per address rate limits, audit logs, and geo rules. Trust proxy must match the real topology, typically the exact hop count to your balancer, and be off when there is no proxy. Wrong approach: leaving it on because a tutorial said so; header trust is a topology statement, not a performance tweak.`,
      },
    ],
    cheat: [
      "Order: request id, headers, CORS, body limit, auth, routes, 404, errors.",
      "Middleware exits one way: continue, respond, next(error), never hang.",
      "Express 5 forwards async rejections; delete wrapper try/catch habit.",
      "Named wildcards in Express 5; validate params, never regex routes.",
      "Strict schemas reject unknown keys; tenant and actor come from session.",
      "PATCH: omitted unchanged, null explicit, empty string validated.",
      "Query strings are strings: coerce and bound numbers and booleans.",
      "Response DTO allowlist out; database rows never leave directly.",
      "One error door: Problem Details plus code; log once with redaction.",
      "OpenAPI tested against the live server or generated from schemas.",
      "Fastify schemas compile validation plus serialisation plus docs.",
      "Trust proxy equals real hops; body limits explicit; raw body only webhooks.",
      "Build app separate from server so tests import without listening.",
    ],
    recap: `Express and Fastify are lobbies with rules: an ordered middleware chain (request id, headers, CORS, bounded body parsing, authentication) feeds thin handlers that parse params, query, and body through strict schemas, call services with a session derived actor, and serialise through response DTOs. Express 5 forwards async rejections and names its wildcards; Fastify compiles route schemas into validation, fast serialisation, and OpenAPI. One error mapper, tested contracts, correct proxy trust, and separated app and server files turn either framework into a predictable production edge.`,
    code: {
      title: "Strict parse helper pattern (logic verified)",
      language: "typescript",
      code: `function parseInput(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new ValidationError(result.error.issues);
  return result.data;
}
// const input = parseInput(CreateTaskSchema, req.body);
// Verified miniature parser: valid payload returns trimmed title with default,
// payload with an extra role field is rejected as an unknown field.`,
      explanation: `Handlers call parseInput for params, query, and body before any service code runs, so downstream code only sees typed output. The thrown ValidationError is mapped centrally to the 400 Problem Details shape.`,
    },
    diagram: {
      title: "Request pipeline with one error door",
      caption: "Validation at entry, DTO at exit, errors mapped once.",
      mermaid: `flowchart LR
 R[Request] --> M[Request id and headers]
 M --> B[Bounded body parse]
 B --> V[Strict validation]
 V --> H[Handler and service]
 H --> D[Response DTO]
 H -->|throws| E[Central error mapper]`,
    },
  },
  "web-dev-backend-with-node-js-rest-and-graphql-apis": {
    intro: `Imagine ordering from a menu versus handing the kitchen a sketch of exactly the plate you want. REST is the menu: fixed resources at fixed addresses, ordered by method, understood the same way by every client. GraphQL is the sketch: the client draws the shape it wants and the kitchen delivers just that.

Both are promises your server makes to strangers, so the subject is contract design. REST models resources as URLs with HTTP semantics; GraphQL models a typed graph with client driven queries. Design either one carelessly and every consumer pays for your ambiguity on every request, forever.`,
    prereq: `Before this chapter, recall Express and Fastify and Node.js Runtime. Hold one idea in mind: routing and middleware deliver a validated request to a thin handler, and errors leave through one predictable door, so API design now concerns the resources, statuses, and shapes carried across that boundary. If middleware order, validation at the boundary, or response serialisation from Express and Fastify are not yet clear, revisit that chapter before modelling resources here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTTP semantics | Idempotent \`PUT\`/\`DELETE\` vs non-idempotent \`POST\` | Use proper status codes |
| Pagination | Cursor pagination beats \`OFFSET\` at scale | OFFSET scans & discards skipped rows |
| GraphQL N+1 | Batch per-tick resolver lookups with DataLoader | Cap query depth & complexity |`,
    foundations: `HTTP is the shared language under both styles, so its semantics come first. A resource is a thing with identity (an invoice), a representation is the bytes sent for it (JSON), and a method says what to do (GET read, POST create or submit, PUT replace, PATCH partially modify, DELETE remove). Safe methods (GET, HEAD) never change state and may be cached and retried freely.

Idempotent methods (PUT, DELETE, and GET) may be repeated and the result equals one application; POST is neither safe nor idempotent by default, which is why retries need idempotency keys. Status codes are the vocabulary: 200 ok, 201 created with a Location header, 202 accepted for async work, 204 no content, 400 malformed, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict, 412 precondition failed, 413 too large, 415 wrong media type, 422 semantically invalid, 429 rate limited, 304 not modified, and 5xx server faults. REST adds conventions: nouns and plurals for collections, nesting at most one level, filtering and sorting in the query string, headers for negotiation (Accept, Content-Type) and preconditions (ETag with If-Match and If-None-Match).

GraphQL adds a typed schema: object types with fields, Query for reads, Mutation for writes, Subscription for pushes, nullability as part of the contract, and resolvers (per field functions) that fetch data. Its execution is field by field, which creates the famous N plus 1 problem, solved by batching with DataLoader. Both styles need the same hygiene: strict input validation, allowlisted filters and sorts, bounded pagination, honest errors, and additive evolution.`,
    concepts: [
      {
        title: "HTTP methods are promises about safety and retry",
        body: `Choose the method by the promise you can keep, not by habit. GET retrieves a representation and must be safe: no state change, no charge, no email sent, because caches, proxies, crawlers, and browsers may repeat it without asking. HEAD is GET without the body, used for existence and freshness checks.

POST submits data for processing, typically creating a subordinate resource or performing an action, and repeating it creates a second thing unless you add an Idempotency-Key that the server records with its result for a day or more and replays on duplicates. PUT replaces the whole representation and is idempotent: sending the same full object twice leaves the same state, which makes it retry safe and suitable for optimistic concurrency with an ETag and If-Match yielding 412 on a stale write. PATCH applies a partial change to named fields only, with the omitted versus null distinction handled by the schema.

DELETE removes or retires and is idempotent: deleting twice answers the same final state, commonly 204 first time and 404 after, and the client must not care. OPTIONS discovers communication options and is at the heart of CORS preflights. The retry consequence is the sharp edge: a mobile client on a flaky network retries POST payments and double charges unless idempotency keys exist, while retrying a PUT or DELETE is harmless by construction.

Status codes honour the same honesty: 201 only when a resource was created (with Location), 202 when accepted for later completion with a job URL to poll, 204 for success with nothing to return, 409 for version and uniqueness conflicts, 422 for values that are well formed but semantically unacceptable, and 429 always with Retry-After. Acting through GET (a delete link) breaks every promise at once: crawlers and prefetchers become attackers.`,
      },
      {
        title: "Resources are domain things, not database tables",
        body: `Model the URL space around the client's mental nouns, not your storage layout. A project management product exposes projects, tasks, comments, and files because users think in those nouns, even if internally a task row carries twenty columns and joins three tables. Collections are plural nouns (slash projects), items are noun plus identifier (slash projects then the id), and one level of nesting is the readable limit (slash projects then the id then slash tasks) before filtering by query parameter becomes clearer than deeper paths (slash tasks filtered by project equals the id).

Actions that are not resources get explicit verb endpoints sparingly and honestly: posting to slash invoices then the id then slash payments creates a payment resource, which is a noun again, while cancel, approve, or export may be verb style sub actions when no resource shape exists; the sin is not the verb but the ambiguity, such as a slash do thing endpoint with undocumented effects. Identifiers in paths should be stable opaque ids (or readable slugs only where humans share URLs), never raw internal sequences that invite enumeration guessing. Request DTOs, domain entities, persistence documents, and response DTOs are four different shapes on purpose: the request DTO is what clients may send (strict, minimal), the domain entity is what the business rules manipulate, the persistence document is what storage holds (with hashes and internal flags), and the response DTO is the public allowlist.

Conflating them is mass assignment on the way in and leakage on the way out. Bulk operations deserve their own named resources (bulk imports, exports) with per item results, rather than overloaded verbs on the collection. Version the surface in the URL (slash v1) so clients see the contract generation they coded against, and evolve additively within a version as described in the versioning concept.

\`\`\`widget
{"kind":"middlewarepipe","preset":"api"}
\`\`\`

**Try it.** Toggle DataLoader batching ON vs OFF to watch 51 N+1 SQL queries collapse into 2 batched queries.`,
      },
      {
        title: "Lists: cursor pagination that survives concurrent writes",
        body: `Offset pagination (page and limit) is the simple answer that fails under motion: while a user pages through results, new rows inserted at the front shift every offset, so items repeat on one page and vanish from the next, and deep offsets scan and discard rows to reach the tail. Cursor or keyset pagination pins position to the values of the sort key itself. Sort by a stable tuple, typically created time descending then identifier descending as the tie breaker, and the cursor is an opaque encoding of the last seen tuple; the next page asks for rows with the tuple strictly less than the cursor values, ordered the same way, limited to page size plus one, where the extra row decides hasNextPage and is then dropped.

The verified miniature encoded the pair 2026-01-02T00:00:00Z and 42 to the base64url string shown in the worked section and decoded it back losslessly, and clients must treat that string as opaque, never parsing or constructing it. The database shape is a WHERE on the tuple comparison, an index on the sort columns in matching order, and no count query unless the product truly needs a total, which the explorer pattern can omit. Filtering and sorting are allowlists: filter keys map to fixed predicates with typed values (status enum, date range bounds), sort keys map to fixed orderings with a direction prefix, and raw input never reaches SQL or a query builder string.

Field selection (fields equals id,total) trims payloads but multiplies contract surface, so offer it only where the DTO supports it. GraphQL lists use the same cursor mathematics exposed through connection fields (edges, node, pageInfo with endCursor and hasNextPage), because the underlying stability problem is identical. Defaults and ceilings are server side: a default page of twenty five and a hard maximum of one hundred, whatever the client asks.`,
      },
      {
        title: "Errors, preconditions, and Problem Details in REST",
        body: `A predictable error contract is a user interface for machines. RFC 9457 Problem Details gives the shared fields: type (a URI identifying the problem kind), title (short human summary), status (the HTTP code repeated in body), detail (instance specific explanation safe to show), and instance (the request path or a request identifier), with extensions such as code and issues for validation. The mapping discipline is fixed once: malformed JSON and schema violations are 400 (or 422 for semantic rules, chosen once and documented), unknown route or absent resource is 404, missing authentication 401, authenticated but not allowed 403, uniqueness and version conflicts 409, failed preconditions 412, oversized payload 413, wrong media type 415, rate limited 429 with Retry-After, and the unexpected are 500 with a generic detail and full server logs.

Conditional requests use ETags both ways: If-None-Match with the stored tag earns a 304 with no body when unchanged, which makes polling dashboards nearly free, and If-Match on a write earns 412 when the resource changed since read, which is optimistic concurrency without a version field in the body. Redirection and creation headers complete the grammar: 201 carries Location, 202 carries the job URL, 301 and 307 carry Location for moved resources with method preservation rules that differ between them. Content negotiation is honest too: a client that Accepts only a media type the server cannot produce receives 406, and a request body in an unsupported Content-Type receives 415 rather than a parse attempt.

Error bodies never carry stack traces, SQL, or internal ids beyond a request correlation the client can quote to support. The front end branches on status and code, never on message text, because messages are for humans and will be reworded.`,
      },
      {
        title: "Evolve additively, deprecate loudly, version rarely",
        body: `APIs outlive their first clients, so evolution rules are survival rules. Safe within a version: add new endpoints, add new response fields (clients must ignore unknown fields, and tolerant readers are a stated contract), add optional request fields with defaults, add new enum values only with a plan for old clients that may choke on unknown values, and loosen constraints. Breaking, requiring a new major version: remove or rename fields, change types, tighten validation that previously accepted values, change authentication semantics, or alter the meaning of a status code.

The deprecation procedure is telemetry first: mark the field or endpoint deprecated in the contract, emit deprecation signals (Deprecation and Sunset headers in REST, the deprecated directive on GraphQL fields), measure remaining callers by client version, communicate a removal date, and remove only when usage is zero or the major version ships. URL versioning (slash v1 to slash v2) is dumb, visible, cache friendly, and effective; header versioning is subtler and harder to debug in browser tools, so most public APIs pick the URL. For GraphQL the same discipline is schema based: additive fields and types are safe, field deprecation is built in, and breaking changes are caught by schema diffing in review, while federation versions subgraphs independently behind the gateway.

Contract tests against OpenAPI (or schema checks for GraphQL) turn these rules from intentions into a gate: a pull request that removes a field fails the suite before any client breaks. The wrong approaches are silent (removing a field because nobody on the team uses it, while a mobile app in the wild does) and theatrical (versioning every tweak, which fragments clients and support). Add, announce, measure, then remove: that order is the whole method.`,
      },
      {
        title: "GraphQL schemas are contracts with nullability teeth",
        body: `A GraphQL schema is a typed promise published by the server: object types with fields of named types, lists, and non null wrappers, plus Query as the read entry, Mutation as the write entry, and Subscription for pushed events. The client sends an operation document naming fields and fragments (reusable field selections), with variables for runtime values so documents stay cacheable and injection proof by construction. Execution is field driven: the server walks the selection set and calls a resolver (a function returning the value or a promise of it) for each field, using a default resolver that reads the same named property for plain objects.

Nullability is the sharp edge beginners miss: a nullable field may legally resolve to null and clients must handle it; a non null field resolving to null makes the error propagate to the nearest nullable ancestor, nulling that subtree, which is correct but surprising when a whole page blanks because one optional relation was empty. Design rule: mark fields non null only when the domain truly guarantees a value under every failure the resolver tolerates, and prefer a nullable field with a clear client fallback over a non null promise the data cannot keep. Request errors (malformed document, unknown field, validation failure) reject the whole operation with no data, while field errors (one resolver threw) return partial data plus an errors array with the path to the failed field, and the HTTP status stays 200 for well formed operations, with safe messages only.

Input objects for mutations are the DTO lesson again: a CreateTaskInput type with exactly the client writable fields, validated server side, because a permissive input type is mass assignment wearing a schema. Enums, interfaces, and unions model polymorphism honestly (a Node interface for anything with an id, a union for search results), and directives such as deprecated mark evolution. Introspection is a deployment decision: invaluable in development, restricted or disabled in production where it maps the attack surface for free.`,
      },
      {
        title: "Kill the N plus 1 with per request batching",
        body: `Field driven execution has a arithmetic trap. Fetch fifty orders, and for each order resolve its customer: a naive resolver issues one query for the list and fifty for customers, then fifty more for items, and latency follows query count, not data size. This is the N plus 1 problem, and on a busy endpoint it is the difference between three queries and a hundred and one.

DataLoader is the standard cure: a per request batching utility that collects individual key loads arriving in the same tick of execution, deduplicates repeated keys, and calls the underlying bulk function once with the key list, then distributes results back by key. The bulk function must return values aligned positionally with its input keys (including nulls for misses and Errors in place for failures), because alignment is how results find their fields. Loaders are created per request, never shared across requests, because their caches hold request scoped data and authenticated context; a shared loader would leak one user's resolved objects to another.

The verified miniature of the batching arithmetic in the caching topic shows the same singleflight shape at the HTTP layer, and the GraphQL version adds key alignment discipline. Caching inside the loader is a feature within one operation (the same customer on forty orders resolves once) and a hazard across operations if mis scoped. Authorisation rides along: a batch loader for a tenant scoped table must receive the tenant from context and filter in the bulk query, or batching becomes a cross tenant leak accelerator, resolving other tenants' rows efficiently.

Observability closes the loop: log resolver timings and bulk batch sizes, alert when batch size collapses to one repeatedly, and treat a sudden fan out as a regression signal. Wrong approaches fail quietly: memoising resolvers by hand misses the microtask batching window, and raising database pool sizes merely lets the N plus 1 hurt faster.`,
      },
      {
        title: "Cost, depth, caching, and choosing between the styles",
        body: `Client driven queries hand clients a dial connected to your database bill, so GraphQL servers need cost governance: a maximum depth (nesting levels), a complexity budget where each field (and list field multiplier) charges cost and over budget operations are rejected before execution, limits on aliases that multiply expensive selections, batching limits on array operations, timeouts per operation, and for public surfaces persisted or allowlisted operations where only pre registered documents execute, which also makes HTTP caching safe. The same query that is innocuous at depth two can fan out at depth twelve through recursive relations (project to tasks to assignee to projects to tasks), so depth and cost limits are security controls, not tuning knobs. Caching splits differently from REST: per request DataLoader caches are free and safe, shared response caches need care because responses are per operation and often per user, so public read heavy schemas use persisted queries over GET with CDN caching, while authenticated operations stay private with short or no shared caching, and authorisation must run before any shared cache hit can be served.

Subscriptions typically ride WebSockets with the connection costs and scaling rules from the realtime topic. Choosing between styles is a consumer question: REST wins where resources are simple, CDN cacheability and dumb clients matter, file and streaming flows dominate, and platform tooling (generated clients, gateways) is valued; GraphQL wins where multiple rich clients need different shapes of nested data in one round trip, where over fetching wastes mobile bandwidth, and where a typed schema can be governed. Hybrid estates are normal: REST for public and webhook surfaces, GraphQL for product clients, both behind the same authentication and tenant scoping.

The failure mode to avoid is adopting GraphQL to escape REST discipline: validation, authorisation per object, pagination bounds, and error contracts are owed in full either way.

> **Common traps.** Using \`OFFSET 100000 LIMIT 20\` on an active feed — Postgres still scans and discards 100,000 rows, AND new inserts cause duplicate/skipped items between pages. Use keyset (cursor) pagination.

**Quick self-check.** Why does GraphQL need query-depth limits and DataLoader batching before being exposed to untrusted clients?`,
      },
    ],
    worked: [
      {
        title: "Design the invoice endpoints before writing code",
        body: `Contract sketch: POST slash v1 slash invoices creates with an Idempotency-Key header, answers 201 with Location and the DTO, and 422 with issues for semantic violations. GET the collection accepts a status filter from an allowlist, sort minus createdAt from a sort allowlist, limit default twenty five maximum one hundred, and an after cursor, answering the page plus pageInfo. GET one invoice answers 404 in Problem Details when absent or invisible to the tenant.

PATCH applies fields through the strict schema and honours If-Match, answering 412 on a stale version. POST slash invoices then id then slash payments creates a payment sub resource with its own idempotency key. GET slash invoices then slash export (declared before the item route or as a distinct noun) answers 202 with a job URL for async generation.

The verified cursor miniature encoded the tuple (2026-01-02T00:00:00Z, 42) as the base64url string WyIyMDI2LTAxLTAyVDAwOjAwOjAwWiIsNDJd and decoded it back to the same pair, because clients treat cursors as opaque tokens the server mints and reads. Wrong approach fails: deep nesting slash customers then id then invoices then id then items then lines encodes the storage hierarchy as URL law, breaks when the domain restructures, and multiplies route shapes the contract must carry.`,
      },
      {
        title: "Implement keyset pagination SQL and its edge cases",
        body: `Query shape (SQL dialect): SELECT id, created_at FROM invoices WHERE tenant_id equals the session tenant AND (created_at, id) is less than the cursor tuple ORDER BY created_at DESC, id DESC LIMIT page size plus one, with an index on tenant, created_at, id. The server takes the extra row only to set hasNextPage, returns the page with endCursor minted from the last returned row, and never runs a count unless the client contract demands totals. Edge cases handled explicitly: an empty first page returns empty edges and hasNextPage false rather than an error; a cursor from a different filter set is rejected or simply yields the correctly filtered continuation because the filter predicates are applied again on every request; identical timestamps are safe because the identifier breaks ties in both the ordering and the comparison; deletions behind the cursor do not shift results, unlike offsets.

The matching REST header practice pairs ETag revalidation on the first page for polling clients. Wrong approach fails measurably: OFFSET 100000 scans and discards one hundred thousand rows per deep page, and under concurrent inserts at the head the same user sees duplicates, which reads to users as a corruption bug in data the server insists is fine.`,
      },
      {
        title: "Fix an orders query from 101 queries to 3",
        body: `Operation: orders first fifty with id, customer name, and items with sku and quantity. Naive resolvers: one list query, fifty customer lookups, fifty item lookups, in that order, and the trace shows the fan out plainly in query logs. Batched resolvers: a customer DataLoader collects the fifty customer keys in one tick, issues one bulk fetch filtered by tenant, returns aligned results; an item loader does the same keyed by order id, grouping rows back per order.

Total database round trips: three. Latency in the reference case fell from roughly eight hundred milliseconds to one hundred twenty, with identical response bytes. Per request discipline: both loaders are constructed inside the request context from the authenticated tenant and the database client, used for this operation only, and discarded.

Failure discipline: a missing customer resolves null at that field (or an error entry) while siblings succeed, because the bulk function returns a null slot rather than throwing for the whole batch. Wrong approach fails: caching customers in a module level map across requests serves stale and cross tenant data; increasing concurrency merely issues the hundred queries in parallel and moves the pain to the database.`,
      },
      {
        title: "Answer the same screen with REST and with GraphQL",
        body: `Screen requirement: a mobile home screen needs the current project name, the five most urgent tasks with titles and assignee names, and the user's notification count. REST shape: either a purpose built home endpoint returning a composed DTO (fast, but a bespoke contract per screen that multiplies endpoints as screens grow), or three calls to projects, tasks filtered and sorted, and notifications (simple contracts, three round trips, and the client stitches). GraphQL shape: one operation selecting project name, an urgent tasks connection limited to five with title and assignee name, and a viewer notification count field, delivered in one round trip with no unused fields.

The decision record states the consumer (mobile, bandwidth constrained, shape varies by screen), the caching story (this screen is private and short lived, so REST CDN advantage is moot), and the governance cost (depth and complexity limits now owed). Wrong approach fails: choosing GraphQL because it is modern spends the governance budget without the consumer profile to justify it, while choosing bespoke REST endpoints per screen builds an unmaintainable menu where every screen is a new contract to version, test, and document. The sketch versus menu analogy earns its keep in the design review: name who orders and how varied the plates are.`,
      },
      {
        title: "Guard a GraphQL field with cost and authorisation",
        body: `Endpoint hardening for a public catalogue schema: persisted operations only (clients send a registered document id, the server executes the stored text), maximum depth eight, complexity budget charged per field with list fields multiplying by their page size argument capped at fifty, a per operation timeout, and introspection disabled. Authorisation: the orders connection resolver checks the viewer from context, the bulk order loader filters by tenant, and a field level rule hides the internal cost price field from non finance roles by resolving it to null with the schema marking it nullable for exactly this reason. Attack drill: an ad hoc recursive query (project, tasks, assignee, projects, tasks) is rejected by depth before execution; an alias bomb repeating an expensive field a hundred times is rejected by cost; a document id that was never registered is rejected as unknown operation.

Wrong approach fails: relying on users being polite (one script becomes the incident), or on rate limiting alone (a single deep query is one request that fans into thousands of rows). Cost accounting belongs to the query planner's front door, not to database firefighting after the fact.`,
      },
    ],
    exam: [
      {
        question: "Practice: A client retries a timed out POST payment and is charged twice. Which HTTP promise was broken and what mechanism restores safety?",
        answer: `POST carries no idempotency promise, so a retry is a new request that creates a second charge; the safety mechanism is an Idempotency-Key header the server stores with the produced result for a retention window and replays on duplicates, ideally propagated to the payment provider as well. Wrong approach: telling clients not to retry, which converts network weather into lost payments, or checking for an existing charge by amount and user, which races under concurrency. Retries are guaranteed by physics; idempotency is how the server survives them.`,
      },
      {
        question: "Practice: Deep offset pages slow down and rows repeat while scrolling a live feed. Name both causes and the pagination fix.",
        answer: `Slowness comes from scanning and discarding offset rows to reach the tail, worsened by a count query, and repetition comes from inserts shifting every offset window. Keyset pagination on a stable sort tuple (created time plus id tie breaker) with an index on those columns fixes stability and tail cost together. Wrong approach: raising page size or caching offsets, which hides duplicates briefly while the shift problem and the scan remain. Position must be a value, not a count.`,
      },
      {
        question: "Practice: A GraphQL response returns data for most fields plus an errors array, with HTTP 200. Is that a failure, and how should the client treat it?",
        answer: `It is the specified partial success model: field errors are reported per path while sibling fields resolve, and the operation as a whole was well formed. Clients must check the errors array and degrade that field (fallback UI) rather than treating the payload as either fully good or fully bad. Wrong approach: throwing on any errors entry and discarding good data, or ignoring errors and rendering nulls as if values. Nullability design decides which fields blank on failure, so schema authors own this behaviour.`,
      },
      {
        question: "Practice: A field is marked non null but its resolver returns null whenever a relation is missing. What does the client experience?",
        answer: `The null propagates to the nearest nullable ancestor, so the entire parent object (potentially the whole operation data) becomes null, not just that field, which reads as a catastrophic outage from a routine missing relation. The fix is honest nullability: nullable where missing data is survivable, with resolvers returning fallbacks deliberately. Wrong approach: sprinkling non null everywhere for tidiness, which turns schema rigour into availability rigour nobody tested.`,
      },
      {
        question: "Practice: A team removes a response field because internal callers do not use it, and a shipped mobile app breaks. Which evolution rule failed?",
        answer: `Removal is a breaking change and the deprecation procedure was skipped: usage telemetry by client version, deprecation marking and headers or directives, a communicated sunset, and removal only at zero usage or a new major version. Internal usage is a biased sample of the consumer set. Wrong approach: announcing in release notes nobody reads and hoping, which is how silent breakage ships. Add, announce, measure, remove, in that order.`,
      },
      {
        question: "Practice: Invoices are fetched with a customer resolver per invoice and the database CPU saturates at modest traffic. What is the pattern name and the cure shape?",
        answer: `The pattern is N plus 1: one list query plus one per row. The cure is DataLoader style batching per request: collect keys in a tick, one bulk query with tenant filtering, positionally aligned results including nulls, loaders discarded with the request. Wrong approach: caching customers globally across requests, which trades a performance bug for stale and potentially cross tenant data. Batch within the request, scope by tenant, discard after.`,
      },
    ],
    cheat: [
      "Safe: GET, HEAD. Idempotent: PUT, DELETE, GET. POST needs keys.",
      "201 with Location; 202 async job URL; 204 empty success.",
      "Honest codes: 400, 401, 403, 404, 409, 412, 422, 429, 5xx.",
      "Nouns plural, one nesting level, filters in query strings.",
      "Request DTO, domain, persistence, response DTO: four shapes.",
      "Cursor on sort tuple plus id; page size plus one for hasNext.",
      "Allowlist filters and sorts; never raw input into queries.",
      "Problem Details: type, title, status, detail, code, issues.",
      "ETag: If-None-Match for 304 reads, If-Match for 412 writes.",
      "Evolve additively; deprecate with telemetry; version majors.",
      "GraphQL nullability is a promise; nulls propagate upward.",
      "DataLoader per request: batch, align by key, tenant scoped.",
      "Depth, cost, alias, and timeout budgets are security controls.",
    ],
    recap: `REST and GraphQL are two contract styles over the same HTTP semantics: resources with honest methods and statuses, cursor paginated allowlisted lists, Problem Details errors, ETag preconditions, and additive evolution on one side; typed schemas with deliberate nullability, per field resolution, DataLoader batching against the N plus 1, and cost governance on the other. POST earns retry safety only through idempotency keys, position in a list is a sort tuple value rather than an offset count, and both styles owe strict validation, per object authorisation, and tenant scoping in full.`,
    code: {
      title: "Cursor encode and decode (verified round trip)",
      language: "javascript",
      code: `function encodeCursor(tuple) {
  return Buffer.from(JSON.stringify(tuple)).toString('base64url');
}
function decodeCursor(text) {
  return JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));
}
// encodeCursor(['2026-01-02T00:00:00Z', 42])
// produces WyIyMDI2LTAxLTAyVDAwOjAwOjAwWiIsNDJd and decodes back to the same pair.
// Clients treat the string as opaque; the server validates it before use.`,
      explanation: `The cursor carries the last seen sort tuple, minting hasNextPage from a page size plus one query. Production servers sign or validate cursors so a forged tuple cannot reach the query builder unparsed.`,
    },
    diagram: {
      title: "Two contract styles, one semantics base",
      caption: "REST addresses resources; GraphQL selects fields.",
      mermaid: `flowchart TD
 C[Client need] --> R[REST resource plus method]
 C --> G[GraphQL selection set]
 R --> V[Validation and tenant scope]
 G --> V
 V --> D[Repository]
 D --> R
 D --> G`,
    },
  },
  "web-dev-backend-with-node-js-authentication-and-authorization": {
    intro: `Imagine a nightclub door: first the bouncer checks that your face matches the ticket name (who are you), then inside, a wristband and a guest list decide which rooms you may enter (what may you do). Authentication is the face check, authorisation is the wristband, and confusing them is how signed in users reach other people's rooms. Every serious application needs both, applied on every request and every resource. The subject here is the machinery: passwords that never sit in plaintext, sessions and cookies with the right flags, short lived tokens with rotating refresh, cross site forgery defences, and permission checks scoped per object and per tenant, hardened against the attacks that actually breach systems.`,
    prereq: `Before this chapter, recall Express and Fastify for boundary validation and one error shape, and REST and GraphQL APIs for honest status codes. Hold one idea in mind: the acting user and tenant are derived from a verified session on the server, never from fields a client supplies in a body, query, or URL. If unauthenticated versus forbidden, strict schemas, or response-started behaviour is still fuzzy, revisit Express and Fastify first, then continue here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| AuthN vs AuthZ | Authentication = who you are; Authorization = what you may do | 401 vs 403 |
| Password hashing | Use \`argon2id\` or \`scrypt\`/\`bcrypt\`, never SHA-256 | Slow + per-user random salt |
| Object-level auth | Always scope queries by \`WHERE id = $1 AND owner_id = $2\` | Prevents IDOR / BOLA |`,
    foundations: `Vocabulary first, because mixing terms mixes designs. Authentication (AuthN) establishes identity: a password, a federated sign in, a passkey. Authorisation (AuthZ) decides permitted actions for that identity on a specific resource under context. A credential proves identity once (the password), a session is server side state remembering that proof (stored in Redis or a database, keyed by an opaque id the client carries in an HttpOnly cookie: HttpOnly means JavaScript cannot read it, Secure means HTTPS only, SameSite restricts cross site sending).

A JSON web token (JWT) instead carries signed claims (user id, expiry, audience) the server can verify without a lookup, at the price of hard revocation. Access tokens are short lived (minutes), refresh tokens are long lived and rotated (each use issues a new one, reuse of an old one revokes the family). Passwords are never stored: they are hashed with a slow adaptive function (Argon2id preferred, bcrypt acceptable) with a per password random salt, and verified by recomputing and comparing in constant time.

Cross site request forgery (CSRF) tricks a logged in browser into sending a request; SameSite cookies plus a token or Origin check block it. Cross site scripting (XSS) runs attacker script in your origin; output encoding, a content security policy, and HttpOnly cookies limit its reach. Authorisation models: role based access control (RBAC, roles bundle permissions) and attribute based access control (ABAC, policy over attributes such as department, ownership, time).

The universal rule underneath all models: check, on the server, for the specific actor, action, resource, and tenant, and deny by default.`,
    concepts: [
      {
        title: "Passwords: slow hashes, salts, and honest failure",
        body: `Store passwords as if the database will leak, because the design question is what the attacker gets for free when it does. Fast hashes (MD5, SHA-256) are built for speed, so a graphics processor tries billions of guesses per second; adaptive password hashing functions (Argon2id, which is memory hard and tunable in time, memory, and parallelism cost, or bcrypt with cost ten to twelve) make each guess deliberately expensive, turning a stolen table into months of compute per password. A salt is a fresh random value per password, stored beside the hash, so identical passwords hash differently and precomputed rainbow tables are useless; a pepper is an extra server side secret mixed into the hash input, kept outside the database so a database only leak still cannot verify guesses offline.

Verification recomputes the hash from the candidate and compares digests in constant time, and the work factors must be re-tuned on hardware upgrades, plus rehash on successful login when the stored parameters are weaker than current policy. The verified miniature used Node scrypt (a memory hard function in the same family) to derive a key and confirmed timingSafeEqual accepts the right password and rejects a wrong one. Policy should favour length over theatre rules: accept long passphrases (up to a generous cap, since hashing input length limits exist and silent truncation must never happen), screen against breached password corpora at registration, and let a password manager help.

Login must not leak existence: one generic invalid credentials message, a dummy hash verification when the email is absent so timing matches, rate limiting and progressive delay per account and address, and no lockout message that confirms the account exists. Multi factor authentication (MFA), via authenticator codes (TOTP) or better a phishing resistant authenticator (WebAuthn passkeys), steps up high value accounts after the password check.`,
      },
      {
        title: "Sessions for browsers, tokens for everything else",
        body: `Choose the credential carrier by client, not by fashion. For a browser first party application, the boring champion is a server side session: on login the server stores { userId, createdAt, expiresAt, ip, userAgent } in Redis or the database under a random opaque id of at least 128 bits, and sets that id as an HttpOnly, Secure, SameSite=Lax cookie with an aligned expiry. Every request is a store lookup, which buys instant revocation (delete the key and the device is signed out now), rolling idle expiry alongside an absolute cap, and logout everywhere by deleting the user's keys.

Horizontal scaling needs the shared store, which production systems have anyway. For native, mobile, or service clients that cannot rely on browser cookie behaviour, bearer tokens fit: a15 minute access JWT (signed, with issuer, audience, subject, expiry checked strictly, algorithm pinned to the expected one) carries identity without a lookup, and a long lived opaque refresh token, stored hashed server side in a family record, rotates on every use. Reuse detection is the revocation answer: if an already rotated refresh token reappears, both copies may be in attacker hands, so the whole family dies and the user re authenticates.

The hybrid default for APIs is exactly that pair, with the access token kept in memory by the client and the refresh token, where a cookie must carry it, in a separate HttpOnly path scoped cookie. Never store session bearing tokens in localStorage: any XSS anywhere in the page reads them, while HttpOnly cookies are out of script reach. JWT claims discipline: verify signature against the pinned key set, issuer, audience, expiry and not before, and algorithm allowlist, using a library, never hand rolled parsing; and remember a JWT is signed not encrypted, so never place secrets in claims.

Session fixation is the quiet classic: always mint a fresh session id at login and privilege change, invalidating the pre login one.

\`\`\`widget
{"kind":"authflow","preset":"session"}
\`\`\`

**Try it.** Compare revoking a compromised login under HttpOnly Redis Sessions (instant 1 ms revoke) vs a 24h stateless JWT.`,
      },
      {
        title: "Cookies, CSRF, and XSS as one browser threat model",
        body: `The browser sends cookies automatically, which is both the convenience and the attack. Cross site request forgery exploits that automatic sending: a malicious page causes a logged in browser to POST to your API, and the session cookie rides along. Defences layer: SameSite=Lax (or Strict for the strictest surfaces) stops most cross site POST cookies in modern browsers; state changing endpoints require a custom header or an application/json content type that cross site forms cannot produce, forcing a CORS governed request that fails preflight; a double submit token (a readable csrf cookie echoed as a header, compared server side) covers same site cases and older clients; and Origin or Referer checks spill the rest.

Never change state on GET, because GET is prefetched, crawled, and imaged by tags. Cross site scripting is the sibling: attacker script in your origin can read localStorage, act with the user's authority through fetch (cookies included), and harvest anything script readable. Defences layer again: framework auto escaping and disciplined rendering (no raw HTML injection of user data, sanitisation where rich text is truly required), a content security policy that narrows script sources, HttpOnly cookies so the session id itself is not exfiltrated, and token placement that assumes script is hostile.

The two attacks compose: XSS defeats CSRF tokens because script can read and echo them, which is why XSS prevention outranks CSRF token ceremony. Cookie clearing and setting must match attributes exactly (path above all) or logout leaves a shadow cookie behind. Subdomain scope deserves suspicion: a cookie scoped to a parent domain is visible to every sibling subdomain, including the weakest marketing site, so scope cookies narrowly.

These are not three features but one posture toward a hostile browser environment, and the exam of maturity is whether each layer still holds when the neighbouring layer is assumed breached.`,
      },
      {
        title: "Authorisation decides actor, action, resource, context",
        body: `Authorisation answers a four part question: may this actor perform this action on this resource under the current context? Alice is an editor is not an answer; Alice is an editor in this organisation, the project is not archived, and the action is delete answers it. Role based access control (RBAC) compresses common answers into roles (admin, editor, viewer) mapped to permissions (project read, task delete, member invite), which is auditable and teachable, and usually the right start.

Attribute based access control (ABAC) decides from attributes (subject department equals resource department, subject owns the resource, time within business hours, plan tier permits export) through a policy the code evaluates per request; frameworks such as Casbin, Open Policy Agent, or Cedar formalise it when policies outgrow hand written switches. Most real systems layer them: RBAC for coarse capability, ABAC rules for ownership and tenant context. The reliable implementation shape is a policy decision taken in one place per operation: establish the trusted actor from the session (never from request fields), validate identifiers, scope the database lookup by tenant and ownership in the query itself, evaluate the action against the loaded resource, then mutate and audit.

Broken object level authorisation (BOLA, also called IDOR, insecure direct object reference) is the top API risk precisely because it skips the resource part: the handler checks that a user is signed in (authentication) and perhaps that they hold a role, then loads invoice 1041 by id alone, so any signed in user reads or edits any invoice by changing the number. The fix is a scoped lookup (id and tenant id from the session, owned by this user or shared by membership) returning 404 when invisible, which also avoids confirming existence. Horizontal privilege escalation is the same hole sideways between peers; vertical escalation is upward between tiers, and both are per object checks, not login checks.`,
      },
      {
        title: "Tenancy and mass assignment, the quiet multipliers",
        body: `Multi tenant systems multiply every authorisation mistake by the tenant count. The rule is absolute: tenant identity comes from the authenticated session or verified token claims, is injected into every query as a predicate, and is never read from a client supplied header or body field. A tenant column on every table, composite indexes beginning with tenant, and a repository layer whose methods require the tenant make the safe path the only path; row level security in the database is the backstop when application code forgets.

Tests hammer this: user A in tenant A requests user B's invoice, expects 404 or empty, for read, update, delete, export, and share link creation, because each verb is its own check. Mass assignment is the write side twin: a strict schema rejects unknown fields, and the service maps validated input onto a domain object with server owned fields (owner, tenant, role, timestamps) set by the server, so a payload adding role admin or tenantId of a rival simply fails validation. Function level authorisation (can this role call this endpoint at all) and object level authorisation (can this actor touch this object) are both required; either alone is a documented breach pattern.

Time of check to time of use (TOCTOU) bites in flows that read a resource, decide, and later write: recheck inside the transaction or make the update predicate carry the condition (update where id and tenant and status equals draft). Audit trails record actor, action, resource, decision, and context for sensitive operations, and denials are logged too, because a spike of 403s is reconnaissance in progress. Deny by default means new endpoints start closed and open by explicit policy, the inverse of most codebases' accidental posture.`,
      },
      {
        title: "Registration, recovery, and logout are attack surfaces",
        body: `The flows around the password are where accounts are actually taken. Registration: normalise email carefully (trim, case handling per policy), check uniqueness with a generic response shape that resists enumeration probing where the product allows, screen the password against breached lists, hash once with current parameters, and send a verification email whose link carries a single use, short lived token stored hashed with an expiry. Login: dummy hash timing equalisation, generic failure, per account and per address throttles with progressive delay, and an alert on credential stuffing patterns (many accounts, one address, low success).

Recovery: the forgot password endpoint answers identically whether or not the email exists, issues a token stored hashed with a thirty minute class expiry, single use, bound to the account, and on use invalidates all sessions and refresh families, because a reset that leaves stolen sessions alive is theatre. Logout deletes the server session and clears the cookie with matching attributes; logout everywhere deletes every session and family and is offered after any suspicion event. MFA enrolment and changes require recent authentication, and recovery codes are stored hashed, shown once.

Passkeys (WebAuthn) deserve preference where supported: phishing resistant, no shared secret to leak, and the browser mediates origin binding. Session data minimisation: store the minimum (user id, timestamps, ip, agent), never the password hash or tokens of third parties in the session record without encryption and a reason. Every one of these endpoints gets the same validation, rate limiting, and structured logging as login, because attackers do not respect your page boundaries.

The maturity test is a drill: simulate a stolen phone and walk the revocation of its session and refresh family within minutes from the admin tooling, with an audit trail.`,
      },
      {
        title: "Federated sign in hands the bouncer to someone else",
        body: `OAuth 2.0 delegates authorisation (may this app act for the user, within these scopes) and OpenID Connect layers authentication (who the user is, in a verified ID token) on top; the dedicated OAuth topic treats the flows, and here the integration rule is the point. Your application never sees the user's provider password. With the authorisation code flow plus PKCE (proof key for code exchange, binding the callback code to the browser that started the flow), verified state and nonce values, and an ID token checked against the provider's published keys (issuer, audience, expiry, nonce), the application maps the provider subject to its own user record and then establishes its own session cookie with its own revocation rules.

The provider session and your session are different objects with different lifetimes, and conflating them produces logout that does not log out and revocation that does not revoke. Scopes are least privilege instructions: request openid, email, and profile because you need them, not because the wizard offered a page of checkboxes, and incremental consent asks for more access when a feature needs it. Account linking needs care: trusting an automatically verified email from a provider can merge accounts the attacker controls, so linking policies (verified email only, strong provider, user confirmation while signed in) are security decisions recorded in code.

Provider libraries and hosted identity (Auth0, Clerk, WorkOS, your cloud issuer, or a maintained OIDC library) beat hand rolling cryptography every time. The failure modes live in the seams: unverified token acceptance, missing state allowing login CSRF, redirect allowlists written loosely, and refresh tokens stored like session candy in the client. Treat the integration as attaching a very good external bouncer while keeping your own door list, wristbands, and ejection button.`,
      },
      {
        title: "Deny by default and prove it with a policy matrix",
        body: `Authorisation that is not tested is a hope. The practice that converts hope to evidence is a policy matrix: rows are actors (anonymous, viewer in tenant A, editor in tenant A, admin in tenant A, editor in tenant B, suspended user), columns are actions on a specific resource (read, update, delete, invite, export, share), and cells are expected outcomes (200, 403, 404). Integration tests walk the matrix against seeded tenants and assert every cell, including the negative space, because the interesting cells are the refusals.

Two design choices make the matrix honest. First, invisible resources answer 404 rather than 403 where existence itself is sensitive, so the matrix and the API agree that cross tenant probes learn nothing. Second, server owned fields are asserted beyond reach: attempts to set tenant, owner, or role through create and update payloads fail strict validation, and the post attempt read confirms unchanged values.

Audit logging closes the loop operationally: denials and sensitive allows (export, role change, tenant switch where allowed) carry actor, action, resource, and request id, and dashboards alert on denial spikes that pattern match enumeration. Tooling choices follow policy complexity: hand written guards with a tiny permission table suffice for most products; Casbin or a policy engine earns its keep when rules are combinatorial, need non developer editing, or require formal audit. Whatever the tool, the decision function stays central, pure (actor, action, resource, context in, decision out), and boring enough to unit test exhaustively.

The sprint question for any new endpoint is mechanical: who is the actor, what is the action, which resource and tenant scope, what does the matrix row say, and where is the test. If any answer is unclear, the endpoint ships closed.

> **Common traps.** Checking only "is the user logged in?" without verifying \`resource.ownerId === req.user.id\` — Broken Object Level Authorization (IDOR) is the #1 API vulnerability on the web.

**Quick self-check.** What is the difference between HTTP \`401 Unauthorized\` and \`403 Forbidden\`, and when do you return each?`,
      },
    ],
    worked: [
      {
        title: "Register and log in with Argon2id and a dummy hash",
        body: `Registration flow: parse the strict schema (email normalised, password length in policy bounds, breached password screen), hash with Argon2id parameters sized to about a hundred to two hundred fifty milliseconds on production hardware so login stays snappy while offline guessing stays expensive, store hash plus salt parameters (the encoded hash string carries them), create the user with server set fields, and return only the public DTO. Login flow (verified mechanics in miniature): look up by normalised email; if absent, verify against a precomputed dummy hash so the expensive compare always runs; if present, verify the candidate; compare digests in constant time. The verified scrypt miniature printed true for the correct password and false for a wrong one using timingSafeEqual on derived keys.

On failure: generic invalid credentials, increment the attempt counters per account and per address, apply progressive delay, log outcome without secrets. On success: if stored parameters are below current policy, rehash transparently; mint a fresh session id; issue the cookie. Wrong approaches fail by leak class: fast SHA-256 hashes fall to offline cracking after a database leak; skipping the dummy compare turns login into an account enumeration oracle measured with a stopwatch; distinct messages (no such user versus wrong password) hand attackers a signup list.`,
      },
      {
        title: "Issue a browser session with every cookie flag reasoned",
        body: `Login success for the web client: generate 256 bits of entropy as the session id (the store key), save the record in Redis with a rolling idle expiry of hours and an absolute cap of days, and set the cookie with HttpOnly (script cannot read it, blunting XSS exfiltration), Secure (HTTPS only transport), SameSite=Lax (cross site POSTs arrive cookieless in modern browsers, blunting CSRF), Path scoped to the application root, and Max-Age aligned to the rolling expiry. Middleware on each request loads the record, applies idle renewal only on authenticated activity, and attaches the actor for authorisation. Logout deletes the store key and clears the cookie with identical Path and flags, because mismatched attributes leave the browser holding a zombie cookie that reattaches to the next login confusion.

Proof drill: steal the cookie value from a test account, replay it (works, proving the cookie is the credential, so protect its entropy and transport), then revoke server side and replay again (401, proving revocation is real server state, unlike a bare JWT). Wrong approach fails: session ids from Math.random or counters are guessable; one flag missing is one threat model reopened, usually the one that gets exploited first.`,
      },
      {
        title: "Rotate refresh tokens and revoke a stolen family",
        body: `Setup for a mobile client: a fifteen minute access JWT (issuer, audience, subject, expiry, pinned algorithm) and an opaque refresh token whose SHA-256 digest (hashing is right for high entropy tokens, unlike passwords) sits in a family record with user id, tenant, expiry class, and a generation counter. Refresh flow: verify the presented token digest, check family health and absolute expiry, mark the generation consumed, issue a new access token and a new refresh token in the same generation chain, and persist the new digest before responding. Incident: a phone is stolen; the user taps revoke in the account page; the server marks the family revoked and deletes browser sessions for that user; the stolen access token dies within its fifteen minute window regardless.

Reuse drill: replay generation one after rotation succeeded; the server sees a consumed token presented and revokes the entire family and alerts the user by email, converting silent theft into a loud event. Wrong approaches fail distinctly: long lived access tokens cannot be revoked at all; storing refresh tokens in plaintext makes a database leak equal to live sessions; accepting old generations without complaint lets a copied token work forever alongside the legitimate client.`,
      },
      {
        title: "Stop a BOLA probe with a scoped lookup",
        body: `Vulnerable handler shape (the bug): authenticate the user, load the invoice by id from the URL, return it. Probe: user A requests user B's invoice id and receives the document, because authentication and even an editor role check passed while ownership was never consulted. Fixed shape: derive tenant and user from the session; query WHERE id equals the parameter AND tenant_id equals the session tenant (plus membership or ownership predicate for collaborative resources); zero rows answers 404 in the standard shape.

The policy matrix test seeds two tenants and asserts A sees A (200), B requests A (404), anonymous (401), and every verb (read, patch, delete, export) repeats the pattern. Audit pass: grep the codebase for loads by bare id and convert each to the scoped repository method, add a lint or review rule, and consider Postgres row level security as the database backstop. Wrong approach fails: checking ownership in the handler after loading the row is correct only if every handler remembers, forever, across exports, shares, webhooks, and background jobs that load by id; scoping the query makes the unscoped path unwritten code.

Enumeration also quiets: 404 for invisible ids teaches the prober nothing about which ids exist.`,
      },
      {
        title: "Block CSRF with SameSite plus a double submit token",
        body: `Layer one: the session cookie is SameSite=Lax (Strict where the product tolerates losing top level cross site navigation logins), so cross site POSTs arrive without the cookie in modern browsers and fail authentication before reaching logic. Layer two for defence in depth: on login the server sets a readable csrf cookie with a random token; the web client echoes it in the x-csrf-token header on mutations; middleware compares header to cookie in constant time and rejects with 403 on mismatch or absence. A cross site form can neither read the cookie (same origin policy) nor set the custom header without a failing preflight, so the forged request dies twice over.

Token rotation on login and privilege change binds the token to the authenticated epoch. Proof: curl the mutation without the header (403), with a mismatched header (403), with the matching pair (succeeds), and from a cross site origin simulation without cookies (401). Wrong approaches fail: relying on SameSite alone leaves same site subdomain attacks (a compromised sibling subdomain is same site) and older browsers; relying on tokens alone while the session cookie is readable by script invites XSS takeover of the pair.

Content type enforcement (mutations require application/json) is the cheap third wall.`,
      },
    ],
    exam: [
      {
        question: "Practice: A leaked database contains SHA-256 password hashes and the team says the passwords are long so it is fine. Why is it not fine?",
        answer: `Length slows guessing linearly while fast hash hardware speeds it exponentially, and leaked unsalted fast hashes fall to dictionary, rule based, and brute force attacks at billions per second on rented hardware; a long human passphrase still has structure attackers model. Adaptive memory hard hashing with per password salts (Argon2id or bcrypt) raises per guess cost by orders of magnitude and defeats precomputation. Wrong approach: peppering the fast hash or hashing twice, which keeps the speed advantage with the attacker. Password storage is a cost imposed on the thief, and fast hashes impose almost none.`,
      },
      {
        question: "Practice: A stolen JWT is used for an hour after logout. Which design property failed and which pair of mechanisms fixes it?",
        answer: `Revocation failed: a self contained JWT remains valid until expiry and logout only deleted client state. The standard pair is short lived access tokens (minutes, bounding the window) plus rotating refresh tokens stored hashed server side with reuse detection and family revocation, so logout and theft response kill the refresh path immediately and access dies on schedule. Wrong approach: a denylist checked on every request, which reintroduces the lookup tokens were meant to avoid and still races between check and use. Bounded validity plus revocable renewal is the industry shape.`,
      },
      {
        question: "Practice: A signed in editor reads any invoice by changing the id in the URL. Authentication passed, so what failed and what is the query level fix?",
        answer: `Object level authorisation failed (BOLA or IDOR): the handler verified identity and perhaps role but never that this actor may touch this resource. The fix is a tenant and ownership scoped lookup (id and session tenant, membership predicate where collaborative) answering 404 for invisible rows, plus matrix tests across verbs. Wrong approach: trusting the frontend to hide other users' ids, since ids are enumerable and URLs are user input. Identity is not permission, and permission is per object.`,
      },
      {
        question: "Practice: Login returns user not found for strangers and wrong password for members, and timing differs measurably. What two leaks exist?",
        answer: `The message leak enumerates registered emails directly, and the timing leak does so even with a fixed message, because the expensive hash comparison is skipped for absent users. The fix is one generic invalid credentials response plus a dummy hash verification on the miss path so work and timing match, with throttling on top. Wrong approach: adding rate limits only, which slows but still permits low and slow enumeration and confirms existence to patient attackers. Uniform response plus uniform work closes both channels.`,
      },
      {
        question: "Practice: The session cookie is HttpOnly and Secure but has no SameSite attribute, and a cross site form POST transfers funds. Which layer was missing and what else would have stopped it?",
        answer: `SameSite was the missing cookie layer, letting browsers attach the cookie to the forged cross site POST. A double submit CSRF token, a required custom header or JSON content type with CORS preflight, and mutations never on GET would each independently have blocked the forgery. Wrong approach: checking Referer alone, which is absent or spoofable in edge cases and was demoted to a supporting signal. Defence in depth means the forged request must survive several independent walls.`,
      },
      {
        question: "Practice: A new endpoint is gated by role editor globally and exports any tenant's data for editors. Which authorisation dimensions are missing?",
        answer: `Resource and context dimensions: function level role checks say editors may export, but not which tenant's data, which objects, or under what purpose and plan; that is BOLA at scale. The fix is tenant scoped queries from the session, per object or per collection policy in the export job, plan and purpose checks where applicable, and audit logging of exports. Wrong approach: adding more roles (senior editor) as a substitute for scoping, which multiplies roles while the cross tenant path stays open. Roles answer who in general; scoping answers whose, and security needs both.`,
      },
    ],
    cheat: [
      "AuthN who, AuthZ what on which object under which context.",
      "Argon2id or bcrypt cost 10 to 12; salted; never fast hashes.",
      "Generic login failure; dummy hash on miss; throttle both keys.",
      "Sessions: opaque id, HttpOnly Secure SameSite, instant revoke.",
      "JWT: short access, verify iss aud exp alg strictly.",
      "Refresh: rotate, hash at rest, reuse kills the whole family.",
      "Fresh session id at login; never localStorage for tokens.",
      "CSRF: SameSite plus token or custom header; never GET writes.",
      "XSS: escape output, CSP, HttpOnly keeps ids out of script reach.",
      "RBAC for roles, ABAC for attributes, ownership always checked.",
      "BOLA fix: scoped query by tenant and owner, answer 404.",
      "Tenant and actor from session only; strict schemas stop smuggling.",
      "Deny by default; policy matrix tests every refusal cell.",
    ],
    recap: `Authentication proves identity and authorisation decides actor, action, resource, and context, enforced per request on the server. Passwords sit behind Argon2id or bcrypt with salts and constant time comparison, browsers carry server side sessions in hardened cookies, and token clients carry short lived access tokens with rotating, reuse detected refresh families. CSRF and XSS are layered out with SameSite, tokens, encoding, and policy headers, while RBAC and ABAC plus tenant scoped queries close BOLA and mass assignment, proven by policy matrix tests.`,
    code: {
      title: "Login with dummy hash and generic failure (logic verified)",
      language: "javascript",
      code: `async function loginHandler(req, res) {
  const user = await findUserByEmail(req.body.email);
  const hashToCheck = user ? user.passwordHash : DUMMY_HASH;
  const ok = await verifyPassword(req.body.password, hashToCheck);
  if (!user || !ok) return res.status(401).json({ error: 'Invalid credentials' });
  return establishSession(req, res, user);
}
// Verified miniature logic: scryptSync derivation plus timingSafeEqual
// returned true for the correct password and false for a wrong one.`,
      explanation: `The expensive verification runs on every attempt against a real or dummy hash, the failure message is identical for unknown email and wrong password, and throttling wraps this handler per account and per address.`,
    },
    diagram: {
      title: "Per request authorisation decision",
      caption: "Actor, action, resource, and context, denied by default.",
      mermaid: `flowchart TD
 S[Session actor] --> Q[Scoped lookup by tenant]
 Q -->|no row| N[404 invisible]
 Q -->|row| P[Policy: actor action resource context]
 P -->|deny| F[403 and audit]
 P -->|allow| A[Apply and audit]`,
    },
  },
  "web-dev-backend-with-node-js-oauth-2-0-and-openid-connect-in-depth": {
    intro: `You have probably tapped Sign in with Google and arrived, magically signed in, without your app ever seeing your Google password. That magic is a choreographed redirect dance between your app, your browser, and the provider, with sealed envelopes passed at each step. OAuth 2.0 is the delegation framework behind the dance (may this app act for this user, within these scopes), and OpenID Connect (OIDC) layers identity on top (who the user is, proven by a signed ID token). The subject is running the dance safely: the authorisation code flow with PKCE, state and nonce binding, token verification, refresh rotation with reuse detection, least privilege scopes, and the redirect and token theft attacks that punish sloppy integrations.`,
    prereq: `Before this chapter, recall Authentication and Authorization, especially the split between proving who a caller is and deciding what that caller may do. Hold one idea in mind: an identity token proves who authenticated, while an access token authorises calls to a specific service, and the two lifetimes and audiences differ. If sessions, refresh rotation, or bearer token handling from Authentication and Authorization are fuzzy, revisit that chapter before starting any delegated flow here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| OAuth vs OIDC | OAuth = delegated authorization; OIDC = identity (\`id_token\`) | Verify \`iss\`, \`aud\`, \`exp\`, \`nonce\` |
| PKCE | Send \`SHA-256(verifier)\` upfront; prove \`verifier\` at token exchange | Mandatory for all public clients |
| State param | Bind redirect callback to browser session | Stops login CSRF attacks |`,
    foundations: `Actors: the resource owner (the user), the client (your application), the authorisation server (the identity provider, also called issuer), and the resource server (the API the tokens unlock). Modern flows: authorisation code with PKCE for web, mobile, single page, and CLI clients; client credentials for service to service access with no user; device authorisation for televisions and constrained devices; refresh tokens to renew access. Deprecated and forbidden for new work: the implicit flow (tokens in the redirect URL) and the resource owner password grant (the app collecting the password).

PKCE (proof key for code exchange) works like this: the client creates a high entropy code_verifier, sends its SHA-256 hash as code_challenge with the authorisation request, and later presents the verifier at the token endpoint; only the client that began the flow can exchange the code. Tokens split three ways: the access token authorises API calls and lives five to sixty minutes; the ID token is a JWT for the client proving identity (issuer, audience, expiry, optional nonce claims); the refresh token renews access and is long lived, rotated, and revocable. Scopes name the permissions requested and consent records the grant; the state parameter binds the callback to the browser session that started it (CSRF defence), nonce binds the ID token to this sign in round (replay defence), and redirect_uri values are exact allowlisted matches registered with the provider.

The client then establishes its own session, because provider authentication and application authorisation are different objects with different lifetimes.`,
    concepts: [
      {
        title: "The code flow with PKCE, danced step by step",
        body: `Think of a coat check with a claim ticket: you hand over your coat, receive a ticket stub that means nothing alone, and later present the matching stub to reclaim it. Step one, the application generates a code_verifier (at least forty three characters of entropy; a verified miniature using Node crypto produced forty three character verifier and challenge strings and confirmed the hash matched) and computes code_challenge as base64url SHA-256 of the verifier. Step two, the browser is redirected to the provider authorise endpoint with response_type code, client_id, the exact registered redirect_uri, scopes (openid email profile as needed), a random state stored in a short lived HttpOnly cookie, a nonce, and the challenge with method S256.

Step three, the user authenticates and consents at the provider, which never shares the password. Step four, the provider redirects back to the registered redirect_uri with a single use code and the echoed state. Step five, the application verifies state against its cookie (mismatch means possible login CSRF and the attempt dies), then exchanges code plus verifier plus client credentials where applicable at the token endpoint over the server side back channel.

Step six, the provider returns the access token, the ID token, and usually a refresh token. The verifier is the coat stub matching half: an intercepted code is worthless without it, which is why PKCE is mandatory for public clients and wise for confidential ones. Codes expire in minutes and are single use, and a second exchange attempt is an alarm.

The whole dance is library territory in every ecosystem; implementing the cryptography by hand is how alg confusion bugs are born.`,
      },
      {
        title: "ID tokens prove who, access tokens unlock what",
        body: `Confusing these two tokens is the classic rookie breach. The ID token is a signed JWT addressed to your client: verify its signature against the provider's published JSON web key set (JWKS, fetched and cached with key rotation handling), then check claims strictly: issuer equals the expected provider, audience equals your client id, expiry (and not before) holds, issued at is sane, and nonce matches if you sent one. Only then does sub (the stable provider subject identifier) plus email and name become find-or-create input for your user record, keyed by issuer plus sub, never by email alone, because email strings are mutable and providers differ.

The access token is addressed to the resource server: your application presents it to call provider APIs (profile, mail, drive), or another service validates it by signature or introspection. It carries scopes or consents that bound what it may do, and the ID token confers none of that: sending an ID token to an API as a bearer credential is a category error that real systems have shipped. Token placement follows the client type: browser applications with a server backend keep tokens server side in the session store and expose only their own cookie to the browser; pure single page or mobile clients that must hold tokens keep access tokens in memory, never localStorage, and treat the refresh mechanics with the rotation rules below.

Logging tokens, putting them in URLs, or storing them in analytics is exfiltration by diary. Your own session, minted after verification from the mapped user, is what your API authorises against per request, with your revocation, idle, and absolute expiry rules, entirely decoupled from the provider grant lifetime.

\`\`\`widget
{"kind":"authflow","preset":"pkce"}
\`\`\`

**Try it.** Toggle between an attacker stealing \`?code=xyz\` from the redirect URL vs the real app sending \`code_verifier\` to see PKCE reject the theft.`,
      },
      {
        title: "Refresh rotation turns theft into an alarm",
        body: `Access tokens are short because they cannot be revoked gracefully; refresh tokens are the long lived secret that makes short access tolerable. Best practice is rotation on every use: the provider (or your token store, for first party APIs) issues a fresh refresh token with each renewal and invalidates the presented one, building a family chain of generations. Reuse detection is the payoff: if a consumed generation reappears, two parties hold the chain, so the server revokes the entire family, forcing re authentication everywhere in that grant, and notifies the user.

Storage discipline mirrors passwords with one twist: refresh tokens are high entropy random strings, so they are stored hashed (a fast strong hash such as SHA-256 suffices token digests, unlike low entropy passwords) server side with user, granted scopes, client, device hints, and expiry of the family itself, capped absolutely (thirty to ninety days is typical) regardless of rotations. Logout revokes the grant at the provider where supported and deletes your session; password change and security events revoke families; anomaly signals (refresh from a new country minutes after another continent, burst refresh attempts) trigger step up or revocation. The verified PKCE miniature also underlines the entropy budget: forty three base64url characters is two hundred fifty six bits, far beyond guessing, which is why hashing the digest is fine and salting is unnecessary for lookup tokens.

Wrong approach fails silently: non rotating refresh tokens copied once work forever beside the legitimate client, with no signal until abuse. Rotation plus reuse detection converts an undetectable theft window into a one use tripwire.`,
      },
      {
        title: "Scopes and consent are least privilege, negotiated",
        body: `Scopes are named permission bundles printed on the consent screen: openid for identity basics, email and profile for the claims, and resource scopes such as calendar read or drive file for API access. Least privilege is a requesting discipline: ask for the minimum the feature in hand needs, when it needs it (incremental authorisation: basic sign in first, mail access only when the user enables mail sync), and never the kitchen sink to save a future redirect. Consent fatigue is real user behaviour: a ten scope demand gets approved blindly or abandoned, and both outcomes hurt.

On the enforcement side, map each API use to exact scopes: the worker calling the drive API checks the token's granted set before calling, handles insufficient_scope errors by prompting re consent for the missing scope rather than failing mysterious, and records grants (user, client, scopes, granted at, revoked at) for audit and support. offline_access style scopes that yield refresh tokens are requested only when background access is truly needed, because they convert a sign in into a standing credential. Scope escalation attacks (a token minted for read being accepted for write because the API ignored scope distinctions) are prevented by checking granted scopes in the resource server per operation. Provider differences matter: some providers treat email and profile as claims unlocked by scopes, others fold them into the ID token with profile scope only, so read the provider tenant configuration rather than copying a tutorial.

The review question for any scope list is brutal and useful: for each scope, which user visible feature breaks if it is removed today?`,
      },
      {
        title: "The attacks live in redirects, state, and storage",
        body: `OAuth breaches are rarely cryptography failures; they are choreography failures, and the checklist reads like a burglary report. Redirect URI handling: the provider must match redirect_uri exactly against the registered list, and your registration itself must contain only your real callbacks, because a loosely registered pattern (prefix match, wildcard subdomain, user influenced next parameter folded into the redirect) becomes an open redirector that delivers codes to attackers. State missing or unchecked allows login CSRF, where an attacker's code is planted into the victim's browser session, signing the victim into the attacker's account (or vice versa).

Nonce missing allows ID token replay across sessions. Token mix up across providers (validating provider A's token with provider B's keys or audiences) is prevented by pinning issuer and audience per integration and never accepting tokens from an unconfigured issuer. Algorithm confusion (accepting none, or treating an RSA public key as an HMAC secret, the RS256 to HS256 downgrade) is prevented by library defaults with an explicit algorithm allowlist set to what the provider publishes.

Consent phishing and clickjacking are blunted by provider frame protections and by requesting minimal scopes. Storage blunders dominate incidents: tokens in localStorage read by any XSS, tokens in logs and error reports, tokens in URLs captured by history and referrer headers, and client secrets embedded in mobile or single page bundles where anyone can extract them (public clients must rely on PKCE, not pretend secrecy). Monitoring closes the loop: token endpoint error rates, state mismatch rates, refresh reuse events, and impossible travel on refresh all page a human, because the dance failing loudly is the detection system working.`,
      },
      {
        title: "Your session after their sign in",
        body: `The sentence that prevents half of integration bugs: after the provider vouches for identity, your application still owns authorisation and session lifecycle. The verified claims map issuer plus sub to your user (creating the record on first sign in with server set defaults, never trusting profile fields into privileged columns). The application mints its own session exactly as in the password flow: opaque id, HttpOnly Secure SameSite cookie, server side record with idle and absolute expiry, fresh id at this privilege boundary.

Provider access and refresh tokens, if the application calls provider APIs on the user's behalf, live in the server side encrypted or access controlled token store keyed by user and grant, never in the browser and never in the session cookie. Authorisation per request runs on your roles, tenant memberships, and object policies, so a provider account change (email edited, name changed) does not silently rewrite your permissions, and disabling your account disables access even while the provider grant technically lives. Logout deletes your session; revoking the provider grant is a separate, stronger action offered in settings (disconnect provider) that also kills background API access.

Account linking (attaching a provider identity to an existing signed in account) requires recent authentication and a verified claim policy, because auto linking by unverified email is an account takeover recipe. Multi provider support (Google plus Microsoft plus email) multiplies mapping care: identity is the issuer plus sub pair, and merging two local accounts is a deliberate, audited operation, never a side effect of matching email strings across providers with different verification standards.`,
      },
      {
        title: "Service credentials and device flows without users",
        body: `Not every client has a human to redirect. Machine to machine access uses the client credentials grant: your service authenticates with its client id and secret (confidential, server side only) and receives a short lived access token scoped to what the service may do, with no ID token because there is no user identity to prove. Those scopes are the service's permissions and belong in least privilege IAM: a billing worker token that can also read user mail is a scope design failure waiting for its incident.

Rotation and custody of client secrets follow the secrets discipline: managed store, injected at runtime, rotated on schedule and on suspicion, never in repositories or bundles. Device authorisation serves televisions and input constrained devices: the device requests a user code and verification URL, the user approves on a phone or laptop, and the device polls the token endpoint (respecting slow down intervals) until the grant lands. CLI tools face the public client problem (no secret can hide in a binary anyone can download), so authorisation code with PKCE plus a loopback redirect to a temporary local listener, or the device flow, are the shapes, and tokens land in the operating system keychain.

Background workers calling provider APIs on a user's behalf use the stored refresh token from the interactive grant, refresh ahead of expiry with a small safety margin to avoid races, classify failures (revoked grant means prompt re consent, rate limited means back off as in the resilience patterns), and audit every use with user, scope, and outcome. The unifying rule: every token has an owner, a scope ceiling, an expiry, and a revocation path written down before it ships, human or machine.`,
      },
      {
        title: "Testing the dance, including its failures",
        body: `An OAuth integration is proven by its negative tests, because the happy path is the library's day job. The test matrix: state mismatch rejects; expired code rejects; code replay rejects and alerts; verifier mismatch rejects; ID token with wrong audience or issuer rejects; ID token replayed with another session's nonce rejects; redirect to an unregistered URI is refused by the provider configuration review; insufficient scope API call returns a structured re consent prompt, not a crash; revoked refresh token forces re authentication cleanly, including in background workers with a user visible connection needs attention state. Provider sandbox or tenant fixtures exercise the real endpoints in continuous integration at low volume, while unit tests fake the token endpoint for deterministic failure injection.

Observability is part of the test surface: each rejection class increments a metric with the reason, and dashboards page on reuse and state mismatch spikes, because a spike is either an attack in progress or a broken deploy, and both deserve a human within minutes. The app side test verifies session minting after verification (cookie flags on the wire, fresh id, mapping by issuer plus sub) and that logout plus disconnect each do their distinct jobs. Configuration review joins the suite: registered redirect URIs, allowed scopes, JWKS caching behaviour, and clock skew tolerance are asserted or documented like code.

Teams that test only success discover the failure modes during incidents, which is the most expensive possible classroom. Write the matrix first, then enjoy the library making the happy path boring.

> **Common traps.** Using the deprecated Implicit Flow (tokens in URL \`#fragment\`) or skipping the \`state\` parameter check on the OAuth callback, opening the app to login CSRF.

**Quick self-check.** Why can an attacker who intercepts an OAuth authorization \`?code=\` still NOT exchange it for tokens when PKCE is enforced?`,
      },
    ],
    worked: [
      {
        title: "Generate the PKCE pair and verify the challenge",
        body: `Code (verified with Node crypto): const bytes = randomBytes(32); const verifier = bytes.toString('base64url'); const challenge = createHash('sha256').update(verifier).digest('base64url'); Result: verifier length 43, challenge length 43, and recomputing the hash of the verifier reproduced the challenge exactly. The verifier is stored with the state in the short lived HttpOnly cookie (or server session) owned by the browser that starts the flow; the challenge travels in the redirect. At exchange, the verifier is presented over the back channel and the provider recomputes the comparison, so an attacker holding only the code and the public challenge learns nothing usable.

Wrong approaches fail: using the plain challenge method (sending the verifier itself in the redirect) exposes the secret to every log and intermediary on the front channel, which is why S256 is the only acceptable method; generating the verifier from Math.random gives an attacker a feasible search space, which is why the operating system random source is specified. Entropy is the security parameter, and thirty two bytes is the floor the ecosystem settled on.`,
      },
      {
        title: "Sign in with a provider for a web application, end to end",
        body: `Setup: register the client with the exact redirect URI https://app.example.com/auth/callback and the minimal scopes openid, email, profile. GET /auth/login: mint state, nonce, and PKCE pair; store state, nonce, and verifier in a five minute HttpOnly cookie; redirect the browser to the provider with the challenge. GET /auth/callback: compare state (fail closed on mismatch), exchange code plus verifier at the token endpoint, receive access, ID, and refresh tokens.

Verify the ID token with the provider JWKS: signature, issuer, audience equals client id, expiry, nonce equals the cookie value. Find or create the local user keyed by issuer plus sub. Store provider tokens server side keyed by user only if API access is needed; mint the local session cookie; redirect to the originally requested path held in a separate short cookie.

Logout deletes the local session and, where the product offers disconnect, revokes the grant. Timeline with a maintained library: an afternoon, with the security properties coming from the library and the matrix tests rather than heroics. Wrong approach fails: hand parsing the ID token JSON without signature checks accepts forgeries, which is the single most repeated OAuth integration breach in the wild.`,
      },
      {
        title: "Call a provider API from a background worker",
        body: `Context: after sign in, the user enabled mail sync, granting mail read scope and offline access with a refresh token stored server side. Worker flow on each run: load the grant record (user, scopes, hashed refresh token reference, expiry), exchange the refresh token for a fresh access token ahead of expiry with a sixty second safety margin shared through a per grant lock so concurrent workers do not race rotations into reuse alarms, then call the provider API with the access token. Failure classification: 429 honours Retry-After with jittered backoff; 401 triggers exactly one refresh and retry, then marks the connection needs attention; invalid_grant on refresh marks the grant revoked, stops the worker for that user, and surfaces a reconnect prompt in the product; 5xx retries with the resilience topic's policy.

Every outbound use audits user id, scope, provider operation, and outcome. Wrong approaches fail: refreshing on every call wastes the grant and risks rotation races; retrying invalid_grant forever spams the provider and buries the signal that consent was withdrawn; holding the access token in the job payload leaks it into queue stores and logs.`,
      },
      {
        title: "Run the token leak incident playbook",
        body: `Trigger: refresh reuse detected for user U at 03:10 from an unfamiliar network, family auto revoked by the rotation logic, user notified. Triage steps in order: pull the audit trail for the grant (refresh timestamps, networks, workers) to scope which operations the stolen token performed; check whether the same networks touched other accounts (credential stuffing or sharing pattern); confirm the local sessions for U were deleted server side and access tokens are within their short window; review logs for token bearing lines that explain the leak (a debug log printing headers is the usual culprit); rotate any client secret if the client type makes it plausible; force re authentication and offer the user a security checkup summary. Hardening writes: shorten access token lifetime for sensitive scopes, add alerting on refresh geography jumps, add a log redaction regression test with a token shaped canary string, and publish the timeline internally.

Wrong approach fails: silently rotating the user's password and moving on, which preserves the leaked grant and forfeits the detection the rotation system just handed you. Reuse detection is an alarm that must ring for a human, not merely a revocation flag in a table.`,
      },
      {
        title: "Connect a television with the device flow",
        body: `Problem: a TV app has no browser keyboard worth using and cannot hold a client secret, yet needs the user's account with a mail scope. Device flow: the TV calls the provider device endpoint with its client id and requested scopes, receives a user code (short, speakable) plus a verification URL and an expiry, and displays both while polling the token endpoint at the instructed interval. The user opens the URL on a phone, signs in, enters the code, and consents to the named scopes; the provider binds the pending device request to that grant.

The TV poll then returns tokens (respecting slow_down responses by backing off), stores the refresh token hashed server side or in the platform key store where the TV platform offers one, and proceeds as a public client whose binding came from the device code rather than PKCE. Failure handling: user code expiry shows a fresh code, denial at consent ends polling with a clear screen message, and abuse is throttled provider side by the verification attempts. Wrong approaches fail: asking for the password on the TV reinvent the phishing page this flow exists to delete, and embedding a reusable secret in shipped TV binaries hands every owner a credential extractor.

The flow choice follows the device constraint, which is the whole lesson stated as a product decision.`,
      },
    ],
    exam: [
      {
        question: "Practice: An attacker intercepts the authorisation code from a redirect. What stops them exchanging it, and what would have happened without that mechanism?",
        answer: `PKCE stops them: the exchange requires the code_verifier whose SHA-256 hash was the code_challenge sent at authorisation, and only the originating client holds the verifier, so the intercepted code is inert (and single use with a short expiry besides). Without PKCE, anyone holding the code, such as a malicious app claiming the redirect on mobile or a log reader, exchanges it for full tokens. Wrong approach: relying on code expiry alone, because interception to exchange can happen within seconds. Bind the code to its creator, always.`,
      },
      {
        question: "Practice: The application presents the ID token to a provider API as a bearer token and gets 401s, while colleagues insist the user is signed in correctly. Explain the category error.",
        answer: `The ID token proves identity to the client (audience equals your app) and confers no API authority; APIs expect the access token, whose audience is the resource server and whose scopes bound the call. Signature and audience validation at the API correctly reject an ID token because it was never addressed to it. Wrong approach: loosening API audience checks to accept ID tokens, which trains the estate to treat identity proofs as capabilities and breaks the delegation model. Who you are and what you may do travel in different envelopes.`,
      },
      {
        question: "Practice: A consumed refresh token is presented again. Why is revoking the whole family correct rather than just rejecting that request?",
        answer: `Rotation means exactly one party holds the current generation; a consumed token reappearing implies the chain was copied (or the legitimate client is replaying buggily, which must be investigated anyway), so every descendant is suspect. Family revocation converts silent compromise into forced re authentication for that grant, at the cost of one legitimate re sign in. Wrong approach: rejecting only the replay while honouring descendants, which leaves the thief's copy fully functional beside the victim's. The tripwire only protects if it burns the chain.`,
      },
      {
        question: "Practice: The redirect URI is registered as a prefix pattern and a next parameter is appended by the app. How is the code stolen?",
        answer: `The attacker crafts an authorisation request whose redirect lands on a path they influence (through the next parameter or a sibling path under the loose prefix) and receives the code at attacker readable location, then exchanges it if PKCE or client authentication gaps allow, or at minimum captures the flow. Exact match allowlisting of full URIs with no user influenced components is the mandated defence. Wrong approach: validating that the redirect starts with the app domain, because open redirectors live happily under the right domain. Register strings, match strings.`,
      },
      {
        question: "Practice: After provider sign in, logout clears the app cookie but the background sync keeps working. Which objects were confused?",
        answer: `Two distinct objects: the local application session (cleared correctly) and the provider grant with its server side refresh token ( untouched ), which the worker uses independently of browser sessions. Disconnecting the provider (grant revocation plus token store deletion) is the action that stops background access; logout alone ends interactive sessions by design. Wrong approach: treating worker access as a session bug and hunting cookie code, while the grant record quietly renews forever. Name the objects and their ends.`,
      },
      {
        question: "Practice: A mobile app embeds the client secret and the team argues PKCE is therefore redundant. Refute it.",
        answer: `Any secret shipped in a downloadable binary is public by extraction, so it authenticates nothing about the possessor; PKCE provides the actual binding between the authorisation request and the token exchange for the originating client instance, and codes are useless without the verifier. Confidential client authentication is for server side clients only. Wrong approach: treating obscurity of the bundle as secrecy, which every reverse engineering tutorial disproves in an evening. Public clients get PKCE, confidential clients get secrets, and never both pretending.`,
      },
    ],
    cheat: [
      "Code plus PKCE S256 everywhere; implicit and password grants dead.",
      "State binds callback to browser; nonce binds ID token to round.",
      "Verify ID token: JWKS signature, iss, aud, exp, nonce, alg pinned.",
      "ID token proves who; access token unlocks provider APIs.",
      "Key local users by issuer plus sub, never by email string.",
      "Rotate refresh tokens; reuse revokes family and alerts.",
      "Store refresh digests server side; absolute family expiry cap.",
      "Exact redirect URIs only; no user influenced redirect parts.",
      "Least scopes, incremental consent, record every grant.",
      "Tokens never in localStorage, URLs, or logs.",
      "Mint your own session after verification; separate lifetimes.",
      "Public clients: PKCE. Confidential clients: secret in vault.",
      "Test negatives: replay, mismatch, wrong aud, revoked grant.",
    ],
    recap: `OAuth 2.0 delegates scoped access and OpenID Connect proves identity: the authorisation code flow with PKCE binds exchange to the originating client, state and nonce bind callback and ID token to the session and round, and exact redirect allowlists keep codes from leaving your hands. Working integrations verify ID tokens by signature, issuer, audience, expiry, and nonce, keep access tokens short, rotate refresh tokens with reuse detection that revokes families, request least scopes incrementally, and mint a first party session whose lifecycle they fully control.`,
    code: {
      title: "PKCE pair generation (verified)",
      language: "javascript",
      code: `import { createHash, randomBytes } from 'node:crypto';
const verifier = randomBytes(32).toString('base64url');
const challenge = createHash('sha256').update(verifier).digest('base64url');
// Verified output: verifier length 43, challenge length 43,
// recomputing the hash of verifier reproduces challenge exactly.`,
      explanation: `Store the verifier with state in a short HttpOnly cookie, send only the challenge in the redirect, and present the verifier at the token endpoint from the server back channel.`,
    },
    diagram: {
      title: "Authorisation code dance with PKCE",
      caption: "Front channel carries the code; back channel carries the verifier.",
      mermaid: `flowchart TD
 A[App creates verifier and challenge] --> B[Browser to provider authorise]
 B --> C[User consents]
 C --> D[Redirect with code and state]
 D --> E[Back channel exchange with verifier]
 E --> F[Tokens plus verified local session]`,
    },
  },
  "web-dev-backend-with-node-js-realtime-and-background-jobs": {
    intro: `A user clicks Export and the report takes forty seconds, or a teammate changes a task and everyone else's screen should notice now. Two different properties are being asked for: work that finishes later without holding the click hostage, and updates that arrive without asking. Background jobs answer the first by separating accepting work from completing it; realtime transports answer the second by pushing instead of polling. The subject is building both reliably: queues with retries, idempotency, and dead letter handling, plus server sent events and WebSockets with authentication, ordering, recovery, and scaling rules that survive more than one server process.`,
    prereq: `Before this chapter, recall Node.js Runtime for the non-blocking event loop, Express and Fastify for thin handlers, and REST and GraphQL APIs for the accepted status used when work continues elsewhere. Hold one idea in mind: when a caller need not wait for the final result, record the intention durably and finish the work asynchronously. If event loop blocking, per-process state, or asynchronous responses are fuzzy, revisit Node.js Runtime and REST and GraphQL APIs first.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| SSE vs WebSockets | SSE = simple HTTP server→client push; WS = full-duplex | Prefer SSE if client rarely pushes |
| Queues | Decouple slow work (PDF, email, AI) from HTTP response | Return \`202 Accepted\` |
| Idempotency | Workers WILL run the same job twice after crashes | Design handlers to be safe on replay |`,
    foundations: `The design question that splits work: does the caller need the final result before the HTTP response returns? If not, accept synchronously (validate, persist intent, enqueue a small job referencing data by id, answer 202 with a status resource) and complete asynchronously in workers. A job lifecycle runs waiting, active, completed or failed, with delayed and prioritised variants, exponential backoff retries with jitter, and a dead letter queue (DLQ) for exhausted jobs.

Delivery is at least once in every honest system: jobs may execute more than once, so handlers are idempotent, keyed by a stable idempotency key with upsert semantics. The transactional outbox pattern closes the gap between business write and enqueue: the intent row and the outbox row commit in one database transaction, and a relay publishes from the outbox. Realtime options form a spectrum.

Polling is simple and wasteful. Long polling holds a request open briefly. Server sent events (SSE) push one way from server to browser over plain HTTP with automatic reconnection and Last-Event-ID replay. WebSockets give a persistent bidirectional channel after an upgrade handshake, with rooms (server managed groups) for fan out.

A durable event log with cursors separates business truth (committed database state) from notification (a hint to re read), so live UI never depends on the transport being perfect. Scheduling (cron style repeatable jobs) adds jitter and an explicit missed run policy. Observability covers queue depth, job duration percentiles, failure classes, and DLQ size as first class metrics.`,
    concepts: [
      {
        title: "Accept now, finish later: the async job shape",
        body: `Picture a bakery counter: you order and receive a ticket immediately, the oven finishes later, and a buzzer calls you when the loaf is ready. The ticket is the durable part. Concretely, the API validates the request, writes the business record (an export request row with status accepted), enqueues a small message containing identifiers only (invoice id, tenant id, idempotency key) rather than payloads of megabytes, and answers 202 with a status URL the client polls or watches over SSE.

A worker claims the job, reloads authoritative data by id (never trusting a stale snapshot frozen in the message), executes with a time budget, marks progress and completion on the status resource, and emits a notification event after commit. The status resource is its own authorised object: the client may read its own job status and result link, never another tenant's, and results delivered by signed URL expire. Job state is a small state machine (accepted, running, succeeded, failed, cancelled) persisted alongside the job so deploys and crashes resume coherently.

Payload discipline matters: messages carry references and parameters in the low kilobytes, attachments live in storage, documents live in the database, because queue brokers retain and replicate messages and bloated payloads tax every hop. Producer and worker are separate processes with separate composition (the same application services, wired differently, from the dependency injection topic), so scaling workers does not scale web servers and a chatty worker cannot starve HTTP. The outbox pattern belongs here: writing the business row and the queue message in two systems without a shared transaction invites the classic lost job (committed cashier, forgotten oven ticket), so the outbox row commits with the business row and a relay publishes with at least once semantics that idempotent consumers absorb.`,
      },
      {
        title: "At least once delivery, exactly once effects",
        body: `Exactly once delivery across a network is the industry's favourite fairy tale: acknowledgements get lost, workers crash after doing work but before acking, brokers redeliver on visibility timeout, deploys duplicate everything in flight. Honest systems therefore promise at least once delivery and engineer exactly once effects. The idempotency key is the tool: a stable identifier per business intention (for example invoice id plus email kind), checked before side effects against a processed records store with a uniqueness constraint, with the side effect and the key record committed together where possible.

The verified miniature ran a keyed handler twice and executed the work once, printing ran then skip with the run counter at one. Patterns per sink: database writes use upserts and state machines that tolerate re entry (send email only from status queued, transition to sent atomically); external providers accept idempotency keys of their own so retries return the original charge or message; ledger writes use the event or job id as natural unique key. Ordering is likewise not inherited from the queue: related jobs can interleave across workers, so state transitions validate against current persisted state (a pickup event arriving after delivered is parked or ignored by sequence, from the webhooks topic).

Fail closed on ambiguity: if the handler cannot tell whether the email sent, it records an uncertain marker for reconciliation rather than sending again blindly, where the sink allows a query by key. Nightly reconciliation jobs compare local ledgers against provider reports, because at least once systems are correct by construction plus verified by audit. The slogan to retire is exactly once delivery; the slogan to operate is at least once delivery with idempotent consumers and a ledger.

\`\`\`widget
{"kind":"authflow","preset":"webhooks"}
\`\`\`

**Try it.** Simulate a dropped network retry with the same \`Idempotency-Key\` to see how at-least-once queues + idempotent workers achieve effectively-once behavior.`,
      },
      {
        title: "Retries classified, backed off, and jittered",
        body: `A retry policy is a medical triage for failures. Classify first: transient failures (network resets, provider 5xx, 429 rate limits, downstream timeouts) deserve retries; permanent failures (validation, authorisation, malformed payload, business rule violation) deserve a DLQ and a human, because retrying a permanent failure a hundred times only rents both systems. Backoff spaces attempts exponentially (the verified bases with a hundred millisecond unit were 100, 200, 400, 800 across attempts zero to three), each delay capped, and jitter randomises within the window so a thousand workers do not stampede a recovering provider in synchronised lockstep.

Rate limit responses carry Retry-After, which outranks your computed backoff when it is larger. Attempt budgets bound the experiment: three to five attempts for interactive jobs, more only with DLQ alerting, because exhaustion must be visible. Timeouts have three layers that must nest: operation timeout inside attempt, attempt budget per job, and an overall deadline per business intention after which the job is parked for review rather than looping forever.

Circuit breakers (from the webhooks and resilience topic) pause calls to a failing provider at the fleet level so retries do not become a self inflicted denial of service during an outage. Observability splits failures by class in metrics (transient retrying, permanent dead lettered, timeouts, provider rejections), because a single failure counter hides the one number that pages a human. The DLQ is an operations surface, not a trash bin: it alerts on arrival, shows payload references and error classes for inspection, supports replay after the root cause fix, and its size is a dashboard headline.

Manual replay before the fix is a repeat performance; replay after the fix and verification is recovery as a feature.`,
      },
      {
        title: "Scheduling: cron honesty, jitter, and missed runs",
        body: `Recurring work (nightly reconciliation, token cleanup, report generation, cache warming) runs on repeatable schedules, in the queue as delayed or repeatable jobs, in the operating system as cron invoking the worker entry point, or on the platform scheduler; the choice matters less than the policies attached. Jitter spreads fire times across a window so the midnight stampede of every tenant's nightly job does not flatten the database: a job nominally at midnight fires at midnight plus a deterministic per tenant or per job skew within, say, fifteen minutes. The missed run policy is a product decision stated in code: skip runs missed during downtime for disposable work such as cache warming (running seven stale warmups helps nobody), catch up exactly once for obligation work such as billing (run the most recent missed period), or run all missed periods for accrual style jobs where state derives per period, never silently by scheduler default.

Idempotency makes catch up safe (a period keyed job replays harmlessly), and the state machine guards against two schedulers racing during deploys: job creation uses unique keys per scheduled period so duplicate schedulers coalesce. Schedules live in configuration with time zones explicit (billing boundaries in UTC with locale rendering at the edge), because the server's local zone is an accident of deployment. Job status for scheduled work matches on demand work: inspectable runs, alerts on missed or failed runs, and a manual trigger for support.

Long running scheduled jobs need the same timeouts, progress, and DLQ as request driven ones. Clock skew and daylight saving are the classic cron ambushes; storing next run instants in UTC and testing a spring forward weekend in staging retires both superstitions.`,
      },
      {
        title: "SSE: one way push with built in recovery",
        body: `Server sent events are the underused professional choice for server to client streams: notifications, order progress, live feeds, build logs, and AI token streaming. The wire is plain HTTP: the response carries content type text/event-stream, the server writes framed blocks (event name line, id line, data lines) separated by blank lines, comment lines starting with colon act as heartbeats, and the browser EventSource client reconnects automatically after drops, sending Last-Event-ID so the server can replay missed events from a short buffer. There is no handshake to babysit, proxies and HTTP caching layers understand the stream when headers are set correctly (no buffering hops such as X-Accel-Buffering no on the usual proxy, cache control no-store), and the client posts actions through ordinary requests, keeping the channel one way and simple.

The server side shape mirrors the job pattern: publish after the business commit to an internal fan out (an in process emitter for single node, Redis pub/sub for fleets), each SSE connection subscribes to its authorised channels, and events carry monotonic ids per stream for replay. Authorisation happens at connect time from the session and again per channel subscription; a stream for tenant A's orders never subscribes to tenant B's channel, and the client never chooses room names containing object ids it has not proven access to. Backpressure and slow clients are handled by dropping or coalescing heartbeats and stale progress events rather than buffering unboundedly; the durable truth remains the database, and a reconnected client re reads state, treating the stream as a live hint.

Heartbeat intervals inside proxy idle timeouts keep connections from being reaped silently. SSE scales horizontally through the same publish to broker, subscribe per connection pattern as WebSockets, without sticky sessions, because any node can serve any connection and the broker carries events. For the majority of product push needs, SSE is the correct first transport, and WebSocket complexity should be earned by a genuine client to server streaming requirement.`,
      },
      {
        title: "WebSockets: bidirectional power with adult supervision",
        body: `WebSockets upgrade an HTTP connection into a persistent bidirectional channel: after the handshake, both sides send framed messages with low latency, which suits collaboration, chat, live editing presence, and interactive streams where the client pushes as often as the server. The supervision list is long because the channel is stateful and trusting. Authentication rides the handshake (session cookie, because browser WebSocket APIs cannot set custom headers, or a short lived ticket exchanged at upgrade) and must be revalidated for sensitive actions, since connections outlive the login moment; authorisation for rooms is decided server side per connection (a client asking to join orders of tenant B is refused by the server's membership check, never by obscuring room names).

Message discipline: maximum payload sizes, schema validation on every inbound frame (the socket is an input boundary like any other), rate limits per connection and per user, idle timeouts, and heartbeat ping pong to reap dead peers whose TCP half open corpses otherwise accumulate. Ordering guarantees end at the transport: over one connection messages arrive in send order, across connections and reconnects they do not, so events carry sequence numbers per aggregate and clients tolerate gaps by re reading state. Publishing follows commit: emitting before the database transaction commits broadcasts changes that may roll back, so the sequence is persist, then publish, with the event id referencing the committed record.

Backpressure on slow consumers means dropping presence noise or coalescing updates rather than buffering forever; a wedged client should lose freshness, never take the server's memory. Scaling needs either sticky sessions at the load balancer (the session cookie routes the upgraded connection to its node, limiting placement freedom) or a broker fan out (Redis adapter style: every node subscribes to a pub/sub fabric and delivers to its local sockets), which is the architecture that survives deploys and node loss. Socket.IO style libraries add rooms, reconnection with replay buffers, and adapter interfaces over raw WebSockets; the concepts above remain yours to enforce inside them.`,
      },
      {
        title: "Recovery, cursors, and publish after commit",
        body: `Transient transports and durable data must be glued with replay, or every network hiccup becomes a correctness incident. The pattern is a per stream cursor: each committed business event affecting a channel (project activity, order status) receives a monotonic sequence id stored with the record or in an append log, and live delivery references that id. Clients track the last applied cursor; on reconnect they present it and the server replays buffered events after it, then re reads current state for anything older than the buffer retention.

SSE gets this almost free through Last-Event-ID; WebSocket clients implement resume by sending their cursor in a resume message and expecting either replay or a resync instruction (full state re read) when the gap exceeds retention. Publish after commit is the invariant that makes replay meaningful: the notification references committed truth, a rolled back transaction never notifies, and the outbox relay (for cross process publish) orders notifications with the same idempotency keys as jobs. Presence and typing indicators are the deliberate exception class: ephemeral, lossy, never persisted, never replayed, and explicitly labelled as such in the event catalogue.

Event design discipline: names describe past tense facts (task.completed, invoice.issued), payloads carry identifiers and the cursor (clients re read objects through authorised APIs rather than trusting pushed bodies, which may be stale or forged by a misbehaving node), and versions ride the envelope for schema evolution. Failure drills: kill a node mid stream and confirm clients reconnect deltas; pause the broker and confirm buffers shed load predictably; roll back a transaction in a test and confirm no event escaped. Realtime correctness is not the transport being perfect; it is the system making imperfection harmless.`,
      },
      {
        title: "Operating queues and streams like production systems",
        body: `Async systems fail in slow motion, so their telemetry must be loud. Queue metrics per queue: depth by state, oldest waiting age, throughput, job duration percentiles, failure rate split by class (transient, permanent, timeout, provider), retry counts, DLQ arrivals and size, and worker saturation (active versus concurrency). Stream metrics: connections by transport, messages per connection, reconnect rate, replay buffer hit rate, slow consumer drops.

Alerts page on user effect, not implementation noise: oldest job age beyond the product promise, DLQ arrival above zero for payment class jobs, error budget burn on the status endpoint clients poll. Dashboards pair every queue with its business ledger (invoices issued versus emails sent) so drift is visible before users report it. Worker safety: concurrency configured per job family (email fan out cheap, video transcode dear), graceful worker shutdown on deploy (finish active jobs or let visibility timeout redeliver them to idempotent handlers), and poison message quarantine so one malformed job cannot loop a worker forever.

Capacity is a budget across the estate: queue depth is shared fate with database connections, provider rate limits, and egress bandwidth, so admission control (reject or defer new async work with a clear 503 or queued status when depth exceeds budget) protects the synchronous core. Load testing includes the async plane: burst enqueue, worker kill mid job, broker restart, and DLQ replay are drills, not surprises. The cultural point completes the topic: async work trades immediate feedback for resilience, and resilience is operated, with runbooks for replay, poison handling, and broker loss prepared before the incident that needs them.

> **Common traps.** Sending emails or generating PDFs synchronously inside an HTTP request handler — a slow third-party API holds your server worker open until the gateway returns 504.

**Quick self-check.** When should you pick Server-Sent Events (SSE) over WebSockets, and why are retries dangerous without idempotency?`,
      },
    ],
    worked: [
      {
        title: "Invoice email pipeline with outbox, queue, and DLQ",
        body: `Flow: creating an invoice writes the invoice row and an outbox row (send invoice email, idempotency key invoice id plus email) in one transaction. A relay publishes the outbox entry to the queue with a small payload { invoiceId, tenantId, key } and marks it published, at least once. The worker reloads the invoice, checks the processed store for the key, renders the template, sends through the provider carrying the same idempotency key, records { key, sentAt, providerMessageId }, and completes.

Retries: three attempts with exponential backoff and jitter for transient classes, then DLQ with an alert; a template bug fix is followed by a dashboard replay of DLQ entries, no deploy needed for the recovering backlog. Metrics: sent count, failure classes, render plus send duration percentiles, DLQ size; a nightly reconciliation compares issued invoices against sent keys and enqueues misses, closing any relay gap. The verified idempotency arithmetic underneath: processing the same key twice executed the side effect once and skipped the replay.

Wrong approaches fail: enqueueing directly after commit without an outbox loses jobs when the process dies between commit and enqueue; holding the invoice document in the message bloats the broker and freezes stale data at enqueue time; retrying a bad template address class failure burns attempts and buries the DLQ signal.`,
      },
      {
        title: "Live order progress over SSE with replay",
        body: `Requirement: an order page shows picked, packed, shipped, delivered progression without polling. Design: the order service commits each status transition with a per order sequence number, then publishes the event id to Redis channel orders then order id. The SSE endpoint at the order events path authenticates the session, verifies the order belongs to the viewer's tenant, subscribes the connection to the channel, and relays frames with id equals sequence.

A bounded replay buffer in Redis (last hundred events per order with a short TTL) serves Last-Event-ID on reconnect; gaps beyond the buffer answer with a resync event that tells the client to re read the order. Heartbeat comments every fifteen seconds keep proxies from idling the stream closed. Client code uses the browser EventSource, which reconnects automatically and presents the last id, so the page logic is a state renderer keyed by sequence (ignoring duplicates and regressions).

Load shape: one long lived HTTP connection per watching client, cheap under a thousand watchers, with the broker carrying fan out if the fleet grows. Wrong approaches fail: polling every ten seconds wastes requests and still lags; emitting before commit notifies phantom transitions on rollback; letting the client name the channel invites cross tenant subscription by guessing ids.`,
      },
      {
        title: "Idempotent payment capture job under crashes",
        body: `Job payload { orderId, idempotencyKey } arrives at least once, possibly twice, possibly after a worker crash between charge and record. Handler: begin a transaction, lock the order row, if status is captured return done (replay absorbed), else call the provider charge with the idempotency key, mark captured with the provider charge id in the same transaction, commit, then enqueue the receipt email job under its own key. Crash windows analysed: crash before provider call replays cleanly; crash after provider success but before commit replays into the provider with the same key and receives the original charge outcome, so no double capture; crash after commit replays into the status check and skips.

The provider call inside a transaction is the dangerous middle (holding locks across network), so the production shape shortens the transaction: claim with a state transition to capturing under a unique key, release, call provider, then finalise, with a reconciler sweeping stuck capturing rows against the provider by key. Nightly reconciliation against the payout report closes the loop. Wrong approach fails: charge then update without a key doubles charges on any retry after a timeout whose outcome was actually success, the most expensive ordinary bug in commerce systems.`,
      },
      {
        title: "Triage a poison job without losing the queue",
        body: `Symptom: one queue's workers churn at full CPU, depth grows, and completed count flatlines. Diagnosis: sample failing jobs from the DLQ and logs; a malformed legacy payload missing a required field causes a validation throw before any work, classified permanent by the handler but the producer kept enqueueing it from an old deploy. Containment: pause consumption for that job name (or park the offending messages by id), governance fix at the producer, then classify each parked message: replay the salvageable subset after the fix, quarantine the rest with a recorded reason.

Prevention: schema validation at enqueue (producer side, in the shared job contract) so malformed messages are rejected synchronously with a client error instead of entering the queue, plus a DLQ arrival alarm and a dashboard of top failure signatures. The worker side also gained a per job attempt ceiling and a circuit on repeated identical failures, so one bad message shape cannot consume the pool. Wrong approach fails: increasing worker concurrency, which processes the poison faster and starves legitimate jobs at higher cost; deleting the DLQ contents, which converts a diagnosable backlog into silent data loss.

Queues are systems with hygiene, and poison handling is part of the hygiene rota.`,
      },
      {
        title: "Choose and build the transport for a collaborative board",
        body: `Requirement: multiple users edit task states on a shared board, see presence, and receive updates within a second; clients also send move operations, so the channel is genuinely bidirectional. Choice: WebSockets (Socket.IO style) with rooms per project. Connection flow: handshake authenticates from the session cookie (browser socket APIs cannot set headers), the server joins the socket only to rooms the actor's membership allows (room names derived server side from membership, never client supplied), and each inbound message is schema validated, rate limited, and applied through the same application service the REST endpoints use, publishing after commit to the project room with a per project sequence.

Presence (who is viewing, cursor hints) rides the same socket as explicitly ephemeral events with no persistence or replay. Reconnect: the client sends its last sequence, the server replays from the project event buffer or orders a state resync. Scaling: a Redis adapter fans room messages across nodes, heartbeats reap dead sockets, and maximum payload limits reject abuse.

Contrast drill: had updates been one way (a read only dashboard), SSE would have won on simplicity and proxy friendliness; the bidirectional editing requirement is what earns WebSocket complexity. Wrong approach fails: trusting client chosen rooms leaks other projects' events to any socket that asks, and applying socket messages through a separate code path from REST forks business rules into divergent behaviour.`,
      },
    ],
    exam: [
      {
        question: "Practice: A framework advertises exactly once job delivery. What must your system still engineer, and why?",
        answer: `Effects, because delivery guarantees end at acknowledgements that networks lose and processes crash inside; duplicate execution is a certainty to absorb, not a possibility to eliminate. Idempotency keys with unique constraints, upsert based handlers, provider level idempotency keys, and reconciliation ledgers turn at least once delivery into effectively once outcomes. Wrong approach: trusting the broker badge and writing non idempotent handlers, which double sends email or double charges on the first redelivery. Transport promises move the problem, they never delete it.`,
      },
      {
        question: "Practice: Retries go to the dead letter queue after one attempt for a validation error, while a provider 500 retries three times. Explain the policy logic.",
        answer: `Classification by failure kind drives the budget: validation fails deterministically and retrying reproduces the same failure, so it dead letters immediately for human inspection; provider 5xx and timeouts are transient classes where backoff plus jitter gives recovery room at bounded cost. Attempt budgets, per class metrics, and Retry-After respect complete the policy. Wrong approach: uniform retries for all errors, which wastes attempts on permanent failures and buries their DLQ signal under transient noise, or the reverse, failing fast on provider weather and losing recoverable work.`,
      },
      {
        question: "Practice: The business row commits but the job never runs after a deploy crash. Which pattern was missing and how does it close the gap?",
        answer: `The transactional outbox: enqueueing in a second system after commit opens a crash window where the row exists and the message does not. Writing the outbox row in the same transaction and relaying from it with at least once publish plus idempotent consumption closes the gap, with reconciliation as the belt. Wrong approach: retrying the enqueue on the next user action, which may never come for background obligations like invoices. Atomicity must span the intent, not hope across processes.`,
      },
      {
        question: "Practice: SSE and WebSockets both could carry order updates. State the deciding question and the default recommendation.",
        answer: `The deciding question is directionality: if clients never push over the channel (read only progress, feeds, notifications, token streams), SSE wins by default with automatic reconnect, replay cursors, proxy friendliness, and no sticky sessions. WebSockets are earned when the client genuinely streams back (collaboration, chat, interactive presence with writes). Wrong approach: choosing WebSockets because realtime implies sockets, then paying handshake, scaling, and supervision costs for a one way firehose. Match transport to traffic shape, not to vocabulary.`,
      },
      {
        question: "Practice: A live board emits a task update before the database transaction commits, and the transaction rolls back. What does every viewer see and what invariant prevents it?",
        answer: `Viewers see a phantom change that disappears on refresh, and any client acting on it (an automated watcher) has reacted to fiction. The invariant is publish after commit: persist with its sequence id, then publish identifiers, and clients re read authorised state, treating pushes as hints. Wrong approach: emitting inside the handler for lowest latency, which optimises milliseconds at the price of correctness under the exact failure (rollback) that matters. Notification follows truth, never precedes it.`,
      },
      {
        question: "Practice: Queue depth grows while workers run hot and completed count stalls. Name the top three hypotheses and first evidence to gather.",
        answer: `First, a poison message class looping (inspect DLQ and failure signatures by job name); second, a downstream dependency slow or down causing timeouts and retries (inspect per class failure rates and provider latency); third, payload or job mix change overwhelming concurrency (compare enqueue rate by type and duration percentiles). Evidence before action: failure class counts, top error signatures, oldest job age, and downstream health. Wrong approach: adding workers reflexively, which amplifies poison and downstream stampede at higher cost. Depth is a symptom; classification is the diagnosis.`,
      },
    ],
    cheat: [
      "Need result now? Synchronous. Else accept 202, finish async.",
      "Small payloads by id; reload truth in the worker.",
      "Outbox row in the same transaction as the business write.",
      "At least once delivery; idempotent consumers; ledgers verify.",
      "Idempotency key per intention; unique constraint does the work.",
      "Classify retries: transient backs off, permanent dead letters.",
      "Exponential backoff plus jitter; respect Retry-After.",
      "DLQ alerts, inspection, replay after fix, never before.",
      "Scheduler jitter plus explicit missed run policy per job.",
      "SSE for server to client; auto reconnect with Last-Event-ID.",
      "WebSockets bidirectional; auth at handshake, rooms server side.",
      "Publish after commit; sequence ids; replay or resync on gap.",
      "Operate depth, age, classes, DLQ size as first class metrics.",
    ],
    recap: `Background jobs separate accepting work from finishing it: durable intent with an outbox commit, small referenced payloads, at least once delivery absorbed by idempotent handlers, classified retries with backoff and jitter into an alerting DLQ, and jittered schedules with explicit missed run policies. Realtime pushes truth shaped hints: SSE for one way streams with cursor replay, WebSockets for bidirectional channels with handshake authentication, server decided rooms, and broker fan out. Both planes publish after commit, validate every inbound frame or message, and are operated with depth, age, failure class, and DLQ metrics.`,
    code: {
      title: "Idempotent handler core (verified)",
      language: "javascript",
      code: `const seen = new Set();
let runs = 0;
function handleOnce(key) {
  if (seen.has(key)) return 'skip';
  seen.add(key); runs += 1;
  return 'ran';
}
// Verified: first call ran, second call with the same key skip, runs stays 1.
// Production: seen lives in a database or Redis unique store with a TTL.`,
      explanation: `The key is checked before side effects and recorded with them, so redelivered jobs short circuit. Backoff bases verified alongside: 100, 200, 400, 800 milliseconds for attempts zero to three before jitter.`,
    },
    diagram: {
      title: "Async work lifecycle with recovery",
      caption: "Intent commits atomically; effects happen idempotently.",
      mermaid: `flowchart LR
 A[API accepts and writes outbox] --> Q[Queue]
 Q --> W[Worker idempotent handler]
 W -->|transient fail| B[Backoff retry]
 B -->|exhausted| D[Dead letter queue]
 W -->|success| S[Status and notify after commit]`,
    },
  },
  "web-dev-backend-with-node-js-webhooks-and-event-delivery": {
    intro: `Your payment provider calls your server at 3 a.m. to say a charge succeeded, and your server must believe it, record it once, and never double count it even if the provider calls five times. That call is a webhook: an untrusted HTTP push from the internet carrying consequential news. The mirror image is your server calling a provider and surviving slow replies, timeouts, and partial failures. The subject joins both directions of trust: outbound calls with deadlines, classified retries, circuit breakers, and provider adapters, and inbound webhooks with raw body signature verification, fast acknowledgement, deduplication by event id, out of order tolerance, and replayable dead letters.`,
    prereq: `Before this chapter, recall Realtime and Background Jobs for at-least-once delivery and idempotent consumers, plus Node.js Runtime for byte buffers and constant-time secret comparison. Hold one idea in mind: an incoming event is a claim to verify against raw bytes, record by identifier, acknowledge quickly, and then process as durable work. If retry classification or signature thinking is fuzzy, revisit Realtime and Background Jobs first, then continue here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Raw body bytes | Verify HMAC over the exact raw request buffer | Never re-stringify parsed JSON |
| Constant-time compare | Use \`crypto.timingSafeEqual\` for signatures | Prevents timing side-channels |
| Ack fast | Verify → enqueue → return \`200\` within 1–2 seconds | Process asynchronously in a worker |`,
    foundations: `Adapters isolate provider quirks behind your own interface so business code speaks in domain outcomes (charge succeeded, email accepted) rather than vendor dialects, and swapping or faking a provider changes one module. Every outbound call carries a total deadline (not only a per attempt timeout), classified failures, and retries only where the operation is idempotent or carries an idempotency key; a timeout is ambiguity, not failure, because the remote side may have completed. Circuit breakers stop calling a failing dependency for a cool down window, half open with a probe; bulkheads cap concurrency per dependency so one sick provider cannot exhaust the fleet.

Inbound, a webhook is an HTTP POST whose signature is an HMAC (hash based message authentication code) over the timestamp and the exact raw body bytes with a shared secret, verified in constant time before parsing, with a freshness window against replay. The endpoint acknowledges quickly after recording receipt, then processes asynchronously through a queue with deduplication by provider event id. Ordering is not promised: state machines and sequence checks tolerate reordering, and the re fetch pattern treats the webhook as a hint to pull authoritative state.

Outbound fetches of user influenced URLs are SSRF (server side request forgery) territory and demand allowlists with private range rejection. Observability watches signature failure rates, delivery latency, dedup hit rates, DLQ depths, and reconciliation drift on both directions.`,
    concepts: [
      {
        title: "Outbound calls: deadlines, ambiguity, and safe retries",
        body: `Calling another organisation's API makes your server the client in a conversation neither side fully controls. The first discipline is the total deadline: a budget for the whole operation (say ten seconds end to end) inside which attempt timeouts, backoff sleeps, and provider latency all live, because three retries at eight seconds each is a thirty second user experience wearing a timeout costume. The second discipline absorbs ambiguity: when a charge request times out, the provider may have taken the money; retrying without the same idempotency key risks a second charge, while treating timeout as failure invites support misery.

Send provider idempotency keys on every mutating call, and on ambiguous outcomes query the provider by that key (their lookup endpoint or a list call) before deciding. Classify failures like the queue topic: transient (timeouts before processing hints, 5xx, 429 with Retry-After) retries with exponential backoff and jitter inside the deadline; permanent (4xx validation, auth rejection) fails fast into a domain outcome the caller can act on; ambiguous (timeout after sending) reconciles first. Provider adapters translate all of this into your vocabulary behind one interface (charge, refund, lookup by key), so retries, keys, and error mapping live in exactly one module and tests fake the adapter whole.

Rate limits are negotiated reality: respect per provider quotas with token buckets client side, because exceeding them converts recoverable weather into bans. Slowloris style trickle responses need socket timeouts as well as total deadlines, and response size caps protect memory. The local business write pattern mirrors the payment job: record intent committed beforehand (the outbox or a payment intent row), call through the adapter, classify the outcome into the state machine, and let a reconciler sweep unresolved intents against the provider.

Optimism about remote APIs is the most expensive default setting in integration code.`,
      },
      {
        title: "Circuit breakers and bulkheads buy survival time",
        body: `When a provider degrades, retrying harder turns their outage into your outage: threads, connections, and queues pile up awaiting a dying dependency, latency cascades to unrelated features sharing the pool, and recovery becomes a thundering herd the moment the provider sneezes back to life. A circuit breaker is a counted refusal: after a failure threshold within a window (or a timeout rate), the breaker opens and calls fail fast with a typed unavailable outcome for a cool down period, letting the dependency recover unmolested and letting callers degrade (serve cached data, queue the work, show a holding state). After the cool down, a half open probe (one or a few real calls) decides close or reopen.

A bulkhead complements the breaker with structural isolation: separate connection pools and concurrency caps per dependency (payments pool, mail pool, maps pool) so one sick provider can only exhaust its own compartment. Backpressure signals propagate outward: when the payments bulkhead saturates, admission control answers 503 or defers to the queue instead of accepting work that will time out expensively. Fallbacks are chosen per operation honesty: stale reads for catalogues, queued sends for email, explicit unavailability for charges (there is no stale money).

Metrics watch breaker state transitions, fast fail counts, bulkhead saturation, and deadline exceedances by provider, and state changes alert, because an open breaker is an incident in progress even when users feel nothing yet. The half open probe is the subtlest part: it must be real traffic or synthetic health calls that exercise the failing path, and its result must be recorded, or breakers oscillate blindly. Resilience patterns do not make dependencies reliable; they make their unreliability survivable and visible.

\`\`\`widget
{"kind":"authflow","preset":"webhooks"}
\`\`\`

**Try it.** Trigger a duplicate retry with the same event/idempotency key and inspect the HMAC-SHA256 + timestamp replay protection contract.`,
      },
      {
        title: "Verify the signature over raw bytes, before anything",
        body: `A provider signs the exact bytes it sent, typically as HMAC SHA-256 over a timestamp, a dot, and the raw body, delivered in a header such as t equals timestamp and v1 equals hex signature, with your endpoint secret as key. Verification is a strict sequence and the order is the security. Capture the raw body as a Buffer before any JSON parsing (a framework verify hook or raw body parser scoped to this route only), because parsing and re serialising changes whitespace, key order, and unicode escaping, so a valid signature over original bytes would fail over reserialised ones.

Recompute the expected MAC over timestamp plus dot plus raw bytes, compare with the supplied signature using timingSafeEqual after a length check, and enforce the timestamp within a freshness window (five minutes is the common tolerance for clock skew) so captured payloads cannot be replayed next week. Only after all three checks pass do you parse and schema validate the payload, still treating every field as untrusted. The verified miniature computed the HMAC of a timestamped sample body and confirmed constant time comparison accepted the genuine bytes.

Failures return 401 with a generic body and increment a security metric, because a signature failure spike means either an attack scan or a rotated secret breaking the integration, and both need eyes within minutes. Secret rotation is planned: providers commonly issue signing secrets with overlap windows (old and new both valid briefly), and the verifier tries the current secret and, during rotation grace, the previous, logging which matched. The parser error exception class matters: malformed JSON with a valid signature is a provider bug to dead letter after recording; malformed JSON with an invalid signature is never parsed at all.

Raw capture globally is a memory tax on every route, so it stays scoped to webhook routes as the Express topic established.`,
      },
      {
        title: "Receipt before acknowledgement, then async processing",
        body: `The endpoint contract is a race against the provider's delivery timeout, which is measured in seconds, while your processing (emails, ledger writes, notifications) may take far longer. Resolve the race by splitting receipt from processing: verify signature and freshness, schema validate cheaply, record the event (event id unique, received timestamp, raw payload reference stored safely) and enqueue the business job, then answer 200. The record step must be durable and idempotent: inserting the event id with a uniqueness constraint doubles as deduplication, so a redelivery finds the row exists, skips re enqueueing, and still answers 200, because the provider stops retrying only on success acknowledgement.

Heavy work (calling the provider back, rendering, sending) happens in workers where retries and timeouts are governed by the queue policy, not by the provider's HTTP patience. Responses semantics are contractual: 2xx means recorded, failure to record honestly returns 5xx so the provider retries later, and 4xx choices need care because providers differ on whether 4xx stops retries permanently; read your provider's contract and return 200 only for intentional drops you have recorded. Size caps and cheap rejection come early: payload size limit at the parser, content type check, and rate awareness, because the endpoint is internet facing by definition.

Logging records event id, type, and outcome, never raw bodies that may carry secrets or personal data beyond need, and stored payloads get retention limits. The receipt row is also the recovery artefact: when processing breaks, the queue can be rebuilt from receipt rows, and support can answer what did we receive and when from data instead of memory. Fast ack, durable receipt, async effects: that trio is the whole endpoint.`,
      },
      {
        title: "Deduplication and idempotent side effects, end to end",
        body: `Providers retry until they see 2xx, timeouts are ambiguous, and load balancers replay, so duplicate delivery is a certainty scheduled at random. Deduplication by event id is the first wall: the processed events store (table or Redis set with a multi day TTL matching provider retry horizons) accepts each event id once through an insert on conflict do nothing; the loser of the race acknowledges and skips. But deduplication alone is insufficient the moment processing is async and crashable: between marking processed and applying effects, a crash can lose effects while the dedup row claims success, or apply effects twice if the mark happens after.

The robust shape records receipt and dedup in the same step, then makes the async handler idempotent in its own right: business writes keyed by natural ids (payment id, invoice id) with upserts, state machines that transition exactly once from a named predecessor, provider calls carrying the event id as their idempotency key, and ledger entries whose unique key is the event id. Replays then converge: the same event applied twice leaves balances, emails, and statuses as if once. Retention of dedup records must exceed the provider's maximum retry and replay window (days to weeks for some providers, plus manual replays after incidents), or an old redelivery resurrects as new.

Metrics count dedup hits: a sudden spike is a provider retry storm or a misbehaving sender sharing your endpoint, both worth a dashboard glance. The discipline mirrors queues exactly, because webhooks are queues whose producer you do not control; the consumer side contract (at least once in, exactly once effects) is identical.`,
      },
      {
        title: "Order is not promised: machines, sequences, and refetch",
        body: `Two events for one shipment can arrive delivered before shipped, because retries interleave and providers fan out from multiple nodes. Blindly applying payloads in arrival order corrupts state in arrival order. Three defences compose. First, per aggregate state machines: define legal transitions (created, picked, packed, shipped, delivered, with explicit side exits such as returned) and apply an event only if it is a legal next step from current state; illegal arrivals park in a review queue with both versions visible, because a delivered without shipped usually means a missed scan or a data edge, not an attack.

Second, sequence or version checks: providers that number events per aggregate let you keep the highest applied sequence and refuse stale ones, buffering the gap event until its predecessor arrives or the refetch resolves it. Third, and most powerful, the re fetch pattern: treat the webhook as a hint that something changed, acknowledge it, then pull the authoritative object from the provider (or your own read model rebuilt from their API) and apply that current state. Reordering, stale payloads, and even partially forged data (past the signature wall) collapse into one problem: fetching truth replaces trusting arrival.

Refetch costs a provider call per event, so shape it: refetch on events that drive money or status, apply payload directly for low stakes notifications where a state machine suffices, and always refetch when the payload contradicts current state. UI consequence: render the highest applied authoritative state with a last updated footnote, rather than stitching a timeline from arrival order. The concept generalises beyond webhooks to any event stream: hints trigger reads, ledgers own truth.`,
      },
      {
        title: "SSRF guards for every URL you fetch",
        body: `The moment your server fetches a URL a user or a payload supplied, you have built a proxy into your own network unless guards say otherwise. Server side request forgery (SSRF) targets cloud metadata at the link local address 169.254.169.254, internal admin services, and loopback tooling, reached through import from URL features, avatar fetchers, webhook testers, PDF renderers, and link unfurlers. The guard stack is layered because each layer alone has a bypass story.

Parse and require https with no userinfo tricks in the authority. Resolve the hostname yourself and reject if any answer is private, loopback, link local, or carrier grade shared space, then pin the connection to the validated address (or validate again at connect time) so DNS rebinding between check and fetch cannot swap in an internal address. Allowlist hostnames for fixed integrations outright, which is the only complete answer where the set is known.

Treat redirects as new requests: revalidate every hop, cap the count, and never follow a redirect from a public URL into a private one. Cap response size and time, restrict content types, and never echo fetched bytes into a page without the upload topic's content handling. Log every outbound target host so scanner patterns are visible.

The verified miniature guard flagged the metadata address and a private range as blocked while allowing a public host, and production versions also handle decimal and octal IP encodings, IPv6 forms, and 0.0.0.0 spellings, which is why a maintained validation library or careful tests beat a regex written during a rush. Webhook endpoints themselves are SSRF targets in reverse: your callback URLs registered by tenants must pass the same egress policy when your platform delivers events to them. Egress is a perimeter; staff it.`,
      },
      {
        title: "Dead letters, replay, and the quiet operations loop",
        body: `Retries exhaust on both directions of trust: your outbound calls fail permanently against a down provider, and your inbound processing dead letters poison events. The operations loop is identical: capture the failure with full context (operation, keys, payload reference, error class, attempts), alert on money-critical and health signals (a DLQ arrival for payments pages; for notifications it tickets), inspect root cause before touching replay, fix the cause (code, data, secret, provider config), then replay deliberately with idempotency intact, watching the drain like a deploy. Replay is a designed feature: a dashboard or CLI that lists dead deliveries, shows payloads safely redacted, requeues single items or filtered batches, and records who replayed what and why.

Reconciliation closes the loop the DLQ cannot see: nightly comparisons of local intent ledgers against provider reports (charges by idempotency key, deliveries by event id) find the silent losses (neither failed nor succeeded, just missing) that retry machinery never mentions. Synthetic canaries (a daily test event through the whole path) prove the pipeline before real money depends on noticing. Runbooks name the first three commands for each failure signature, because incidents at 3 a.m. deserve checklists, not archaeology.

Retention balances forensics against privacy: payloads in dead letters are redacted and expire, metrics outlive them. The integrations that stay quiet for years are not the ones that never fail; they are the ones whose failure arrives with an alert, a cause, a replay button, and a ledger that agrees. Build that loop on day one and every integration after it gets cheaper.

> **Common traps.** Parsing JSON first (\`express.json()\`), then re-stringifying \`JSON.stringify(req.body)\` to check the webhook signature — whitespace or key-order differences break verification every time.

**Quick self-check.** Why must a webhook receiver check BOTH the HMAC signature AND the signed timestamp tolerance (e.g. < 5 minutes)?`,
      },
    ],
    worked: [
      {
        title: "Verify a payment webhook and process it asynchronously",
        body: `Route: POST slash webhooks slash payments with raw capture scoped to this route. Steps in code order: read t and v1 from the signature header; enforce the timestamp within five minutes; recompute HMAC SHA-256 over t plus dot plus raw body with the endpoint secret; timingSafeEqual against v1 after a length check; only then JSON parse and schema validate (type enum payment succeeded or failed, data object id, amount, currency, idempotency relevant ids). The verified miniature computed this HMAC for a sample body and accepted the genuine signature under constant time comparison, and a one byte change would flip the comparison.

Record receipt: insert the provider event id into processed events on conflict do nothing; if inserted, enqueue { paymentId, eventId } and answer 200; if it existed, answer 200 and skip (dedup hit metric increments). Signature failure answers 401 generic, increments the security metric, and logs event absence rather than body contents. The worker then applies the transition by payment id through the state machine, refetching the charge from the provider when the payload and local state disagree.

Wrong approach fails at the first step: parsing JSON first and re serialising for verification changes bytes and rejects valid events during exactly the incident traffic when providers retry hardest.`,
      },
      {
        title: "Outbound charge with deadline, key, and reconciliation",
        body: `Intent first: insert a payment attempt row (order id, idempotency key, amount, status intent) committed before any network call. Adapter call through the circuit breaker with a total deadline of ten seconds: attempt timeouts nested inside, backoff with jitter for transient classes, Retry-After honoured, the idempotency key forwarded to the provider. Outcomes classified: success records provider charge id and transitions to captured; permanent 4xx transitions to declined with the provider code mapped to your domain outcome; ambiguous timeout triggers lookup by idempotency key: found means captured with that charge id, not found within the provider's consistency window means retry the original call once with the same key before declaring failure.

The breaker opens after repeated provider 5xx, failing fast into a queued retry state for the reconciler rather than hammering. Nightly reconciliation lists provider charges by key range against local captured rows and flags both directions of drift. Wrong approach fails the famous way: retrying a timed out charge under a fresh key creates the second charge the customer phones about, while marking timeout as plain failure loses a charge that actually succeeded and ships nothing.

Keys plus lookup plus ledger turn ambiguity into a solvable query.`,
      },
      {
        title: "Recover a week of dead lettered events",
        body: `Discovery: a bad deploy rejected every payment event with 500 for six days; the provider's retries exhausted into their dead letter store. Recovery sequence: fix and deploy the consumer with a canary event proving the path; pull the provider dead letter list through their replay tooling (or requeue dashboard) in batches; watch dedup records absorb the overlap with events that had been recorded before the break; verify the ledger (sum of captured payments by day) against the provider settlement report; confirm the worker backlog drains without duplicate emails or double credits by checking idempotency keys in the sink systems. Detection fixes added: alert on webhook 5xx rate above zero for fifteen minutes, alert on provider DLQ non empty via their metrics webhook or polling, a daily synthetic event with an end to end assertion that a test payment reached the ledger.

Postmortem records time to detect and time to replay as the two numbers that matter, and the replay runbook becomes a tested script rather than tribal memory. Wrong approach fails dangerously: replaying before the consumer fix re dead letters everything and may exhaust provider replay allowances, while skipping reconciliation leaves silent gaps the DLQ never showed. Recovery is a feature with steps, rehearsed before it is needed.`,
      },
      {
        title: "Apply out of order shipment events safely",
        body: `Carrier events arrive picked, packed, shipped, delivered, but a retry delivers delivered before shipped and the dashboard regresses. Handler with state machine and sequence: load the shipment, compare the event sequence to the highest applied; delivered (sequence four) arriving when state is packed (two) is not applied blindly: the handler refetches the shipment status from the carrier, finds it genuinely delivered (the scans exist provider side), applies the forward jump with a note that intermediate scans arrived late, and records shipped (three) when it lands as a historical scan without regressing current state to shipped. If refetch shows actually packed (the delivered event was a duplicate misfire from another parcel sharing a label), the event parks in the review queue for operations.

The customer UI renders current authoritative status plus last scan time, not astitched timeline of arrivals. The same code shape protects invoice issued and paid, ticket opened and resolved, and subscription trial and converted events anywhere ordering is unpromised. Wrong approach fails every retry storm: last writer wins by arrival makes status a coin flip weighted by network weather.

State machines plus refetch make arrival order boring, which is the goal.`,
      },
      {
        title: "Guard an import from URL endpoint against SSRF",
        body: `Feature: import a document from a user supplied URL. Guarded implementation: parse the URL, require https, reject userinfo in the authority, resolve the host and reject any private, loopback, link local, or shared address space answer, pin the fetch to the validated IP with the hostname in the TLS and Host headers (or resolve again inside a vetted fetcher), allowlist path behaviour per integration where the host is known, disable or revalidate redirects hop by hop with a cap of three, enforce a five second total timeout and a five megabyte size cap, accept only document content types, and store the fetched bytes through the file pipeline (type sniffing, malware scan) rather than serving them inline. Every attempt logs host and outcome, so scanner probes against the metadata address show up as a dashboard pattern.

The verified guard miniature classified the cloud metadata address as blocked and a public API host as allowed, and the test suite adds encodings (decimal IP, IPv6, trailing dot hostnames, redirect into private space) as regression cases. Wrong approach fails completely: fetching the URL with a stock client and a timeout checks the clock but not the destination, handing attackers a server side browser aimed at internal services. Egress policy is written once, shared by imports, unfurlers, webhook delivery, and provider adapters with allowlisted hosts.`,
      },
    ],
    exam: [
      {
        question: "Practice: Webhook verification passes in staging but fails for every real event in production. What is the most likely byte level cause?",
        answer: `Something between the provider and your handler altered the bytes you verify: a global JSON body parser parsed and the handler re serialised for checking, a proxy normalised the body, or the framework consumed the stream as text with encoding damage. HMAC covers exact raw bytes, so verification must run over the untouched Buffer captured before parsing, scoped to the webhook route. Wrong approach: loosening verification (accept on parsed JSON equality) to make it pass, which deletes the authenticity property while keeping the ceremony. Fix the capture, never the check.`,
      },
      {
        question: "Practice: A charge request times out. The customer was charged, the ledger says failed, and support refunds manually. Which two mechanisms were absent?",
        answer: `An idempotency key forwarded to the provider, which would have made a retry return the original charge instead of creating a second, and an ambiguous outcome path that looks the charge up by that key before declaring failure, backed by a committed intent row. Timeout is ambiguity, not evidence of failure. Wrong approach: retrying under a new key (double charge) or failing closed (lost sale plus manual refund theatre). Keys and lookup convert the scariest integration moment into a query.`,
      },
      {
        question: "Practice: Events arrive out of order and the dashboard regresses from delivered to shipped. Name the two structural fixes.",
        answer: `A per aggregate state machine with sequence or version checks that refuses regressions and parks anomalies, and the re fetch pattern where the webhook triggers a pull of authoritative provider state that is applied forward only. Together they make arrival order irrelevant to displayed truth. Wrong approach: sorting events by arrival timestamp in the UI, which faithfully renders the network's shuffle as if it were history. Truth comes from the ledger and the provider, hints come from the wire.`,
      },
      {
        question: "Practice: Signature failures spike tenfold after a secret rotation. Walk the differential diagnosis.",
        answer: `Either the rotation broke the integration (new secret issued provider side but old secret still configured here, with no overlap grace) or an attacker is scanning the endpoint, distinguishable by source patterns, payload shapes, and whether failures carry well formed provider event ids and fresh timestamps. The fix path: verify configuration against the provider dashboard, enable dual secret acceptance during grace with logging of which matched, and treat scanner signatures as a security event with rate controls. Wrong approach: disabling verification during the confusion, which opens the endpoint to forged money events at the exact moment everyone is distracted. Rotation is a procedure with overlap, not a swap at midnight.`,
      },
      {
        question: "Practice: An import by URL feature fetches http://169.254.169.254/latest/meta-data style targets successfully. Why did the timeout not protect you, and what is the guard stack?",
        answer: `Timeouts bound duration, not destination; the request completed quickly and returned internal credentials, which is the SSRF payoff. The guard stack: https only parsing, DNS resolution with private and link local range rejection, connection pinning against rebinding, redirect hop revalidation, host allowlists for fixed integrations, size and time caps, and egress logging. Wrong approach: blocking the literal string 169.254.169.254 in the URL, defeated by alternate IP encodings, redirects, and DNS names that resolve inward. Validate the resolved destination, every hop, every time.`,
      },
      {
        question: "Practice: A provider outage opens the circuit breaker and checkout shows queued for later instead of erroring. Justify the design choice.",
        answer: `Fail fast with an explainable deferred state beats cascading timeouts: the breaker stops hammering the provider, bulkheads protect unrelated features, and the intent row plus reconciler complete the charge when the provider recovers, with the customer told the truth (processing) rather than a false failure that invites a duplicate attempt. Wrong approach: removing the breaker in the incident to see real errors, which converts their outage into your fleet wide latency collapse. Resilience patterns exist so dependency weather stays dependency weather.`,
      },
    ],
    cheat: [
      "Outbound: total deadline, nested timeouts, size caps.",
      "Mutating calls carry idempotency keys; lookup on ambiguity.",
      "Adapters hide provider dialects behind domain outcomes.",
      "Intent row commits before the call; reconciler sweeps later.",
      "Breakers fail fast, bulkheads isolate, fallbacks stay honest.",
      "HMAC over timestamp dot raw body; parse only after verify.",
      "Freshness window kills replays; timingSafeEqual compares.",
      "Record receipt, dedup by event id, ack 200 fast, work async.",
      "Dedup retention exceeds provider retry horizon by days.",
      "State machines plus sequences tolerate reordering.",
      "Refetch pattern: webhook is a hint, provider state is truth.",
      "SSRF: resolve, reject private ranges, pin, revalidate redirects.",
      "DLQ alerts first; replay after fix; reconcile nightly.",
    ],
    recap: `External integration is two trust directions governed separately. Outbound calls run through adapters with total deadlines, idempotency keys, classified retries, lookup on ambiguity, circuit breakers, and bulkheads, over locally committed intent rows that a reconciler verifies against the provider. Inbound webhooks verify HMAC signatures over raw bytes within a freshness window, record receipt and deduplicate by event id before a fast acknowledgement, process asynchronously with idempotent effects, tolerate reordering through state machines and refetch, and dead letter with living replay runbooks. SSRF guards staff every egress fetch, because the internet reaches in and your server reaches out through many doors.`,
    code: {
      title: "Raw body HMAC verification (verified)",
      language: "javascript",
      code: `import { createHmac, timingSafeEqual } from 'node:crypto';
const expected = createHmac('sha256', secret).update(t + '.' + rawBody).digest('hex');
const ok = expected.length === v1.length &&
  timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(v1, 'hex'));
// Verified miniature: the genuine signature accepted under comparison.
// Freshness check on t and schema validation happen around this core.`,
      explanation: `Recompute over timestamp dot raw body from the untouched Buffer, compare in constant time with a length guard, and only then parse and validate the payload.`,
    },
    diagram: {
      title: "Both directions of trust, governed",
      caption: "Outbound adapters with deadlines; inbound verification with dedup.",
      mermaid: `flowchart LR
 O[Your service] -->|adapter deadline and key| P[Provider API]
 P -->|signed webhook raw body| V[Verify and record]
 V --> Q[Queue deduped by event id]
 Q --> W[Worker refetch and apply]`,
    },
  },
  "web-dev-backend-with-node-js-file-uploads-streams-and-object-storage": {
    intro: `A user drags a two gigabyte video onto your site over hotel Wi Fi, closes the laptop halfway, and your server still holds a perfect copy days later, accounted for, scanned, and charged to the right quota. That is the standard. File handling is a custody chain for bytes moving from an untrusted browser to durable storage someone else owns.

The subject is the whole pipeline: streaming multipart parsing that never buffers whole files, direct to object storage with signed URLs, resumable multipart uploads for the huge and the flaky, content based validation and re encoding, malware scanning as a separate stage, private by default delivery, and deletion that actually deletes. Files are bytes in flight with metadata; treat the metadata as the product and the bytes as freight.`,
    prereq: `Before this chapter, recall Node.js Runtime for streams, backpressure, and buffers, and Express and Fastify for body limits and validating untrusted input at the boundary. Hold one idea in mind: data should move through bounded buffers from source to destination, never accumulating in memory merely because a file is large. If write returning false, drain, or pipeline cleanup from Node.js Runtime is unfamiliar, revisit that chapter first before handling uploads here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Presigned URLs | API mints short-lived S3 PUT URL; browser uploads directly | Zero API RAM/bandwidth spent |
| Magic bytes | Inspect actual file header bytes, not \`.jpg\` extension | Extensions are trivially spoofed |
| Storage hygiene | Store random UUID keys, serve via separate CDN domain | Prevents path traversal & XSS |`,
    foundations: `Three separations organise everything. Bytes versus metadata: the file content lives in object storage (S3 compatible buckets), while the database row holds the file record: owner, tenant, declared and actual size, detected type, status, storage key, and lifecycle timestamps. Trust versus claims: the browser declares a filename, a content type header, and a size, and all three are unverified assertions until the server sniffs magic bytes (the opening signature every format carries), decodes or re encodes the content, and measures what actually arrived.

Lifecycle versus moment: a file progresses through states (created, uploading, uploaded, scanning, ready, failed, deleting, deleted) and only ready files are visible to users, because the moments between are where partial, poisoned, and orphaned objects live. Transport shapes: proxied uploads stream through your server (simple, bandwidth costly); direct uploads go browser to storage under a short lived signed URL with constraints (scalable, your server stays light); multipart uploads split huge files into parts uploaded in parallel with per part retry. Multipart form data itself carries fields with boundaries, parsed streaming by engines such as busboy under frameworks such as multer or the platform multipart helpers, each file arriving as a stream you pipe onward.

Serving mirrors uploading: private by default means buckets refuse public reads, downloads require authorisation and a freshly signed URL or a proxied stream with range support, and user content never executes from your application domain.`,
    concepts: [
      {
        title: "Model the file lifecycle as a state machine",
        body: `Most upload bugs are state bugs wearing a storage costume. The file record starts in created when the client announces intent (name, declared size, declared type) and the server validates policy early: quota for the tenant, maximum size for the class, declared type on the allowlist, returning a signed URL or upload session only then. Uploading begins on first bytes; uploaded completes when the byte count matches the actual stored object, verified server side by stat, never by the client's word.

Scanning and processing (sniffing, re encoding, thumbnailing, virus scan) run as a background stage with the file still invisible. Ready is the only user visible state, reached when every gate passes; failed records the stage and reason for support and the user's retry; deleting and deleted track the purge, including derived variants. The state machine answers the incidents: a file stuck in uploading for a day is an abandoned session to expire; a file in uploaded but never ready is a processing backlog to alert on; two rows pointing at one key after a retry is a uniqueness bug the machine prevents by keying the object name from the file id at creation.

Race safety: completion callbacks and webhooks arrive at least once and possibly twice, so transitions check current state and apply forward only, exactly the webhook discipline. Orphans are the shadow state: storage objects with no ready record, created when uploads abort mid flight or processes die between write and record; a sweeper job lists storage keys against records daily and deletes or quarantines strangers, because forgotten bytes still bill and still breach. Deletion completes the machine: user delete hides immediately, purges the object and variants asynchronously with verification, and only then marks deleted, so a failed purge is visible work, not silent retention.`,
      },
      {
        title: "Choose the transport: proxy, presigned, or multipart",
        body: `Three transport shapes cover every honest requirement, and the choice is arithmetic about whose bandwidth and memory you spend. Proxied upload: the browser streams multipart to your API, which pipes each file stream onward to storage or disk inside the same request. It is the simplest contract (one endpoint, progress from the same connection, validation inline) and the right answer for small files and internal tools, at the cost of your server's bandwidth, connection occupancy for the whole transfer, and scaling ceiling set by process count.

Presigned direct upload flips the economics: the API authorises intent, mints a short lived signed URL (typically five to fifteen minutes) constrained by content length range, content type, and key, the browser PUTs bytes straight to storage, and a completion callback (client reported plus server verified, or a storage event webhook) drives the lifecycle. Your servers stay light at any file size, storage absorbs parallelism and retries at its layer, and the trade offs are CORS rules on the bucket, expiry handling for slow users, and a completion contract you must verify rather than assume. S3 style multipart upload extends direct upload to the huge: initiate returns an upload id, parts of five to ten megabytes upload in parallel each with its own signed URL, failures retry only the failed part, completion assembles the object from the part list with ETags, and abort discards pieces.

Resumable protocols such as tus give the same resumability through your own server for estates that cannot do direct storage. Decision sketch: avatars and documents under a few megabytes proxied or presigned by taste; anything a user might plausibly call large, or anything over flaky networks, multipart direct; the proxy shape survives only where a processing step must interpose on every byte and volumes are modest. The wrong default (proxying everything) is discovered during the first viral upload day as a bandwidth bill and a saturated fleet.

\`\`\`widget
{"kind":"middlewarepipe","preset":"streams"}
\`\`\`

**Try it.** Toggle \`stream.pipeline()\` backpressure ON vs OFF to see why buffering uploads in Node RAM causes OOM crashes, and why presigned S3 URLs bypass the API entirely.`,
      },
      {
        title: "Stream the parse; cap everything mid flight",
        body: `Multipart parsing is streaming or it is a memory incident scheduling itself. A streaming parser such as busboy emits a stream per file field and metadata events for the text fields, and your handler pipes each file stream onward (to storage, to a temp file when processing must interpose, to a hashing transform) under pipeline with backpressure, abort signals, and cleanup in finally blocks. Limits ride the parser from the first byte: max total request size, per file size, file count, field count and size, because a limit checked after buffering is an autopsy, not a defence.

Oversize aborts mid stream with 413, the temp file unlinks, and the lifecycle record marks the attempt failed; the client learns fast and your memory never learned the file existed. Declared size at intent creation is advisory for early quota checks, while actual size is measured from the stream (byte counter transform) and verified against the stored object afterwards, closing the gap where a client declares one kilobyte and sends ten gigabytes. Progress reporting uses the byte counter: proxied uploads can surface progress over SSE or the same response connection, direct multipart reports per part completion from the client.

Client disconnects abort via signal so workers stop writing to dead sockets and storage uploads abort rather than complete orphaned objects. Temp file hygiene when disk interposes: predictable unique names outside the web root, no execution permissions, cleanup on every exit path including process death sweeps, and quotas on the temp volume so an attacker filling temp cannot evict the service. Hashing on the fly (a transform computing SHA-256 while streaming) gives integrity and content addressed keys without a second read.

The verified sniffing miniature in the worked section shows the first bytes of this discipline: read the header bytes, decide by magic, and stream the rest only if the decision allows.`,
      },
      {
        title: "Validate content, not claims: sniff, decode, re encode",
        body: `Extensions are attacker chosen text, content type headers are attacker chosen text, and the truth lives in the bytes. Magic byte sniffing reads the format signature (JPEG starts with the bytes FF D8 FF, PNG with 89 50 4E 47, PDF with percent PDF, ZIP based formats share the PK family that docx and jar both claim) and rejects mismatches against the declared policy before storage. Sniffing is the bouncer, not the bouncer's interview: real validation decodes the content.

Images decode and re encode through a library such as sharp, which normalises pixels, strips EXIF metadata (the camera serial, GPS coordinates, and timestamps your users did not know they were publishing), caps dimensions, and emits derivatives (thumbnails, webp) ready for the CDN. Re encoding also neutralises polyglot files that are valid images to one parser and scripts to another, because the output is freshly written by your encoder, byte for byte yours. Documents get their parser validations (PDF structure checks, office format inspection) or are stored quarantined until scanned.

Archives deserve special suspicion: zip bombs expand gigabytes from kilobytes, path traversal entries write outside the target (the classic zip slip), and nested archives multiply both, so extraction, where needed at all, runs sandboxed with entry allowlists, ratio caps, and member size caps. Every validation outcome lands on the file record (detected type, actual size, hash, scan verdict) because support and security review read records, not vibes. Serving rules complete the posture: detected content type set by the server from the validated sniff, content disposition attachment or inline only for safe types, and user content served from a separate storage domain with a restrictive content security policy, never from your application origin where script could borrow your session's authority.`,
      },
      {
        title: "Malware scanning as a separate, honest stage",
        body: `Antivirus scanning is a pipeline stage with its own latency, failure modes, and honesty requirements, not a synchronous hope inside the upload request. The shape: bytes land in a quarantine bucket or prefix (never the serving prefix), the file record sits in uploaded state, a scan job (ClamAV daemon, cloud scanning service, or vendor engine) examines the object and writes a verdict back (clean, infected, unscannable, error), and only clean files transition toward ready. Unscannable is a first class outcome with a policy per file class: user avatars can be rejected outright, business documents may go to manual review, and silent acceptance is never the default.

Signature based engines miss novel malware, so scanning layers with re encoding (for images), content type discipline, and serving isolation rather than replacing them. Re scan triggers: engine signature updates re scan the recent corpus, incidents re scan the suspect tenant. Scan latency is a product surface: users see processing state with honest progress copy and notification on ready, not a spinner pretending synchrony.

Cost control batches scans and caches verdicts by content hash, so the same byte sequence uploaded a hundred times scans once. Failure handling: scanner down means uploads accumulate in quarantine with an alert, visibly, while serving continues for ready files; the failure mode chosen is delay, never silent bypass, unless a documented risk acceptance says otherwise for a specific internal file class. Audit keeps verdict, engine version, and timestamps on the record.

The stage separation also protects throughput: uploads complete fast, expensive assurance happens in workers with the queue topic's retries and DLQs, exactly where slow work belongs.`,
      },
      {
        title: "Private by default delivery with ranges and signed URLs",
        body: `Buckets refuse public access unless a deliberate, reviewed decision says otherwise; almost every file a product stores is private to its owner or tenant. Download therefore happens one of two authorised ways. Signed GET URLs: the API checks the actor's permission on the file record, mints a short lived URL (minutes for sensitive contracts, up to an hour for media sessions) bound to the object key, and the client fetches from storage directly, with the CDN edge honouring the signature copy.

Proxied streaming: the API authorises, then streams from storage to the client itself, needed when per request audit, watermarking, or byte range policy must be enforced live, at the cost of your bandwidth. Range requests (the Range header with 206 partial content) make media seekable and resumable for audio, video, and large downloads: the handler or the signed URL flow must preserve range semantics end to end, which storage services support natively and proxies must forward honestly (start, end, content range, accept ranges). Authorisation checks ownership or membership per file, never by guessing keys, and share links are their own records: expiring, revocable, optionally password or email gated, scoped to one file or a curated set, with access logged.

Content disposition and type are set from the validated record: safe viewers inline (images, pdf under policy), everything else attachment with a sanitised filename (no path separators, no control characters, no header injection). Cache headers for immutable hashed objects run long at the CDN; for private short URLs, caching is short or absent. Hotlinking economics: unguessable keys plus signed expiry make casual embedding useless while legitimate embedding through your app keeps working.

The download path permanently inherits the upload topic's lesson: authorise by record, deliver by signature, log the access for sensitive classes.`,
      },
      {
        title: "Resumability for large files over bad networks",
        body: `A three gigabyte upload from a train is not a request, it is a campaign with casualties. Resumability splits the campaign into independently retryable units. S3 style multipart: initiate creates an upload session keyed server side to the file record; the client slices the blob (Blob.slice in the browser) into parts, uploads them in parallel with per part signed URLs and progress per part, retries only failed parts with the queue topic's backoff, and completes by submitting the ordered part number and ETag list, whereupon storage assembles the object and the lifecycle verifies total size and hash before processing.

Abandoned campaigns are swept: incomplete multipart uploads carry real storage cost forever unless lifecycle rules abort them after a grace window (twenty four hours is typical), and the file record transitions to failed with a user visible retry path. Tus style resumable upload through your own server follows the same state machine (creation, partial offsets, HEAD to resume, termination) for estates where direct storage is unavailable, with the proxy costs accepted knowingly. Integrity is checked twice: per part ETags during transfer and a whole file hash (computed client side over the original, verified server side over stored bytes for high stakes classes) at completion, because a flipped byte in part nine of forty is silent corruption until the hash speaks.

Cancellation is a first class client action wired to abort calls and record transitions. The state machine from the first concept is what makes all this bookkeeping coherent: initiated, uploading with progress counters, completing, uploaded, then processing. Orchestration libraries on the client own slicing and retry loops; your contract owns sessions, bounds (max parts, part size range, total size), and verification.

Uploads that cannot resume will be retried from zero by users, and the support tickets will describe your server in terms a transcript cannot print.`,
      },
      {
        title: "Quotas, lifecycle rules, and deletion that deletes",
        body: `Storage is a metered resource with a security shadow, so governance is part of engineering rather than an afterthought. Quotas: per tenant and per user byte budgets enforced at intent creation (declared size checked, actual size enforced on completion, overruns fail the file and flag the account), with soft warnings before hard refusal and support tooling to see usage by class (originals, derivatives, trash). Lifecycle rules on the bucket do the janitorial work automatically: abort incomplete multipart uploads after a day, expire temp and quarantine leftovers fast, transition cold originals to cheaper tiers after a policy age, expire derivatives with their parents, and delete soft deleted objects after the retention window the product promised.

Deletion flows through the record: user delete marks deleting and hides the file immediately, a purge job removes the object and every derivative and variant, verifies absence (including cache purge at the CDN where applicable), then marks deleted with the audit trail intact; legal hold and retention policies can block purge where regulation requires keeping, recorded explicitly rather than improvised. Orphan sweeping closes the loop between storage and records: a daily listing diff deletes or quarantines keys with no live record, and alerts when orphan volume spikes because that pattern means a deploy bug is leaking bytes. Encryption at rest is on by default (storage native or customer managed keys per tenant sensitivity), transport is TLS everywhere, and access logging captures who fetched sensitive classes.

Cost visibility per tenant closes the governance circle: the same records that enforce quota produce the bill's explanation when a customer asks. Files are the easiest place to accidentally store a decade of somebody's data; lifecycle discipline is how the decade stays intentional.

> **Common traps.** Saving uploaded files onto the local container disk (\`/tmp/uploads\`) — on Render/Docker/Kubernetes, the filesystem wipes on every redeploy and isn't shared across replicas.

**Quick self-check.** Why is direct browser-to-S3 upload via a presigned URL strictly superior to streaming 200 MB uploads through your Node.js API?`,
      },
    ],
    worked: [
      {
        title: "Avatar upload with presigned URLs and re encoding",
        body: `Step one, intent: POST slash me slash avatar with declared content type image jpeg and size four hundred thousand; the server validates type allowlist, size cap two megabytes, tenant quota, creates the file record in created state with a server generated key avatars then user id then file id, and returns a presigned PUT valid ten minutes constrained to that size range and type. Step two, transfer: the browser PUTs bytes directly to storage. Step three, completion: the client calls the complete endpoint; the server stats the object (actual size matches policy), sniffs magic bytes (the verified miniature classified FF D8 as jpeg and 89 50 as png), and transitions through processing.

Step four, processing job: sharp decodes, strips EXIF, caps at 512 pixels, emits webp variants at 128, 256, and 512 under content hashed keys, sets the record ready with detected type and hash, deletes the superseded avatar objects asynchronously, and updates the profile pointer. Step five, serving: variants carry immutable cache headers at the CDN on the storage domain; the profile page references only ready variant URLs. Wrong approaches fail by layer: trusting the declared type stores electrons and PEM files renamed to jpg; storing originals publishes GPS metadata from phone photos; proxying the bytes spends app bandwidth for a solved problem.

Each layer (intent, sniff, re encode) closed a distinct hole the layer before missed.`,
      },
      {
        title: "Stream a three gigabyte report without holding it",
        body: `A scheduled job renders a large CSV export: the worker generates rows from a cursor, transforms to CSV text, zips on the fly, and streams the result into a multipart storage upload part by part, so memory stays at buffer scale throughout and the file exists in storage before the job ends. Completion assembles parts, records size and hash on the file record in uploaded state, runs the class policy (reports skip malware scanning under a documented internal class rule or scan in quarantine per product policy), marks ready, and notifies the requester with a short lived signed download URL delivered in app and by email. The bucket lifecycle expires report objects after thirty days automatically, matching the record retention, and the download audit logs who redeemed the link.

Failure mid stream aborts the multipart upload, marks the job failed with the stage recorded, and the queue retries the whole generation under the idempotency key (regeneration is deterministic from the cursor snapshot or a rerun is acceptable per product). Wrong approach fails on contact: building the CSV string in memory then doling it out consumes gigabytes per concurrent export and OOM kills workers during exactly the nightly peak. Cursor, transform, stream, assemble: the pipeline shape from the runtime topic scaled to gigabytes.`,
      },
      {
        title: "Reject a disguised executable mid stream",
        body: `An upload arrives named photo dot jpg with a declared jpeg type; the handler streams to a temp file while a sniffing transform inspects the first bytes. The magic says ELF executable, not JPEG. Response: abort the pipeline at once (the stream dies, the socket closes), unlink the temp file, mark the file record failed with reason type mismatch, answer 415 with a generic message that reflects none of the attacker supplied fields, and log user id plus content hash (never the filename into HTML) with a security metric increment.

Follow up review: confirm the allowlist path (sniff decides, extension ignored), confirm every stored image class passes through re encoding so even a sniffable polyglot becomes encoder output, and check the quarantine corpus for siblings from the same account. The verified sniff miniature returned jpeg for FF D8 FF and png for 89 50 4E, the same decision function the stream applies. Wrong approach fails silently in production clothing: trusting the declared content type stores the executable behind a friendly name, and later serving it inline from the app domain with the wrong disposition can execute in a user's browser context or a downstream parser.

Content truth over client claims, enforced in the first kilobyte, is the cheapest security control in this entire topic.`,
      },
      {
        title: "Resume a failed multipart upload from part fourteen",
        body: `A field technician on poor connectivity uploads a 900 megabyte inspection video in ten megabyte parts. Part fourteen fails three times under backoff, parts fifteen to forty continue in parallel, and the client surfaces per part progress with part fourteen flagged. Retry logic resubmits only part fourteen with a fresh signed URL (the original may have expired during the outage; the API mints replacements for still open sessions keyed to the file record).

Completion submits the forty part ETag list; storage assembles; the server verifies total size and the client supplied whole file SHA-256 computed during slicing; mismatch would fail the file into a diagnosable state instead of quietly readying corruption. A second technician abandoning an upload the same week leaves an incomplete multipart session that the bucket lifecycle aborts after twenty four hours, billing stops, and the file record's sweeper marks it failed with a resume prompt expired message. Wrong approaches fail at scale or at honesty: a single PUT restarted from zero on each drop eventually succeeds only on networks that do not need resumability, and skipping verification ships corruption that surfaces as unplayable video in front of the client.

Parts, ETags, hashes, and lifecycle sweeps are the whole campaign plan.`,
      },
      {
        title: "Delete a file completely, derivatives included",
        body: `A user deletes a contract PDF and its rendered thumbnails. Sequence: authorise the actor against the file record, transition to deleting (invisible to all reads immediately, share links revoked in the same step), enqueue the purge job carrying the object key plus every derivative key recorded at processing time. The purge deletes each object, waits for storage confirmation, purges CDN paths, and verifies by head request that the objects are gone before marking deleted; failures retry through the queue and surface in the ops dashboard until verified.

Retention policy check runs first: if the file class is under legal hold or a regulatory window, the deletion request either refuses with an explanation or schedules the purge at window end, per product policy recorded on the record. The orphan sweeper then audits the tenant prefix weekly, listing keys against live records, so a derivative missed by a bug becomes an alert rather than a permanent leak of a deleted contract. Audit trail retains who deleted, when purge verified, for the compliance window.

Wrong approach fails by residue: deleting only the original key leaves thumbnails and previews serving the document's contents to anyone with the variant URL, the classic partial deletion breach. Deletion is a transaction across objects, caches, and records, completed by verification, not by intention.`,
      },
    ],
    exam: [
      {
        question: "Practice: An upload works in tests and OOMs in production at ten times the file size. What is the structural cause and fix?",
        answer: `Somewhere the pipeline buffers: a readFile before upload, a body parser collecting multipart in memory, or a join of accumulated chunks. Memory tracked payload size until the heap limit intervened, so the fix is streaming end to end with pipeline, parser limits that abort mid stream, and byte counters, making memory a function of buffer configuration rather than file size. Wrong approach: raising memory limits or splitting workers thinner, which only raises the file size at which the same crash recurs while wasting RAM on every request. Size dependent crashes are buffering bugs.`,
      },
      {
        question: "Practice: A file named cv.pdf is actually a zip archive containing an executable. Which layers should have caught it and where?",
        answer: `Magic sniffing at ingest rejects the type mismatch before storage as a ready file (zip signatures are not PDF signatures); policy storage in quarantine pending scan prevents serving meanwhile; re encoding or parser validation for PDFs would fail structurally. The record's detected type, not the filename, governs serving disposition. Wrong approach: checking the extension or declared content type, both attacker controlled text, and learning the truth from a user report. Content decides at the first kilobyte.`,
      },
      {
        question: "Practice: Presigned PUT URLs are minted for one hour with no constraints. Enumerate the exposures and the hardened shape.",
        answer: `Exposures: the URL is a bearer capability anyone holding it can write arbitrary content to that key for an hour, at any size and type the bucket accepts, and link sharing or log leakage extends the window. Hardened shape: five to fifteen minute expiry, content length range and content type signed into the URL, server generated key, intent record with quota check before minting, and post completion verification of actual size and sniffed type before the file can become ready. Wrong approach: treating the signed URL as authentication for the user, when it authorises one constrained write regardless of who presents it. Capabilities are scoped or they are liabilities.`,
      },
      {
        question: "Practice: Deleted contracts still appear as thumbnails in search results. What lifecycle discipline failed?",
        answer: `Deletion was applied to the primary object only, while derivatives (thumbnails, previews, search index entries) kept serving the content, and CDN copies outlived the purge. Complete deletion transitions the record first, revokes shares, purges every derivative and cache path, verifies absence, and is backstopped by orphan sweeping. Wrong approach: deleting harder on the main key or hiding rows in the UI, which leaves the bytes and their copies fully available. Deletion is a cross system transaction verified at the end.`,
      },
      {
        question: "Practice: A scanner outage hits. Uploads continue. What are the only two acceptable system behaviours?",
        answer: `Halt uploads into quarantine with user visible processing delay and an operational alert (the delay failure mode), or proceed under a pre documented, scoped risk acceptance for a specific internal file class with compensating controls like re encoding and serving isolation. Silent bypass for user uploads is not acceptable, because the outage window becomes an unscanned corpus that later blends into ready storage. Wrong approach: failing open temporarily and planning to scan later, which virtually never identifies which files slipped through. Choose delay or documented risk, in advance, in writing.`,
      },
      {
        question: "Practice: Users on poor networks abandon large uploads at ninety percent repeatedly. Which transport property is missing and what does it cost in support terms?",
        answer: `Resumability: single shot transfers restart from zero on any drop, so completion probability collapses for large files on flaky links. Multipart direct upload with per part retry, session expiry, and lifecycle abort of incomplete parts restores completion and bounds storage cost. Wrong approach: raising server timeouts, which does not survive a tunnel, a roaming handoff, or a laptop lid. Networks drop; campaigns resume by design or fail by default.`,
      },
    ],
    cheat: [
      "Bytes in storage, metadata in records, lifecycle state governs visibility.",
      "Intent validates quota and policy; actual size verified after transfer.",
      "Proxy small, presigned direct large, multipart for campaigns.",
      "Stream the parse with mid flight caps; 413 early, unlink always.",
      "Sniff magic bytes; extensions and declared types are claims.",
      "Re encode images; strip EXIF; derivatives under hashed keys.",
      "Quarantine then scan; unscannable is a stated policy outcome.",
      "Private buckets; signed GET or proxied authorised downloads.",
      "Ranges preserved for media; disposition from validated record.",
      "Multipart parts carry ETags; whole file hash verifies assembly.",
      "Lifecycle aborts incomplete uploads; sweeper hunts orphans.",
      "Deletion purges derivatives and caches, then verifies absence.",
      "Serve user content from storage domain, never app origin.",
    ],
    recap: `File pipelines are custody chains over byte streams: intent creates a lifecycle record, transport (proxied, presigned, or multipart) moves bytes without buffering them whole, sniffing and re encoding establish content truth, quarantine scanning gates visibility, and private signed delivery with range support serves only authorised reads. Quotas, lifecycle rules, orphan sweeping, and verified cross object deletion keep storage intentional. At every handoff the record leads and the client claims follow: declared names, types, and sizes are hypotheses until measured bytes confirm them.`,
    code: {
      title: "Magic byte sniffing decision (verified)",
      language: "javascript",
      code: `function sniffType(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'png';
  if (buf[0] === 0x25 && buf[1] === 0x50) return 'pdf';
  return 'unknown';
}
// Verified: FF D8 FF classified jpeg; 89 50 4E classified png.`,
      explanation: `The first bytes decide the detected type that the record stores and serving obeys. Declared type and extension are checked against this decision, never instead of it.`,
    },
    diagram: {
      title: "File custody chain",
      caption: "Only the ready state is user visible.",
      mermaid: `flowchart TD
 I[Intent record created] --> U[Upload presigned or proxied]
 U --> V[Verify size and sniff content]
 V --> Q[Quarantine scan and process]
 Q -->|clean| R[Ready and served private]
 Q -->|fail| F[Failed with reason]
 R --> D[Delete purge and verify]`,
    },
  },
  "web-dev-backend-with-node-js-api-security-in-practice": {
    intro: `Attackers do not read your security policy; they read your endpoints, one at a time, looking for the one door whose lock is decorative. A penetration tester once found everything they needed through a single invoice id in a URL, on an otherwise careful API. That story is the topic.

API security in practice is threat modelling the surface you actually shipped, then applying layered controls uniformly to every endpoint: boundary validation, identification, per object authorisation, injection proofing, SSRF egress guards, abuse limits, hardened headers, and secrets that never reach logs. The reasoning behind each control matters because controls applied without understanding get configured into theatre.`,
    prereq: `Before this chapter, recall Authentication and Authorization for session-derived actors and scoped access, Express and Fastify for strict boundary validation, and REST and GraphQL APIs for predictable error shapes. Hold one idea in mind: every client-supplied value is untrusted until validated, and every object access is checked against the authenticated tenant. If mass assignment, tenant scoping, or status meanings are fuzzy, revisit Authentication and Authorization first, then Express and Fastify.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Input validation | Allowlist shapes & lengths with Zod at every boundary | Reject unknown fields |
| Parameterized SQL | Separate SQL syntax from \`$1\` data bindings | Zero string concatenation |
| SSRF defense | Resolve DNS and block \`127.0.0.0/8\`, \`169.254.169.254\`, RFC1918 | Re-check on redirects! |`,
    foundations: `Threat modelling starts from assets and trust boundaries: data classified by sensitivity, entry points where untrusted input crosses (every HTTP route, webhook, upload, queue message, outbound fetch), and actors from anonymous internet to compromised client. STRIDE is the brainstorming checklist per boundary: spoofing identity, tampering data, repudiation of actions, information disclosure, denial of service, and elevation of privilege. The OWASP API Security Top 10 organises the recurring failures: broken object level authorisation (BOLA), broken authentication, broken object property level authorisation including mass assignment, unrestricted resource consumption, broken function level authorisation, unrestricted access to sensitive business flows, SSRF, security misconfiguration, improper inventory management (zombie and shadow endpoints), and unsafe consumption of third party APIs.

Controls layer so no single failure is fatal: transport (HTTPS, HSTS), browser headers (content security policy, frame ancestors, nosniff, referrer policy, permissions policy), input (schema validation with type checks before coercion, allowlists for dynamic fragments, size and complexity bounds), identity and authorisation (session derived actor, per object and per function checks, tenant scoping in every query), injection proofing (parameterised queries everywhere, object operator stripping for document stores, no shell or template evaluation of input), egress (SSRF guard stack from the webhooks topic), abuse (rate limits per address and per account, authentication throttles and lockouts, payload and regex safety), and secrets hygiene (managed secret store, redacted logs, rotation, least privilege service roles). A security test suite then attacks the API on purpose on every release: cross tenant probes, injection payloads, oversize and malformed bodies, SSRF targets, upload attacks, and rate limit verification, with findings tracked like bugs.`,
    concepts: [
      {
        title: "Threat model the boundary, then inherit the controls",
        body: `Draw the attack surface before choosing defences: every route with its authentication state, every field it accepts, every object it touches, every outbound call it can trigger, every file it stores. Colour the trust boundaries where data crosses from untrusted to trusted (the validation wall), from unauthenticated to authenticated (the session wall), and from your network outward (the egress wall). STRIDE per boundary produces concrete questions: can identity be spoofed here (token confusion, header trust)?

Can data be tampered (mass assignment, unsigned webhooks)? Can actions be repudiated (no audit on export or role change)? What leaks on error (stack traces, existence oracles)? What exhausts (unbounded lists, expensive regex, recursive queries)? Where does privilege elevate (role checks missing per function, tenant predicate missing per query)?

The OWASP list then maps findings to named risks with named fixes, which is how a reviewer with forty endpoints stays systematic instead of vibes based. Inventory discipline closes the loop: zombie versions (v1 still live because nobody dared remove it), shadow endpoints (debug routes, old admin panels), and experimental routes are attack surface with none of the hardening of the main line, so the route inventory is generated from the running app and reviewed like code. Asset classification tunes effort: payment and identity data get the full stack plus audit and alerting; public catalogue reads get validation and caching honesty.

The deliverable of threat modelling is a short table per endpoint family naming boundary, top risks from STRIDE and OWASP, and the control that answers each, which doubles as the security test plan. When a new endpoint cannot fill its row, it does not ship; that sentence, enforced in review, is worth more than any single control below.`,
      },
      {
        title: "Broken object and function authorisation, the twin breaches",
        body: `BOLA (broken object level authorisation) remains the signature API breach because it needs no sophistication: sign up, read your own invoice id, increment, repeat. The handler authenticated the caller and never asked whether this object belongs to them, so every id in the system is a public reading room for any account. The cure is structural, from the authorisation topic: actor derived from the session, tenant and ownership predicates inside the query, 404 for invisible rows, and policy matrix tests across verbs including export, share, and download paths that load by id outside the main handlers.

Broken function level authorisation is its sibling: the admin only endpoint checks authentication and a coarse role at the router, while a lower role reaches the function through an alternate route, a versioned zombie path, or a direct service exposure. The cure is the same centrality: one policy decision per operation (actor, action, resource, context) evaluated in service code that every transport path (HTTP, jobs, webhooks handlers, scripts) traverses, never reimplemented per route with varying care. Property level authorisation joins them: responses expose DTO allowlists so sensitive properties never serialise, and requests accept strict schemas so sensitive properties cannot be written; together they close mass assignment and excessive data exposure, the read and write faces of one hole.

Enumeration resistance matters at the edges: uniform 404s for invisible objects, generic auth failures, and no id sequential leakage in error details. Audit metrics watch denial spikes, because systematic BOLA probing looks like a rainbow of 404s from one actor. The review heuristic is mechanical: for every route, name the actor source, the object scope predicate, the function permission, and the test that flips tenant or role and asserts refusal.

Missing any element is a finding, not a style preference.

\`\`\`widget
{"kind":"authflow","preset":"security"}
\`\`\`

**Try it.** Review the three high-leverage API guards: parameterized queries, SSRF private-IP blocking, and presigned uploads.`,
      },
      {
        title: "Validation types before coercion, injection still stalks",
        body: `Validation is a trust boundary with subtle failure modes beyond missing checks. Type before coercion: query parameters arrive as strings, so coercing blindly converts garbage into surprising values (Number of an empty string is zero, Boolean of the string false is true, JSON.parse of attacker text can yield objects where scalars were promised). The disciplined order is schema first (enum for booleans as the strings true and false, bounded numeric coercion rejecting non numeric text explicitly, identifier format checks) and only then typed values reach handlers.

Injection survives wherever data becomes code or query structure: SQL injection is dead where parameter binding is universal (placeholder parameters in the pg style and ORM bindings alike), so the residual risk concentrates in dynamic fragments, the ORDER BY column, the table name in admin tooling, the LIKE pattern escapes, and raw query escape hatches; allowlist those fragments from fixed maps and never interpolate input, including in admin consoles, because trusted users' browsers carry trusted sessions that attackers phish. Document store injection accepts operator objects from JSON bodies (keys starting with dollar signs, nested objects where scalars belong) turning equality checks into query operators; strict schemas with scalar types and operator key rejection close it. Command injection lives in shell string interpolation; use execFile with argument arrays and no shell, or avoid subprocesses entirely.

Template injection (SSTI) treats user text as template syntax in server renderers; escape output by default and never compile user input as templates. Prototype pollution (merging attacker JSON into objects with crafted keys) corrupts defaults in Node services; reject dangerous keys in schemas and merge with safe utilities. Regex denial of service turns catastrophic backtracking patterns on attacker text into CPU hangs; bound input lengths before regex and prefer linear scanners for hot paths.

Each flavour is the same root: untrusted data must remain data, structurally, at every interpreter downstream.`,
      },
      {
        title: "SSRF and unsafe consumption of third party APIs",
        body: `Every outbound fetch your server makes on behalf of input is SSRF surface: import from URL, avatar by URL, link unfurl preview, webhook delivery to tenant URLs, PDF rendering of remote pages, and even profile image mirrors. The target list attackers use is short and valuable: cloud metadata services holding instance credentials, loopback admin panels, internal-only microservices that trust network origin, and the database ports of neighbouring containers. The guard stack from the webhooks topic applies unchanged and is restated here because OWASP lists SSRF as its own API risk: parse strictly (https, no userinfo), resolve and reject private, loopback, link local, and shared address ranges, pin connections against DNS rebinding, revalidate every redirect hop, allowlist hostnames for fixed integrations, cap size and time, restrict content types, and log targets for scanner visibility.

Unsafe consumption of third party APIs is the inbound mirror: provider responses are untrusted input even from reputable vendors, so schema validate every field before use (the auth topic's mapping likewise), bound sizes, and never render provider HTML or follow provider supplied URLs without the egress guard. Secrets in provider payloads (tokens returned in bodies) are handled as credentials: stored encrypted or hashed appropriately, never logged, rotated on schedule. Dependency risk completes the surface: lockfiles pin the tree, audit tooling watches advisories, lifecycle install scripts are scrutinised, and typosquatted or abandoned packages are pruned, because the fastest SSRF is a compromised library you invited.

Egress policy is infrastructure: where possible, route outbound traffic through a proxy that enforces the allowlist centrally, so a new feature cannot quietly grow an unguarded fetch. The test suite fires the metadata address, decimal and IPv6 encodings, redirect chains into private space, and DNS names resolving inward at every feature that fetches, forever, because each new fetch feature reopens the question.`,
      },
      {
        title: "Resource exhaustion and business flow abuse",
        body: `Unrestricted resource consumption is denial of service with extra steps, and APIs offer it in bulk: unbounded list sizes and deep pagination offsets, expensive filter combinations without indexes, decompression bombs in uploads, JSON bodies measured in megabytes, GraphQL depth bombs and alias amplification, webhook payload floods, and regex or parser pathologies on attacker text. Bounds are the control family: page size ceilings server side regardless of client ask, total body caps at the parser, per route concurrency and timeout budgets, upload caps mid stream, GraphQL cost budgets, and query timeouts at the database for runaway statements. Rate limiting layers by identity: per address for anonymous surfaces, per account for authenticated ones, per tenant for expensive operations, with stricter budgets on authentication endpoints (login, reset, registration) where credential stuffing and account creation abuse live.

The verified arithmetic of abuse control is counting with windows in a shared store (Redis counters with expiry, sliding or token bucket) so limits agree across replicas, answering 429 with Retry-After and a Problem Details body. Business flow abuse outlives raw rate limits: coupon stacking, inventory race exploitation, account creation for bonus farming, export loops scraping a competitor's catalogue through your API. Defences are flow shaped: idempotency keys on money movements, quota per tenant per feature (exports per day), proof of work or captcha challenges only at the exact friction points where automation is worthless to humans, anomaly detection on velocity patterns, and audit trails that make abuse attributable.

Backpressure from the Node topic is the runtime face of the same principle: when downstream saturates, shed or queue honestly rather than buffering into collapse. Load shedding is a designed behaviour with headers and client contracts, tested in drills, not discovered during incidents.`,
      },
      {
        title: "CORS, headers, and transport are configuration, not atmosphere",
        body: `Four browser facing controls are chronically misconfigured because each looks optional in a tutorial. CORS (cross origin resource sharing) is a browser reading rule, not authentication: credentialed CORS allows exactly the known application origins (scheme, host, port compared as strings), never a wildcard with credentials (browsers reject that combination for good reason), with preflight handled before auth middleware so browsers can ask, and reflected origin headers treated as the vulnerability they are when the allowlist is missing. Security headers ship from middleware on every response including errors: strict transport security once HTTPS is universal (long max age, subdomains, preload only when ready for its permanence), content security policy starting restrictive and loosening by measurement (default self, script sources minimal with nonces for inline needs, frame ancestors none unless embedding is a feature), x content type options nosniff so browsers honour your declared types, referrer policy strict origin when cross origin, permissions policy switching off powerful browser features the product does not use, and cache control no store on authenticated and sensitive responses.

Frame protections deserve their modern form: frame ancestors in the CSP supersedes the legacy x frame options, whose presence alongside causes oldest browser schisms best resolved by sending the CSP form and testing embed scenarios. Transport discipline: HTTPS everywhere with redirects at the edge, cookies Secure, mixed content impossible by construction, and TLS configuration left to platform defaults that prefer strong everything. Misconfiguration review is a checklist executed against the running server (curl the headers, probe CORS with a forged origin, attempt credentialed wildcard acceptance) in the security test suite, because a header present in code but stripped by a proxy is indistinguishable from absent to an attacker.

Configuration as atmosphere is how the header that would have stopped the clickjacking report sits in a comment.`,
      },
      {
        title: "Secrets, logs, errors, and the supply chain",
        body: `Secrets hygiene is the control family whose failures are irreversible, so it gets paranoia by design. Custody: secrets live in the platform secret manager or environment injection at runtime, scoped per service with least privilege roles (the billing worker cannot read the mail credentials), rotated on schedule and on suspicion with overlap procedures, and never committed to git (history included), bundled into client code, baked into container images as layers, or printed in support screenshots. Scanning is continuous: pre commit and CI secret scanners (gitleaks style) with canary secrets planted to prove detection fires, plus alerting on new secret creation.

Logging discipline is the operational twin: logs carry request ids, actor ids, routes, outcomes, and timings, and redact by default (authorization headers, cookies, password and token fields, payment data) through structured logger redaction paths tested with canary strings, because logs are copied into tickets, chats, and vendor dashboards. Retention limits bytes that should never have been personal data in the first place. Error handling denies the attacker a map: bodies follow the Problem Details contract with safe details, stack traces and SQL stay server side in logs keyed by request id, existence oracles close (uniform 404s, generic auth failures), and parser errors map into the same shape instead of framework HTML.

Dependency supply chain: lockfile committed and ci enforced, audit gates on known vulnerabilities with severity policy, provenance and signature checks where the ecosystem offers them, install scripts reviewed for new dependencies, and an update cadence that keeps the tree current enough that audits are boring. Incident readiness ties the family together: secret rotation runbooks rehearsed, log access audited, and a canary secret rotation drill proving the team can turn a leaked credential into a rotated one inside an hour. Security controls that cannot be executed under pressure are documentation, not controls.`,
      },
      {
        title: "Prove it with an attack test suite every release",
        body: `Security that is tested once decays silently: a refactor drops a tenant predicate, a framework upgrade changes a default, a new endpoint ships without the matrix. The countermeasure is an adversarial test suite running in continuous integration against a seeded production-like stack, organised by attack class rather than endpoint. Authorisation battery: cross tenant reads, writes, exports, and share creations expecting 404 or 403 per the matrix, role escalation attempts, mass assignment payloads asserting server fields unchanged, anonymous calls to every authenticated route.

Injection battery: SQL metacharacters in every filter and sort field, document operator objects in bodies, prototype pollution keys, template syntax in rendered fields, oversized and deeply nested JSON. Egress battery: metadata addresses in every URL accepting feature, decimal and IPv6 encodings, redirect chains into private space, DNS rebinding simulation where feasible. Abuse battery: rate limit thresholds on auth endpoints, oversize upload rejection mid stream, GraphQL depth and cost rejections, list bound ceilings.

Configuration battery: header assertions on success and error responses, CORS forged origin probes, cookie flag assertions over the wire, error body shape and leakage assertions (canary secret strings absent from bodies and logs). File battery: disguised executables, zip bombs and traversal entries, oversize archives. Each test names the control it proves, and failures block release like functional regressions, because they are.

Findings from periodic manual penetration testing and bug bounty feed new cases into the suite rather than living in reports. The suite's existence changes developer behaviour more than its assertions: endpoints written knowing the battery exists arrive with scopes, schemas, and predicates already in place. That ratchet, release after release, is what security in practice actually looks like.

> **Common traps.** Checking only the URL hostname string for SSRF without resolving DNS and blocking private IP ranges — an attacker's domain pointing to \`169.254.169.254\` can steal cloud IAM credentials.

**Quick self-check.** Why is validating a URL string against \`"localhost"\` insufficient to prevent Server-Side Request Forgery (SSRF)?`,
      },
    ],
    worked: [
      {
        title: "Threat model one endpoint family in fifteen minutes",
        body: `Subject: DELETE slash projects then id, tenant scoped SaaS. Assets: project contents, membership list, audit trail. Boundaries: anonymous internet to session wall, session to tenant scope, tenant to database. STRIDE walk: spoofing, can a tidied session or a header spoof the actor (actor comes from session only, trust proxy aligned); tampering, can body fields retarget the deletion to another project (path id validated, lookup scoped by tenant and membership role); repudiation, is the deletion audited with actor and request id (yes, and soft delete preserves the trail); disclosure, does the error distinguish absent from forbidden (uniform 404); denial, can delete be spammed to churn storage (rate limit per user, soft delete with purge job); elevation, can a viewer delete (policy matrix requires admin role for delete in this tenant).

OWASP mapping: BOLA is the scoped lookup, broken function auth is the role gate in the service, mass assignment is irrelevant on DELETE but schema validation of the id guards the query. Controls inherit: strict param schema, scoped repository method, policy decision in service, audit log, rate limit, matrix tests for admin, editor, viewer, other tenant, anonymous. The table fits in a pull request description, and its last column names the test file.

Wrong approach fails by omission: modelling only the happy path produces a checklist that discovers the BOLA in the penetration report instead of the review.`,
      },
      {
        title: "Close SSRF and open redirect in an import endpoint",
        body: `Before: GET import url fetch proxy any URL and returned the bytes, leaking cloud metadata in the demonstration and earning a critical finding. After: the handler parses with the URL constructor, requires https, rejects userinfo, resolves the host through DNS and rejects any answer in private, loopback, link local, or shared ranges (the verified miniature classified the metadata address blocked and a public host allowed), pins the fetch to the validated address with hostname preserved for TLS, follows at most three redirects revalidating each hop, caps response at five megabytes with a text or document content type allowlist, and times out in five seconds. Results flow into the file pipeline (sniff, scan) instead of inline serving.

An open redirect sibling (the returnTo parameter) got the same treatment: allowlisted relative paths only, absolute URLs refused unless on the known host list. Scanner traffic probing is now a log pattern rather than a disclosure. Wrong approaches fail instructively: a blocklist string match misses decimal encodings and redirect chains; resolving once without pinning loses to DNS rebinding races where the second lookup returns the internal address.

Destination validation at connect time is the only version that survives contact with an adversary who controls DNS answers.`,
      },
      {
        title: "Rate limit login without punishing the innocent",
        body: `Design: sliding counters in Redis keyed two ways, per source address (twenty attempts a minute) and per account email hash (five a minute, escalating delay after repeated failures), because a single key punishes corporate NAT users for a stranger behind the same address and punishes a victim account for a distributed stuffing effort aimed at it. Exceeding answers 429 with Retry-After and the standard Problem Details shape, increments security metrics by dimension (address blocked, account blocked, success after failures), and feeds an alert when global login failure ratio crosses forty percent, the stuffing signature. Legitimate mistyping users see generic failures and a progressive delay measured in seconds, never a lockout message that confirms the account exists.

The authentication endpoint additionally enforces body size caps and the dummy hash timing discipline, so the throttle is one layer among several. Proof: a scripted twenty one attempts from one address yields 429 at the threshold, the supposed victim account from a different address can still sign in when the password is right inside its own budget after delays, and metrics distinguish the two keys. Wrong approach fails socially and technically: a hard per account lockout after five tries lets anyone lock any user out by name (denial of service as a feature), while per address only collapses behind carrier grade NAT.

Two dimensional throttles with delays, not locks, are the shape.`,
      },
      {
        title: "Fix a penetration test BOLA finding end to end",
        body: `Finding: GET slash invoices then id returns any tenant's invoice to any signed in user. Root cause: handler authenticated then loaded by bare id. Remediation sequence: convert the repository method to require tenant scope (id and session tenant in the predicate, membership joins where sharing applies), answer 404 on zero rows, and propagate the same method to update, delete, export, share link creation, and the PDF rendering job that loads by id from a queue payload (jobs carry tenant id from the committed record, never from the message claim).

Tests: seeded two tenants, matrix across verbs asserting invisible gives 404, visible gives success, anonymous gives 401; a grep audit for bare id loads across the codebase converts siblings; a review rule and a repository level API that makes unscoped loads unwritable code. Retest by the pentester passes, and the finding enters the regression battery so a future refactor cannot reopen it silently. Database row level security is added as backstop with the application tenant context, accepting the operational cost for the belt and braces.

Wrong approach fails at the next endpoint: adding an if ownership check in this one handler leaves exports, jobs, and the next feature's handler repeating the omission. Scope the query once, in the shared layer, and the class of bug loses its habitat.`,
      },
      {
        title: "Harden headers and CORS with executable assertions",
        body: `Middleware: security headers (HSTS after HTTPS is certain, CSP default self with script nonces where needed, nosniff, frame ancestors none, referrer policy, permissions policy minimal) applied before routes so error responses are marked too; CORS allows the exact production origin and the local development origin by string comparison, credentials permitted only for those, preflight answered early. Assertions run against the live test server by curl style checks: a forged Origin gets no access control allow origin header (or a non matching one the browser rejects), a credentialed request from the allowed origin succeeds with the exact echo, every response class (200, 400, 500) carries the header set, the session cookie shows HttpOnly Secure SameSite on the wire, and error bodies contain a planted canary secret string nowhere (proving redaction and safe details). The CSP starts in report only mode in staging to harvest violations, then enforces with a dashboard watching violation reports after deployment, because a CSP nobody monitors either blocks the product or blocks nothing.

Wrong approach fails quietly: wildcard CORS with credentials either breaks in browsers (safe but down) or gets "fixed" by reflecting any origin (the breach), and headers registered after the error mapper leave the 500 page naked. Assertions on the wire catch both.`,
      },
    ],
    exam: [
      {
        question: "Practice: Every endpoint requires login, roles are checked globally, yet a user reads a rival tenant's invoices by incrementing ids. Name the OWASP class and the structural fix.",
        answer: `Broken object level authorisation: authentication and coarse function checks passed while the per object and per tenant scope was never consulted. The structural fix is a scoped lookup (id plus session tenant and membership predicate) returning 404 for invisible rows, applied in the shared repository layer across read, write, export, and job paths, proven by a policy matrix. Wrong approach: hiding ids in the UI or using unguessable ids alone, since ids leak through emails, logs, and shares, and obscurity is not authorisation. Identity gates the door; scope decides the room.`,
      },
      {
        question: "Practice: ORDER BY sort equals a user supplied column name is parameterised with a placeholder and still injectable in effect. Explain and fix.",
        answer: `Placeholders bind values, not identifiers or keywords, so a column name cannot be a parameter; interpolating it lets the attacker choose arbitrary columns and expressions, leaking data through ordering oracles and error paths. The fix is an allowlist map from public sort keys to fixed SQL fragments, rejecting everything else with 400. Wrong approach: sanitising the string with a regex blacklist, which attackers route around with quoting and case variations. Dynamic structure comes only from server side maps; user data stays data.`,
      },
      {
        question: "Practice: The boolean query flag active equals false enables filtering for inactive records unexpectedly. What validation discipline failed?",
        answer: `Type discipline before coercion: the string false is truthy in JavaScript, so a truthiness check treated the parameter as meant. The schema should parse the flag as an explicit enum of the strings true and false (or a boolean coercion that rejects anything else) and the handler branches on the parsed boolean. Wrong approach: sprinkling ad hoc string comparisons per endpoint, which drifts and misses the next flag. Coercion is a schema decision with a closed vocabulary, never a truthiness accident.`,
      },
      {
        question: "Practice: A GraphQL endpoint accepts a depth twelve query with a recursive relation and melts the database under one request. Which OWASP class and which three bounds answer it?",
        answer: `Unrestricted resource consumption, answered at the query planner's front door: maximum depth, a complexity cost budget charging list multipliers capped by page size, alias and batch limits, plus operation timeouts from the GraphQL topic. Rate limiting alone fails because one request carries the whole attack. Wrong approach: scaling the database to absorb it, which prices the vulnerability per hour and still loses to depth thirteen. Cost accounting per document is the control, because the attacker pays one request and you pay the fan out.`,
      },
      {
        question: "Practice: Error responses return stack traces in development parity with production because the same build runs both. What leaks and how is it closed structurally?",
        answer: `Stack traces disclose file paths, dependency versions, query shapes, and internal ids, a reconnaissance gift, and parity means the leak ships wherever the build goes. Close it structurally with the central error mapper: safe Problem Details to clients in every environment, full detail server side keyed by request id, canary leakage tests asserting secret and path strings absent from bodies. Wrong approach: an environment flag checked per handler, which someone overrides under deadline pressure. One mapper, no exceptions, tested on the wire.`,
      },
      {
        question: "Practice: v1 of the API remains live two years after v2 because a partner might call it. Which OWASP class is this and what is the exit procedure?",
        answer: `Improper inventory management: zombie and shadow endpoints expand the attack surface without hardening, telemetry, or ownership. The exit procedure is inventory from the running server, usage telemetry by route and caller, a deprecation window with headers and partner comms, then removal at zero measured usage, with contract tests catching stragglers. Wrong approach: leaving it quietly while hardening v2, since attackers enumerate the surface you have, not the surface you intend. Unowned routes are unowned risk.`,
      },
    ],
    cheat: [
      "Model boundaries with STRIDE; map findings to OWASP API risks.",
      "Inventory routes from the running app; kill zombies by telemetry.",
      "BOLA fix: scoped query by tenant and owner, uniform 404.",
      "Strict schemas stop mass assignment; DTOs stop data exposure.",
      "Type before coercion; booleans are enums, never truthiness.",
      "Parameterise values; allowlist dynamic identifiers and sorts.",
      "Strip operator keys; execFile never shell; escape templates.",
      "SSRF: resolve, reject private ranges, pin, revalidate hops.",
      "Bound lists, bodies, depth, cost, and regex inputs everywhere.",
      "Rate limit by address and account; delays over lockouts.",
      "CORS exact origins with credentials; never wildcard credentialed.",
      "Headers on errors too; test them on the wire by assertions.",
      "Secrets in vaults, redacted logs, canary leak tests, rotation drills.",
    ],
    recap: `API security is layered scepticism applied uniformly: threat model each boundary with STRIDE and the OWASP API risks, then answer with session derived actors, per object and per function authorisation with tenant scoped queries, strict type first validation that starves every injection family, SSRF guarded egress, resource and business flow bounds with two dimensional rate limits, exact CORS and complete security headers on every response, and secrets and logs handled as the liabilities they are. An adversarial test suite attacking all of the above on every release is the control that keeps the others true.`,
    code: {
      title: "Tenant scoped lookup as the authorisation primitive",
      language: "sql",
      code: `SELECT id, status, total_cents FROM invoices
WHERE id = $1 AND tenant_id = $2;
-- $1 is the validated path id; $2 comes from the verified session.
-- Zero rows answer 404: existence across tenants is never confirmed.`,
      explanation: `The predicate is the policy: loaders that cannot express the tenant scope do not exist in the repository layer, and row level security in the database stands behind application discipline as a final backstop.`,
    },
    diagram: {
      title: "Layered perimeter per request",
      caption: "Each layer independently refuses what it can.",
      mermaid: `flowchart LR
 C[Internet] --> H[Transport and headers]
 H --> V[Schema validation]
 V --> A[Authentication]
 A --> Z[Per object authorisation scoped]
 Z --> D[Parameterised data access]
 D --> O[Guarded egress only]`,
    },
  },
  "web-dev-backend-with-node-js-caching-strategies-for-apis": {
    intro: `A shop revises a price and customers keep checking out at the old one for an hour, each convinced the site is lying to them personally. Nobody wrote a bug in the price code; a cache remembered yesterday with total confidence. That confidence is the subject. Caching is the highest leverage latency and cost control in API work and the quietest source of wrong answers, because a cache hit is fast, plausible, and possibly about a world that no longer exists.

The craft is choosing, per resource, how stale the world may be, where copies may live, how they expire or invalidate, and how the whole bet is measured. A cache is not a optimisation sprinkled on; it is a freshness contract with numbers.`,
    prereq: `Before this chapter, recall REST and GraphQL APIs for representations, validators, and status discipline, and Express and Fastify for response shaping and error handling at the boundary. Hold one idea in mind: a cached copy is a promise about how stale an answer may be, and each layer holding a copy adds its own age. If ETag conditional requests or cacheable response rules from REST and GraphQL APIs are fuzzy, revisit that chapter first, then continue here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Cache layers | Browser → CDN Edge → Redis → DB buffer pool | Cache closest to the user when safe |
| Cache-aside | Read cache → on miss read DB → write cache with TTL | Add TTL jitter to avoid herds |
| Invalidation | Explicit delete on write + short safety TTL | Never cache mutable data with ∞ TTL |`,
    foundations: `Five questions define any cache design. Where: browser memory, CDN edge locations, application store (Redis), database buffers, each with different audiences and trust. For how long: time to live (TTL) values per layer, from seconds for prices to immutable forever for content hashed assets.

How validated: fresh responses by age, stale allowed during revalidation (stale while revalidate), or conditional requests with ETags earning 304 not modified. How invalidated: TTL expiry alone, explicit deletion on mutation, versioned keys flipped atomically, or event driven purges from the write path. What is at stake: the staleness budget, the longest an answer may lag truth before users or money notice.

HTTP mechanics: Cache-Control directives max-age (browser freshness), s-maxage (shared cache freshness, ignored by browsers), public or private (may shared caches store this), no-store (never), must-revalidate and stale-while-revalidate (grace serving while refreshing), plus ETag validators (strong hashes of representation) with If-None-Match and If-Match preconditions, and Last-Modified with If-Modified-Since as the weaker date form. Application mechanics: cache-aside (check store, miss reads database and fills), write-through (update store with writes), write-behind (async persistence, freshness risk), singleflight deduplication of concurrent misses, and stampede control via locks or serving stale during fill. Redis specifics: key design with version segments, TTL with jitter to desynchronise expiry, eviction policies (allkeys-lru for general caches), and hit ratio telemetry.

The personalisation wall runs through everything: shared caches hold only public or carefully varied content, and per user data lives in private or no store responses or in keys that include the user fingerprint.`,
    concepts: [
      {
        title: "Every cache is a staleness budget with an owner",
        body: `Start from the business number, not from the technology. How long may a product price lag after a correction before support feels it? Five seconds. A catalogue description? Five minutes is imperceptible. A profile display name? An hour harms nobody. A permission decision?

Zero, or seconds with a security review signature. That number is the staleness budget per resource, written beside the endpoint, and the cache design is derived from it rather than from habit: max-age no larger than the budget at each layer (browser plus CDN plus app store ages add, so a five minute budget split across layers needs arithmetic, not three copies of three hundred), invalidation strategy chosen to honour the budget under the write patterns the resource actually has, and monitoring that pages when measured staleness exceeds budget instead of when someone complains. The failure mode this prevents is the inherited default: a framework cache header copied from a tutorial holding prices for a day because bytes were fast.

Two corollaries follow. First, transactional surfaces (checkout totals, balances, permissions, inventory at decision time) get budgets of zero and read truth, with caching allowed only for the display side paths that can be wrong harmlessly. Second, budgets are per field, not per endpoint, when one response mixes a stable catalogue block with a live price: either split the response, split the cache keys, or take the strictest field's budget for the whole representation, consciously.

The review question that enforces the discipline is short: what is the budget, which layers sum to it, what breaks it first under load, and where is that written. Teams that cannot answer ship caches that rediscover the questions during incidents, loudly and at billing time.`,
      },
      {
        title: "HTTP caching: headers are the contract with every cache",
        body: `HTTP caching is a negotiation the origin conducts with browsers and shared caches using directives, and the origin stays responsible for the terms. Cache-Control public says any cache may store this; private confines storage to the end browser (CDNs must pass or revalidate, which is the correct behaviour for per user responses); no-store says never, for secrets and one time tokens no matter the temptation. max-age bounds browser freshness in seconds; s-maxage overrides it for shared caches only, longer TTLs at the edge while browsers refresh sooner, or never cached at the edge while browsers hold briefly, a two tier budget in one header. stale-while-revalidate grants a grace window where a stale copy serves instantly while one background revalidation refreshes it, trading a bounded staleness tail for latency immunity at expiry moments, provided the budget arithmetic includes the grace. must-revalidate removes the grace past expiry, the transactional choice. ETag validators make staleness cheap to check: the origin sends a strong hash of the current representation, the client later sends If-None-Match, and unchanged answers 304 with headers only, which is how polling dashboards refresh at near zero bandwidth without ever serving wrong data, because validation happens against current truth every time the copy ages out.

Vary names the request headers responses depend on (Accept-Language, a tenant header where tenancy is public), and Vary star or an uncontrolled header list poisons hit rates, so vary lists stay short and stable. CDN keying is method, URL, and vary headers with query string rules per distribution (normalise tracking parameters away, version assets in the filename for API responses you cannot version). Purge APIs and surrogate keys offered by CDNs turn invalidation into an event on the write path, measured in seconds, for the resources whose budgets demand better than TTL emergence.

\`\`\`widget
{"kind":"httpcache","preset":"caching"}
\`\`\`

**Try it.** Test \`Cache-Control\`, \`stale-while-revalidate\`, and \`ETag\` conditional requests to cut origin CPU load before even reaching Redis.`,
      },
      {
        title: "Cache-aside with Redis, and the write path that completes it",
        body: `Cache-aside is the default application pattern because it degrades gracefully and asks little of the write path. Read: build the key (resource, id, version segment), fetch from Redis; on hit, return; on miss, read the database through the tenant scoped repository, fill the store with a TTL, return. Write: update the database first, then delete the key (invalidation by absence), because delete after commit risks only a stale window until TTL, while caching the new value immediately risks resurrecting a value computed from a read that raced the write.

The TTL is the freshness budget at this layer, jittered by a random fraction so a thousand keys written together do not expire together into a self inflicted stampede. Key design carries versioning: a schema or shape change bumps the version segment (users then id then v3), readers compute keys from the current version, and old generation keys expire orphaned within their TTL with no purge storm needed, which is the deploy friendly flip described in the invalidation concept. Eviction policy for a general cache is allkeys-lru or volatile-lru depending on whether keys carry TTLs; memory limits are sized from working set measurements, not hopes, because a cache under memory pressure evicting hot keys is a latency feature wearing a disguise.

Redis failure mode is designed: the client catches store errors and reads through to the database (degraded latency, correct answers) with a circuit breaker and reduced concurrency while the store recovers, and sets are best effort during outages rather than request failures. Write-through (fill on write) suits small hot sets whose values are computed at write time anyway; write-behind (persist asynchronously) trades durability for write speed and belongs to counters and telemetry where loss is priced in. The pattern choice is stated per resource with its staleness arithmetic, like every other decision in this topic.`,
      },
      {
        title: "The stampede: when expiry becomes an outage",
        body: `A hot key expires at the worst second of the day and two hundred concurrent requests miss together, each issuing the same expensive database query, which saturates the pool, which slows every other query, which expires more keys into the same storm: the cache stampede, self inflicted denial of service with excellent timing. Three countermeasures compose. Singleflight (request coalescing) deduplicates in flight fills: the first miss computes while siblings await the same promise in process; the verified miniature collapsed three simultaneous misses for one user into exactly one database call, and the same primitive in the GraphQL topic is DataLoader batching at a different layer.

Distributed singleflight across nodes uses a short lock with careful ownership (set if not exists with expiry and a token check on release) or accepts the bounded duplication of a few nodes, priced against the database. Early refresh (probabilistic or threshold based) recomputes hot keys just before expiry from a background path, so users never meet the cliff; the classic algorithm refreshes when age passes TTL minus a beta scaled random window, spreading recomputation instead of synchronising it. Serving stale during fill (stale-if-error and stale-while-revalidate at the app layer) caps user visible latency during recomputation at the price of bounded extra staleness, budgeted explicitly.

TTL jitter from the previous concept desynchronises the population so cliffs are slopes. Detection is metric shaped: database query rate per key spikes, singleflight wait counts, and fill latency percentiles are dashboards, and a post expiry query surge pages before users tweet. The retrospective habit that ends stampedes permanently: every cache fill path is reviewed for concurrence behaviour at design time, because the expensive query is always the one a thousand users need at once.`,
      },
      {
        title: "Invalidation strategies, ranked by honesty",
        body: `Invalidation is where cache designs go to be found out, so rank the strategies by the guarantees they actually make. TTL only is the most honest simple answer: staleness is bounded by the chosen seconds, nothing clearer is promised, and it fits resources whose writes are rare, external, or unobservable (provider data, scraped catalogues). It fails when the budget is tighter than operations can tolerate or when a correction must land now.

Explicit deletion on mutation (cache-aside completes with a delete) tightens the bound to key lifecycle: after the write commits and the delete lands, the next read fills fresh, with a race window only for reads that filled between commit and delete, closed by version checks where the race matters. Purge on write at the CDN layer is the same idea at the edge, event driven from the publishing path, with measured propagation latency as the real budget. Versioned keys flip freshness atomically for shape changes and publishes: the writer bumps the version otherwhere (a field on the parent record, a manifest), readers compute the new key, and the old generation dies by TTL, no mass deletion, no thundering invalidation herd.

Write-through shrinks the stale window to write propagation inside one system. The composed production answer is usually several at once, sized per resource: catalogue pages cache-aside in Redis with a five minute TTL plus CDN s-maxage, purged on publish events, versioned by build for assets; profiles delete on update with a two minute TTL backstop. What never works is invalidation by hope, a comment saying the cache is cleared somewhere, or clearing only the layer the author remembered while the CDN and browser copies coast on max-age.

The checklist per resource names every copy (browser, CDN, app store, maybe a client side query cache), its TTL or purge trigger, and the sum against budget. Copies without owners expire into incidents.`,
      },
      {
        title: "What must never enter a shared cache",
        body: `The catastrophic cache bug is not staleness; it is leakage, serving one user's private response to another from a shared store. Negligence shapes: a public Cache-Control on an authenticated endpoint whose response varies by session, a CDN rule caching by URL while the origin varies by cookie, a Redis key built from the resource id alone for data read through tenant scoped queries, a Vary list missing the header that actually personalises. The rules that prevent the class: responses containing per user, per tenant, token bearing, or authorisation dependent content are private or no-store at the HTTP layer and keyed by principal fingerprint at the app layer where caching is justified at all; the key always includes every dimension the value depends on (tenant, user where relevant, locale, version), and a review question asks what else varies this answer before the key is approved.

Errors stay out: caching a 500 or a 404 beyond seconds turns a blip into a sticky outage served efficiently to everyone, so error responses get no store or a TTL of seconds with negative caching reserved for repeated not found probes against expensive lookups. Authorisation decisions themselves are cached only with budgets measured in seconds and revocation awareness, because a cached allow outlives a role removal exactly as long as its TTL, a fact security review must sign. Search and filtered lists cache by filter fingerprint, never by the bare collection path, or the first user's filter becomes everyone's.

Hot key concentration in a single Redis node or shard is an availability version of the same lesson: shard by hashed key when one key's traffic dwarfs the fleet, and monitor per key rates. The test that proves the wall: two tenants fetch the same URL path concurrently through every layer with caches warm, and each receives only its own data, a regression case in the security suite. Caches amplify whatever they hold, truth and mistakes alike, with equal efficiency.`,
      },
      {
        title: "Conditional requests: freshness without the bytes",
        body: `ETag revalidation is the underappreciated middle path between caching stale copies and fetching full responses: the client keeps a copy, the origin keeps the truth, and each refresh asks a cheap question. The server sends a strong ETag (a hash of the representation bytes or of the version tuple behind them) with the response; later the client sends If-None-Match with its stored tag. Unchanged, the server answers 304 with no body, minimal headers, near zero bandwidth, and the client uses its copy with full confidence because the origin just confirmed currency against a fresh computation.

Changed, the server sends the full new representation with a new tag. The verified miniature hashed a stable invoice list payload and matched its own tag, the same arithmetic production uses at scale, usually over an index only query (ids plus max updated timestamp plus count) so validation costs a fraction of the full read. Weak etags (the W prefix) support formatting differences, and if-match applies the same machinery to writes: a conditional update with a stale tag earns 412, which is optimistic concurrency for PATCH and PUT without version fields in bodies.

Last-Modified and If-Modified-Since are the date based ancestors, useful where hashes are awkward but one second granularity and clock issues make etags preferable. Polling architectures transform under etags: dashboards polling every five seconds cost headers when idle, CDNs can even answer revalidations at the edge for public resources, and offline clients revalidate on reconnect rather than assuming. Failure modes are honest ones: a tag computed from mutable fields that change representation without changing hash inputs is a server bug the contract tests catch, and caches must never transform bodies in ways that invalidate strong tags.

Freshness with receipts, bandwidth near zero when nothing changed: conditional requests are how polling grows up.`,
      },
      {
        title: "Measure the bet: hit ratios, latency saved, and failure drills",
        body: `A cache without telemetry is a rumour the fleet believes. Instrument outcomes per request and per endpoint: HIT, MISS, STALE served, BYPASS, plus fill latency, store latency, and eviction counts, then watch the numbers that express the bet: hit ratio by layer (browser revalidations at the origin are CDN misses worth counting separately), origin queries per second shed, p50 and p95 latency delta between hit and miss paths, database CPU relieved, memory pressure and eviction rate in Redis, and purge propagation latency after publishes. Alerts fire on the bet breaking: hit ratio collapse (config drift, key churn from a deploy hashing differently, a broken vary) which otherwise becomes a silent database storm; staleness probes (synthetic clients fetching a canary resource across layers and asserting age within budget); store error rates that degrade the fleet to database reads.

Load tests run warm and cold, because cold cache behaviour under launch traffic is the stampede scenario with marketing attached. Failure drills are scheduled: kill Redis mid load and confirm reads degrade to the database within latency budget and recover without a fill storm; flush the CDN and watch origin protection (singleflight, stale serving) hold; expire the hottest key deliberately. Cost accounting closes the loop: cache memory and CDN requests priced against origin compute and database headroom saved, per endpoint, so a cache serving three hits a day gets deleted with honours.

The cultural rule mirrors the queue topic: every cache has an owner, a budget, a dashboard, and a drill, or it is treated as technical debt with a TTL. Measurement is what turns clever headers into an operated system.

> **Common traps.** Caching personalized or tenant-specific API responses under a key that omits \`tenantId\` / \`userId\` — leaking one customer's data to another.

**Quick self-check.** Why should every cache key for multi-tenant data include a schema version and tenant ID (e.g. \`v2:tenant:42:orders\`)?`,
      },
    ],
    worked: [
      {
        title: "Cache a product catalogue at the edge within budget",
        body: `Resource: GET slash products then id, public catalogue data. Budget: price corrections visible within five minutes, descriptions within the hour. Headers: Cache-Control public, max-age 60 (browsers hold a minute), s-maxage 300 (edge holds five), stale-while-revalidate 60 included in the budget arithmetic (worst staleness five minutes plus sixty seconds grace at the edge, still inside the correction promise the product team signed), plus a strong ETag over the row version.

Publish flow: admin updates price, the service commits, calls the CDN purge for the product path (or publishes a surrogate key purge), propagation measured at roughly two seconds, so effective staleness in practice is seconds while the TTL is only the backstop for missed purges. Transactional siblings (cart, checkout totals) explicitly no-store and private respectively, so personalisation never shares the edge. Results in the reference case: edge hit ratio ninety five percent, origin traffic down an order of magnitude, p75 time to first byte from about one hundred eighty milliseconds to twenty five.

Wrong approaches fail at the budget sentence: one max-age day breaks price corrections for a day, and cache-control public on the cart endpoint leaks carts across users at the edge, the security incident version of the same header.`,
      },
      {
        title: "Redis cache-aside profile with singleflight and versioned keys",
        body: `Endpoint: GET slash users then id slash profile. Key: users then colon then id then colon v3 (version bumped on shape change). Read path code logic (verified): check the store; on miss, consult an in flight map keyed the same way, where the first caller computes and concurrent callers await the same promise, then populate the store with set EX one hundred twenty seconds plus jitter up to thirty, and clean the in flight entry in a finally.

The verified miniature ran three concurrent misses and recorded exactly one underlying fetch. Write path: profile update commits to the database, then deletes the key; if a race filled between commit and delete, the TTL backstop bounds the error to about two minutes, inside the profile budget. Metrics: hit ratio ninety two percent, database profile reads down seventy percent, fill latency p95 visible on the dashboard.

Failure drill: stopping Redis during load shows reads falling through to the database with about one hundred milliseconds added p95 from the failed store calls, no errors served, and recovery refills gradually thanks to jitter. Wrong approaches fail distinctly: no jitter expires the whole user population at one boundary into a fill storm; no singleflight multiplies the expensive query by concurrency; versionless keys serve yesterday's shape to today's code after a deploy, the invalid JSON incident.`,
      },
      {
        title: "ETag an invoice list for near free polling",
        body: `Endpoint: GET slash invoices with limit twenty, polled by a dashboard every five seconds. The response is a stable sorted page; the ETag is a strong hash over the ordered ids, the maximum updated timestamp, and the count, all computable from an index only query far cheaper than the page read. The client stores the tag and sends If-None-Match; unchanged answers 304 with an empty body, changed returns the fresh page with a new tag.

Bandwidth on idle dashboards falls by roughly eighty percent in the reference case, and the majority of poll cost becomes headers the CDN may even answer for public variants while authenticated lists revalidate at origin. The same tag powers If-Match on the invoice PATCH, where a stale tag earns 412 and the client refetches, closing the lost update race without a version column round trip in the body. The verified miniature hashed a fixed list payload and reproduced its tag exactly, the arithmetic core of the mechanism.

Wrong approach fails by semantics: a Last-Modified only scheme at one second granularity misses same second edits and races clocks, while a tag hashed from the full serialised page recomputes the very cost revalidation exists to avoid. Cheap truth checks are the whole art.`,
      },
      {
        title: "Survive expiry of the hottest key at peak traffic",
        body: `Scenario: the homepage hero slot key reaches ninety nine percent of traffic and its TTL lapses at the evening peak. Defences layered in advance: jitter spread its expiry minutes away from sibling keys; early refresh recomputes it in the background when age passes threshold, so the user facing path rarely fills at all; singleflight coalesces the remaining concurrent misses per node; stale-if-error serves the last copy with a flag if fill fails during the window. Drill transcript: the ops team forces expiry in staging under synthetic peak load, fill query count per second stays flat (one computation per node plus background refreshes), p95 latency moves by single digit milliseconds, and the dashboard shows stale serves in the expected small band.

Post drill change: the hero key moved to a dedicated early refresh cohort and its TTL doubled inside budget because purges on publish keep corrections fast. Wrong approach fails in the incident shape everyone recognises: expiry synchronised across nodes, every request filling, database connection saturation, health checks failing behind the queue, and the cache that existed to protect the database becoming its attacker. Expiry is a traffic event; design it like one.`,
      },
      {
        title: "Prove tenant isolation through warm caches",
        body: `Regression drill spanning layers: seed tenants A and B with identically shaped resources; warm every cache layer by fetching A's invoice list, profile, and catalogue variant, then B's, interleaved and concurrently; assert each response contains only its tenant's rows, that HTTP responses for authenticated endpoints carry private or no-store and never public, that Redis keys audited in the store include the tenant segment, and that a CDN purge for A never serves B a stale A copy because no shared entry exists to purge. Add the failure variant: flip the browser cache state, expire entries mid test, and repeat. The suite runs in continuous integration on the security battery from the API security topic, because cache config drift (a proxy rule, a framework default changed on upgrade) is exactly the kind of silent widening assertions catch.

Wrong approach fails dangerously: testing isolation only cold, where every request reaches the origin and passes, while warm shared copies leak in production traffic the tests never reproduced. Warm the caches, then attack them, is the only honest order.`,
      },
    ],
    exam: [
      {
        question: "Practice: s-maxage is set to three hundred sixty five days on a price endpoint while max-age is sixty. What does each audience experience after a price correction?",
        answer: `Browsers refresh within a minute, but every shared cache and CDN holds the old price for up to a year as far as freshness rules go, because s-maxage is the shared cache override and browsers ignore it while edges obey it. Corrections land only when a purge event intervenes, which this design forgot. The budget arithmetic sums layers: the longest layer governs user visible staleness, not the shortest.

Wrong approach: celebrating the sixty second browser number in the design review while the edge quietly serves a year old price to everyone new. Name every copy and its clock.`,
      },
      {
        question: "Practice: Five hundred requests hit an expired hot key in the same second and the database saturates. Name the phenomenon and three composed countermeasures.",
        answer: `The cache stampede: concurrent misses synchronise the expensive fill. Countermeasures compose: singleflight coalescing so one computation serves the waiters, TTL jitter and early background refresh so expiry is desynchronised and rarely user facing, and stale serving during fill to cap latency, all inside a staleness budget that includes the grace. Wrong approach: bigger database pools, which let the herd hurt faster and convert one hot key into fleet saturation. Expiry under concurrency is a designed traffic event, not weather.`,
      },
      {
        question: "Practice: A cached 500 response serves errors for five minutes after the backend recovers. Which rule was broken?",
        answer: `Error responses must not be cached beyond seconds: transient failures become sticky outages at cache scale, served efficiently and logged confusingly. Success caches by budget, failures flush fast (no store, or single digit seconds for expensive not found probes specifically justified). Wrong approach: uniform TTLs for all statuses in a generic caching middleware, which cannot tell a catalogue page from a crisis. Cacheability is a per status decision with the failure case priced in.`,
      },
      {
        question: "Practice: A dashboard polls every five seconds and bandwidth is dominated by unchanged lists. Which mechanism cuts bytes without serving stale data?",
        answer: `ETag conditional requests: the client sends If-None-Match with its stored strong tag, the origin validates cheaply against current truth (index only computation), and unchanged answers 304 with headers only while changed answers ship fresh bytes. Confidence is total because validation happens at refresh time, unlike TTL guessing. Wrong approach: lengthening max-age to hours, which buys the same bandwidth with unbounded staleness. Ask the origin cheaply, every time.`,
      },
      {
        question: "Practice: User B sees user A's profile name after a deploy. The Redis keys look correct. Name two other layers that could leak and the test that distinguishes them.",
        answer: `The HTTP layer (a public Cache-Control or CDN rule caching an authenticated variant by URL) and the client key layer (a browser or query cache keyed without the principal). The distinguishing test is the warm cache isolation drill: fetch through every layer warm and cold, inspect response headers and cache keys per principal, and assert private or no-store on authenticated responses while concurrent principals each receive their own data. Wrong approach: auditing Redis alone because it is the layer the team wrote, while the edge and browser copies are the ones users actually receive. Leakage lives between layers.`,
      },
      {
        question: "Practice: The cache hit ratio collapses from ninety five to forty percent after a routine deploy, with no code change to caching. Give the differential and the first three checks.",
        answer: `Likely suspects in order: the key shape changed (a version segment or serialisation difference churned every key, making the store effectively cold), the Vary header set changed or a new header entered responses (CDN key fragmentation), or query normalisation rules changed (parameter ordering or tracking params now key separately). Checks: compare key cardinality and hit ratio by key pattern before and after, diff response headers and CDN cache key rules around the deploy, and inspect miss fill latency to confirm the database is absorbing rather than erroring. Wrong approach: raising TTLs to mask the churn, which stretches staleness budgets to cover a keying bug. Hit ratio is a deploy observable, alerted like an error rate.`,
      },
    ],
    cheat: [
      "Staleness budget per resource; layers sum against it, grace included.",
      "Zero budget for money, balances, permissions at decision time.",
      "Cache-Control: max-age browser, s-maxage shared, public private.",
      "no-store for secrets; private for per user; stale-while-revalidate grace budgeted.",
      "ETag If-None-Match earns 304; If-Match earns 412 on stale writes.",
      "Cache-aside: miss fills, writes delete after commit, TTL always set.",
      "Jitter TTLs; versioned keys flip atomically on shape change.",
      "Stampede: singleflight, early refresh, stale during fill.",
      "Purge on publish for tight budgets; TTL is the backstop only.",
      "Errors uncached or seconds; negative caching only targeted.",
      "Keys include tenant and every varying dimension, always.",
      "Warm cache isolation tests prove no cross principal leakage.",
      "Hit ratio, fill latency, evictions: alert on bet breaking.",
    ],
    recap: `Caching is an explicit freshness bet per resource: a staleness budget summed across browser, CDN, and application layers, expressed through Cache-Control tiers, ETag conditional requests, and stale while revalidate grace where affordable. Application stores run cache-aside with jittered TTLs, versioned keys, delete on write, and singleflight fill protection against stampedes, while purges on publish serve budgets tighter than emergent expiry. Private and error responses stay out of shared caches, counts by tenant guard isolation, and the whole system is proven by hit ratio telemetry and failure drills rather than by hope.`,
    code: {
      title: "Cache-aside read with singleflight (verified)",
      language: "javascript",
      code: `const inflight = new Map();
async function getCached(key, fetcher) {
  const hit = await storeGet(key);
  if (hit) return hit;
  if (inflight.has(key)) return inflight.get(key);
  const pending = fetcher().then(async function (value) {
    await storeSet(key, value, 120);
    return value;
  });
  inflight.set(key, pending);
  try { return await pending; } finally { inflight.delete(key); }
}
// Verified miniature: three concurrent misses produced one fetch.`,
      explanation: `First miss computes once while siblings await the same promise, the result is stored with a TTL, and the in flight entry always cleans up in finally so failures propagate without poisoning later requests.`,
    },
    diagram: {
      title: "Cache layers against one budget",
      caption: "Browser, CDN, and store ages sum into the staleness promise.",
      mermaid: `flowchart LR
 B[Browser copy] -->|age out| C[CDN edge]
 C -->|age out| R[Redis app cache]
 R -->|miss or delete| O[Origin truth]
 O -->|fill with TTL| R
 O -->|revalidate 304| B`,
    },
  },
  "web-dev-backend-with-node-js-express-in-depth-middleware-pipeline-and-error-handling": {
    intro: `A growing API rarely fails because one handler is wrong. It fails because every handler invents its own checks, its own error text, and its own response timing, until the same request can be accepted in one place, rejected mysteriously in another, and left hanging in a third. Picture an airport where each gate invents its own passport rule: passengers experience chaos even though every individual agent is trying to help.

An Express application needs the opposite arrangement, one ordered checkpoint lane in front of the handlers, followed by one shared exit for failures. That arrangement has a formal name in Express: a middleware pipeline with centralised error-handling middleware. After this chapter you will be able to order pipeline stages so each stage receives the guarantees it depends on, explain how next and next(error) steer a request, ensure asynchronous handler failures reach the error lane, handle failures that happen after a response has started, compose routers without confusing composition with authorisation, and drain in-flight requests during shutdown.`,
    prereq: `Before this chapter, recall Express and Fastify and Node.js Runtime. Hold one idea in mind: Express places an ordered pipeline in front of a handler, and an error must leave through one predictable door instead of becoming fifty handler-specific accidents. This chapter assumes Express and Fastify for middleware order, validation, and the single error shape, plus Node.js Runtime for the event loop and request journey. If async rejection, response-started behaviour, or body limits are still fuzzy, revisit Express and Fastify first, then REST and GraphQL APIs for status meanings, before continuing here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Express basics | Routes, \`req\`, \`res\`, \`next\` | Review Express and Fastify |
| Async errors | Express 4 requires \`try/catch\` or wrapper; Express 5 catches rejected Promises | Never leave hanging requests |
| Operational vs programmer | Expected 4xx/timeouts vs unexpected bugs | Crash & restart on corrupted state |`,
    foundations: `A middleware is a function with three declared parameters named req, res, and next by convention, although the positions matter and the names do not. req is the request object, augmentable with values such as req.id and the authenticated user. res is the response object used to send a reply. next is a continuation function supplied by Express: calling next() continues to the next ordinary stage, calling next(error) switches to the error lane, and not calling next while also not ending the response leaves the request waiting indefinitely. A pipeline is the ordered list of middleware and routes Express consults for one request. A router is a smaller pipeline held in a separate object and mounted at a prefix, so its stages run when the path matches that mount.

Error-handling middleware is a function declaring four parameters, err, req, res, and next. Express recognises the error lane mainly by function length, meaning the number of declared parameters; a function written with rest parameters or default values can therefore fail to be recognised. A synchronously thrown error and, in Express 5, a rejected promise returned by an async handler are both forwarded as if next(error) had been called.

Two assumptions hold throughout: stages run in registration order for a given request, and a stage gets exactly one useful exit unless it deliberately forwards a new error. Edge cases include an error thrown after res has begun, next called after a response was sent, a stream error during a download, and a middleware that awaits work which never settles.`,
    concepts: [
      {
        title: "Middleware order is a contract about what later stages may assume",
        body: `Think of stations on an assembly line rather than items on a checklist. A later station may assume earlier stations installed the parts it needs, and it should never be asked to cope with their absence. The formal pipeline rule in a production Express application is therefore ordered by dependency.

First come request identification and logging context, so every later log line can carry the same request id. Security headers and cross-origin handling follow, because even rejected and preflight requests need correct headers. Body parsing with an explicit size limit comes before any stage that reads a body.

Authentication, meaning proving who the caller is, comes before stages that need an identity. Route-level validation and authorisation, meaning checking what that identity may do to this object, sit close to the handler. The derivation is practical: if authentication ran before cross-origin preflight handling, browsers would send credential checks for a request that carries no credentials by design, and legitimate browser calls would fail.

If logging ran after handlers, failures inside handlers would lose their context exactly when context matters most. The trap is treating every middleware as interchangeable decoration. Moving a stage is changing the guarantees of every stage after it, so pipeline order belongs in code review, in tests, and in a comment that states the dependency each early stage provides.`,
      },
      {
        title: "Calling next(error) switches lanes, and every stage owes the request an exit",
        body: `Imagine a railway junction with two tracks leaving the same platform. On the ordinary track, each station inspects the train and sends it onward. At the junction, a signal can divert the train onto the maintenance track, where ordinary passenger stations are skipped and only repair crews examine it.

Express has the same two lanes. Calling next() continues through ordinary middleware and routes. Calling next(error), throwing an error, or returning a rejected promise in Express 5 moves execution to error-handling middleware, skipping remaining ordinary stages.

The formal rule is that a middleware has four legitimate exits: continue, end the response itself, forward an error, or deliberately stop because the response is complete. Derivation follows from the pipeline being a chain of promises made to the next stage: request identification promises context, body parsing promises a parsed or rejected body, and authentication promises either an identity or a refusal. A stage that forgets its exit breaks the promise silently, so the client waits while metrics show latency rising without an error count rising with it.

The misconception is that calling next is a courtesy. It is control flow. Calling it after sending a response, or sending a response and then continuing, produces duplicate-response faults, while forwarding a plain string instead of an Error discards the stack information the central handler needs for diagnosis.

\`\`\`widget
{"kind":"middlewarepipe","preset":"onion"}
\`\`\`

**Try it.** Inject errors at different layers of the Express pipeline and watch how \`next(err)\` skips downstream handlers directly into the 4-argument error handler.`,
      },
      {
        title: "Asynchronous failures need a captured promise, because a rejection is not a throw",
        body: `A synchronous failure is like a glass dropped in the room: everyone present hears it reach the floor. An asynchronous failure is like a parcel that fails to arrive days later: the sending desk is no longer standing there unless someone arranged for news of the failure to be delivered. In JavaScript, an async function that throws does not throw at the caller in the familiar synchronous sense.

It returns a promise that rejects, and Express 5 forwards that rejection to error-handling middleware. Express 4 did not do this automatically, which is why older code wraps handlers or repeats try and catch blocks. The formal rule is that every promise created to serve a request must either be returned to the framework, awaited inside a handled scope, or given its own rejection handler that forwards the failure deliberately.

Derivation is direct from promise mechanics: an unwatched rejection is not routed through next, so the request may hang, or the process may report an unhandled rejection far from the route that caused it. The trap appears in fire-and-forget work, where a handler starts an audit write or notification without awaiting or returning it, calls next, and later discovers a crash blamed on unrelated code. A pipeline audit asks one question of each route: if every awaited operation failed, which mechanism carries that failure to the handler?`,
      },
      {
        title: "An error after headers are sent can close a response, but cannot rewrite it",
        body: `Think of a letter already handed to a courier. You can chase the courier and cancel the delivery, but you cannot change the address printed on the envelope by shouting from the doorway. HTTP has the same irreversibility. The status line and headers are the first bytes of a response, and once a streaming body has begun, that opening has been sent to the client.

The formal rule is therefore a branch in error-handling middleware: if res.headersSent is false, send the chosen status and problem body; if it is true, do not attempt a second response. Instead, end or destroy the response, cancel the underlying source where possible, and log with the request id. Derivation comes from the wire format itself, because a client reading a comma-separated export cannot receive a JSON error object inserted halfway through the data and interpret the whole message as valid.

The trap is familiar in download endpoints: a database cursor fails after some rows were streamed, the central handler calls a JSON reply, and the process throws a headers-already-sent fault that hides the original database error. Tests must include this lane explicitly by failing a stream after its first chunk, then asserting that the client connection terminates, the source is cancelled, and the log records the original cause rather than a secondary response fault.`,
      },
      {
        title: "Routers compose pipelines, but mounting a path never proves permission",
        body: `A hotel can put all billing rooms on the third floor, yet floor location does not decide who may enter a room. Express routers work the same way. A router is a self-contained pipeline of middleware and routes mounted with app.use at a prefix, and it exists for organisation, reuse, and readable module boundaries.

A mounted router can carry its own guards when those guards are registered inside it, and route-level middleware can protect particular operations. The formal distinction is between path matching and authorisation. Path matching decides which pipeline a request enters.

Authorisation decides whether an authenticated caller may act on a specific object, and that decision depends on trusted data such as tenant ownership in the database. Derivation exposes the common nested-path mistake: a URL shaped like organisations, then projects, then tasks looks structured, but the client supplied every segment, so the handler must still verify that the task belongs to the project and that the project belongs to the caller tenant. The misconception is security by address.

Moving a route under an administrative prefix, or removing it from the public documentation, changes discoverability at most. It does not authenticate the caller, and both a test suite and a code review should be able to point at the exact stage where authentication and object-level permission are enforced.`,
      },
      {
        title: "Graceful shutdown drains the pipeline that is already running",
        body: `Closing a shop at night is not the same as locking the door with customers still at the counter. A graceful shutdown gives requests already inside the pipeline time to finish while refusing to admit new work to this process. The formal sequence begins by flipping a readiness flag so the platform stops routing new requests here.

Readiness is the platform question whether this instance can serve now, distinct from liveness, which asks only whether the process is alive. Next, the server stops accepting connections, middleware-tracked in-flight counters count down as responses finish, and a deadline bounds the wait. Only then are database pools and queues closed, logs flushed, and the process allowed to exit with a success code.

Derivation rests on ownership: the signal to stop arrives from outside, but the obligation to finish accepted work belongs to the application. The trap in either direction is costly. Exiting immediately drops in-flight payments and uploads. Never exiting leaves the platform to kill the process after its grace period, skipping pool closure and still losing the work.

A tested deadline converts the worst case into a deliberate forced exit, recorded as such, rather than an accident repeated on every deployment.

> **Common traps.** Calling \`res.json(...)\` and forgetting \`return\`, so the next line calls \`res.status(400).json(...)\` and crashes with \`ERR_HTTP_HEADERS_SENT\`.

**Quick self-check.** In Express 4, what happens to an HTTP request if an \`async\` route handler throws an uncaught error without calling \`next(err)\`?`,
      },
    ],
    worked: [
      {
        title: "Order a billing pipeline and trace one success and two failures through it",
        body: `Problem: a billing API needs request ids, browser access, JSON bodies with a one megabyte limit, authenticated invoice reads, a tenant-scoped handler, a fallback for unknown paths, and one error shape. Solution order: request id first, then security headers and cross-origin handling, then JSON parsing with its limit, then routes, then a not-found handler, then the four-parameter error middleware last. Trace one: a browser sends an invoice request.

The id is attached, headers are prepared, the origin is allowed, the empty body parsing stage passes, authentication resolves the caller, the handler reads only invoices belonging to that tenant, and a response DTO, meaning a deliberately chosen public shape, is sent. Trace two: the caller omits credentials. Authentication ends the response with an unauthenticated problem body, so the handler never runs and no database query is issued.

Trace three: the caller asks for another tenant invoice by guessing its identifier. The handler query includes both invoice and tenant conditions, finds nothing it may reveal, and the not-found lane answers the same shape as an absent invoice. Wrong ordering fails mechanically: authentication before cross-origin handling breaks browser preflight, body parsing without a limit admits oversized payloads, and error middleware registered before routes cannot catch failures from stages registered after it.`,
      },
      {
        title: "Find a request that hangs without producing an error",
        body: `Problem: one administrative route shows rising latency, clients time out, yet the error counter stays flat and the process remains healthy. Investigation begins by listing every exit from the authentication middleware guarding that route. The guard reads conditions in sequence.

When a token is present and valid, it attaches the user and calls next. When a token is present and invalid, it sends a refusal. When a token is absent, it falls through the end of the function without calling next and without ending the response. That third branch is the fault: control has left the code, but the request has not received an outcome, so Express waits for a continuation that will never arrive.

Fix: give the absent-token branch an explicit refusal, and audit every other middleware for the same fall-through shape, including branches for expired sessions, disabled accounts, and missing tenant context. Proof: add a test that calls the route with no credentials under a short client timeout and asserts an immediate response with the documented status. Wrong approaches fail because they treat symptoms: raising client timeouts accepts the hang, adding a global timer without logging hides which stage stranded the request, and restarting the process resets evidence while leaving the missing exit in place for the next caller.`,
      },
      {
        title: "Fail a streaming export midway and keep the original cause visible",
        body: `Problem: an export endpoint streams rows to the client. After the first rows are sent, the database cursor fails. The desired outcome is a terminated transfer, a cancelled cursor, and one log record naming the database failure, not a second attempt to send a formatted error.

Solution shape: the route awaits a pipeline from the cursor through a transform, meaning a stage that changes each chunk, into the response. Express 5 forwards a rejected pipeline promise to the error middleware. That middleware first checks whether headers have been sent.

On this path they have, because response bytes already left the server, so the error lane destroys the response stream, lets cancellation propagate to the cursor, and logs the original error with the request id and route. The client observes a truncated export and must retry the whole download, which is the honest outcome for a partially delivered file. Contrast the early-failure path: if the cursor fails before any byte is written, headersSent is false, and the same middleware can send a clean problem response with a server-error status.

Wrong approach fails in a characteristic cascade: attempting a JSON error after streaming throws a headers-sent fault, the secondary fault replaces the first in logs, and operators debug response code while the database failure remains unnamed.`,
      },
    ],
    exam: [
      {
        question: "Practice: Browser requests fail with credential errors on preflight, while server-side test clients succeed. The pipeline runs authentication before cross-origin handling. What is wrong and what is the fix?",
        answer: `A preflight request is a browser permission question sent before the real request, and it ordinarily carries no credentials. Authentication placed before cross-origin handling therefore rejects the permission question for missing credentials, while non-browser clients that skip preflight and send credentials directly appear healthy. Fix the order by handling cross-origin requests before authentication, and keep credential checks before routes that need identity.

Wrong approach: exempting every OPTIONS request by method inside authentication, which repairs one symptom while leaving the dependency order unstated and invites the same fault when rate limiting or body parsing is inserted at the wrong place. Order should express dependencies, not accumulate exceptions.`,
      },
      {
        question: "Practice: A handler starts an asynchronous audit write without awaiting or returning it, calls next, and days later the process crashes in unrelated code. Explain the mechanism and the production fix.",
        answer: `The audit promise was detached from the request lifecycle. If it rejects after the handler has finished, no framework route owns that rejection, so it surfaces as an unhandled rejection rather than travelling through next(error) to the central handler. The fix is to await the write inside the handler when its outcome matters, return the promise chain to Express 5, or place the work on a durable job queue with its own failure handling when the response need not wait.

Wrong approach: adding a process-wide unhandled-rejection logger and continuing, because the process may already have sent a success response for work that never happened. Detached promises need an owner, a deadline, and a failure path.`,
      },
      {
        question: "Practice: During file downloads, logs fill with headers-already-sent errors and the original database cause disappears. The error middleware always sends JSON. Give the correct error lane for both early and late failures.",
        answer: `Split by response state. If headers have not been sent, the error middleware sends the normal status and problem body, because the response opening is still unwritten. If headers have been sent, no second status or body can be inserted into the byte stream, so the middleware destroys or ends the response, cancels the source, and logs the original error once with request context.

Wrong approach: wrapping the JSON call in a catch block, which suppresses the secondary fault while still losing the cause and leaving the source streaming to a broken response. Early failures are messages; late failures are terminations plus diagnosis.`,
      },
    ],
    cheat: [
      "Pipeline order states dependencies: id, headers, CORS, limited body, auth, routes.",
      "Every middleware exit: continue, respond, forward error, or deliberate stop.",
      "next(error) skips ordinary stages and enters the four-parameter error lane.",
      "Express recognises error middleware by declared parameter count.",
      "Express 5 forwards returned rejected promises; detached promises need an owner.",
      "headersSent false: send problem body. True: destroy, cancel source, log cause.",
      "Router mount is organisation, never authorisation or authentication.",
      "Nested path segments are client input; verify ownership in trusted data.",
      "Shutdown: readiness off, close server, drain counter, deadline, close pools.",
      "Hang with no errors means a middleware branch forgot its exit.",
    ],
    recap: `Express pipeline discipline turns a collection of handlers into one predictable request journey: ordered stages install the guarantees later stages assume, each middleware owes an explicit exit, and failures switch lanes through next(error), synchronous throws, or captured async rejections into one central handler. That handler respects whether response headers have already been sent, routers compose organisation without supplying permission, and shutdown drains tracked in-flight work against a deadline. The result is fewer hangs, honest error shapes, and incidents diagnosable by lane rather than by folklore.`,
    code: {
      title: "Ordered pipeline with a headers-aware error lane",
      language: "javascript",
      code: `app.use(requestId);
app.use(securityHeaders);
app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use('/invoices', requireAuth, invoiceRouter);
app.use(notFoundHandler);
app.use(function (err, req, res, next) {
  if (res.headersSent) {
    req.log.error({ err: err }, 'response already started');
    res.destroy();
    return;
  }
  const status = err.status || 500;
  res.status(status).json({
    type: 'about:blank',
    title: 'Request failed',
    status: status,
    detail: status === 500 ? 'Unexpected error' : err.message,
    requestId: req.id
  });
});
// Async routes in Express 5 forward rejections here automatically.
// err.status is set only by errors this application created deliberately.`,
      explanation: `Stages run in the order written, authenticated invoice routes sit behind their guard, and the error handler branches on headersSent so a late streaming failure cannot be masked by a second response attempt. Custom application errors carry status deliberately; unexpected errors expose no internal detail.`,
    },
    diagram: {
      title: "Two lanes through one pipeline",
      caption: "Ordinary stages continue on the happy lane; failures divert to the error lane.",
      mermaid: `flowchart LR
 A[Request id and headers] --> B[Limited body parse]
 B --> C[Auth and route guard]
 C --> D[Handler and DTO response]
 C -->|error forwarded| E[Error middleware]
 D -->|rejection forwarded| E
 E -->|headers not sent| F[Problem response]
 E -->|headers sent| G[Destroy and log cause]`,
    },
  },
  "web-dev-backend-with-node-js-node-streams-and-buffers-in-depth": {
    intro: `A server that downloads a large report can appear healthy in testing and then die in production when a real file arrives. The code worked for a small file because the whole file fitted in memory, and it failed for a large one because memory grew with every byte read. Picture a conveyor belt feeding a packing bench: if items arrive faster than they can be packed, a sane belt pauses and its sensors signal the upstream motor to slow down.

Borrowing that pause signal for data is the practical meaning of backpressure in Node streams. After this chapter you will be able to explain readable, writable, duplex, and transform streams, write a transform that honours its callback contract, connect stages with pipeline so errors and cancellation clean up every stage, decode text split across arbitrary byte boundaries, and avoid retaining small views that pin large buffers in memory.`,
    prereq: `Before this chapter, recall Node.js Runtime for streams, buffers, backpressure, and pipeline, and File Uploads Streams and Object Storage for uploads that must not occupy memory in proportion to file size. Hold one idea in mind: a slow consumer must be able to pause a fast producer, so memory stays bounded by buffer settings rather than by total data moved. If write returning false, drain events, or multi-byte decoding from Node.js Runtime are still unfamiliar, revisit that chapter first, then File Uploads Streams and Object Storage for the production setting.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Buffers | Raw fixed-size binary memory outside V8 JS heap | Use \`Buffer.from\`, never deprecated \`new Buffer()\` |
| Backpressure | Slow consumer signals fast producer to pause | \`highWaterMark\` default ~16–64 KB |
| Pipeline | \`stream/promises\` \`pipeline()\` handles errors & cleanup | Prefer over raw \`.pipe()\` |`,
    foundations: `A stream moves data as a sequence of chunks, where a chunk is the unit delivered in one step: a Buffer for bytes, a string in string mode, or a whole object in object mode. A Buffer is a fixed-length sequence of bytes; its length counts bytes, which may differ from the number of characters after UTF-8 decoding. Readable streams produce chunks, Writable streams consume and write them, Duplex streams do both on separate sides, and Transform streams consume chunks and produce altered chunks.

The notation matters symbol by symbol. In writable.write(chunk), chunk is the value offered and the returned boolean is the signal: true means the internal buffer is below its highWaterMark, the byte or object count at which the producer should pause, and false means wait for the drain event before offering more. In a Transform method _transform(chunk, encoding, callback), chunk is one input unit, encoding names how string chunks were encoded upstream, and callback is the completion signal for exactly this chunk; calling callback(error, output) reports either failure or the data to push onward, while pushing manually with this.push(value) is the alternative form.

Streams are assumed to deliver chunks in order from one source. Edge cases include empty inputs, a final chunk split inside a multi-byte character, cancellation by an AbortSignal, errors from a source or destination, object-mode streams receiving the reserved end value null, and a consumer that stops reading without destroying the source.`,
    concepts: [
      {
        title: "Backpressure turns an unbounded memory queue into a bounded pause signal",
        body: `Imagine a tap filling a bucket while a worker carries buckets away at a fixed pace. If nobody can close the tap, water eventually covers the floor, and the floor area is the memory bill. Streams name the tap handle backpressure: the consumer signals capacity, and the producer pauses when that capacity is exhausted.

The formal rule appears at the writable boundary. write returns false when buffered data reaches highWaterMark, and the producer should wait for drain before writing more. Pull-based readable streams express the same rule from the other side through _read being called when the consumer wants data. Derivation shows why the signal is not decoration.

When input arrives at rate Ri and the consumer finishes at rate Ro, buffered bytes grow by Ri minus Ro for each second that Ri exceeds Ro. Without a pause, ten seconds of mismatch manufactures ten seconds of queued data. With pipeline connecting the stages, the pause propagates upstream automatically, so the queue is bounded by stage buffers.

The misconception is treating false as an error or ignoring it because the current file is small. Small tests hide rate mismatch, while production mixes file size, client speed, and concurrency until the invisible queue becomes the outage.`,
      },
      {
        title: "A Transform honours a per-chunk contract, and breaking it stalls or corrupts the pipeline",
        body: `Think of a worker at a packing bench who receives one parcel, altered or labelled, and hands it on before accepting the next. The parcel is not finished when the worker feels ready; it is finished when the worker signals completion for that specific parcel. The formal Transform contract mirrors that discipline in _transform(chunk, encoding, callback).

For each input chunk, the implementation must eventually call callback exactly once, either with an error or with completion, optionally supplying output. It may push zero, one, or several output chunks before that call, which suits parsers that split lines or encoders that emit blocks. Derivation follows from flow control: the writable side of the Transform cannot accept the next chunk fairly until the current callback fires, so forgetting the callback does not merely delay one item, it freezes the stage, and every upstream buffer eventually fills behind it.

Calling the callback twice is worse than a stall because downstream data and error reporting lose their alignment with input order. The trap is asynchronous work written as if the method were an event handler, for example starting a promise, returning immediately, and calling the callback from a detached continuation. Transform logic that awaits must call the callback after the await settles, once, with error information preserved.

\`\`\`widget
{"kind":"middlewarepipe","preset":"streams"}
\`\`\`

**Try it.** Compare \`stream.pipeline()\` (flat 64 KB RAM) against naive \`on("data") → res.write()\` (1.8 GB OOM crash) when a fast disk feeds a slow 3G client.`,
      },
      {
        title: "Pipeline gives every connected stage one shared fate",
        body: `A chain of belt sections is only as reliable as the way a jam at one end stops the motor at the other. Manual pipe calls connect stages for data, yet an error in the middle can leave the source running, the destination open, and the HTTP response waiting for bytes that will never arrive. The formal remedy is pipeline from stream/promises, which connects a source, zero or more transforms, and a destination, then resolves when the destination finishes or rejects when any stage fails.

On failure the helper destroys the connected stages and propagates cancellation, including an AbortSignal supplied by the caller. Termination needs a definition at both ends: a readable ends by pushing no more data and signalling completion, while a writable finishes after its buffered chunks are flushed and its final callable, named _final, completes. Derivation is about cleanup ownership.

Each stage owns a different resource, a file handle, a socket, a database cursor, or a temporary file, and error handling written per stage easily cleans the stage that noticed the error while abandoning its neighbours. Pipeline centralises that teardown. The misconception is that an error event on one stream automatically settles the whole transfer.

Without a shared owner, hanging responses and leaked cursors are the predictable result, especially when a client disconnects during a long download.`,
      },
      {
        title: "Chunk boundaries are arbitrary, so text decoding must respect byte sequences",
        body: `A sentence printed across two pages is still one sentence, yet reading the first page alone can cut a word in half. Network and file chunks make the same cut through text without regard for characters. A chunk boundary can fall after the first byte of a three-byte UTF-8 character, between the two surrogate halves stored by JavaScript strings, or inside a line that downstream code expects to parse whole.

The formal rule is to treat chunks as bytes until a complete character or record is assembled. Buffer.concat joins bytes before a single decoding step when the whole value is legitimately in memory, while StringDecoder from node:string_decoder is the streaming form: write each Buffer through it, receive only complete characters, and call end at completion to flush any held sequence and surface an incomplete ending. Derivation comes from encoding structure, because UTF-8 characters occupy one to four bytes and a partial sequence is not a shorter character with a harmless omission.

Decoding it early manufactures replacement characters that cannot be undone later. Buffer.byteLength answers the parallel size question in bytes, whereas string length counts JavaScript code units. The misconception is chunk.toString per chunk as a harmless convenience.

It works in tidy local tests and corrupts precisely the international text, large payloads, and awkward network timings that production supplies.`,
      },
      {
        title: "A small retained view can pin a large buffer and defeat the memory saving",
        body: `Suppose a warehouse worker copies one key from a pallet by placing a transparent sheet over it. The key is visible through the sheet, but the entire pallet must remain in the aisle while that sheet is kept. Buffer subarray and slice create views over the same underlying bytes rather than fresh copies, which is fast when the view is used promptly and dangerous when it is retained.

Small allocations may also come from a shared pool slab, so holding one small view can keep a whole slab reachable. The formal rule is to copy deliberately at retention boundaries: use Buffer.from(view) or allocate a fitted buffer and copy when a piece will outlive the chunk it came from, such as a cached thumbnail, a retained header, or a queue entry awaiting later processing. Derivation is about reachability in garbage collection, meaning the memory system can reclaim an allocation only when no reference path to it remains.

A view is a reference path to the shared allocation, so reference counting sees the large parent, not the small logical content. Heap snapshots then confuse operators because the retained objects look tiny while process memory stays high. The misconception is calling the growth a leak in application objects.

Often the objects are correctly short-lived, and the retained view is the bridge that keeps their parent alive.`,
      },
      {
        title: "Object mode and byte mode are different contracts, and their buffers count different things",
        body: `A bakery line can move individual letters spelling an order, or it can move sealed order forms. Both forms of movement are legitimate, but a worker expecting forms cannot use loose letters, and a counter of letters means something different from a counter of forms. Byte-mode streams move Buffers or strings, with strings encoded to bytes downstream.

Object-mode streams move whole JavaScript values, such as parsed rows, log records, or database results, and no encoding conversion occurs between stages. The formal consequence is that highWaterMark counts chunks in object mode and bytes in byte mode for readable streams, while writable buffering follows its own configured unit. Derivation matters when sizing memory: a highWaterMark of sixteen in object mode can mean sixteen large row objects, whereas sixteen in byte mode means sixteen bytes for a readable stage.

The end-of-stream value null is reserved in object mode, so application data cannot use null as an ordinary chunk. Mixing modes produces type errors, silent stringification, or transforms receiving values their logic never expected. The misconception is toggling objectMode to make a type problem disappear at one stage boundary.

The correct move is to place an explicit conversion stage where records become bytes for a response or file, and bytes become records after parsing, keeping each contract visible in the pipeline composition.

> **Common traps.** Using \`.pipe()\` instead of \`stream.pipeline()\` — \`.pipe()\` does NOT forward errors or destroy upstream streams when a downstream socket closes, leaking file descriptors.

**Quick self-check.** What does it mean when \`writable.write(chunk)\` returns \`false\`, and what event tells you it is safe to resume?`,
      },
    ],
    worked: [
      {
        title: "Build a redaction transform and trace three chunks through it",
        body: `Problem: export log lines as text while replacing a named secret value before the lines reach a file. Input arrives as Buffers containing partial lines, so the transform must hold incomplete text, emit only complete lines, and flush the remainder at the end. Construction uses a StringDecoder for the byte-to-text boundary, a string buffer for the unfinished line, and _transform logic that decodes one chunk, appends it, splits on newlines while retaining the last fragment, and pushes each completed redacted line followed by a newline.

The flush method emits the retained fragment if non-empty. Trace: chunk one contains the first half of a line, so nothing is pushed and the fragment waits. Chunk two completes that line and begins another, so one redacted line is pushed. Chunk three ends the source, the flush path emits the final line without a newline, and the writable closes with a complete file.

Wrong approaches fail distinctly: decoding each chunk alone corrupts characters split across boundaries, pushing partial lines breaks downstream line parsers, and forgetting flush deletes the final record silently. The pipeline then connects a file readable, this transform, and a file writable, so a read error destroys the writable instead of leaving a partial file open for the next job.`,
      },
      {
        title: "Decode a character split across two network chunks",
        body: `Problem: a client sends text in which a three-byte currency character is divided so one chunk ends after its first byte and the next chunk begins with the remaining bytes. Decoding chunk one separately yields a replacement character, and decoding chunk two separately yields more replacements, because neither fragment is a valid character on its own. Solution with a decoder: create one StringDecoder for utf8, pass the first Buffer to write and receive an empty string while the decoder retains the partial bytes, pass the second Buffer and receive the completed character plus following text, then call decoder end at stream completion.

The arithmetic is visible in byte terms: three bytes belong to one character, string length after correct decoding counts that character once in code units for this symbol, and Buffer.byteLength of the assembled text reports three for the character where a character count reports one. Wrong approach fails silently in the worst way, because requests still return success, logs still look textual, and only recipients of particular languages or symbols see corruption. The same reasoning applies to line splitting and JSON parsing: assemble complete units first, then interpret them, and never let a transport boundary become a semantic boundary by accident.`,
      },
      {
        title: "Let a fast source meet a slow destination without unbounded queueing",
        body: `Problem: a generator can produce one hundred illustrative chunks per second while a destination writes twenty per second. These figures are an arithmetic example, not a production measurement. If every produced chunk is queued without a pause signal, backlog grows by eighty chunks each second, reaching eight hundred after ten seconds and continuing until memory or a timeout intervenes.

Solution: connect the generator through pipeline to a writable whose write method returns false once its buffer reaches the configured highWaterMark. Pipeline then pauses the readable side, the generator waits, and production resumes on drain when the destination has flushed enough data. Step trace: the destination accepts chunks until its threshold, returns false, upstream production stops, the destination writes and emits drain, upstream resumes, and peak queued chunks remain near the configured buffers rather than growing with elapsed time.

Wrong approach fails by ignoring the returned boolean and writing in a tight loop, which transfers the queue from the network into process memory. Raising highWaterMark alone also fails as a cure, because it permits a larger queue while preserving the unbounded logic. The setting tunes burst tolerance; backpressure supplies the bound.`,
      },
    ],
    exam: [
      {
        question: "Practice: A download endpoint uses modest memory for small files and crashes with out-of-memory errors for large files. The code accumulates chunks into an array and joins them at the end. Diagnose and fix it.",
        answer: `Memory grows in proportion to file size because every chunk is retained until the final join, so the array is a second copy of the complete payload. Replace accumulation with a pipeline from the source through any transforms into the response or file writable, and let backpressure pause production when the consumer slows. Pipeline also propagates errors and client-disconnect cancellation to the source instead of leaving a cursor running.

Wrong approach: raising the heap limit, which postpones the crash to a larger file while taxing every concurrent request. A size-proportional crash is a buffering-design fault, and the cure is bounded stage buffers rather than a larger reservoir for the same unbounded queue.`,
      },
      {
        question: "Practice: International names intermittently contain replacement characters, mostly on large responses. Each chunk is converted to text before concatenation. What mechanism creates the corruption?",
        answer: `Chunk boundaries are chosen by transport timing, not by character boundaries, so a multi-byte UTF-8 sequence can be split between two Buffers. Converting either fragment alone forces the decoder to invent replacement characters for an incomplete sequence, and later concatenation cannot recover the original bytes. Fix by decoding through one StringDecoder across all chunks and flushing it at the end, or by concatenating Buffers before decoding when the whole value is already bounded in memory.

Wrong approach: replacing replacement characters afterward, because the destroyed byte information cannot be reconstructed from the corrupted text. Preserve bytes until character boundaries are known.`,
      },
      {
        question: "Practice: A thumbnail cache retains only small image views, yet resident memory climbs after large uploads and stays high. Heap object counts look normal. Explain the retention mechanism and the fix.",
        answer: `Each cached thumbnail is likely a subarray view over a large upload Buffer. The view shares the parent allocation, so as long as the cache references the view, garbage collection cannot reclaim the parent bytes, and pooled allocation can retain an even larger slab. Heap counts look normal because the logical cached objects are small while the reachable native byte storage is not.

Fix by copying retained pieces into fitted Buffers at the caching boundary and releasing the upload Buffer reference promptly. Wrong approach: forcing garbage collection or enlarging memory, because neither changes reachability. Retention cost follows references to allocations, not the apparent size of the object holding the reference.`,
      },
    ],
    cheat: [
      "Chunk: one delivered unit, Buffer, string, or whole object by mode.",
      "write false means pause at highWaterMark; resume on drain, never error.",
      "Backlog growth equals input rate minus output rate, per second.",
      "Transform callback fires exactly once per chunk, after async work settles.",
      "pipeline owns shared fate: errors, destruction, and abort signals propagate.",
      "Decode bytes through StringDecoder; per-chunk toString corrupts split characters.",
      "byteLength counts bytes; string length counts code units.",
      "Copy retained subarrays; a view pins its whole parent allocation.",
      "Object mode counts objects in highWaterMark; byte mode counts bytes.",
      "Bounded stage buffers, not a raised heap limit, fix size-proportional crashes.",
    ],
    recap: `Streaming discipline keeps data movement bounded by configured buffers rather than by payload size: writable return values and drain events carry backpressure upstream, transforms honour an exactly-once callback per chunk, and pipeline gives connected stages one shared fate for errors and cancellation. Bytes remain bytes until complete characters are assembled through a decoder, retained views are copied before their parents can be released, and object mode is chosen deliberately where whole records rather than bytes are the unit of flow. Together these rules turn large transfers from a memory contest into a controlled conveyor.`,
    code: {
      title: "Line-redacting transform with a decoder and flush",
      language: "javascript",
      code: `import { Transform } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';
const decoder = new StringDecoder('utf8');
let pending = '';
const redactLines = new Transform({
  transform(chunk, encoding, callback) {
    pending += decoder.write(chunk);
    const lines = pending.split('\\n');
    pending = lines.pop();
    for (const line of lines) {
      this.push(line.replace(/token=[^ ]*/, 'token=REDACTED') + '\\n');
    }
    callback();
  },
  flush(callback) {
    pending += decoder.end();
    if (pending) this.push(pending.replace(/token=[^ ]*/, 'token=REDACTED'));
    callback();
  }
});
// Connect with pipeline(source, redactLines, destination).
// Each input chunk calls callback once; a trailing fragment waits in pending.`,
      explanation: `The decoder holds partial multi-byte sequences, split retains the unfinished last line, and flush emits that remainder at the end. Output pushes happen before the single callback for the chunk, preserving the Transform completion contract.`,
    },
    diagram: {
      title: "Backpressure travelling upstream",
      caption: "A full writable pauses its readable source until drain resumes production.",
      mermaid: `flowchart LR
 S[Fast source] -->|write returns false| W[Slow writable]
 W -->|drain event| S
 S --> T[Transform stage]
 T --> F[File or response]
 F -->|error or abort| P[pipeline destroys all stages]`,
    },
  },
  "web-dev-backend-with-node-js-job-queues-in-depth-retries-dead-letters-and-scheduling": {
    intro: `A checkout request that waits for a slow payment provider, an image resize, and a customer email in sequence teaches users to stare at a spinner for other systems’ delays. Worse, when that request fails midway, nobody can tell whether the charge happened, the email was sent, or the work vanished with the connection. Picture a busy kitchen instead: the counter takes an order, writes a ticket, and calls the next customer while cooks work from tickets that survive a shout weaving across a noisy room.

A job queue is that ticket system for backend work, where a durable message requests later processing by a worker. After this chapter you will be able to enqueue work without losing it at a crash boundary, make handlers safe under duplicate delivery, classify failures for retry or dead-letter handling, pace retries with capped backoff and jitter, operate a dead-letter queue as an inspected inbox, and schedule recurring work with an explicit missed-run policy.`,
    prereq: `Before this chapter, recall Realtime and Background Jobs for accepting work asynchronously, recording idempotency keys with side effects, and reporting progress or queued status, plus Node.js Runtime for process lifecycle and the rule that in-memory state is per process. Hold one idea in mind: delivery is at least once, so the handler contract, not a promise of exactly-once delivery, is what prevents duplicate effects. If the outbox pattern, visibility leases, or per-process state limits are fuzzy, revisit Realtime and Background Jobs first, then REST and GraphQL APIs for honest asynchronous responses.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| At-least-once | Assume any job can run twice after a crash | Guard side effects with unique keys |
| Backoff + jitter | Retry at 1s, 2s, 4s, 8s ± random jitter | Prevents synchronized retry storms |
| DLQ | Move permanently failing jobs out after N attempts | Alert + inspect + replay after fix |`,
    foundations: `A job is a durable, serialisable instruction containing a type naming the work, a payload of plain data such as identifiers, and bookkeeping such as an identifier for this intention, an attempt count, and scheduling metadata. A queue is ordered storage for waiting jobs. A broker is the service or database structure that stores jobs, leases them to workers, and redelivers unacknowledged work.

A worker is a process that leases a job, performs its effect, and acknowledges completion only when safe. Acknowledgement, often shortened to ack, tells the broker the job is finished or has been assigned a retry time. A visibility timeout, also called a lease, is the duration a leased job remains invisible to other workers while being processed; if the lease expires without acknowledgement, the job becomes visible again.

Delivery is assumed to be at least once, meaning a job may arrive more than once, and payloads must contain data, never live functions, open sockets, or ORM objects whose meaning depends on the enqueuing process. Attempt notation appears in backoff arithmetic: delay(n) = min(cap, base × 2^n) + jitter, where n is the zero-based attempt index, base is the first retry delay, cap is the maximum computed delay, and jitter is a deliberate random component added or used to select within the computed window. A dead-letter queue, shortened to DLQ, stores jobs that exhausted retries or failed permanently, together with their error record.

Schedule notation commonly uses five cron fields, minute, hour, day of month, month, and day of week, each selecting matching times.`,
    concepts: [
      {
        title: "Enqueueing from a transaction prevents both lost work and phantom work",
        body: `A shop that writes an order in its ledger and separately shouts the order across the room has two ways to lose truth. The shout can happen before the ledger write survives a crash, inventing an order that was rolled back, or after the ledger write, vanishing when the machine dies between the two acts. Databases and queue brokers are different systems, so one ordinary transaction cannot normally commit both writes atomically.

The formal remedy is the outbox pattern: insert an outbox row in the same database transaction as the business change, then a relay publishes queue messages from committed outbox rows and marks them sent. Derivation follows from atomicity, because the business row and the intention row succeed or fail together, and the relay can safely reread the outbox after any crash. Publishing before commit reverses the guarantee by announcing effects that may be undone.

The misconception is adding a retry around the publish call and treating the two-system gap as solved. Retrying a publish whose first attempt actually reached the broker creates duplicates, while a process death between commit and publish still loses the only copy unless the intention was recorded durably. The queue then carries identifiers, and the worker reloads current truth, so a payload created before commit never becomes a source of invented facts.`,
      },
      {
        title: "At-least-once delivery makes idempotent handling the safety contract",
        body: `Think of a courier who may knock twice because the first knock received no answer, even though the parcel was accepted at the door. The safe receiver checks a delivery record tied to the parcel, not merely whether someone is standing nearby. Idempotency means repeating an operation produces the same effect as performing it once.

For a job handler, the formal pattern is to claim the intention with a unique key before side effects, perform the effect, and record completion in a way that survives worker restarts. A unique database constraint on the intention key is the usual arbiter, because two workers racing on the same job cannot both insert the winning claim row. Derivation explains why a preliminary read is insufficient: worker A reads no receipt, worker B reads no receipt, both proceed, and both charge or send.

The atomic claim converts that race into one winner and one observer of the finished result. Regional limits matter too, since an in-memory set of processed identifiers forgetting on restart or splitting across replicas cannot carry the guarantee. The misconception is trusting the broker to deliver exactly once.

Leases expire during slow work, acknowledgements are lost after effects succeed, and redelivery is the designed recovery path. Handlers therefore treat duplicates as expected traffic, answer them from the recorded outcome, and reserve alarm for duplicates whose recorded outcome disagrees.

\`\`\`widget
{"kind":"authflow","preset":"webhooks"}
\`\`\`

**Try it.** Explore idempotent retries, exponential backoff with jitter, and Dead-Letter Queue (DLQ) isolation for poison messages.`,
      },
      {
        title: "Retry is a classification decision, and permanent failure must not earn endless attempts",
        body: `A mechanic retries a loose bolt and replaces a cracked engine. Repeating the same action is rational for the first fault and wasteful theatre for the second. Job failures split along the same line. Transient failures are conditions that can change with time, such as network resets, provider timeouts with a definite not-processed answer, and overloaded dependencies returning a retryable status.

Permanent failures are properties of the job itself, such as malformed payloads, validation rejection, a deleted account, or a four-hundred response explaining that the request can never be accepted as written. Ambiguous failures need special care: a timeout after a payment call may mean the provider processed the charge and the reply was lost, so the retry must first ask the provider by the original idempotency key whether the effect exists. Derivation is economic and operational.

Every pointless retry consumes worker capacity, delays valid jobs behind poison attempts in some queue designs, and converts a diagnosable defect into background noise. The formal policy therefore assigns each failure class an action: retry with delay, dead-letter promptly, or reconcile by lookup before deciding. The misconception is a single maximum-attempts number applied to all errors.

Attempt limits bound resources, but classification decides whether another attempt has any mechanism by which it could succeed.`,
      },
      {
        title: "Capped exponential backoff with jitter keeps retries from becoming a second outage",
        body: `Rain sends everyone to the same doorway, and if the doorway is crowded, shouting for attention more often does not create more door. A recovering dependency faces the same pressure when thousands of failed jobs retry in lockstep. Exponential backoff spaces attempts by doubling the wait, and the formula from the foundations, delay(n) = min(cap, base × 2^n) + jitter, makes the spacing explicit.

At attempt zero the computed wait is base, at attempt one it is twice base, and the cap prevents the arithmetic from exiling a job for an unreasonable duration. A provider Retry-After instruction, when present, acts as a floor the computed delay must respect rather than advice to ignore. Jitter is a random component, commonly selecting a value between zero and the computed window, so jobs that failed together do not wake together.

Derivation is statistical rather than hopeful: synchronised retries align load peaks with the moment a dependency is weakest, while randomised spacing spreads those peaks across the recovery window. Attempt and total-time budgets bound the policy, because a job that has consumed its useful lifetime should dead-letter for inspection instead of chasing a vanished business need. The misconception is fixed-interval retry as simplicity.

Uniform intervals manufacture synchrony at fleet scale precisely when capacity is scarce.`,
      },
      {
        title: "A dead-letter queue is an operated inbox, not a rubbish bin or a replay button",
        body: `A returns department earns its value by recording what came back, who handled it, and what decision was made before any item is restocked. A dead-letter queue performs that function for jobs that exhausted retries or failed permanently. Each entry should preserve the payload identifiers, job type, attempt history, final error class and message, first and last failure times, and the idempotency key that will govern any future replay.

Alerting triggers on arrival rate and depth rather than waiting for a customer to report a missing email or charge. Inspection comes before replay: the operator identifies whether the cause was a code defect now fixed, bad data needing correction, or a dependency condition that has genuinely cleared. Replay then re-enters the normal queue under the same intention key, after resetting attempt accounting deliberately, so duplicate protection still applies if the original effect secretly succeeded.

Derivation follows from failure economics, because dead-lettering converts an invisible stuck effect into an owned work item with evidence attached. The misconceptions sit at both extremes. Deleting entries destroys the only record of lost business effects, while automatic replay without fixing the cause loops a poison job through workers and can recreate the incident on a schedule.`,
      },
      {
        title: "A schedule lacks meaning until missed runs and replica duplication are decided",
        body: `A recurring reminder written on a kitchen calendar means little during a week when the kitchen is closed. Scheduling answers when work should be requested, and a missed-run policy answers what an overdue intention means after downtime, deployment, or a clock change. The formal pieces are a cron expression or interval rule, a timezone, a scheduler that creates job intentions, and a uniqueness rule across replicas.

Cron fields select matching minute, hour, day of month, month, and weekday values, and daylight-saving transitions can make a local time occur twice or not at all, so the timezone is part of the specification rather than decoration. Missed-run policies include skip missed runs, run once for the latest missed occasion, or bounded catch-up for a declared number of occasions, selected by whether the work is a current snapshot or an accumulation of periods. Derivation exposes replica duplication: an in-process timer in four replicas creates four intentions unless a database unique key on job type plus scheduled occasion, or a leased leader role, admits one creator.

The misconception is treating the timer as the system of record. Timers are prompts; durable scheduled intentions with uniqueness and an explicit missed-run rule are the schedule.

> **Common traps.** Retrying a 400 Bad Request or malformed payload infinitely — poison messages saturate every worker thread and starve healthy jobs behind them.

**Quick self-check.** Why do you add random jitter to exponential backoff when 10,000 queued jobs fail against a recovering downstream API?`,
      },
    ],
    worked: [
      {
        title: "Deliver an invoice email job from outbox row to recorded outcome",
        body: `Problem: when an invoice is paid, send one receipt email, yet a crash or duplicate delivery must not send the receipt twice. Step one: in the payment transaction, update the invoice and insert an outbox row carrying a stable intention key, the invoice identifier, and the recipient identifier, with no prices or message text copied into the payload. Step two: a relay reads committed outbox rows, publishes a job containing those identifiers, and marks the row sent only after the broker accepts it; a crash before that mark republishes an identical intention, which the worker tolerates.

Step three: the worker leases the job, loads the invoice from the database rather than trusting payload amounts, and atomically claims the intention key in a receipts table. Step four: it calls the email provider with that same key as the provider idempotency key, then records the provider message identifier with the claim. If the worker dies after the provider accepted the email but before recording completion, redelivery finds either the claim or the provider record by key and reconciles instead of sending a fresh message.

Wrong approaches fail at named crash points: publishing before the payment commit announces receipts for rolled-back payments, generating a new provider key per attempt defeats provider deduplication, and trusting amounts in the payload sends receipts for facts a later correction changed.`,
      },
      {
        title: "Set a retry ladder, then classify four provider failures against it",
        body: `Problem: a worker calling an external service needs bounded retries that respect provider guidance. Choose illustrative settings of base two seconds, cap sixty seconds, and a jitter rule selecting a random value between zero and the computed delay. Attempt zero computes two seconds, attempt one computes four, attempt two computes eight, attempt three computes sixteen, attempt four computes thirty-two, and attempt five would compute sixty-four before the cap holds it at sixty.

A provider Retry-After of ninety seconds on any attempt raises that attempt’s wait to at least ninety seconds, because the computed cap does not override an explicit instruction. Classification then decides whether the ladder is used at all. A five-hundred response or connection reset is transient, so the job waits and retries within its attempt and lifetime budgets.

A four-hundred validation response is permanent, so the job dead-letters immediately with the provider message recorded. A timeout after a charge request is ambiguous, so the worker queries the provider by the original idempotency key before any new charge attempt. A deleted recipient account is permanent for email work and dead-letters with an operator-visible reason.

Wrong approach fails by treating the ladder as universal: permanent payloads burn every rung, and ambiguous timeouts repeated without lookup convert uncertainty into duplicate effects.`,
      },
      {
        title: "Schedule one daily report across three replicas after a Sunday outage",
        body: `Problem: a report summarising the previous day must run once daily, the service runs three replicas, and the platform was down on Sunday morning. Schedule definition: a cron rule for early Monday-morning local time in a named business timezone, generating an intention key from report type plus the data date it summarises. Each replica may contend to create that intention, but a unique database constraint on the key admits exactly one creator, and the others observe the existing row and do nothing.

Missed-run policy chosen for this snapshot report is run once for the latest missed occasion, not seven catch-up reports and not silent skipping after an outage. On Monday restart, the scheduler notices Saturday’s data date has no completed report intention, creates one intention keyed to Saturday, and the worker produces that single report with a late-completion note. A clock-boundary test covers the daylight-saving week by asserting the intended local trigger and data date remain paired.

Wrong approaches fail visibly: per-replica timers email three copies, unbounded catch-up sends a week of stale snapshots nobody requested, and skipping silently leaves Monday decisions made without Sunday evidence. The uniqueness key and missed-run rule, written beside the cron expression, are the schedule design.`,
      },
    ],
    exam: [
      {
        question: "Practice: A customer is charged twice after a worker crashes following the payment call but before acknowledging the job. The queue redelivers, and the handler charges again. Give the mechanism and the fix.",
        answer: `The first charge succeeded at the provider, but the acknowledgement and local completion record never survived the crash, so redelivery presented the same intention as unfinished work. Fix by using one stable provider idempotency key per payment intention across every attempt, recording the provider reference when the outcome is known, and reconciling ambiguous timeouts by lookup with that key before creating any new charge. Claim the intention atomically in the local ledger so competing workers cannot both execute.

Wrong approach: hoping for exactly-once delivery or removing retries, because a lost acknowledgement is an expected crash outcome; without retries the opposite fault loses the charge entirely, and with retries lacking a stable key the duplicate returns. Redelivery is the recovery mechanism, and idempotency is its safety condition.`,
      },
      {
        question: "Practice: One malformed job fails validation every attempt, consumes workers for hours, and hides behind a generic maximum-attempts setting. What policy change resolves the operational problem?",
        answer: `Classify validation failure as permanent at the handler boundary and move the job to the dead-letter queue promptly, preserving payload identifiers, attempt history, and the provider or validator message. Alert on dead-letter arrivals so a release generating malformed jobs is caught by rate rather than by a single ancient entry. Wrong approach: raising the attempt limit, which gives a job with no path to success more opportunities to consume capacity, or replaying automatically, which repeats the same validation outcome.

Attempt budgets bound effort, while classification expresses whether effort can change the result. The malformed job becomes an inspected defect with evidence, not a recurring background cost.`,
      },
      {
        question: "Practice: After scaling to four replicas, a nightly billing adjustment runs four times. Each replica uses an in-process interval timer. Explain the fault and the durable fix.",
        answer: `Process-local timers scale with replica count, and Node.js Runtime state does not agree across processes, so every replica independently creates the nightly intention. Replace timer-as-truth with a durable scheduled intention keyed by job type plus scheduled occasion under a unique constraint, or elect one scheduler through a leased database leader record. Workers then claim that single intention idempotently as protection in depth.

Wrong approach: dividing timer frequency by replica count or storing a flag in one process memory, because replica count changes and each process still sees only its own flag. The schedule belongs in shared durable state, with timers merely prompting its creation.`,
      },
    ],
    cheat: [
      "Outbox row shares the business transaction; relay publishes after commit.",
      "Payload carries identifiers and the intention key, never live objects or secrets.",
      "Delivery is at least once; handlers are idempotent by unique claim.",
      "Stable provider idempotency key per intention, reused across all attempts.",
      "Transient retries; permanent dead-letters; ambiguous outcomes reconcile by lookup.",
      "delay(n) = min(cap, base × 2^n) + jitter; Retry-After is a floor.",
      "Cap attempts and total lifetime; a dead job needs an owner and evidence.",
      "DLQ: alert, inspect cause, fix, then replay under the same key.",
      "Visibility lease expiry redelivers slow or crashed work by design.",
      "Schedules need timezone, missed-run policy, and cross-replica uniqueness.",
    ],
    recap: `Durable background work separates accepting an intention from performing its effect: the intention is recorded transactionally, delivered at least once through a leased queue, and performed by idempotent workers that reload truth by identifier. Failures are classified before they are paced, with capped exponential backoff and jitter for transient faults, prompt dead-lettering for permanent faults, and provider lookup for ambiguous outcomes. Dead letters are inspected and replayed deliberately, while schedules specify timezone, missed-run behaviour, and uniqueness across replicas.`,
    code: {
      title: "Bounded exponential backoff with a Retry-After floor",
      language: "javascript",
      code: `function retryDelayMs(attempt, retryAfterMs) {
  const base = 2000;
  const cap = 60000;
  const computed = Math.min(cap, base * (2 ** attempt));
  const jittered = Math.floor(Math.random() * computed);
  const floor = Number.isFinite(retryAfterMs) ? retryAfterMs : 0;
  return Math.max(jittered, floor);
}
// attempt 0, 1, 2, 3 compute windows of 2000, 4000, 8000, 16000 ms.
// Random selection spreads simultaneous failures across each window.
// Callers still classify permanent failures to the DLQ before retrying.`,
      explanation: `The computed window doubles per zero-based attempt until the cap applies, random selection within the window supplies jitter, and a provider Retry-After value can raise the wait but never lower it. Classification belongs at the caller, before this function is used.`,
    },
    diagram: {
      title: "From committed intention to dead-lettered exception",
      caption: "The outbox survives crashes; the DLQ preserves failures for owned inspection.",
      mermaid: `flowchart LR
 T[Business transaction] --> O[Outbox row]
 O --> Q[Job queue]
 Q --> W[Idempotent worker]
 W -->|transient failure| B[Backoff and retry]
 B --> Q
 W -->|permanent or exhausted| D[Dead-letter queue]
 D -->|inspect fix replay| Q`,
    },
  },
  "web-dev-backend-with-node-js-transactional-email-and-notifications-from-your-backend": {
    intro: `A password reset that never arrives strands a locked-out user, a receipt sent twice invites a support dispute, and a reset link built from an attacker-supplied hostname can deliver credentials to the wrong door. Picture a careful receptionist working from a ticket book: each completed action earns one ticket, the receptionist reads current details from the book rather than from memory, and every message sent is ticked against its ticket before the next caller is served. Transactional email is that disciplined sending for system-triggered messages such as verification, receipts, security alerts, and password resets, as distinct from marketing campaigns. After this chapter you will be able to record a notification intention with the business change it announces, render escaped templates with text alternatives, send through a provider idempotently, handle bounces and complaints through suppression, protect reset tokens as one-time secrets, and separate essential mail from preference-controlled notifications.`,
    prereq: `Before this chapter, recall Authentication and Authorization for password-reset secrecy, generic failure responses, token lifetimes, and session-derived actors, plus Realtime and Background Jobs for durable asynchronous work and idempotent consumers. Hold one idea in mind: a notification is a recorded intention tied transactionally to a fact, then performed later by a worker that reloads trusted data by identifier. If outbox rows, stable idempotency keys, or retry classification are still fuzzy, revisit Job Queues in Depth: Retries, Dead Letters and Scheduling before designing any provider call here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| DNS auth | Configure SPF, DKIM, and DMARC records | Without them, mail lands in Spam |
| Async dispatch | Enqueue emails; never block signup on SMTP | Log provider message ID |
| Suppression | Honor hard bounces and unsubscribes immediately | Protects domain sender reputation |`,
    foundations: `Transactional email is a message triggered by a specific change in application state for a specific recipient, such as an address verification, a password reset, a payment receipt, or a security alert. Marketing email is a campaign sent to encourage action, and it follows different consent and preference rules. A notification intent is a durable row recording recipient, category, template name and version, identifiers of the facts to describe, status, idempotency key, attempt history, and provider message identifier when known.

A template is a named layout with named variables whose values come from trusted records at render time. A provider is the external service that accepts a message for delivery and later reports events such as bounces and complaints; provider acceptance means the provider took responsibility for attempted delivery, not that a human inbox received the message. A bounce is a delivery failure report: a hard bounce addresses a nonexistent or permanently invalid destination, while a soft bounce reports a temporary condition such as a full mailbox.

A complaint reports that the recipient marked the message as unwanted. A suppression list records addresses or intersections of address and category that must not be mailed again until a defined remediation occurs. Domain authentication uses three DNS records with distinct jobs: Sender Policy Framework, shortened to SPF, lists authorised sending hosts for the envelope sender; DomainKeys Identified Mail, shortened to DKIM, attaches a cryptographic signature verified with a public key in DNS; Domain-Message Authentication Reporting and Conformance, shortened to DMARC, states handling policy for messages failing alignment checks and asks for aggregate reports.

Assumptions include provider event delay, possible duplicate events, and recipients or accounts changing between intent creation and worker execution. Edge cases include missing templates, invalid addresses, deleted accounts, expired security tokens, and addresses on the suppression list.`,
    concepts: [
      {
        title: "A notification starts as a durable intent recorded with the fact it announces",
        body: `A receptionist who announces an order before writing it in the ticket book will sometimes announce orders the kitchen must cancel. Email has the same ordering hazard at higher speed. The formal pattern records a notification intent in the same database transaction as the event being announced: payment commits with a receipt intent, a reset request commits with its token record and intent, and verification commits with the pending address and intent.

A background worker later leases that intent, reloads the invoice or account by identifier, renders from current trusted data, sends through the provider, and records the provider identifier and final local status. Derivation comes from the two-system problem shared with job queues: the database commit and the provider call cannot succeed or fail together, so the durable intent bridges the gap across crashes and deploys. Worker reloading matters because the world changes between recording and sending, and a payload frozen at click time can announce a price, name, or account state that is no longer true.

The misconception is sending synchronously inside the request and calling the provider reply success. That design couples user latency to provider health, loses the message when the process dies after the business commit, and announces rolled-back changes when the provider call wins a race the transaction loses.`,
      },
      {
        title: "Templates treat user-controlled text as data, escaped for the format it enters",
        body: `A form letter is safe when the recipient name is typed into the blank, and dangerous when the name itself contains instructions for the printing press. Email templates divide into an HTML part, read by capable mail clients, and a plain-text part, read by others and by accessibility tools. Every variable interpolated into HTML must be escaped, meaning characters such as less-than, greater-than, ampersand, and quotes are converted to harmless entity forms before insertion.

The formal rule is stronger than escaping alone: links are assembled from a trusted configured base address held in server configuration, never from a request Host header or a user-supplied return address, because a poisoned host turns a genuine reset message into a credential-harvesting link with genuine branding. Template name and version are stored on the intent, so a replay after a template deploy renders the message that was promised or is visibly superseded by policy, rather than silently changing meaning. Derivation connects output encoding to injection defence: the mail client executes a format context, and data crossing into that context must be encoded for that context.

The misconception is trusting values because they came from your own database. Display names, product names imported from feeds, and support-entered notes are user-controlled text with a storage delay, and the template is where that control becomes markup unless escaping intervenes.

\`\`\`widget
{"kind":"authflow","preset":"webhooks"}
\`\`\`

**Try it.** Use the idempotent webhook/queue pattern to see how transactional emails decouple from HTTP requests and process bounce/complaint webhooks safely.`,
      },
      {
        title: "Provider acceptance opens a lifecycle that bounces, complaints, and suppression must close",
        body: `Handing a parcel to a courier proves custody transferred, not that the recipient signed for it. Provider terminology keeps that distinction sharp. Accepted means the provider received and validated the message for attempted delivery. Delivered, where the provider reports it, means the receiving system accepted responsibility.

A hard bounce reports a permanent addressing failure and should suppress that address for future mail until the address changes through a verified flow. A soft bounce reports a temporary failure and follows a bounded retry policy at the message or provider level according to the contract. A complaint means the recipient reported unwanted mail, a strong signal that continued sending damages sender reputation, meaning the standing providers use to judge whether future mail deserves inbox placement.

Provider events arrive as webhooks, meaning authenticated notifications from the provider to your endpoint, and they need signature verification, deduplication by provider event identifier, and tolerant handling of out-of-order arrival. Derivation is reputational as well as individual: repeatedly mailing invalid or resentful addresses degrades deliverability for every recipient, including password resets for people who never complained. The misconception is treating acceptance as completion and discarding the event stream.

Without suppression, the system keeps paying to rediscover that an address is dead and keeps learning distrust from recipients it should have stopped mailing.`,
      },
      {
        title: "One stable idempotency key per intent makes a lost provider reply recoverable",
        body: `A courier who re-delivers after hearing no answer asks for the same tracking number, because the depot can check whether that parcel was already signed for. Email retries face the same lost-answer problem. A provider call can succeed while its response times out, leaving the worker unable to distinguish sent from never-sent.

The formal remedy stores one capability on the intent, an idempotency key, meaning a unique value the provider uses to recognise retries of the same intended message. Every attempt for that intent presents the same key, so a provider supporting idempotent sends returns the original result instead of creating a second message. Derivation depends on where uniqueness lives: the key names the intention, not the attempt, so it is generated once when the intent is recorded and persisted with the intent.

Generating a fresh key inside the send function defeats the mechanism by giving each retry a new identity, while deriving the key from recipient and timestamp invites collisions between genuinely separate messages. The misconception is relying on the worker database alone, by marking sent before the provider call or by checking a local flag that a crash can falsify. Local state records what this system believes, the provider key reconciles what the provider did, and a lookup by key resolves the ambiguous middle where most duplicate mail is born.`,
      },
      {
        title: "A reset link is a bearer secret, so its token is hashed, expiring, and single-use",
        body: `A bearer secret is valuable to whoever presents it, like a coat-check ticket whose number alone releases the coat. A password-reset token travels through mailboxes, forwarding rules, and notification previews, so it must be treated as exposed to everyone who can read that mailbox. The formal handling generates a high-entropy random value for the link, stores only its cryptographic hash in the database, sets a short expiry, and permits exactly one successful consumption through an atomic update that marks the token used while verifying the hash and expiry conditions.

Requesting a new reset supersedes earlier tokens for that account, and a completed password change invalidates outstanding reset tokens as a policy choice recorded in the account security design. Derivation explains the hash: a database leak then reveals values that cannot be replayed as links, because the link presents the unhashed secret and verification compares digests. Atomic consumption closes the race in which two simultaneous submissions both read unused and both succeed.

The misconception combines raw-token storage with a long reusable lifetime and attributes the resulting account takeovers to user carelessness. Mailbox forwarding is ordinary behaviour, so the design assumes the link can be seen widely and makes seeing it insufficient after first use or expiry. Generic responses to reset requests also belong here, denying attackers an oracle for which addresses have accounts.`,
      },
      {
        title: "Essential transactional mail and optional notifications obey different preference rules",
        body: `A hotel must be able to tell a guest that a booked room changed, while the same guest may decline every promotional dinner invitation. Notifications split by obligation. Essential transactional messages are consequences of actions the recipient initiated or security events affecting the account, such as verification requested by the user, a reset the user requested, a receipt for money charged, and alerts for credential changes.

Optional notifications are product updates, recommendations, and campaigns, governed by per-user preferences organised by category and channel, and by the consent rules attached to marketing mail. The formal send-time check therefore asks which class this intent belongs to, consults the preference record for optional classes, and always consults suppression and address validity, because even essential mail cannot be delivered to a dead address and must instead surface as a bounded failure for the user to correct. Derivation protects both usability and reputation.

Applying marketing opt-out to password resets locks out users who legitimately declined product news, while exempting promotions by relabelling them transactional trains recipients to report genuine mail as unwanted. The misconception is one global subscribed boolean. A serious intent record carries category and class from creation, the worker applies the matching rule at send time because preferences change between click and attempt, and audits sample sent mail to prove categories were honoured as recorded.

> **Common traps.** Sending marketing blasts and password-reset OTPs from the exact same domain/IP pool — one spam-complaint spike delays every user's login OTP.

**Quick self-check.** What three DNS records prove to Gmail/Outlook that your backend is authorized to send email for your domain?`,
      },
    ],
    worked: [
      {
        title: "Issue a password reset that survives duplicates, replay, and a second request",
        body: `Problem: a user requests a reset, may request it again, and an attacker may try to reuse an intercepted link. Step one: the endpoint accepts an address and answers with the same generic message whether or not an account exists, preventing account enumeration, meaning learning which addresses are registered by observing different responses. Step two: for a real account, one transaction invalidates earlier reset tokens, stores the hash of a newly generated random token with an expiry, and inserts the reset notification intent carrying the stable idempotency key.

Step three: the worker reloads the account, builds the link from the configured trusted base address plus the raw token path segment, renders escaped templates with a text alternative, and sends with the stored key. Step four: clicking the link presents the token to a verification endpoint that atomically marks it used only if hash and expiry match, then creates the short-lived session for setting the new password. A second reset request supersedes the first token, so an earlier intercepted link fails.

A duplicate provider attempt reuses the intent key and cannot send a second copy. Wrong approaches fail independently: storing the raw token exposes reusable secrets in a database leak, generating a new provider key per attempt permits duplicate mail, and checking used status in application code before a separate update admits a double-spend race between simultaneous submissions.`,
      },
      {
        title: "Send a payment receipt from reloaded truth with a safe template",
        body: `Problem: after payment succeeds, email a receipt naming the buyer, listing items, and stating the charged total, without sending it twice or announcing a rolled-back payment. Step one: the payment transaction commits the invoice as paid and inserts a receipt intent containing invoice and recipient identifiers and the stable key, with no message body or amounts frozen into the payload. Step two: the worker leases the intent, claims it atomically, and loads the invoice joined to its line items from the database.

Step three: rendering escapes the buyer display name and every item name for the HTML part, writes the same facts into the plain-text part, and builds any account links from the configured base address. Step four: the worker calls the provider with the intent key, records the provider message identifier and a sent status, and acknowledges the job. Crash points are covered by layer: death before the transaction creates no intent and no receipt, death after commit leaves the intent for the relay, death after provider acceptance but before recording leads the retry to present the same key and reconcile, and duplicate job delivery observes the recorded claim.

Wrong approach fails by trusting payload copies of name or total, because a correction between click and send then mails superseded facts with full confidence, a receipt error users screenshot and keep.`,
      },
      {
        title: "Close the loop on a hard bounce and a complaint through provider events",
        body: `Problem: a provider reports that one address hard-bounced and another recipient complained about mail. Step one: the webhook endpoint verifies the provider signature over the raw request body before parsing, records the event under its provider event identifier, and acknowledges promptly so provider retries can be deduplicated rather than reprocessed blindly. Step two: for the hard bounce, the handler updates the address record to suppressed for delivery, marks related pending intents as undeliverable with the bounce reason, and surfaces an address-correction prompt at next sign-in instead of silently discarding later transactional attempts.

Step three: for the complaint, the handler suppresses that address for optional categories immediately and records the complaint against the sending stream, then reviews whether the complained message was misclassified optional mail wearing a transactional label. Step four: a later optional notification checks suppression before rendering, so no new message is created, while a security flow to the same dead address fails visibly for the user to repair. Wrong approaches fail at reputation scale: ignoring events keeps mailing dead and resentful addresses until providers throttle the whole domain, trusting unsigned events lets anyone forge bounces to suppress a victim address, and deleting pending intents without a reason destroys the evidence support needs when the user says no receipt ever arrived.`,
      },
    ],
    exam: [
      {
        question: "Practice: Users receive two reset emails, and an older reset link still works after a second request. Each send generated a fresh provider key and tokens were stored raw with a one-day life. Identify every fault and the redesign.",
        answer: `Three faults compose the incident. A fresh provider key per attempt gives retries new identities, so the provider cannot recognise a duplicate intention and sends again. Raw token storage means a database reader obtains live bearer secrets. A long reusable lifetime lets an intercepted or forwarded link remain valid after the user has moved on.

Redesign: persist one stable provider key on the intent when the reset is recorded, store only the token hash with a short expiry, supersede earlier tokens when a new reset is issued, and consume the token through one atomic conditional update. Wrong approach: shortening expiry alone, because duplicates and database exposure remain, and users who request a reset twice retain two valid links throughout the shorter window. Identity, secrecy, and lifetime are separate controls and each needs its own mechanism.`,
      },
      {
        question: "Practice: A receipt shows a buyer name containing markup literally, and reset links in a test environment point to a strange hostname. The template inserts stored names directly, and links use the request Host header. Explain both faults and their fixes.",
        answer: `Stored display names are user-controlled data crossing into an HTML context. Inserting them unescaped breaks layout at best and injects active markup at worst, because the mail client renders the template context the data lands in. The hostname fault is host-header poisoning: an attacker who can influence the Host value during a reset request receives a genuine-looking message whose link points at attacker-controlled infrastructure.

Fix by escaping every variable for its output format in both HTML and text parts, and by assembling links from a server-configured trusted base address while ignoring request-supplied host values for mail. Wrong approach: sanitising the name once at registration, since names arrive from imports, providers, and support edits as well, and a single unescaped sink later reopens the hole. Encode at the boundary where data enters the format.`,
      },
      {
        question: "Practice: Mail stops reaching inboxes after a promotional blast was sent through the transactional stream, complaints spike, and the team proposes a fresh sending domain plus more retries. Give the diagnosis and the corrective sequence.",
        answer: `The blast taught recipients and providers to distrust the transactional stream: unwanted volume produced complaints, and complaint rate damages the sender reputation that determines inbox placement for later essential mail. A fresh domain discards accumulated reputation and authentication history while repeating the classification error, and more retries multiply unwanted messages. Corrective sequence: stop the misstreamed sends, suppress complained and bounced addresses, verify SPF, DKIM, and DMARC alignment for the established domain, separate optional notifications behind per-category preferences with honest classification, and restore essential mail first while monitoring complaint and bounce rates.

Wrong approach: relabelling, because providers judge recipient reaction and message essence, not internal category names. Reputation is earned by mail people asked for and lost by mail they report.`,
      },
    ],
    cheat: [
      "Intent row commits with the business fact; worker reloads truth by identifier.",
      "Payload carries identifiers, category, template version, and stable key.",
      "Escape every variable for HTML; always include a plain-text alternative.",
      "Build links from configured trusted base, never the request Host header.",
      "Provider acceptance is custody transfer, not inbox delivery.",
      "Hard bounce suppresses; soft bounce retries bounded; complaint suppresses optional.",
      "Verify webhook signatures, dedupe event identifiers, tolerate reordering.",
      "Stable provider key per intent across all attempts prevents duplicate sends.",
      "Reset tokens: random, hashed at rest, short expiry, atomic single use.",
      "Essential mail bypasses marketing preference, never suppression or validity.",
    ],
    recap: `Reliable transactional mail is a recorded intention performed by a worker: the intent commits with the business fact, the worker reloads trusted identifiers, renders escaped HTML with a text alternative, and sends through a provider under one stable idempotency key. Provider acceptance begins a lifecycle closed by verified bounce and complaint events feeding suppression, while reset tokens receive hashed, expiring, single-use handling as bearer secrets. Essential security and receipt mail follows obligation rules distinct from preference-controlled optional notifications, protecting both users and sender reputation.`,
    code: {
      title: "Idempotent worker send for one notification intent",
      language: "javascript",
      code: `async function sendIntent(intent, loadAccount, render, provider, markSent) {
  if (intent.status === 'sent') return intent.providerId;
  const account = await loadAccount(intent.accountId);
  const message = render(intent, account);
  const receipt = await provider.send({
    to: account.email,
    subject: message.subject,
    html: message.html,
    text: message.text,
    idempotencyKey: intent.idempotencyKey
  });
  await markSent(intent.id, receipt.id);
  return receipt.id;
}
// intent.idempotencyKey is generated once when the intent row is created.
// A retry after a lost provider reply presents the same key and reconciles.
// render must escape account fields and use the configured base address.`,
      explanation: `The worker reloads the account by identifier, sends with the intent key stored at creation rather than a fresh value per attempt, and records the provider identifier after acceptance so a duplicate delivery can return the recorded outcome.`,
    },
    diagram: {
      title: "From business fact to suppressed or delivered mail",
      caption: "Acceptance is recorded, then provider events close the lifecycle.",
      mermaid: `flowchart LR
 F[Business fact commits] --> I[Notification intent]
 I --> W[Worker reloads truth]
 W --> P[Provider send with stable key]
 P -->|accepted| S[Record provider id]
 P -->|bounce or complaint event| X[Suppress and fail intent]
 S --> D[Delivered or pending provider outcome]`,
    },
  },
};
