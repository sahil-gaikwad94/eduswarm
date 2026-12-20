import type { TopicLesson } from "../topicLessons.js";

/**
 * Web Foundations — 15 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const webFoundations: Record<string, TopicLesson> = {
  "web-dev-web-foundations-how-the-web-works": {
    intro: `Imagine ordering from a shop you cannot see: you write down exactly what you want, a courier finds the shop address, carries your note there, waits while the shop checks its stockroom, and brings back a parcel. A web page load is that same errand, performed by programs. The browser is the customer, DNS is the directory that turns a shop name into a street address, TCP and TLS are the courier and the sealed envelope, HTTP is the order slip itself, and the server stack behind the counter — proxy, application runtime, database — is the shop, the stockroom, and the storeroom shelf.

This chapter makes you able to walk that errand layer by layer, name the layer that failed when one breaks, and price each step in round trips. Nothing later in this module — caching, performance, security headers, DevTools — makes sense until this journey is a single picture in your head.`,
    prereq: `Begin from Engineering Foundations rather than an earlier Web Foundations chapter. Recall Operating Systems for Developers: Processes, Files and Permissions, where a running process owns files and can listen at a network endpoint, and Text, Encoding and Unicode from Zero, where bytes become characters only under a stated encoding. If either idea is vague, reread those chapters first. This lesson connects such processes behind addresses, ports and encoded HTTP bytes.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Processes & ports | Know an app listens on a host:port socket | Review OS for Developers |
| Bytes & UTF-8 | Know HTTP carries encoded text/binary bytes | Review Text, Encoding and Unicode |
| URLs | Separate host, path, query, and \`#fragment\` | Run \`new URL(...)\` in DevTools |`,
    foundations: `The layer contract, stated once and used all module long. A URL such as https://shop.example.com:8443/products/42?sort=price#reviews has five parts with five different fates: scheme (https, which protocol and default port), host (shop.example.com, a name that DNS must turn into an IP address), optional port (8443 replaces the scheme default of 443), path (/products/42, the resource being asked for), query (?sort=price, request input that does reach the server), and fragment (#reviews, a client-only bookmark that never reaches the server at all). Below HTTP sit four older layers.

IP moves packets between machines across routers; ports name which program on the destination machine should receive them; an IP address plus a port pair is a socket endpoint. TCP turns the packet service into a reliable ordered byte stream between two sockets — it carries bytes, it does not understand messages, JSON, or web pages. UDP skips reliability and is used where speed matters more than guarantees, notably DNS queries and QUIC underneath HTTP/3.

TLS sits over the transport: it authenticates the server by certificate and encrypts everything after the handshake, so the HTTP conversation inside is private. HTTP itself is deliberately small: a request line or status line, headers, a blank line, and an optional body, with no memory of previous requests. State — who you are, what is in your cart — is layered back on by applications using cookies, tokens, and server-side sessions.

Two vocabulary contrasts prevent most confusion. A hostname is not an IP address: the first is a human name, the second is the network locator DNS returns. And a path is not necessarily a file path: /products/42 usually names a database row that a route handler builds on demand, not a file on disk.`,
    concepts: [
      {
        title: "Start with the address label: anatomy of a tiny URL.",
        body: `Tiny example first: open the URL https://shop.example.com:8443/products/42?sort=price#reviews in your head before any network happens. The browser parses it mechanically. Scheme https selects HTTP over TLS and the default port 443. Host shop.example.com is the only part DNS cares about.

The explicit port 8443 overrides the default and says the service on that machine listening on 8443, not 443. Path /products/42 selects the resource within that service. Query sort=price is input to the resource handler. Fragment reviews is stripped before any network activity and used locally to scroll after rendering.

JavaScript can do this same parse for you, and the result is worth seeing once: const u = new URL("https://shop.example.com:8443/products/42?sort=price#reviews"); then reading u.protocol, u.hostname, u.port, u.pathname, u.search and u.hash gives https:, shop.example.com, 8443, /products/42, ?sort=price and #reviews. Ports deserve one plain sentence: an IP address finds a machine, a port finds a program on that machine, and well-known services have conventional ports — 443 for HTTPS, 80 for HTTP, 53 for DNS. A connection refused error on an otherwise reachable host usually means the right machine answered but no program is listening on the port you asked for.`,
      },
      {
        title: "DNS: the directory that turns names into addresses.",
        body: `DNS solves one problem only: given a name such as api.example.com, return records about it, most importantly A records (IPv4 addresses), AAAA records (IPv6 addresses), and CNAME records (an alias pointing at another name, which is then resolved). It does not fetch your page, open connections, or run your code. A lookup walks a cache chain: the browser cache, then the operating-system cache or local stub resolver, then a recursive resolver (your ISPs, or a public one such as 1.1.1.1 or 8.8.8.8) which, on a cache miss, asks a root server, is referred to the .com TLD servers, is referred to the authoritative servers for example.com, and caches the answer.

Every answer carries a TTL, time to live in seconds, which bounds how long each cache may reuse it. High TTLs make changes slow to propagate; low TTLs make lookups frequent. DNS over HTTPS (DoH) encrypts the query between client and resolver, hiding it from the local network, but changes who can observe it rather than removing the lookup.

Two failure shapes matter for debugging: NXDOMAIN means the name definitively does not exist (typo, expired domain, wrong record), while a timeout means no answer arrived (resolver unreachable, network down). A successful lookup proves only that a name resolved; it says nothing about whether any server is listening.

\`\`\`widget
{"kind":"httplifecycle","preset":"waterfall"}
\`\`\`

**Try it.** Slide the network RTT from 20 ms (broadband) to 240 ms (4G mobile) and toggle TLS 1.3 vs TLS 1.2 to watch cold TTFB multiply before a single byte of HTML arrives.`,
      },
      {
        title: "IP, packets, routing, ports and NAT: delivery without meaning.",
        body: `IP delivers packets toward an address the way postal routing delivers letters toward a postcode: each router reads only the destination network part, chooses a next hop, and forwards. Your packet may cross a dozen networks, and no router on the path needs to know what a web page is. A packet is a chunk of data with addressing information attached; large transfers are split into many packets and reassembled by the transport layer at the far end.

Port numbers then demultiplex: bytes arriving at a machine are handed to the program bound to that port, and return traffic is addressed back to the ephemeral port your browser chose for this conversation. NAT, present in nearly every home router and mobile network, lets many private devices share one public address by rewriting addresses and tracking the mapping per flow — which is why the public IP your server sees for a user is often a shared carrier-grade address, not a unique machine. Firewalls sit on these boundaries and decide, by address, port, and state, which packets may pass at all.

The debugging consequence is a clean separation: routing problems fail for a whole destination regardless of port, while port problems fail for one service on a reachable machine. If ping reaches the host but the browser cannot connect, suspect the port and what listens on it, not the road.`,
      },
      {
        title: "TCP and UDP and QUIC: three ways to carry bytes.",
        body: `TCP sells three properties: connection setup before data, reliable delivery with retransmission of anything lost, and in-order delivery of a continuous byte stream. Setup is the three-way handshake: the client sends SYN, the server replies SYN-ACK, the client answers ACK — one round trip before application data can flow, during which both sides agree on initial sequence numbers. After that, every byte is numbered, the receiver acknowledges what arrived, and gaps are retransmitted, so the receiving program reads a perfect stream even though the network underneath dropped and reordered packets freely.

The crucial limitation: TCP is a byte stream, not a message queue. If you write two messages quickly, the reader may receive them merged, split, or coalesced with buffering in between; preserving message boundaries is the application protocols job, which is why HTTP framing (headers, blank line, and length or chunking) exists at all. UDP sells the opposite trade: no setup, no retransmission, no ordering — datagrams sent as-is, which suits DNS lookups (small, retryable) and real-time media.

QUIC, the transport under HTTP/3, runs over UDP but rebuilds streams, congestion control, and encryption into one handshake: multiple independent streams on one connection without head-of-line blocking, where one lost packet stalls only its own stream. HTTP/1.1 and HTTP/2 use TCP; HTTP/3 uses QUIC. The semantics above the transport — methods, status codes, headers — are the same contract in all three versions.

\`\`\`widget
{"kind":"httplifecycle","preset":"seams"}
\`\`\`

**Try it.** Break DNS, App Process, Database, and CORS one by one to link each failure directly to its exact HTTP status (\`502\`, \`504\`, \`503\`) and owning layer.`,
      },
      {
        title: "TLS: identity first, then encryption — and its honest limits.",
        body: `TLS answers two questions before any HTTP flows: is this server really the host named in the URL, and can we speak privately? For identity, the server presents a certificate: a signed statement binding its public key to a hostname list (the SAN names), issued by a certificate authority the browser trusts, forming a chain the browser verifies signature by signature. The browser checks that the chain is trusted, that today is inside the validity window, and that the requested hostname appears in the certificate — any failure is a hard stop with a full-page warning, by design, because proceeding would train users to click through attacks.

For privacy, client and server use the handshake (one round trip in TLS 1.3, two in TLS 1.2) to agree on algorithms and derive fresh symmetric session keys; everything after is encrypted and tamper-evident. Three limits keep the model honest. TLS rarely hides metadata: the destination IP address is visible to the network, DNS queries may be visible without DoH, and traffic size and timing patterns leak information even when content does not (encrypted SNI and ECH reduce the hostname leak, but adoption is partial).

TLS termination is also a real architectural seam: a CDN or reverse proxy often decrypts HTTPS at the edge and speaks a second, separate connection — sometimes plain HTTP — to your origin, so browser-to-proxy and proxy-to-origin are different hops with different certificates, timeouts, and trust. Finally, HTTPS says nothing about whether the response is correct: a 500 error page travels over a perfectly valid TLS connection.`,
      },
      {
        title: "HTTP: the small contract everything else serves.",
        body: `HTTP is a request-response contract over the secured byte stream. A request is a request line (method, target, version — for example GET /products/42 HTTP/1.1), a block of headers, a blank line, and an optional body. The response mirrors it: a status line (HTTP/1.1 200 OK), headers, a blank line, and a body.

Headers are the control panel: Content-Type says what the body is, Accept says what the client can handle, Cache-Control governs reuse, Set-Cookie plants client state, Authorization carries credentials. Methods carry semantics, not just verbs: GET retrieves without side effects; HEAD is GET without a body; POST submits data for processing and is neither safe nor idempotent; PUT replaces a representation at a known URI; PATCH applies a partial change; DELETE removes; OPTIONS asks what is allowed. Safe means no state change; idempotent means repeating the request has the same effect as doing it once — PUT, DELETE, and GET are idempotent, POST generally is not, which is why client retries of POST need idempotency keys.

Status codes communicate precisely: 201 means created (with a Location header), 202 means accepted for later processing, 301 and 308 are permanent redirects, 302 and 307 temporary, 303 forces a GET elsewhere; 400 is malformed, 401 unauthenticated, 403 authenticated but not allowed, 404 not found, 409 conflict, 422 unprocessable content, 429 rate limited; 500 is an application error, 502 a gateway received an invalid response from upstream, 503 service unavailable or overloaded, 504 a gateway timed out waiting for upstream. HTTP is stateless by design: the protocol remembers nothing between requests, so applications rebuild state per request from cookies, tokens, and sessions. Versions change transport, not meaning: HTTP/1.1 runs requests largely one at a time per connection (with pipelining mostly abandoned), HTTP/2 multiplexes many streams over one TCP connection with compressed headers, HTTP/3 moves those streams onto QUIC.`,
      },
      {
        title: "The front door and the stockroom: proxies, runtimes, and databases.",
        body: `Between the browser and your code usually stand several distinct components, each owning one job. A reverse proxy (nginx, a cloud load balancer with proxy behaviour, an edge platform) accepts the public connection, then opens its own connection to your origin — which is why there are two TLS handshakes, two timeout settings, and two places a 502 can be born. A CDN additionally caches and serves static or cacheable responses from edge locations near users.

A WAF (web application firewall) inspects requests against attack patterns and can block or challenge them before they reach you. A load balancer spreads traffic across several instances of your application so one host is not a single point of failure; it decides placement, it does not do your business logic. Behind the proxy, the runtime executes your server code: in a Node.js stack, Node is the runtime (the engine and HTTP server) and Express is a framework layered on it that matches routes and runs middleware; neither stores your data.

The database is yet another network hop, reached through a driver that maintains a pool of reusable connections — one request never opens one fresh database connection, it borrows from the pool, and pool exhaustion is itself a queueing failure. Two trust consequences follow. First, because a proxy terminates and forwards, your application sees header claims about the original client (forwarded-for chains, original protocol) that are trustworthy only if the proxy strips and sets them — trusting client-supplied forwarded headers is a classic spoofing hole.

Second, timeouts must be budgeted per hop: browser, edge, proxy, application, and database each need their own, smaller than the layer outside them, or failures surface as vague gateway errors instead of controlled ones.`,
      },
      {
        title: "From bytes to pixels, and why the second visit is faster.",
        body: `When HTML bytes arrive, the browser runs the rendering pipeline: decode the bytes (charset from the response header or a meta declaration), parse HTML into the DOM tree, parse CSS into the CSSOM, combine DOM and CSSOM into a render tree containing only visible nodes, compute layout geometry, paint pixels, then composite layers — transforms and opacity typically on the GPU compositor. Stylesheets block rendering because paint must wait for the complete CSSOM or the page flashes unstyled; synchronous scripts block the parser because executing script may read or mutate the DOM being built, so parsing pauses. deferred scripts download in parallel and run after parsing, in order; async scripts run the moment they arrive. Core Web Vitals measure this pipeline from the user side: LCP (largest contentful paint) for perceived load, INP (interaction to next paint) for responsiveness, CLS (cumulative layout shift) for visual stability.

Repeat visits are faster because every layer is allowed to remember: DNS answers are cached until their TTL, TLS sessions resume with abbreviated handshakes (TLS 1.3 resumption and 0-RTT early data), HTTP caches reuse fresh responses or revalidate stale ones cheaply with validators, and service workers can answer navigations offline. The practical debugging rule this gives you: first load slow and second load instant points at handshake and transfer costs just described; both loads slow points at the origin or the rendering pipeline. Browser origin rules sit beside this pipeline rather than inside it: CORS is the browser refusing, on behalf of the page origin, to let script read cross-origin responses unless the server opts in — which is why curl, not being a browser, succeeds where the page is blocked.

> **Common traps.** Treating every "site is down" alert as an application bug. A \`502\` means the proxy could not talk to a dead/crashed upstream; a \`504\` means the upstream hung past the gateway timeout; a CORS error while \`curl\` succeeds means the API is healthy and only browser response headers are missing.

**Quick self-check.** If \`curl https://api.example.com/items\` returns \`200 OK\` in 40 ms but the browser reports a CORS error, is the backend API broken?`,
      },
    ],
    worked: [
      {
        title: "Trace a cold HTTPS load and price it in round trips.",
        body: `Scenario: a user on a 80 ms round-trip network opens a shop page for the first time. Runnable parse first: const u = new URL("https://shop.example.com/products/42?sort=price#reviews"); console.log(u.hostname, u.port, u.pathname, u.search, u.hash); prints shop.example.com, an empty port (443 is implied by the scheme), /products/42, ?sort=price and #reviews — the fragment is already known to be local-only. Journey: (1) DNS lookup, cache miss, recursive resolver round trip — allow 1 RTT, 80 ms. (2) TCP handshake to the edge on port 443 — 1 RTT, 80 ms. (3) TLS 1.3 handshake — 1 RTT, 80 ms (TLS 1.2 costs another). (4) HTTP request, server computes, first response bytes — 1 RTT plus server work, say 80 ms of transit.

Running total before meaningful HTML: about 320 ms of pure round trips under TLS 1.3, about 400 ms under TLS 1.2, before any asset downloads or rendering. (5) HTML references CSS, fonts, the hero image and scripts; each new origin repeats steps 2–3 unless preconnected. The lesson is arithmetic, not folklore: on a 300 ms mobile RTT these same four round trips cost over a second, which is why connection reuse, HTTP/2 multiplexing on one connection, early hints, and preconnect exist. Open the Network panel waterfall on any slow load and you will see these staircase bars with your own eyes.`,
      },
      {
        title: "Name the failing layer when a page will not load.",
        body: `Work outward from the symptom, one layer at a time. Step 1, name resolution: run nslookup or dig for the hostname, or read the browser error. NXDOMAIN means the name does not exist — wrong spelling, expired registration, missing record. A timeout with no answer means the resolver path is broken — network down, DNS server unreachable.

Step 2, reachability: if DNS answers but connections time out everywhere, suspect routing or firewall — packets never reach the host. If the host answers with connection refused, the machine is there but nothing listens on that port: wrong port, or the service process is down. Step 3, TLS: if the connection opens but the browser shows a certificate interstitial, do not click through — expired certificate, wrong hostname in the SAN list, or a chain the client cannot verify; inspect the certificate dates and names.

Step 4, HTTP: connected and trusted but wrong content — now read the status code like a sentence: 404 is the origin saying this resource is not here, a redirect loop is two rules bouncing the browser forever, 502/503/504 are gateway-to-upstream failures described in the next example. Step 5, rendering: a 200 arrives but the page is blank — stop looking at the network and open the Console: an uncaught script exception during startup, a failed stylesheet, or a root element nothing ever filled. Example snippet of the mindset: a report that begins "the site is down" resolves, layer by layer, into "the API process was stopped on port 3000 while the proxy on 443 stayed up" — five minutes of layer-naming replacing an afternoon of guessing.`,
      },
      {
        title: "Tell 502, 503, 504 and 500 apart at the gateway.",
        body: `All four look like "the site broke" to a user; to an operator they point at four different owners. 500 Internal Server Error is your application speaking: the request reached your code, your code threw, and the framework returned a generic error. Look at application logs and stack traces. 502 Bad Gateway is a proxy or load balancer speaking: it contacted an upstream and got something invalid or no valid HTTP response at all — the application process is crashed, hung before writing anything, or speaking the wrong protocol on that port. Look at whether the origin process is alive and what it last logged. 503 Service Unavailable means the service knowingly refused: overloaded, draining for a deploy, in maintenance, or no healthy instances behind the balancer.

Look at instance health and capacity, not logs. 504 Gateway Timeout means the proxy waited and the upstream never answered in time — slow database query, deadlocked handler, a downstream dependency hanging; look at per-hop timings and the database pool. Concrete drill: intentionally stop the API process while leaving the proxy running — the browser shows 502, proving the edge is healthy and the origin is down. Restore the process but stop the database — requests that need data now stall until the proxy timeout turns them into 504, while a health endpoint that skips the database still answers, which tells you liveness checks must not depend on downstream stores or an orchestrator will restart healthy processes.

One-hop thinking fails here; each status names the seam between two layers, and the seam is where you look.`,
      },
      {
        title: "Why curl succeeds while the browser is blocked by CORS.",
        body: `Scenario: a fetch call from https://shop.example.com to https://api.other.example.com fails in the browser console with a CORS error, yet the same URL works instantly in curl. Nothing is broken on the server: CORS is a browser-enforced permission rule, not a server authentication mechanism. The page origin is the triple of scheme, host, and port.

Script running in one origin may send many cross-origin requests, but it may read the responses only if the API answers with the right Access-Control-Allow-Origin value for that origin (and, for credentialed requests, explicit origin plus credentials mode — never a wildcard with credentials). Requests carrying custom headers or non-simple content types trigger a preflight OPTIONS request first, which the browser sends before the real call and which must also pass. curl has no origin and no same-origin policy, so it happily shows you the payload and proves the endpoint healthy. Diagnosis therefore splits cleanly: curl verifies the API; the browser console error plus the preflight exchange in the Network panel verifies the CORS contract.

The fix lives in the API response headers for the specific trusted origins, not in browser settings, and loosening CORS to * buys you nothing security-wise for credentialed calls while advertising that any site may read your API. Keep the two ideas separate forever: CORS stops browsers from reading; authorization on the server stops everyone from acting.`,
      },
      {
        title: "Read a certificate failure without clicking through.",
        body: `A teammate hits "your connection is not private" on staging.shop.example.com while production works. The trained response is inspection, not dismissal. Check three facts. First, hostname match: the certificate SAN list must contain the exact host requested — a certificate issued for shop.example.com does not cover staging.shop.example.com unless a wildcard or explicit SAN says so, and wildcards never cover two levels deep.

Second, validity window: notBefore and notAfter against today — expired certificates are the single most common cause, usually a renewal automation silently failing weeks earlier. Third, chain completeness: browsers forgive a missing intermediate on desktop sometimes and punish it on mobile, where stricter stacks require the full chain to a trusted root. Command-line equivalents: openssl s_client -connect staging.shop.example.com:443 -servername staging.shop.example.com shows the presented chain and verification result; curl -v repeats the handshake verbosely and names the exact failure.

Two traps deserve emphasis. A certificate for the wrong name often means the request landed on the wrong virtual host (SNI routed it elsewhere), so the fix may be server configuration, not certificate purchase. And clicking through "just once" in production trains the muscle memory that loses a real interception someday — in real incidents the warning is sometimes the only honest signal in the whole system.

If the dates, names, and chain all check out on the command line but the browser still warns, suspect a local proxy or antivirus intercepting TLS on that machine.`,
      },
      {
        title: "Use a deliberate-break lab to own the whole journey.",
        body: `Build the journey once, then break each layer on purpose and watch the symptom change — this is the fastest way to make the model permanent. Lab setup: a tiny two-file stack, a static page that fetches JSON from a local API, both served on different ports. Break 1: stop the API process.

Fetch shows a network error in the page and connection refused in the Network panel; through a proxy in front, it becomes a 502. Break 2: point the page at the wrong port. Same refusal, different lesson: the host resolves and routes fine, nothing listens where the code asks.

Break 3: request a route that does not exist. Now the connection succeeds and HTTP speaks: 404 with a body your server chose. Break 4: stop the database but leave the API up. Handlers that query the database stall and eventually fail with timeouts or 500s, while a database-free health route keeps answering — proof that dependency-free liveness endpoints are a design requirement, not a nicety.

Break 5: remove the CORS headers from the API. curl still succeeds with the full payload; the browser blocks reading and logs the policy violation. Break 6: rename the host in the page to a nonexistent name. DNS fails before any connection exists, and the error moves to a different panel entirely.

After each break, write one sentence naming the layer and the owner of the fix. Six sentences later you own the map that every later module in this course hangs its details on.`,
      },
    ],
    exam: [
      {
        question: "Practice: a URL has scheme, host, port, path, query and fragment. Which parts reach the server, and which never do?",
        answer: `Practice solution: the scheme selects the protocol and default port rather than travelling as such; host (via the Host header and TLS SNI), explicit port, path and query all reach the server and determine routing and input. The fragment is stripped by the browser before any network activity and used only locally, for example to scroll to an element after rendering. Anything a backend needs must live in the path or query — a token or filter placed after the hash mark will silently never arrive.`,
      },
      {
        question: "Practice: DNS returns an IP address for a host. Does that prove the site is reachable?",
        answer: `Practice solution: no. Resolution proves only that the name system answered with records. Reachability additionally requires routing to the host, a listening process on the requested port, a successful TLS handshake with a valid certificate for that hostname, and a correct HTTP response. Each step fails with a different symptom, which is exactly why debugging proceeds layer by layer instead of treating not loading as one undifferentiated fault.`,
      },
      {
        question: "Practice: why is TCP described as a byte stream rather than a message service?",
        answer: `Practice solution: TCP guarantees ordered, reliable bytes with acknowledged sequence numbers, but it preserves no boundaries between writes. Two messages written separately may be read merged; one large write may be read in pieces. Application protocols therefore frame their own messages — HTTP with its header block, blank line, and body length or chunking — on top of the stream. Code that assumes one read equals one message breaks intermittently under load and buffering.`,
      },
      {
        question: "Practice: a browser shows 504 while curl to the origin directly answers in 40 ms. Where is the fault?",
        answer: `Practice solution: between the proxy and the origin path the user traversed — the 504 is authored by the gateway, which waited for its upstream and gave up. Because direct curl is fast, suspect the proxy-to-origin hop the browser used: wrong upstream address or port from that vantage, a proxy timeout set shorter than a legitimately slow operation, or an edge rule stalling the request. The status code is the gateway confessing, so start debugging at the gateway, not in application code.`,
      },
      {
        question: "Practice: what does HTTPS hide, and what does it still reveal?",
        answer: `Practice solution: HTTPS hides content and individual headers and bodies from network observers, and authenticates the server by certificate. It generally still reveals the destination IP address, connection timing and sizes, and — without encrypted DNS or ECH — the hostname being contacted. It also says nothing about response correctness: a 500 error page is delivered over a perfectly valid TLS session. Treat TLS as confidentiality plus server identity, not as a correctness or anonymity guarantee.`,
      },
      {
        question: "Practice: why do the browser-to-proxy and proxy-to-origin connections need separate timeouts?",
        answer: `Practice solution: they are separate TCP and possibly TLS connections with separate budgets. If the proxy waits longer for its origin than the browser waits for the proxy, users experience an abandoned load with no error and no retry signal. Each hop should time out sooner than the layer outside it, so failures convert into explicit gateway statuses (502 or 504) at the seam where they can be logged, alerted on, and attributed to the correct owner.`,
      },
    ],
    cheat: [
      "URL = scheme://host:port/path?query#fragment; the fragment never reaches the server.",
      "Hostname is a name; DNS returns A/AAAA addresses with a TTL — it fetches nothing else.",
      "IP routes packets, ports select the program, a socket is the address-plus-port endpoint.",
      "TCP = reliable ordered byte stream, no message boundaries; handshake costs 1 RTT.",
      "TLS 1.3: 1 RTT plus certificate proof of hostname; content private, metadata mostly visible.",
      "HTTP is stateless: method, headers and status carry meaning; state is layered on by apps.",
      "2xx success, 3xx redirect, 4xx client fault, 5xx server side — and 502/503/504 name the seam.",
      "CORS is a browser reading rule, not server auth; curl succeeding proves nothing about the browser.",
      "Proxy, CDN, WAF and balancer are different jobs; browser-to-origin is two separate hops.",
      "Rendering: HTML to DOM, CSS to CSSOM, then render tree, layout, paint, composite.",
      "Cold HTTPS costs roughly DNS + TCP + TLS + request RTTs; reuse and resumption repay them.",
      "Debug by naming the layer first: DNS, route, port, TLS, HTTP, render — in that order.",
    ],
    recap: `A page load is a relay race between layers with separate jobs: DNS names the machine, IP and ports deliver bytes to the right program, TCP makes those bytes reliable, TLS proves identity and encrypts, HTTP carries a stateless request-response contract, the edge and runtime and database answer it, and the browser renders the result. Name the layer and you have halved every debugging problem before opening a single tool.`,
    code: {
      title: "A raw HTTP/1.1 request, exactly as sent",
      language: "text",
      code: `GET /products/42?sort=price HTTP/1.1
Host: shop.example.com
User-Agent: curl/8.0
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: private, max-age=60

{"id":"42","name":"Keyboard","price":4999}`,
      explanation: `The request line names method, target and version; headers carry the control information; a blank line separates headers from the optional body. The response mirrors the shape. Everything the Network panel displays decoratively is this text with timing attached.`,
    },
    diagram: {
      title: "Lifecycle of a web request",
      caption: "Six seams, each separately observable and separately breakable.",
      mermaid: `flowchart TD
  U[URL typed or fetched] --> D[DNS resolves host]
  D --> T[TCP or QUIC carries bytes]
  T --> S[TLS proves identity and encrypts]
  S --> E[Edge proxy CDN balancer]
  E --> H[HTTP request reaches app]
  H --> P[Parse render paint]
  P --> R[Pixels and interaction]`,
    },
  },
  "web-dev-web-foundations-html-semantics-and-accessibility": {
    intro: `Imagine two warehouses: in the first, every shelf is labelled with what it holds; in the second, identical grey boxes are stacked by guesswork and only the packer knows which is which. A screen reader user, a search crawler, and a keyboard user all work in your warehouse. HTML semantics is the labelling system: choosing the element whose built-in meaning already says what the thing is, so every consumer — browser, assistive technology, search engine, future maintainer — reads the same label you meant.

A native button element announces itself as a button, takes keyboard focus, activates on Enter and Space, and looks focusable; a div with a click handler announces nothing and does none of those things unless you rebuild each behaviour by hand, and forget one. Accessibility is not a separate feature bolted on afterwards; it is the measurable result of semantic choices made correctly the first time. This chapter covers landmarks, headings, forms, names and states, keyboard and focus behaviour, text alternatives, and the ARIA rules that keep well-meaning developers from making pages worse.`,
    prereq: `Recall How the Web Works, where arriving HTML bytes are parsed into a DOM tree and then rendered. The single idea to carry forward is that the DOM element for a control is the object other programs, including assistive technology, can inspect. If the parse step feels unfamiliar, reread How the Web Works before this chapter. Everything here asks which element meaning the browser already attaches to each node in that tree.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| DOM tree | Know HTML parses into a tree of elements | Inspect the Elements tab in DevTools |
| Forms | Use \`<input>\`, \`<label>\`, and \`<button>\` | Link \`<label for="id">\` to \`id\` |
| Keyboard nav | Test a page using only \`Tab\`, \`Enter\`, \`Esc\` | Unplug your mouse for 60 seconds |`,
    foundations: `The document model: elements nest into a tree, and every element carries implicit semantics — a button is a button to every browser and assistive technology, a div is nothing at all. Landmark structure gives the page regions that assistive technology exposes as navigable landmarks: header (introductory banner for the page or a section), nav (navigation blocks), main (the primary content, exactly one per page), section (a thematic grouping that should carry an accessible name when there are several), article (self-contained content that could stand alone, such as a post or product card), aside (tangential content), footer (closing information), and figure with figcaption for media plus caption. Headings form the outline: one h1 stating the page topic, then h2, h3 and deeper in order, never skipping levels to get a visual size.

Lists, tables, and paragraphs carry their own semantics and should be used when the content is genuinely a list, table, or paragraph. Forms are where semantics pay rent daily: every control needs a programmatically associated label (a label element whose for attribute matches the control id, or a wrapping label), related controls are grouped with fieldset and legend, errors are associated with the field by aria-describedby and flagged with aria-invalid, and required state is conveyed in text, not colour alone. Native validation attributes and autocomplete tokens (email, current-password, postal-code, name, tel) exist so browsers and password managers can help the user.

ARIA, the Accessible Rich Internet Applications layer, fills gaps HTML cannot express — custom widgets, live regions, dynamic states — under one governing rule: no ARIA is better than bad ARIA, and native elements beat ARIA reimplementations every time. Keyboard operability is the final foundation: everything interactive must be reachable, operable, and visibly focused using the keyboard alone, with focus order following a sensible reading order.`,
    concepts: [
      {
        title: "Tiny example first: the labelled shelf versus the grey box.",
        body: `Consider the call to action on a pricing page. Version one is a div with class cta and a click handler. It renders correctly, a mouse user clicks it, and the developer marks the feature done. Now audit it as three other users. A keyboard user tabs through the page: the div is never reached, because divs are not focusable by default.

A screen reader user encounters the page content: the div has no role and no name, so the call to action is invisible in the elements list — if the text is even read in flow, it reads as plain text, not as something you can activate. A crawler or voice-control user fares no better. Version two changes one word of markup: the same element becomes a button element with type button.

Instantly it is focusable, Enter and Space activate it, assistive technology announces button plus its text content as the accessible name, and the browser supplies a focus outline. Nothing about the visual design changed; everything about who can use it did. The general law this tiny example teaches: semantics is not decoration or SEO folklore, it is the API contract between your markup and every other program that consumes the page.

Reach for div and span only when the content genuinely has no meaning beyond grouping and styling — and the moment an element must be activated, navigated to, edited, or described, there is almost always a native element whose meaning matches.`,
      },
      {
        title: "Landmarks: the regions assistive technology navigates by.",
        body: `Landmarks are the rooms of the warehouse. The banner header, navigation nav, main, complementary aside, and contentinfo footer are implicit landmarks, and screen readers let users jump landmark to landmark the way sighted users jump visually from region to region. Rules that keep landmarks honest: exactly one main per page or view, containing the primary content and not repeated site furniture.

Multiple nav elements (a primary nav and a breadcrumb nav, for instance) each need a distinguishing accessible name, usually via aria-label, or the landmark list becomes a row of identical doors. A section element becomes a region landmark only when it has an accessible name, typically from its heading via aria-labelledby; unnamed sections are harmless grouping, named ones are navigation. Article suits content that makes sense syndicated on its own — a blog post, a comment, a product card in a catalogue.

Do not sprinkle landmarks decoratively: a page whose every block is an aside or nav teaches users the map is lying. The test is a screen reader landmark list: reading it aloud should sound like a sensible table of contents for the page — banner, navigation, main, complementary — in order, each name saying which one it is.

\`\`\`widget
{"kind":"csslayout","preset":"a11y"}
\`\`\`

**Try it.** Toggle between \`<button type="button">\` and \`<div onClick>\` to compare their accessibility role, keyboard Tab reachability, and Enter/Space activation.`,
      },
      {
        title: "Headings are the table of contents everyone reads first.",
        body: `Screen reader users press a heading key to hop from heading to heading; many never read top to bottom at all, they skim the heading list the way you skim bold text. That makes heading order a navigation API, not a styling choice. One h1 per page or view states the topic.

Section headings descend in order: h2 for the sections under the topic, h3 under those, and so on, with no level skipped — jumping from h1 to h3 announces a subsection of a section that was never introduced. Choose heading level by meaning, then style by CSS to whatever size the design wants; the h3 that merely looks small belongs at h2 in markup and small in CSS. Every heading should make sense read in isolation, because in the heading list that is exactly how it will be read: "Pricing", then "Plans", then "Annual billing", rather than "Click here" or a repeated "Overview" eight times.

The same discipline pays twice: search engines use headings as a relevance outline, and sighted skimmers use them the same way. A practical review habit: extract the heading list with any tool and read only that. If the outline alone cannot summarise the page, the markup hierarchy is wrong no matter how good the pixels look.`,
      },
      {
        title: "Forms: labels, groups, errors and autocomplete done properly.",
        body: `A form control without a programmatic label has no accessible name, and therefore, to assistive technology, no identity. The fix is a label element whose for attribute equals the control id — clicking the label focuses the control, and the screen reader announces the label text when the control receives focus. Placeholder text is never a label: it vanishes as soon as the user types, it fails contrast in most browsers, and it is not announced reliably.

Wrap-or-for both work; explicit for-association is the clearest for errors and styling. Group related controls with fieldset and legend — a radio group for delivery method, checkboxes for notification channels — because legend names the group the way a heading names a section. Errors must be associated, not just coloured: the invalid control gets aria-invalid true, an error text element with a stable id, and aria-describedby pointing at that id so the message is read with the field; on failed submission, focus moves to the first invalid field and a summary with links to each problem field is presented.

Remember the associated-descriptor can reference multiple ids, for example a hint plus an error. Required state should be text (the word required, or a legend explaining the asterisk) because colour alone is invisible to blind users and to many sighted ones. autocomplete tokens are semantics for machines that help: email for the email field, current-password and new-password keep password managers accurate, postal-code, country-name, given-name and family-name, tel, and street-address variants all exist. Finally, input types carry meaning — type email, tel, number, date and url summon the right mobile keyboards and validation — so prefer the right type over a generic text field with custom coaching.`,
      },
      {
        title: "ARIA: a precision instrument with five rules of engagement.",
        body: `ARIA exists to name, describe, and assign roles and states to things HTML cannot express natively. Used well it enables custom tabs, tree views, comboboxes, dialogs, and live announcements. Used as decoration it actively breaks pages. The five rules cover nearly every failure.

Rule one: if a native element does the job, use it — changing a button into a div with role button forces you to reimplement focus, keyboard activation, and state announcement, and almost everyone forgets one. Rule two: every interactive element needs an accessible name; an icon button without a text label or aria-label is a mystery box. Rule three: all ARIA interactive controls must be keyboard operable, following the patterns for their widget type.

Rule four: never hide focusable content — aria-hidden true on a subtree containing focusable elements strands keyboard users on invisible controls, and browsers warn about exactly this. Rule five: do not change native semantics without cause; adding a redundant role to a native element at best does nothing and at worst overrides correct behaviour in some assistive technologies. The working vocabulary is small: roles (tab, dialog, alert, status, navigation where needed), states (aria-expanded, aria-selected, aria-checked, aria-invalid, aria-busy), and relationships (aria-labelledby for naming from visible text, aria-describedby for description, aria-controls for owned elements, aria-live for announcing changes without moving focus).

A reliable smell test: if you are typing role attributes to recreate a button, link, checkbox, or list, stop and use the element.`,
      },
      {
        title: "Keyboard and focus: the contract dialogs and pages must keep.",
        body: `Keyboard operability has three clauses: reachable, operable, and visibly focused. Reachable means every interactive element appears in the tab order at a sensible position — tab order follows DOM order by default, which is one more reason DOM order must be logical; positive tabindex values that reorder focus are almost always a bug, restricted to rare composite widgets. Operable means the expected keys work: Enter and Space activate buttons, arrows move within radio groups, menus, and tabs, Escape closes dialogs and menus.

Visibly focused means a clear focus indicator on every stop; removing outlines without a strong replacement fails keyboard users outright, while a custom indicator (an outline or box-shadow change on focus-visible) is fully acceptable — test it, because focus-visible exists precisely to style keyboard focus without punishing mouse users. A skip link placed first in the DOM, pointing at the main landmark, lets keyboard and screen reader users bypass repeated navigation on every page — a two-line feature with outsized daily value. Dialogs have a stricter contract: on open, remember the trigger element, move focus into the dialog, keep Tab cycling inside while it is open, mark the background inert or hidden from assistive technology, and on close restore focus to the trigger.

Single-page applications must honour the same logic on route change: update the document title, announce the new view, and move focus to the main landmark or its heading, otherwise keyboard users are silently dumped at the top of a page they cannot see changed.`,
      },
      {
        title: "Text alternatives: alt, link purpose, and meaning in the name.",
        body: `Every meaningful image needs a text alternative that conveys its purpose, not its file format. The alt attribute is for images in content: describe the information or function — a chart sidelined in a paragraph gets the data insight, a logo linking home gets the destination brand plus purpose from its link context. Decorative images (a flourish, a spacer, a background texture repeated in markup) get empty alt text, which tells assistive technology to skip them; missing alt is the failure, because browsers may then announce the filename.

There are four image species and each has a rule: informative images get descriptive alt; functional images (icons inside buttons and links) get alt naming the action, or empty alt when the text label beside them already names it; decorative images get empty alt; images of text should be avoided, and when unavoidable the alt repeats the text. Link purpose is the twin rule: links must make sense out of context, because screen reader users navigate by link list. "Read more" repeated nine times is nine identical doors; "Read the pricing guide" is nine useful ones. The same logic applies to icon-only buttons, which need aria-label text, and to the accessible name of any control: name means the label the user hears and, for voice control users, the words they speak to activate it — so visible label text should be part of the accessible name, or voice commands will miss.

Captions for media, described audio for video that carries information visually, and transcripts for audio complete the text-alternative family.`,
      },
      {
        title: "Perceivable and robust beyond semantics: contrast, zoom, targets, status.",
        body: `Semantics make content understandable to software; these additional properties make it usable by people. Colour contrast: normal text needs a contrast ratio of at least 4.5 to 1 against its background (the widely used mid-grey 767676 on white sits at about 4.54 to 1 and passes, while 777777 at about 4.48 to 1 just fails — small hex differences cross legal lines), large text at least 3 to 1, and interface components and focus indicators at least 3 to 1. Never use colour as the only carrier of meaning: the required field needs text, the error needs words, the chart needs labels or a data table.

Zoom and reflow: content must survive 200 percent zoom and a 320 CSS pixel wide viewport without two-dimensional scrolling for reading tasks — relative units and flexible layouts mostly deliver this for free, fixed pixel heights and overflow hidden destroy it. Target size: WCAG 2.2 sets a minimum of 24 by 24 CSS pixels for pointer targets with spacing exceptions, while platform guidance recommends 44 to 48 pixels for comfortable tapping; dense desktop toolbars are the usual violators. Status messages: async results must be announced without moving focus — a live region with polite verbosity for confirmations such as saved, and assertive (or the alert role) reserved for errors needing immediate attention.

Motion respects prefers-reduced-motion, covered in the CSS architecture chapter. Finally, robustness means the page still works when technologies fail: content readable with CSS off, forms submittable in principle, and no information locked inside canvas or images alone. Test like a user: keyboard only, zoomed, with forced colours, and with a screen reader heading list — four cheap passes that catch what code review cannot see.

> **Common traps.** Using \`placeholder\` text instead of a real \`<label>\`, or slapping \`role="button"\` onto a \`<div>\` without \`tabindex="0"\` and \`Enter\`/\`Space\` handlers. Native HTML gives you focus, keyboard activation, and screen-reader announcements for free.

**Quick self-check.** Why does \`<div onClick={save}>Save</div>\` fail keyboard-only and screen-reader users even when it looks identical to a styled \`<button>\`?`,
      },
    ],
    worked: [
      {
        title: "Rebuild a fake button into a real one.",
        body: `Before: <div class="cta" onclick="learnMore()">Learn more</div> — mouse-only, invisible to assistive technology, unreachable by keyboard. After, the same visuals with honest semantics: <button class="cta" type="button" onclick="learnMore()">Learn more</button>. Audit the change clause by clause: Tab now reaches it; Enter and Space both activate; screen readers announce Learn more, button; focus is visible by browser default; inside a form, type button prevents accidental submission.

Cost: one word of markup. If a component truly cannot be a button (for example a link-styled navigation anchor), the honest equivalent is an anchor element with an href, which focus and activation behaviour come free with. The div version is not a shortcut; it is a permanent support ticket.`,
      },
      {
        title: "Wire an accessible error summary for a signup form.",
        body: `Markup pattern: each field pairs label and input by id, and carries an error paragraph that starts empty. In HTML shape: <label for="email">Email</label> <input id="email" type="email" autocomplete="email" aria-describedby="email-hint email-error"> <p id="email-error"></p>. On failed submit, JavaScript fills <div id="summary" role="alert" tabindex="-1"><h2>2 problems</h2><ul><li><a href="#email">Email is not a complete address</a></li>...</ul></div>, sets aria-invalid="true" on both fields, writes the same field-level messages into the error paragraphs, moves focus to the summary, and preserves everything the user typed.

Flow for a screen reader user: submit, hears the alert and count, follows the first link straight to the field, hears the label, the invalid state, and the described error in one pass. The summary-with-jump-links design also serves sighted users who skim — the same feature, two audiences, one implementation.`,
      },
      {
        title: "Make a dialog trap, hide the background, and restore focus.",
        body: `Behavioural contract, then code. On open: store document.activeElement as returnFocus; move focus to the dialog heading (tabindex="-1") or first control; set the background container inert so neither keyboard nor assistive technology can wander behind the overlay. While open: a keydown handler on the dialog intercepts Tab and Shift-Tab at the first and last focusable elements and wraps focus around; Escape closes.

On close: remove inert, restore focus to returnFocus. Minimal shape: <div class="backdrop"><div role="dialog" aria-modal="true" aria-labelledby="dlg-title"><h2 id="dlg-title" tabindex="-1">Delete project?</h2><button>Cancel</button><button>Delete</button></div></div>. The native dialog element with showModal implements most of this contract for free and should be the first choice in modern browsers; the manual pattern remains necessary for custom overlays.

Test by keyboard alone: open, tab a full cycle both directions, escape out, confirm focus lands back on the trigger — if any step strands you, the dialog is not done.`,
      },
      {
        title: "Repair a heading outline that was sized by eye.",
        body: `Before: a page whose outline, extracted, reads h1 "Acme", h3 "Features" (styled large), h2 "Guarantee" (styled small), h5 "Free shipping", with banner text in h1-sized spans. Screen reader heading list sounds like nonsense and skimmers cannot tell hierarchy from font size. After: <h1>Acme project plans</h1> <h2>Features</h2> <h3>Free shipping</h3> <h2>Guarantee</h2>, with CSS assigning the visual sizes freely — the h3 carries the inline small style, the h2 carries the large one.

Verification is one extraction: headings in order now read topic, section, subsection, section, forming a true outline. Nothing visual had to change except honesty. The repair pattern generalises: write the outline first as a numbered list, then mark up to match it, then style.`,
      },
      {
        title: "Build tabs the ARIA way, by hand, once — then prefer native.",
        body: `Tabs are the legitimate ARIA use case HTML cannot express natively. Skeleton: <div role="tablist" aria-label="Billing views"><button role="tab" id="tab-m" aria-selected="true" aria-controls="panel-m">Monthly</button><button role="tab" id="tab-y" aria-selected="false" tabindex="-1" aria-controls="panel-y">Yearly</button></div> paired with <div role="tabpanel" id="panel-m" aria-labelledby="tab-m" tabindex="0">...</div>. Obligations that come with the roles: only the selected tab is in the tab order (the other carries tabindex -1), Left and Right arrows move between tabs and activate per the chosen pattern (automatic activation on arrow, or manual with Enter), Home and End jump to the ends, and aria-selected flips with the visible panel.

This widget has more keyboard law than the div-button ever did, which is the point: ARIA buys capability at the price of obligations. Ship it only when the pattern is truly tabs; for simple view switching, plain buttons with aria-pressed or links are simpler and correct.`,
      },
      {
        title: "Run a four-pass accessibility audit on one page.",
        body: `Pass one, keyboard only: unplug the mouse mentally — tab the whole page, operate every control, confirm a visible focus indicator at every stop, dialogs trap and restore, and the skip link reaches main on the first Tab. Pass two, heading and landmark list: open the screen reader rotor or an outline extractor; the list should read like a sensible contents page with one h1, ordered levels, and named landmarks. Pass three, names audit: list every link and button — icon buttons labelled, links meaningful out of context, form controls all labelled with autocomplete where relevant.

Pass four, zoom and contrast: set 200 percent zoom and a narrow 320 pixel width, confirm no clipped content and no two-dimensional scrolling for reading; check text contrast against the 4.5 to 1 line (the 767676-on-white pair passes at about 4.54 to 1) and confirm meaning is never colour-only. Record failures as markup defects with element references, not vibes: "checkout discount button, div, unreachable by Tab" is actionable in a way "accessibility is bad" is not. Four passes, under an hour, catches the large majority of real defects automated scanners miss — scanners cannot judge whether alt text is meaningful, only whether it exists.`,
      },
    ],
    exam: [
      {
        question: "Practice: why does a label element paired by for and id beat placeholder text on an input?",
        answer: `Practice solution: the label is programmatically associated, so clicking it focuses the control and screen readers announce it as the control name, persistently. Placeholder text disappears on typing, is not reliably announced, and usually fails contrast — the field loses its identity at the exact moment the user is filling it. Placeholders may hint at format, but the label carries identity, and hint text still needs its own described-by association when it matters.`,
      },
      {
        question: "Practice: when is ARIA the right tool, and when does it make a page worse?",
        answer: `Practice solution: ARIA is right when HTML has no native equivalent — tabs, trees, comboboxes, dialogs in older codebases, and live regions for dynamic announcements. It makes pages worse when applied over native semantics: a role on a div recreates a widget incompletely, redundant roles override correct native behaviour, and aria-hidden on focusable content strands keyboard users. The governing rule is native first, ARIA second, and every ARIA widget inherits the full keyboard and naming obligations of its pattern.`,
      },
      {
        question: "Practice: what three things must happen to focus around a modal dialog?",
        answer: `Practice solution: on open, focus moves from the trigger into the dialog (heading or first control) and the background becomes unreachable; while open, Tab and Shift-Tab cycle within the dialog; on close, focus returns to the element that opened it. Skipping the restore step dumps keyboard users at the document body with no visible focus and no announcement of where they are. Focus management is part of the dialog contract, not polish.`,
      },
      {
        question: "Practice: a page uses an h4 styled huge for the main title and an h1 styled tiny for a footnote. What breaks?",
        answer: `Practice solution: the heading outline — the navigation structure assistive technology and skimmers actually use — now claims the footnote is the topic and the title is a subsection, possibly skipping levels. Visual size is CSS work; heading level is document structure. The repair costs nothing visually: assign levels by meaning in outline order and let classes set the sizes.`,
      },
      {
        question: "Practice: why must an error message be connected with aria-describedby rather than only shown in red text?",
        answer: `Practice solution: colour conveys nothing to blind users and misses many sighted ones, and an unassociated message is not read when the field receives focus. aria-invalid flags the state, aria-describedby links the field to its error text so the message is announced together with the label, and focus plus a summary with jump links make recovery navigable. Red text is decoration; association is communication.`,
      },
      {
        question: "Practice: what is wrong with giving every nav landmark the same accessible name?",
        answer: `Practice solution: landmarks exist so assistive technology users can jump between differently named regions and recognise them in the landmark list. Multiple unnamed or identically named nav elements produce a list of indistinguishable doors, defeating the mechanism. Give repeated landmark types distinguishing names (for example Primary and Breadcrumb) via aria-label, and keep exactly one main landmark per view.`,
      },
    ],
    cheat: [
      "Native element first: meaning, focus, keys and name come free; div is nothing.",
      "One main landmark; name repeated landmarks; landmarks are the room map.",
      "Headings: one h1, ordered levels, no skipping for size — outline is navigation.",
      "Every control: label by for/id, autocomplete token, hint and error described-by.",
      "Errors: aria-invalid plus linked text, summary with jump links, focus first error.",
      "ARIA rule zero plus five rules: native first, names everywhere, focusable never hidden.",
      "Keyboard: reachable, operable, visible focus; skip link first; no positive tabindex games.",
      "Dialogs: focus in, trap inside, background inert, restore focus on close.",
      "Alt by image purpose: informative described, decorative empty, functional named.",
      "Links make sense out of context; visible label words belong in the accessible name.",
      "Contrast 4.5 to 1 text, 3 to 1 large and components; never colour alone.",
      "Audit four ways: keyboard, outline list, names list, zoom 200 percent at 320px.",
    ],
    recap: `HTML semantics is labelling: landmarks give orientation, headings give the outline, labels and error associations give forms identity, native elements give behaviour for free, and ARIA fills only the gaps HTML cannot express. Accessibility is what you measure afterwards — keyboard operability, visible focus, contrast, zoom survival, and names that make sense read aloud by machine.`,
    code: {
      title: "Accessible settings form skeleton",
      language: "html",
      code: `<form id="prefs" novalidate>
  <div id="summary" role="alert" tabindex="-1" hidden></div>
  <fieldset>
    <legend>Notifications</legend>
    <input id="email-alerts" type="checkbox" name="alerts" checked>
    <label for="email-alerts">Email me weekly</label>
  </fieldset>
  <label for="contact-email">Email</label>
  <input id="contact-email" type="email" autocomplete="email" aria-describedby="email-error">
  <p id="email-error"></p>
  <button type="submit">Save preferences</button>
</form>`,
      explanation: `Fieldset and legend name the group, the label associates by id, the error paragraph is wired with aria-describedby, and the alert summary receives focus on failure. The novalidate attribute is only honest because the script implements the full error flow.`,
    },
    diagram: {
      title: "Document outline as a navigation map",
      caption: "Landmarks and headings: the structure every consumer traverses.",
      mermaid: `flowchart TD
  H1[H1 page topic] --> NAV[Nav landmark named]
  H1 --> M[Main landmark once]
  M --> S1[H2 section]
  S1 --> A1[H3 subsection]
  M --> AS[Aside complementary]
  M --> F[Footer contentinfo]`,
    },
  },
  "web-dev-web-foundations-css-layout-and-responsive-design": {
    intro: `Think of CSS layout as arranging furniture in rooms whose walls move. The browser hands you a stream of boxes — every element generates one — and layout is the negotiation over how much space each box gets, where it sits, and what happens when the room shrinks from a widescreen monitor to a phone held in one hand. Responsive design is simply making that negotiation survive every room size without a separate layout per size.

The mental shift that unlocks all of it: you rarely dictate exact pixels; you state constraints — minimums, fractions, alignment, gaps — and the layout engine solves for the rest in each container. This chapter covers the box model and its one global fix, normal flow and display types, positioning, the cascade that decides which rule wins, Flexbox for one-dimensional distribution, Grid for two-dimensional structure, fluid units and container queries, and media handling that reserves space instead of shuffling it.`,
    prereq: `Recall HTML Semantics and Accessibility, where elements nest into a tree and carry identity through tags, classes and identifiers, and How the Web Works, where CSS becomes a CSSOM matched against that DOM. Carry forward one idea: styling selects existing tree nodes and then assigns each matched box geometry. If tree nesting or CSSOM matching is vague, reread HTML Semantics and Accessibility first, then return here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Box model | Know content, padding, border, and margin | Always set \`box-sizing: border-box\` |
| Specificity | Order ID > class > element selectors | Avoid \`!important\` wars |
| Responsive units | Use \`rem\`, \`%\`, \`fr\`, and \`clamp()\` | Avoid fixed pixel widths on containers |`,
    foundations: `Every element generates a box built from content, padding, border, and margin, in that nesting order. With the default content-box sizing, width and height size only the content, so a card declared 300px wide with 20px padding and a 2px border actually occupies 344px — the classic overflow that box-sizing: border-box ends by making the declared size include padding and border, which is why applying it to all elements is the first line of every serious stylesheet. Margins sit outside the border; vertical margins of adjacent in-flow block siblings collapse to the larger single value rather than adding, while margins never collapse inside flex or grid containers, nor across padding, borders, or block formatting contexts.

Display determines the box's manners: block boxes stretch to fill the available width and stack vertically; inline boxes flow inside text, ignore width and height, and size to their content; inline-block combines flow with block sizing; flex and grid turn the element into a layout system for its children; none removes the box entirely. Positioning refines placement: static is normal flow; relative offsets an element from its flow position while reserving the original space; absolute removes it from flow and positions against the nearest positioned ancestor; fixed pins to the viewport; sticky flows normally until a scroll threshold, then sticks. The cascade resolves every property conflict in a fixed order: origin (browser defaults, then user styles, then author styles, with important author rules inverted to the front), then cascade layers (later layers beat earlier ones regardless of specificity), then specificity (inline style, then count of ids, then classes attributes and pseudo-classes, then types and pseudo-elements), then source order for ties.

Inherited properties (colour, font, line-height, visibility) pass computed values down the tree; most layout properties do not inherit and reset per element — the exceptions people trip on are box-sizing does not inherit either (hence the universal selector) while font-size inheritance is relative to the parent, which is what makes em compounding work. Units: px is absolute pixels; rem is the root element's font size and therefore respects user settings; em is the parent's font size; percentages refer to the containing block (width-related for margins and padding, a famous trap); vw and vh are viewport percentages, with the small and large variants svh/lvh for mobile browser chrome that resizes; ch is the width of the zero glyph, ideal for measure; fr exists only inside grid track sizing. The viewport meta declaration width=device-width with initial-scale=1 is mandatory for sane mobile rendering; without it phones lay out at a desktop-width canvas and shrink the whole page.`,
    concepts: [
      {
        title: "Tiny example first: the 344-pixel card and the disappearing margin.",
        body: `Tiny example: a stylesheet declares a card width of 300px, padding of 20px, and border of 2px, then a parent 320px wide overflows it. Nothing is mis-rendered — the card is faithfully 300 plus 40 plus 4 equals 344px wide under content-box arithmetic. One declaration changes the religion: box-sizing: border-box makes 300px mean the total footprint, padding and border carve inward, and the overflow vanishes.

Second tiny example, same stylesheet: two stacked paragraphs each have margin of 24px, and the gap between them measures 24px, not 48 — vertical margins collapse to the larger value. Wrap the paragraphs in a flex column or grid container and the gap becomes 48px, to the astonishment of everyone who learned margins as additive. Neither behaviour is a browser bug; both are specified, and both disappear from your mental model the moment you internalise them: border-box everywhere, expect collapsing in normal flow, no collapsing in flex or grid, and use gap instead of child margins inside modern containers so spacing belongs to the container and cannot collapse, double, or leak.`,
      },
      {
        title: "The cascade: origins, layers, specificity, order — in that order.",
        body: `When two rules set the same property on the same element, the winner is decided mechanically. First, origin and importance: normal author styles beat user normal styles beat browser defaults; but author important declarations reverse the race against inline important styles — the practical lesson is that important is a layer of its own, best reserved for utility overrides and never used as a first resort, because fighting it requires ever-stronger important. Second, cascade layers: rules in a later-declared layer beat rules in an earlier layer regardless of specificity, which is the modern escape from specificity wars — declare reset, base, components, then utilities, and a utility class with modest specificity reliably beats a component rule with high specificity.

Third, specificity: a tuple comparing inline style (1,0,0,0), id selectors, class-level selectors (classes, attributes, pseudo-classes), and type selectors — so an id (1,0,0) beats eleven classes (0,11,0) because comparison is lexicographic by component, not arithmetic sum. Fourth, source order breaks exact ties: later wins, which is why file organisation is a real predecency decision. Inheritance is the quiet fifth mechanism: properties such as colour and font inherit the parent's computed value when no rule applies, while width and margin start from their initial values on every element.

Knowledge of this ladder converts "why is my style not applying" from superstition into arithmetic: find the competing declaration, compare origin, layer, specificity, then order, and change exactly one rung.

\`\`\`widget
{"kind":"csslayout","preset":"layout"}
\`\`\`

**Try it.** Switch \`justify-content\` between \`flex-start\`, \`center\`, and \`space-between\` to see how Flexbox distributes leftover main-axis space.`,
      },
      {
        title: "Normal flow, display, and positioning: who occupies space.",
        body: `Normal flow is the default layout algorithm: block boxes stack vertically inside their containing block, inline boxes flow along text lines, and content sizes containers before containers size content. Display types choose the algorithm for children: block and inline for flow; flex and grid systems described next; inline-block when you want a box that sizes to content yet respects width, height and margins inside a line — historically for button rows before flexbox made it mostly unnecessary. The none display value removes the element from the box tree entirely (unlike visibility hidden, which keeps its space).

Positioning then answers a different question, where the box sits relative to flow. Static participates fully. Relative keeps the flow slot and visually offsets by top/left and friends — useful for nudging badges. Absolute removes the box from flow and anchors to the padding box of the nearest ancestor with a non-static position (or the initial containing block if none exists), which is the mechanism behind dropdowns, tooltips, and badges pinned to cards; forget the positioned ancestor and the box anchors to the page, a rite-of-passage bug.

Fixed anchors to the viewport — headers, scroll-top buttons — and inherits viewport quirks such as mobile URL bars. Sticky is the hybrid: it flows normally until its scroll container reaches the specified inset, then behaves fixed until its parent scrolls past. Overflow clipping, z-index stacking contexts (created by positioned elements with z-index, opacity below 1, transforms, and friends), and pointer behaviour all interact with these choices, but the organising question stays simple: does this box occupy flow space, and relative to what is it placed?`,
      },
      {
        title: "Flexbox: distributing space along one axis.",
        body: `A flex container lays its items along a main axis defined by flex-direction (row by default, column being the common vertical stack), with a perpendicular cross axis. Two families of properties follow. Container properties distribute free space and alignment: justify-content spreads items along the main axis (flex-start, flex-end, center, space-between adding space only between items, space-around adding half-spaces at the edges, space-evenly equalising all gaps), align-items aligns items on the cross axis (stretch, flex-start, center, baseline), align-content distributes whole wrapped lines when flex-wrap is on, and gap puts uniform gutters between items and lines that no margin hack can match.

Item properties govern sizing: flex-grow distributes leftover main-axis space proportionally, flex-shrink surrenders space proportionally when overflowing, and flex-basis sets the starting main size before grow or shrink — the shorthand flex: 1 1 0% (usually written flex: 1) means equal shares of whatever space exists, the single most-used recipe for equal columns. align-self overrides cross alignment per item; order visually reorders items without changing DOM order, which is legitimate for visuals and dangerous for keyboard and screen reader order, since focus follows the DOM. Flexbox shines wherever content drives size along one line: navigation bars, button rows, form controls with a submit button, card internals (column direction with the body growing so footers pin to equal heights), and centering one item. wrapping plus a basis such as 240px gives reflow to multiple lines, but true two-dimensional track alignment belongs to Grid.`,
      },
      {
        title: "Grid: defining tracks in two dimensions.",
        body: `Grid inverts flex: instead of distributing items, you define the track system first — columns and rows — then place items into cells. Track sizing vocabulary: fixed lengths, percentages, auto (content-sized), min-content and max-content, minmax(min, max) bounding a track, repeat() generating patterns, and fr units dividing free space proportionally after fixed tracks and gaps are subtracted. The canonical responsive pattern is grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)) with a gap — as many columns of at least 260px as fit, each stretched equally, collapsing to one column on narrow screens with zero media queries; auto-fill keeps empty tracks where auto-fit collapses them, a distinction that matters when items should not stretch into vacated tracks.

Named template areas let you draw the layout in ASCII — rows of names for header, sidebar, content — making page structures readable at a glance and trivially rearranged at breakpoints. Placement: grid-column and grid-row with line numbers or the span keyword (grid-column: span 2 makes an item cross two tracks), and explicit placement by area name. Alignment has two tiers: justify-items and align-items position items inside their cells, while justify-content and align-content position the whole grid inside its container when tracks do not fill it.

Gap separates tracks without margins. Subgrid, increasingly supported, lets a card's children align to the parent grid tracks — the fix for card rows whose titles and footers drift out of alignment. Rule of thumb: page shells, dashboards, galleries, and anything where rows and columns must align across items are Grid; single-line distribution inside a component is Flexbox; real layouts nest them, Grid outside and Flex inside cards.`,
      },
      {
        title: "Responsive strategy: breakpoints by content, fluid by default.",
        body: `Responsive design starts from the observation that the device zoo is infinite and your breakpoints are finite, so breakpoints belong to content, not to product names: the layout changes where the design breaks, discovered by resizing until rubble, typically landing in the 30 to 40em range for single-column stacking, around 48em for two-column arrangements, and 64 to 80em for wide multi-column shells. Mobile-first authoring writes the small-screen layout as the base and layers min-width media queries upward — the cascade then guarantees older or simpler engines degrade to the mobile layout rather than to nothing. Fluid techniques reduce breakpoint dependence entirely. clamp(minimum, preferred, maximum) bounds a value between floors and ceilings while letting the middle track the viewport: font-size: clamp(1rem, 0.5rem + 2vw, 1.5rem) computes 1rem at a 375px viewport (preferred 0.969rem is clamped up), about 1.46rem (23.4px) at 768px, and caps at 1.5rem (24px) by 1024px and beyond — verified arithmetic, smooth at every width.

Container queries (@container with a named or anonymous container) finally let a component respond to its own space rather than the viewport: a card restyles when its sidebar narrows it, regardless of the overall page width, with container length units (cqw) shrinking to fit. Relative units carry accessibility: rem respects the user's root font-size preference, em compounds through nesting (powerful for components, surprising in grids), and percentages for padding and margin refer to container width on all sides — usually what you want, occasionally a trap. Modern viewport units svh, lvh and dvh solve the mobile URL-bar resize jump: svh is the small (chrome visible) height, lvh the large, dvh tracks the current visible height for app-like shells.`,
      },
      {
        title: "Images and media inside layouts: reserve space, then fit.",
        body: `Media breaks layouts in two ways: oversized files and unreserved space. The layout half has three moves. First, constrain: max-width 100 percent with height auto lets an image shrink to its container while preserving aspect ratio, the baseline rule for every content image.

Second, reserve: declare width and height attributes matching the intrinsic ratio (modern browsers use them to compute aspect-ratio before any bytes arrive), or set an explicit aspect-ratio in CSS for containers and embeds — the box exists at first layout, so late-loading media causes no cumulative layout shift. This matters most for user uploads of unknown dimensions: extract dimensions at ingest, store them, emit them at render. Third, fit: object-fit controls how replaced content fills its box — cover crops to fill (hero images, thumbnails), contain letterboxes without distortion (product shots), fill stretches (rarely wanted), none keeps natural size; object-position chooses the focal point of the crop.

Background images have no box of their own and no alt text, so meaningful imagery belongs in image elements and decorative treatment in backgrounds. Video embeds use an aspect-ratio wrapper (16/9 is canonical) with the video absolutely filling it, or the native video element with declared dimensions. When these three moves are habitual, media stops reflowing pages and starts behaving like any other well-sized box.`,
      },
      {
        title: "Modern sizing details: logical properties, scrollbars, and pitfalls.",
        body: `Several details separate robust layouts from fragile ones. Logical properties (padding-inline, margin-block, inset-inline-start, border-start-start-radius) follow the writing mode instead of hard-coded left and right, so a layout mirroring for right-to-left languages flips correctly without a second stylesheet — adopt them for new code in multi-locale products. The 100vw trap: viewport-width units include the classic scrollbar's width in some engines, so a full-bleed element at 100vw can overflow by exactly the scrollbar width and trigger a horizontal scrollbar; prefer 100 percent of the containing block, or account for the scrollbar deliberately.

Long unbreakable strings (URLs, hashes, code identifiers) overflow otherwise flexible layouts; overflow-wrap: anywhere or word-break strategies on content holders prevent one token from wrecking a page. Min-content sizing is the other silent saboteur: flex and grid items default to min-width auto, meaning they refuse to shrink below content size — a long word or a wide table inside a card forces overflow until min-width: 0 (or overflow hidden with intent) releases it. Text scaling deserves the same respect: containers sized in pixels with fixed heights clip enlarged text, while min-height and relative units grow; test at 200 percent zoom and large text settings.

Finally, gap has quietly retired margins for container spacing — in flex and grid, gap cannot collapse, cannot double at edges, and survives wrapping uniformly, which resolves a decade of first-child and last-child margin surgery.

> **Common traps.** Using Flexbox for rigid two-dimensional tables/card grids when CSS Grid (\`grid-template-columns: repeat(auto-fit, minmax(260px, 1fr))\`) solves both axes cleanly without media-query sprawl.

**Quick self-check.** When should you reach for CSS Grid instead of Flexbox, and what does \`minmax(0, 1fr)\` prevent?`,
      },
    ],
    worked: [
      {
        title: "Build the responsive card grid with ruled tracks.",
        body: `CSS, complete: .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 1.5rem; } .card { display: flex; flex-direction: column; } .card-body { flex: 1; } .card-foot { margin-top: auto; } Read it as constraints: columns want at least 260px (never wider than the container, thanks to the inner min(100%, 260px) guard), as many as fit, stretched equally by 1fr; gap separates without margins. At 1200px minus gaps you get four flowing columns; at 375px you get one column, no media query involved. Inside each card, flex column plus flex: 1 on the body pins footers to a shared baseline regardless of copy length — the Grid-shell, Flex-inside composition this chapter keeps returning to. Verify in DevTools device toolbar at 320, 768, and 1440 widths: column count changes, nothing overflows, footers align.`,
      },
      {
        title: "Center an unknown-size modal three ways, ranked.",
        body: `Way one, grid one-liner: .overlay { display: grid; place-items: center; min-height: 100dvh; } — the child centers both axes at any size, immune to font metrics. Way two, flex: .overlay { display: flex; align-items: center; justify-content: center; } — identical result, one more property. Way three, the archaeological method: .modal { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); } — works without a cooperative parent, but the transform creates a stacking context and the modal's containing-block rules are subtler.

All three are correct code; they differ in what they demand of the parent. Prefer place-items (way one) in new code, flex when the parent already is a flex container, and reserve the transform trick for legacy absolutely-positioned overlays you cannot restructure. Centering is the diagnostic of layout understanding: if your answer needs negative margins equal to half a known height, the height was the problem all along.`,
      },
      {
        title: "Hunt the horizontal scrollbar on mobile, systematically.",
        body: `Symptom: the page scrolls sideways at 375px. Console one-liner to find the widest offenders: const w = document.documentElement.clientWidth; [...document.querySelectorAll('*')].filter(el => el.getBoundingClientRect().right > w + 1).map(el => el.tagName + '.' + el.className); — every element extending past the viewport is listed. Usual culprits, in order: a fixed-width block wider than 320px (replace with max-width or a fr track), an image missing the max-width reset, a 100vw element paying the scrollbar tax, a negative margin escaping its parent, a nowrap flex row with min-width auto items refusing to shrink (add min-width: 0), or one long token (add overflow-wrap: anywhere to the text holder).

Fix the element DevTools names; resist the body { overflow-x: hidden } patch, which hides the disease and later breaks sticky positioning and focus visibility. Re-run the one-liner until it returns an empty list — the hunt ends with evidence, not vibes.`,
      },
      {
        title: "Win a specificity duel by arithmetic, then end the war with layers.",
        body: `Three rules compete for a button's background: .btn sets blue (specificity 0,1,0); .card .btn sets green (0,2,0); #checkout .btn in a header sets red (1,1,0). Winner: the id-bearing rule — tuples compare lexicographically, so one id component outweighs any number of class components; eleven classes would still lose. The maintainable fix is not a cleverer selector but a layer order: @layer reset, base, components, utilities; — place the promo override in utilities and it beats every components rule on earth (except important declarations, which invert layer order — one more reason to ration important).

After the refactor the winning declaration is explainable in one sentence to any reviewer: utilities outrank components by design. Specificity you can compute is specificity you never fight again.`,
      },
      {
        title: "Size a fluid heading with clamp and verify the numbers.",
        body: `Requirement: body type at least 16px, scaling with viewport, never above 24px for this heading scale; the chosen expression is font-size: clamp(1rem, 0.5rem + 2vw, 1.5rem). Evaluate at four widths (1rem equals 16px): at 375px the preferred term is 8px + 7.5px = 15.5px, clamped up to the 1rem floor, 16px. At 768px preferred is 8 + 15.36 = 23.36px, inside the bounds, so 23.4px.

At 1024px preferred would be 28.5px, clamped down to the 1.5rem ceiling, 24px. At any wider viewport it stays 24px. No breakpoints, no jumps, and the user's own root font-size preference scales the whole curve — the accessibility property px media queries cannot offer.

The design-token version names the three terms (floor, slope, ceiling) so a redesign retunes one line.`,
      },
      {
        title: "Lay out a page shell with named areas, then rearrange it at a breakpoint.",
        body: `Base (wide) shell: .shell { display: grid; gap: 1rem; grid-template-columns: 240px 1fr; grid-template-areas: "head head" "side main" "side foot"; min-height: 100dvh; } with children assigned by grid-area names (header, aside, main, footer). At the content breakpoint where 240px plus content stops fitting, one media query redraws the same names: grid-template-columns: 1fr; grid-template-areas: "head" "side" "main" "foot"; — DOM untouched, order in markup can stay logical for keyboard users even though the visual stacks. Inside whichever area is narrowest, a container query on the card restyles it (two-column internals become one) without knowing the viewport width at all. This is the complete modern stack in one example: named areas for the shell, breakpoints by content for the shell's shape, container queries for component adaptation, dvh for mobile chrome.`,
      },
    ],
    exam: [
      {
        question: "Practice: why is box-sizing: border-box the sane universal default?",
        answer: `Practice solution: it makes declared width and height describe the total footprint including padding and border, so the number you write is the size the element occupies regardless of inner spacing. Under content-box every measurement needs mental subtraction of padding and border, an error source that compounds through nested components. Box-sizing does not inherit, which is precisely why the universal selector applies it globally and components then opt out consciously when needed.`,
      },
      {
        question: "Practice: a grid has three 1fr columns in a 900px container with 20px gaps. How wide is the middle column?",
        answer: `Practice solution: gaps are subtracted first (two gaps of 20px leave 860px), then fr divides the remainder equally: 860 divided by 3 is about 286.7px per column. Fixed arithmetic like this — fixed tracks and gaps out, fr shares what remains — is how every grid measurement is actually computed, and it is why the same tracks adapt to any container width without recalculation in your stylesheet.`,
      },
      {
        question: "Practice: when do you choose Grid over Flexbox, and when do they nest?",
        answer: `Practice solution: Grid when you are defining a two-dimensional track system that many items must align within — page shells, galleries, dashboards. Flexbox when distributing items along one axis inside a component whose size is content-driven — navbars, button rows, card bodies. Production layouts nest them constantly: Grid places the cards, Flex arranges each card's header, body, and footer. The deciding question is whether alignment must be shared across rows and columns (Grid) or only along one line (Flex).`,
      },
      {
        question: "Practice: why can a flex item refuse to shrink and overflow its card?",
        answer: `Practice solution: flex and grid items carry a default minimum size of auto, meaning they will not shrink below their content's min-content size. A long unbreakable word, a wide image, or a table therefore forces the item wider than its track. The release is min-width: 0 on the item (or overflow handling with intent), a one-line fix that follows directly from knowing the default exists rather than from trial and error.`,
      },
      {
        question: "Practice: what does repeat(auto-fit, minmax(min(100%, 260px), 1fr)) guarantee?",
        answer: `Practice solution: as many columns as fit at a minimum width of 260px (but never wider than the container, thanks to the min() guard), each stretched equally to fill the row, with empty tracks collapsed by auto-fit. The result is a fully responsive grid with no media queries: one column on phones, several on desktop, and no breakpoint reads the device name. It is the canonical modern answer to cards on all screens.`,
      },
      {
        question: "Practice: why prefer rem over px for type and spacing?",
        answer: `Practice solution: rem scales with the user's root font-size setting, which is exactly the control users with low vision use to make text readable; px overrides that preference and silently breaks it. Spacing in rem scales consistently with enlarged type so layouts reflow instead of clipping. Reserve px for genuinely fixed details such as hairline borders and shadows, where independence from text scaling is the point.`,
      },
    ],
    cheat: [
      "border-box on everything: declared size is footprint, padding carves inward.",
      "Vertical margins collapse in flow; never in flex/grid — use gap in containers.",
      "Cascade ladder: origin, then layer, then specificity tuple, then source order.",
      "Specificity compares lexicographically: one id beats any count of classes.",
      "Flex = one axis: justify along main, align across, flex: 1 shares space equally.",
      "Grid = tracks first: fr splits the remainder after fixed tracks and gaps.",
      "auto-fit + minmax(260px, 1fr) = responsive columns without media queries.",
      "Breakpoints by content failure, mobile-first; container queries by component space.",
      "clamp(floor, preferred, ceiling) for fluid type and spacing, no jumps.",
      "rem respects user font settings; px for hairlines only.",
      "Media: max-width 100%, declared dimensions or aspect-ratio, object-fit to crop.",
      "Overflow hunt: widest elements via bounding rects; min-width: 0 frees flex/grid items.",
    ],
    recap: `CSS layout is constraint-solving over boxes: border-box sizing, flow and display manners, a cascade you can compute rung by rung, Flexbox along one axis, Grid across two, fluid clamp curves and container-driven components for every screen, and media that reserves its space before its bytes arrive. State the constraints well and the engine does the arithmetic.`,
    code: {
      title: "Modern responsive card grid",
      language: "css",
      code: `.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 1.5rem;
}
.card { display: flex; flex-direction: column; }
.card-body { flex: 1; }
.card img { width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: cover; }`,
      explanation: `auto-fit with minmax and 1fr negotiates columns per container with zero media queries; flex inside the card pins footers; the image rule reserves a 4:3 box and crops by cover so galleries stay perfectly aligned.`,
    },
    diagram: {
      title: "Box, Flex, or Grid: the layout decision",
      caption: "One axis or two, content-driven or track-driven — nested, never rival.",
      mermaid: `flowchart TD
  B[Every element is a box] --> Q{Alignment across rows and columns?}
  Q -->|One axis, content sized| F[Flexbox distribute]
  Q -->|Two axes, tracks first| G[Grid template]
  F --> N[Nest flex inside grid cards]
  G --> N`,
    },
  },
  "web-dev-web-foundations-css-architecture-and-motion": {
    intro: `A stylesheet is a program whose variables are rules and whose bugs are cascade outcomes nobody predicted. Small sites survive any architecture; the moment a second developer, a redesign, or a dark mode arrives, unstructured CSS becomes folklore — rules that win for reasons nobody can explain and nobody dares delete. CSS architecture is the discipline of making precedence intentional, repetition tokenised, and deletion safe.

Motion design is its kinetic twin: animation that communicates cause and effect at compositor speed, or decoration that makes users nauseous. Imagine tokens as the exchange rates between design decisions and code: the design tool says brand blue, the token system says which variable means surface or accent right now, and components spend only the semantic currency. This chapter builds that system — token layers, custom properties at runtime, cascade layers and scoping, naming choices weighed honestly, motion limited to compositor properties with reduced-motion respect, and the maintenance habits that keep it all true.`,
    prereq: `Recall CSS Layout and Responsive Design, especially the cascade, specificity and media queries, plus HTML Semantics and Accessibility for the stable element structure those styles attach to. The one idea to recall is that the browser computes a final value for each property on each element after competing declarations are ranked. If ranking declarations feels shaky, reread CSS Layout and Responsive Design before organising styles into an architecture.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| CSS custom props | Define and read \`--token\` in \`:root\` | Override tokens under \`[data-theme="dark"]\` |
| Cascade layers | Know \`@layer\` controls specificity cleanly | Order reset → base → components |
| Transforms | Use \`transform\` and \`opacity\` for motion | Never animate \`width\`/\`top\` |`,
    foundations: `Three architectural primitives do most of the work. Design tokens are named values with a layering discipline: primitives are raw decisions from the design system (a colour scale, a spacing scale, type sizes, radii, shadows, motion durations); semantic aliases map intent to primitives (--color-surface, --color-text-muted, --space-control-pad); components consume only semantic aliases, so a rebrand or a dark theme rewrites the alias layer once instead of hundreds of declarations. CSS custom properties are the runtime substrate for tokens: they inherit through the tree, can be redefined locally (a banner overrides the accent for its subtree), respond instantly to attribute changes, and accept values from JavaScript — unlike preprocessor variables, which are compile-time text substitution and vanish from the output.

Registered custom properties via @property add a type and initial value, making them animatable and validatable instead of opaque token streams. Cascade layers (@layer) impose a declared precedence order — reset, then base, then components, then utilities — that later layers win regardless of specificity, ending selector arms races by construction. Scoping (CSS Modules, scoped styles in component frameworks, and the native @scope rule where available) isolates component styles so generic class names cannot collide across the application; the goal in every variant is the same: a new hire can answer "which rule wins here, and why" from the architecture rather than from archaeology.

Naming conventions organise the human side: BEM (block, element, modifier) makes ownership explicit in the class name itself; utility-first systems encode constrained values directly in composed classes, trading long class lists for zero dead CSS and fast assembly; semantic component naming suits design-system-owned products. Motion fundamentals: transitions and keyframe animations on transform and opacity run on the compositor without layout or paint and hold 60fps on modest hardware; animating layout properties (width, height, top, left, margins) re-runs layout and paint every frame. Durations of 150–300ms with directional easing (ease-out entering, ease-in exiting, spring-like beziers for playful moments), staggering capped in the tens of milliseconds, and full respect for the prefers-reduced-motion media feature complete the toolkit.`,
    concepts: [
      {
        title: "Tiny example first: six greens become two variables.",
        body: `A growing product has forty-seven button classes, six different greens, and twelve shadow values, because each feature added its own button in its own hurry. Marketing asks for the primary button to become lime. In the folklore stylesheet this is an afternoon of searching: some buttons are lime already by accident, some greens are status colours that must not change, some rules are dead.

The tokenised version answers in minutes: components reference —color-accent and —shadow-raised; primitives hold the hex; the marketing request is a one-line primitive change plus a visual check. Nothing about the components changed, because they never knew the colour in the first place. The tiny example generalises: architecture is the art of deciding, in advance, which changes should be cheap.

A rebrand, a dark theme, a density mode, a client white-label — all are the same shape of change, and the alias layer is where each is paid for once. If your stylesheet needs a search-and-replace across four hundred declarations to change a brand colour, the missing layer is not effort; it is the token architecture this chapter builds.`,
      },
      {
        title: "Token layers: primitives, semantic aliases, components.",
        body: `Build tokens in three strata and never let the strata leak. Primitives are the complete, context-free palette and scale from the design system: colour steps (blue-500, red-400), spacing steps (space-1 through space-12 as multiples), font sizes, font weights, radii, shadows, breakpoints as values where the platform supports them, and motion durations and easings. They are allowed to be long lists; completeness matters more than brevity because primitives are chosen once.

Semantic aliases are the contract components actually consume: —color-surface (page background), —color-surface-raised (cards), —color-text, —color-text-muted, —color-border, —color-accent, —color-danger, —space-inset, —space-stack, —radius-control, —shadow-raised. Each alias names a role, not a value, and aliasing is where theming lives: light theme and dark theme are two assignments of the same alias names, while primitives stay fixed. Component-scoped custom properties can add a third, local stratum — —button-bg defaulting to —color-accent — for the places variants genuinely differ, keeping the public component API small.

Generation matters at scale: token files (often JSON in a design-tool pipeline) compile to CSS custom properties, to utility class themes, or to native iOS and Android values via tools such as Style Dictionary, so web and mobile stop drifting apart by hand. The discipline rule that keeps the system honest: components reference aliases only, reviewers reject primitive hex values and raw pixel spacing that should be scale steps, and the primitive layer is touched only by design-system owners.

\`\`\`widget
{"kind":"designtokens","preset":"motion"}
\`\`\`

**Try it.** Toggle between \`cubic-bezier(0.22, 1, 0.36, 1)\` and \`linear\`, then trigger the 240 ms transition to feel why decelerating ease-out feels snappy.`,
      },
      {
        title: "Custom properties at runtime: inheritance, locality, and registration.",
        body: `Custom properties (the double-hyphen-prefixed declarations) are not preprocessor variables with better marketing; they behave differently in ways architecture exploits. They inherit: define —accent on a banner element and every descendant reading var(--accent) sees the banner value, enabling context-sensitive theming without new classes. They are live: changing the property on document root, via a data-theme attribute, or from JavaScript re-evaluates every dependent declaration in the same frame — the engine of instant theme switching and of components driven by interactive state (a slider setting --fill percentage that a track gradient consumes).

They fail conditionally: referencing an unset property without a fallback makes the declaration invalid at computed-value time, which falls back to inherited or initial values — powerful for optional theming hooks, treacherous when a typo silently unstyles a component, so fallbacks (var(--accent, #2563eb)) are cheap insurance in shared layers. Registered properties via @property upgrade the system: @property --fill with syntax set to the percentage type, inherits false, initial-value 0% gives the property a grammar, an initial value, and — crucially — interpolability, so transitions and keyframe animations can animate the custom property itself instead of jumping between untyped token values. Locality completes the model: preferred scope is the smallest subtree that needs the override, which keeps surprises contained and makes theme code reviewable.

Preprocessor variables still earn their place for compile-time computation (loops, functions, mixins), but anything a theme, a user preference, or runtime state may change belongs in custom properties.`,
      },
      {
        title: "Cascade layers and scoping: precedence by declaration, not by duel.",
        body: `Cascade layers let you state precedence as policy: declare @layer reset, base, layout, components, utilities, themes in an order, and any rule in a later layer beats any rule in an earlier layer no matter how specific the earlier selector is. The practical consequences are large. A reset or third-party base can use honest high-specificity selectors without bullying your components.

Component styles cannot accidentally overpower utilities, so a one-off spacing fix reliably works. Theme overrides sit last and override by position rather than by escalating selector weight. Unlayered author styles, note the inversion, beat layered ones — layers are a contract you adopt deliberately, placing vendor CSS and your own in known strata.

Scoping attacks the same problem from the collision side: CSS Modules hash class names per file, Vue and Svelte scoped styles append a per-component attribute selector, and the native @scope rule (scoped to a subtree root, with a hole for excluding nested regions) brings the same guarantee to plain CSS. Layers answer "which of two matching rules wins"; scope answers "will a stranger's rule match my element at all". Mature architectures use both: scope for isolation, layers for explicit override order, tokens for values.

The anti-pattern all three exist to prevent is important-litter and specificity escalation, where every fix raises selector weight until no declaration in the codebase can be reasoned about locally.`,
      },
      {
        title: "Naming systems weighed honestly: BEM, utilities, semantics, modules.",
        body: `No naming system wins universally; each buys something with something. BEM writes ownership into the name — block, then element separated by double underscore, then modifier by double dash, as in card__title--large — which yields flat specificity (one class per rule, easily beaten), zero collisions, and grep-able archaeology: searching the block name finds every related rule. Its costs are verbose class attributes and discipline when nested components multiply elements.

Utility-first (the Tailwind model) encodes a constrained design scale directly as composable classes — spacing, colour, and typography utilities whose values come from your tokens — buying assembly speed, no dead CSS in templates, and constraints enforced by the scale itself; its costs are long unreadable class lists on complex elements, mitigated by extracting repeated compositions into components, and a design-token dependency (the scale is the token system). Semantic naming (descriptive component and state classes such as checkout-form__error) suits design-system-owned products where names are a public API. CSS Modules and scoped styles choose compiler isolation over naming discipline.

ITCSS organises by layer semantics (settings, generic, base, objects, components, utilities) and remains a sound mental model even when layers replace its specificity tricks. The architecture that fails everywhere is no convention: three naming systems in one codebase cannot be reviewed, refactored, or handed over. Pick one primary system, document it on one page, encode what you can in lint rules, and review for drift — consistency enforced cheaply beats brilliance argued endlessly.`,
      },
      {
        title: "Motion craft: compositor properties, choreography, and honest durations.",
        body: `Animate transform and opacity; touch layout properties only with a measured reason. The technical basis is the rendering pipeline: transform and opacity changes can be composited by the GPU without redoing layout or paint, while width, height, top, left, or margin animations re-run layout (and usually paint) for the affected subtree on every frame — acceptable for a spinner on a flagship phone, jank on the mid-range Android your users actually own. Choreography has a small grammar.

Entering elements fade in while rising a few pixels with an ease-out curve (fast start, gentle land); exiting elements fade and fall slightly with ease-in (gentle start, accelerating away); state changes that move an element (a card becoming a selection) travel along a path that explains where it came from. Durations: 150–250ms for small state feedback, up to about 300ms for panel-scale movement; longer reads as slowness unless the motion itself is the content. Stagger siblings by 20–60ms when a group arrives together, and cap the stagger: past roughly a dozen items, late items should simply appear, or a 60-item list takes seconds to finish arriving.

Springs (cubic-bezier approximations or library physics) suit playful, tactile moments; linear easing is reserved for progress indicators whose rate must read honestly. Measurement is part of craft: the Performance panel flags long frames, and a drop below a steady frame budget means simplify the animation, not excuse it — motion that stutters teaches users to fear your interface.`,
      },
      {
        title: "Reduced motion and vestibular honesty.",
        body: `The prefers-reduced-motion media feature is the operating system telling you the user gets dizzy, loses balance, or is distracted by movement — treat it as an accessibility requirement, not a taste setting. Honouring it fully means: removing parallax scrolling, large translations, and auto-playing video backgrounds; collapsing entrance animations to opacity-only crossfades or nothing; disabling animated gradients and marquees; and pausing carousels instead of auto-advancing them. Essential feedback may remain in reduced form — a focus outline appearing, a button darkening on press, a short opacity fade confirming a save — because comprehension still needs cause and effect; what goes away is movement through space.

The CSS shape is a single media block setting animation-duration and iteration counts to near-zero values and transition durations likewise, plus component-level replacements (static poster instead of looping hero video) that CSS alone cannot express. Vestibular harm is not theoretical: full-screen zooms and scroll-linked parallax are documented nausea triggers, and the users affected include people with migraine, concussion recovery, and balance disorders who will simply abandon your product without telling you why. Test by enabling reduced motion at the OS level and using the product for five minutes — if anything still moves noticeably, it needs the same treatment.`,
      },
      {
        title: "Maintaining the stylesheet: deletion, coverage, and visual regression.",
        body: `An architecture is only as good as its upkeep economics. Four habits keep a stylesheet an asset. First, co-location: component styles live with the component and are deleted with it; orphan styles from removed features are the most common dead weight, and deleting dead CSS is a feature with a measurable payload dividend.

Second, coverage measurement: browser coverage tooling reports exactly which rules and declarations never execute on real page loads, turning cleanup from opinion into a list; unused-CSS audits in CI (with careful allowlisting for dynamically added classes) pay for themselves in kilobytes. Third, review rules: pull requests are checked for specificity escalation, important usage outside utilities, primitive values bypassing tokens, and animation of layout properties — the architecture encoded as review questions survives staff turnover. Fourth, visual regression: screenshot baselines per component and per theme (Playwright, Chromatic-class services) catch the unintended victims of a token change — the dark-mode alias that makes focus rings invisible, the spacing token that reflows one dense table.

Documentation closes the loop: the token catalogue in a Storybook or style guide, with do and do not examples, is internal product documentation, and new joiners inherit the system instead of reinventing it. Refactors in a well-architected sheet are mechanical (rename an alias, update dozens of references safely); refactors in folklore are archaeology. You pay for maintenance continuously either way — architecture chooses the cheaper currency.

> **Common traps.** Shipping animations without a \`@media (prefers-reduced-motion: reduce)\` fallback causes real discomfort for vestibular-sensitive users and fails accessibility audits.

**Quick self-check.** Why do semantic CSS tokens (\`--surface\`, \`--ink\`) scale to dark mode and multi-brand themes better than raw palette variables (\`--gray-900\`)?`,
      },
    ],
    worked: [
      {
        title: "Extract a button system from forty-seven classes.",
        body: `Before: 47 button classes, six greens, twelve shadows, inline styles sprinkled in templates. Extraction: primitives already exist in the design file (colour scale, radius, spacing) and become tokens; semantic aliases —color-accent, —color-accent-text, —radius-control, —shadow-raised, —space-button-inline and —space-button-block name the roles. One component class family remains: base button with --primary, --ghost, and --danger modifiers consuming the aliases, plus honest states — hover darkens via a derived alias, focus-visible draws a two-pixel outline offset from the radius, disabled dims and drops the shadow.

Result: the lime-request that once took a day of archaeology became a primitive change, a rebuilt preview, and a 30-minute ship; coverage tooling identified 380 lines of dead rules deleted in the same pass. The deliverable was not prettier CSS; it was a change cost converted from hours to minutes, permanently.`,
      },
      {
        title: "Ship dark mode by flipping aliases, with a runnable resolver.",
        body: `Theme assignment: :root holds light aliases (--surface: #ffffff; --text: #16181d; --border: #e3e5e8; --accent: #2563eb) and a [data-theme="dark"] block reassigns the same names (--surface: #141619; --text: #f0f1f3; --border: #2a2e35; --accent: #7aa5ff). Components reference only aliases, so the flip restyles everything. The boot logic is pure and node-testable: function resolveTheme(stored, systemDark) { if (stored === "light" || stored === "dark") return stored; return systemDark ? "dark" : "light"; } — resolveTheme(null, true) yields dark, resolveTheme("light", true) yields light, resolveTheme(null, false) yields light.

Persist explicit choices in localStorage; apply the resolved value to the root element's dataset before first paint to avoid a flash of the wrong theme (inline the tiny boot snippet in the document head). Then audit every state in dark: focus rings, disabled opacity, chart colours, and images — alias correctness is necessary, contrast per state is sufficient, and only the screenshot pass proves both.`,
      },
      {
        title: "End a specificity war with cascade layers.",
        body: `Before: .panel .btn-primary (0,2,0) in a component file keeps losing to a utility someone wrote as an id selector to force a promo override, and the next developer escalates to important. After, one declaration at the entry stylesheet sets the constitution: @layer reset, vendor, base, components, utilities, themes; The component file wraps its rules in @layer components { ... }; the promo override becomes an ordinary single-class rule in the utilities layer: .u-bg-lime { background: var(--color-accent-alt); } Later layer wins over earlier regardless of specificity, so the utility wins and the component selector can actually be simplified to one class. Removing the id selector and the important declaration is part of the same commit, and the diff is the review: precedence now has a one-sentence explanation. Unlayered styles must be audited during adoption because they outrank all layers — the migration step nobody warns you about.`,
      },
      {
        title: "Animate a list entrance that survives reduced motion.",
        body: `CSS pattern: .item { animation: arrive 220ms ease-out both; } with a sibling stagger via a custom property set per item: style="--i: 3" and animation-delay: calc(var(--i) * 40ms), capped by only assigning indices to the first twelve items (later items get --i: 0). Keyframes touch only transform and opacity: from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); }. The reduced-motion block collapses the grammar honestly: @media (prefers-reduced-motion: reduce) { .item { animation: none; } } — content simply present, feedback retained elsewhere.

JavaScript announces additions through a polite live region (3 items added) so screen reader users get the information motion was carrying visually. Verification: throttled CPU in DevTools while the list animates — frames hold 60fps because no layout properties move, and with reduced motion enabled at OS level the list still arrives instantly and completely.`,
      },
      {
        title: "Choose BEM or utilities for one component, on the record.",
        body: `Component: a pricing tier card owned by the design system team, themed per client, documented publicly. Decision recorded: BEM with tokens. Markup shape: <article class="price-card price-card--annual"><h3 class="price-card__name">Studio</h3><p class="price-card__price">$19</p><button class="price-card__cta btn btn--primary">Start</button></article>.

Rationale: the class names are a supportable API (client overrides and documentation reference them), flat single-class specificity (0,1,0) is easy to reason about and to override from layers, and the token aliases inside handle theming. The rejected alternative: pure utilities would assemble faster today, but the long composed lists would be pasted into client customisations nobody can maintain. The hybrid actually shipped: BEM structure classes for the component API, utilities reserved for one-off layout fixes in pages.

Recording the decision and its reason in the style guide took five minutes and prevents the next team re-litigating it per component.`,
      },
      {
        title: "Audit a stylesheet with coverage and delete on evidence.",
        body: `Procedure: open Coverage in DevTools, reload the five highest-traffic templates, and export the unused report. Typical findings on a mature marketing site: a legacy slider stylesheet (31KB) executing on zero pages since a 2023 redesign, five print rules for a print feature removed in 2024, and vendor rules for a carousel long replaced. Each candidate gets the same safety check: search templates and scripts for the class names (including dynamically constructed ones — utilities built by string concatenation are the classic false positive), then remove and screenshot-compare the affected templates.

Deleting 44KB of unused CSS measurably improved cache efficiency and first paint on the blog template, and the coverage report itself became a CI artifact run weekly, so dead code now gets noticed in days instead of years. Deletion on evidence, verification by screenshot: the audit is boring, which is exactly why it works.`,
      },
    ],
    exam: [
      {
        question: "Practice: why animate only transform and opacity?",
        answer: `Practice solution: both properties can be handled by the compositor without re-running layout or paint, so animation stays at frame rate on modest hardware. Animating width, height, top, or margins forces layout (and usually paint) of the affected subtree every frame — the direct cause of jank on mid-range phones. The constraint is not aesthetic conservatism; it is the rendering pipeline's cost model, and exceptions should be measured rather than assumed.`,
      },
      {
        question: "Practice: what problem do cascade layers solve that specificity alone cannot?",
        answer: `Practice solution: they make precedence a declared global policy independent of selector weight. Without layers, independently authored components escalate specificity against each other until the stylesheet is unreason-able and important proliferates. With reset, base, components, then utilities declared in order, a utility always beats a component by position, and reviewers can state who wins in one sentence instead of computing tuples across files.`,
      },
      {
        question: "Practice: why do components reference semantic aliases instead of raw colour values?",
        answer: `Practice solution: aliases name intent (surface, text-muted, accent) while primitives hold mechanism (a specific hex). A redesign, a dark theme, or a white-label client then rewrites the alias assignments once and every component inherits coherently. Raw values scatter the same decision across hundreds of declarations, turning each theme change into a risky search-and-replace, and making it impossible to tell a status colour from a brand colour by inspection.`,
      },
      {
        question: "Practice: how must the prefers-reduced-motion feature be honoured, concretely?",
        answer: `Practice solution: remove or neutralise non-essential movement — parallax, large translations, auto-advancing carousels, looping background video, animated gradients — replacing entrance motion with instant presence or short opacity fades, and static posters for decorative video. Essential state feedback (focus appearance, a pressed darkening) may remain because comprehension needs it. A media query collapsing durations plus component-level replacements implement the rule; visual appeal is never a defence against vestibular harm.`,
      },
      {
        question: "Practice: what is the difference between a CSS custom property and a preprocessor variable?",
        answer: `Practice solution: a preprocessor variable is compile-time text substitution that disappears from the output; a custom property is a real inherited CSS value evaluated at use time in the browser. Custom properties can be overridden per subtree, changed by attributes or JavaScript, themed instantly, and — when registered with @property — typed and animatable. Anything runtime or thematic belongs in custom properties; compile-time loops and mixins remain preprocessor work.`,
      },
      {
        question: "Practice: a utility class mysteriously loses to a component rule after adopting layers. What is the likely cause?",
        answer: `Practice solution: the component rule is probably unlayered — author styles outside any @layer outrank all layered styles by specification. Adoption requires auditing and placing every stylesheet (including vendor CSS) into the declared layer order; a single unlayered file silently becomes the highest court. The fix is structural placement, not a stronger selector, which would repeat the original disease inside the new system.`,
      },
    ],
    cheat: [
      "Tokens: primitives hold values, semantic aliases hold intent, components spend aliases only.",
      "Custom properties inherit, are live, and scope locally — themes and JS can drive them.",
      "@property registers type and initial value, making custom properties animatable.",
      "@layer declares who wins: reset, base, components, utilities — specificity cannot cross layers.",
      "Unlayered author styles beat layered ones; audit placement when adopting layers.",
      "Scope for isolation (modules, @scope), layers for precedence — use both.",
      "Naming: pick BEM or utilities as the house system, document it, enforce in review.",
      "Animate transform and opacity only; layout properties reflow every frame.",
      "Durations 150–300ms, directional easing, stagger 20–60ms capped near twelve items.",
      "prefers-reduced-motion: kill parallax, translation and autoplay; keep essential feedback.",
      "Coverage-driven deletion and visual regression keep the stylesheet honest.",
      "Theme flip = reassign aliases under an attribute; audit contrast per state after.",
    ],
    recap: `CSS architecture is precedence and value discipline: tokens layered from primitive to semantic, custom properties carrying runtime change, cascade layers replacing specificity duels, one naming system enforced, motion confined to the compositor with reduced-motion honesty, and upkeep by coverage and screenshots. The result is a stylesheet strangers can change safely — which is the entire point.`,
    code: {
      title: "Semantic token aliases with a dark theme",
      language: "css",
      code: `:root {
  --color-surface: #ffffff;
  --color-text: #16181d;
  --color-border: #e3e5e8;
  --color-accent: #2563eb;
  --radius-control: 8px;
}
[data-theme="dark"] {
  --color-surface: #141619;
  --color-text: #f0f1f3;
  --color-border: #2a2e35;
  --color-accent: #7aa5ff;
}
.card { background: var(--color-surface); color: var(--color-text); border: 1px solid var(--color-border); }
.cta { background: var(--color-accent); border-radius: var(--radius-control); }
@media (prefers-reduced-motion: reduce) {
  .card, .cta { transition: none; animation: none; }
}`,
      explanation: `Components consume semantic aliases only, so the dark theme is a reassignment block rather than a rewrite; the reduced-motion block keeps the same components calm for users who asked for stillness.`,
    },
    diagram: {
      title: "Token flow from decision to pixels",
      caption: "Design decisions enter as primitives and reach components only as intent.",
      mermaid: `flowchart TD
  P[Primitives color spacing type] --> S[Semantic aliases surface text accent]
  S --> C[Components consume aliases]
  C --> UI[Rendered UI every theme]
  T[Theme blocks reassign aliases] --> S`,
    },
  },
  "web-dev-web-foundations-forms-validation-and-ux-states": {
    intro: `A form is a signature machine: the user writes something binding — an order, a password, a complaint — and your interface is the pen, the paper, and the clerk who reads it back. UX states are everything the clerk says while reading: received, checking, unclear, rejected with a reason, filed. Most form failures users experience are not validation failures at all; they are state failures — data lost to a network blip, a spinner that never resolves, an error message that says invalid without saying what would be valid.

Think of a good form as a careful receptionist: it asks one thing at a time, repeats back what it heard, explains corrections kindly, and never throws your paperwork away when the phone line drops. This chapter covers native HTML validation and the Constraint Validation API, error messaging with assistive-technology wiring, async checks without race conditions, the explicit state machine from idle to saved-or-failed, optimistic UI with honest rollback, and why the server remains the authority no matter how polished the client looks.`,
    prereq: `Recall HTML Semantics and Accessibility, where a label element associated with a control gives that control its accessible name, and grouped controls use fieldset and legend. The single idea to carry forward is that a submitted form sends name and value pairs from controls the user can identify and operate. If label association is unfamiliar, reread the forms portion of HTML Semantics and Accessibility first. This chapter builds validation and state on those named controls.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTML forms | Use \`<form>\`, \`<label>\`, \`type="email"\` | Review HTML Semantics |
| Validation | Distinguish client UX vs server enforcement | Never trust client-only validation |
| Async states | Handle idle, submitting, error, and success | Disable submit while in-flight |`,
    foundations: `The native validation stack is the first line of defence and it is better than its reputation. Attributes declare rules in markup: required, type (email, url, tel, number, date), min and max, minlength and maxlength, pattern, and step for numeric granularity. The browser enforces these on submit and, for fields the user has touched, on blur, with localised messages and a focus move to the first problem — all free, all accessible in the browser's own language and phrasing.

Behind the attributes sits the Constraint Validation API: each control exposes a validity object (valueMissing, typeMismatch, tooShort, tooLong, patternMismatch, rangeUnderflow, rangeOverflow, stepMismatch, badInput, customError), a validationMessage string, a checkValidity method, and setCustomValidity(message), which lets your own rules join the native reporting — setting an empty string clears the custom error. The form-level switch novalidate (on the form element or formnovalidate on a submit button) disables native bubbles entirely, which is legitimate only when you replace them with a complete custom experience; the worst configuration in production is novalidate with no replacement, deleting both safety nets. Accessible error wiring is part of the same foundation: aria-invalid true on the failing control, error or hint text associated via aria-describedby, a summary region with role alert listing every problem with jump links, and focus moved to the first invalid field or the summary.

UX states to design explicitly: initial, dirty (touched), validating, invalid, submitting, success, failure, offline. Loading presentation chooses between skeletons (content-shaped placeholders that preserve layout) and spinners (honest for indeterminate waits), and optimistic UI updates locally first and reconciles when the server answers. Autocomplete tokens (name, email, tel, street-address, postal-code, country-name, current-password, new-password, one-time-code) let browsers and password managers complete fields accurately — they are accessibility and conversion features disguised as attributes.`,
    concepts: [
      {
        title: "Tiny example first: the receptionist versus the shredder.",
        body: `Two checkout forms meet the same network failure at submit. Form A clears every field, shows a small red banner reading an error occurred, and leaves the customer to retype an address from memory. Form B keeps every keystroke, disables only the submit button (labelled Placing order), and on failure says: we could not reach the server, nothing was charged, your details are kept below, with one Retry button.

Same backend, same failure, opposite trust outcomes. The tiny example exposes the chapter's thesis: users forgive failures they understand and can recover from; they abandon systems that lose their work. Every technical topic below — the state machine, preserved drafts, honest button labels — is machinery for being Form B under all conditions: invalid input, server rejection, dropped connection, slow response.

Design failure handling with the same care as the happy path, because users meet failure handling at their most stressed moment, usually mid-purchase. A useful review question for any form change: show me the screen at t equals timeout with a full form — if the honest answer is an empty form and a vague banner, the change is not finished.`,
      },
      {
        title: "Native validation first, custom rules through the Constraint API.",
        body: `Start from attributes; earn your way to JavaScript. The browser's built-in types and constraints cover most real rules — required presence, email shape, numeric ranges, lengths — with localised messages, correct focus behaviour, and screen reader announcements included. Misuse patterns to avoid: pattern attributes carrying enormous regular expressions that encode business rules nobody can read (prefer a type or a stated rule with custom validity), and type number on fields that need leading zeros or free formatting such as phone numbers (type tel exists for that).

Go custom, via setCustomValidity and your own message surfaces, exactly when rules exceed the native vocabulary: cross-field dependencies (end date not before start date), server-backed checks (username availability), computed rules (a discount code's eligibility), or composed widgets (date segments, tag inputs). The integration discipline: custom errors set through setCustomValidity participate in checkValidity, validationMessage, and the browser's reporting order, so mixed native and custom validation behaves as one system; clearing means setting the empty string after the rule passes. And the invariant underneath every technique: client validation is a courtesy for UX, never a security boundary — the server re-validates everything against the same rules expressed server-side, because client code runs on the attacker's machine.

A 422 from the server with structured field errors is not a failure of the client layer; it is the authority layer working as designed.

\`\`\`widget
{"kind":"csslayout","preset":"a11y"}
\`\`\`

**Try it.** Inspect how accessible controls expose role, focus, and state, then pair that with \`aria-invalid\` and \`aria-describedby\` for inline form errors.`,
      },
      {
        title: "Error messages humans can act on, wired for assistive technology.",
        body: `Good errors have four properties: specific (names the field and the violated rule), kind (blames the situation, not the user), adjacent (rendered beside the field, not only in a distant banner), and recoverable (keeps the user's input and tells them the fix). Compare "Invalid input" with "Enter the email as name@company.com, for example ana@work.example" — the second ends the error in one visit; the first starts a support ticket. Password rules should be stated before typing begins (at least 12 characters including a number, shown as persistent hint text associated by aria-describedby) and echoed precisely on failure.

Wiring: set aria-invalid true on the control, point aria-describedby at the error element's id (hints may share the attribute as a second id), and on submit failure render a summary at the top — count, plain-language list, links jumping to each field — inside a role="alert" container, then move focus to the summary. Never announce errors by colour alone, never clear the form on failure, and never punish the user for a server problem with field-level redness: network and 5xx failures get a form-level message with retry, while 4xx validation failures get field-level messages. Test messages with someone who has never seen the form: if they cannot recover unaided, the message is wrong, not the user.

Tone is a functional property here, measured in completion rates.`,
      },
      {
        title: "The form state machine: every transition visible, no data ever dropped.",
        body: `Model the form as named states with visible presentations, because unnamed states become accidental behaviours. Idle: untouched, hints visible, submit enabled (an enabled button that later explains itself beats a disabled button users cannot interrogate — disabled controls are unfocusable and unannounceable). Dirty: first edit; validate on blur for touched fields rather than on every keystroke, which nags users for unfinished typing.

Validating: async checks in flight, with a per-field spinner or status text that aria-live polite announces. Invalid: field errors shown with wiring from the previous concept, summary rendered, focus placed. Submitting: button disabled for exactly this phase (double-submit prevention), label becomes a verb in progress — Saving, Placing order — and the form data is frozen but visible.

Success: confirmation with a durable reference (order number), fields cleared only now or the flow advanced, announcement via live region. Failure: split by cause — validation failure returns to Invalid with server field errors mapped; network or 5xx failure shows a form-level message with retry and every keystroke intact; offline may queue a safe draft where the domain allows. Two details decide perceived quality: skeletons while initial data loads (layout-shaped placeholders beat a two-second spinner followed by a jump), and button labels that narrate the current state instead of staying static.

Write the states on the whiteboard before the markup; transitions you cannot name are transitions users will trip over.`,
      },
      {
        title: "Async checks without races: debounce, sequencing, abort.",
        body: `Availability checks (username, email, promo code) fail in a characteristic way: responses return out of order. The user types "ana", then "ana-work"; the slow first response arrives after the fast second and announces the stale answer — a classic race that makes UIs gaslight their users. Three defences, layered.

Debounce: wait 300–500ms after the last keystroke before asking the server anything, capping request rate and letting typing finish. Sequencing: tag each issued check with a monotonically increasing counter and ignore any response whose tag is not the latest — pure logic, verified by hand: issue check A (tag 1), issue check B (tag 2), response B arrives and renders, response A arrives and is discarded because 1 is not the current tag. Abort: cancel the in-flight request with an AbortController when a newer check supersedes it, saving bandwidth and making sequencing a backstop rather than the only guard.

Presentation states during the check: checking (spinner or neutral status text), available (positive confirmation, polite live announcement), taken (error with concrete alternatives — try ana-work, ana-dev — generated from the taken name). On submit the server re-checks authoritatively; the client check is advisory UX, because between check and submit another user may take the name, and only the server's transactional answer is truth. Race safety is not polish: an availability UI that flips its answer teaches users your confirmations are unreliable.`,
      },
      {
        title: "Passwords, managers, and the autocomplete contract.",
        body: `Credential fields have rules beyond generic validation. The new-password autocomplete token (versus current-password on sign-in forms) tells password managers to generate and store a strong secret and to fill it on future visits; missing or wrong tokens are a leading cause of manager failures, which in turn cause password reuse. Length rules beat composition theatre: modern guidance favours long passphrases (minimum 12–16 characters) and screening against known-breached corpora over forced symbol gymnastics that users answer by writing passwords down.

Breach checking can be done privately with k-anonymity: hash the candidate locally, send only a short prefix of the hash to a breach corpus API, and compare suffixes locally, so the password itself never leaves the device. Real-time strength meters help most when they measure the actual rule set (length, breach status, obvious patterns like keyboard walks) rather than a decorative entropy bar. Show-password toggles should be real buttons with proper labels (their accessible name changes state honestly), fields must allow paste (blocking paste is a security anti-pattern that pushes reuse — the server-side hashing is the control, not input friction), and sign-in forms must not use novalidate in ways that fight managers or autofill.

One-time-code fields get autocomplete one-time-code and inputmode numeric so mobile keyboards and SMS autofill cooperate. The password field is where form semantics meet security engineering directly: treat the manager ecosystem as a user you are programming for.`,
      },
      {
        title: "Optimistic UI, autosave, and drafts that survive the world.",
        body: `Optimistic updates trade a small risk of reversal for a large gain in perceived speed: toggle the like, reorder the list, mark the task done immediately, fire the request, and reconcile on response. The contract has three clauses: the UI change must be reversible cleanly (keep the previous value), failure must produce a visible explanation with retry (a silent revert feels like the interface gaslighting the user), and server truth wins on conflict (a refreshed fetch overwrites local optimism). Autosave applies the pattern to whole forms: save on blur or debounced change, per-field or whole-form, with an honest indicator — Saved 12:04, Saving, Not saved — retry with the field marked when it fails.

Draft preservation covers navigation and reload: persist form state to sessionStorage for back-button returns, or to a server draft endpoint for long flows (multi-part applications, onboarding), and offer restoration explicitly ("3 unsaved changes restored") rather than silently resurrecting confusing state. Long multi-step forms validate per step, persist progress, allow backward navigation without loss, and summarise before final submit. Perceived performance is the currency here: skeletons and immediate feedback make an 800ms server round trip feel like 200ms, while blank-then-spinner makes the same trip feel like failure.

The unglamorous truth: the most expensive form defect is data loss after the user trusted you — every pattern in this concept exists to make that defect structurally impossible.`,
      },
      {
        title: "Server authority: status codes, structured errors, and idempotent retries.",
        body: `The server's answer vocabulary for forms, used precisely: 400 for malformed payloads (unparseable JSON, broken encoding); 413 when the body exceeds the accepted size; 415 for an unsupported media type; 409 for conflicts such as the username taken between check and submit; 422 for well-formed input failing semantic rules, ideally with a structured field-error list the client renders beside fields; 429 when rate limited. The client maps each class to its presentation from the state machine concept: 422 to Invalid with field wiring, 409 to the specific field with alternatives, 413 and 415 to form-level explanations with recovery guidance, network errors and 5xx to Failure with retry and data intact. Retries of non-idempotent submissions (orders, payments) need an idempotency key generated per form intent and resent verbatim on retry, so a retry after a timeout cannot charge twice when the original actually landed — the server deduplicates on the key.

Double-submit prevention on the button is the first line; the idempotency key is the guarantee; both are required because the button cannot help after a timeout ambiguity. Error bodies should be stable, structured, and free of internals: field name, machine code, human message; stack traces belong in server logs, never in responses. A form that agrees with its server on this vocabulary stops producing mystery states, because every failure has a named presentation and a named recovery.

> **Common traps.** Validating every keystroke before the user finishes typing ("premature error yelling") or relying on client-side HTML validation without re-validating on the backend.

**Quick self-check.** Why should error messages use \`aria-describedby\` + \`aria-invalid="true"\` instead of only turning the input border red?`,
      },
    ],
    worked: [
      {
        title: "Signup availability check with debounce and a race guard.",
        body: `Runnable shape (browser JS): let seq = 0; let timer = null; let controller = null; usernameInput.addEventListener("input", () => { const my = ++seq; clearTimeout(timer); if (controller) controller.abort(); statusEl.textContent = ""; timer = setTimeout(async () => { controller = new AbortController(); try { const r = await fetch("/api/check-username?u=" + encodeURIComponent(usernameInput.value), { signal: controller.signal }); const data = await r.json(); if (my !== seq) return; statusEl.textContent = data.available ? "Username available" : "Taken - try " + usernameInput.value + "-work"; } catch (e) { if (e.name !== "AbortError" && my === seq) statusEl.textContent = "Could not check right now"; } }, 400); }); The three defences are all present: debounce caps requests, abort cancels superseded calls, and the seq tag discards any late straggler that raced the abort. The status element is an aria-live polite region, server re-checks on submit, and on 409 the field receives the authoritative taken message with data preserved. Verify the race logic in isolation: increment twice, deliver the older response second, confirm only the newest renders — two lines of node reproduce the guard exactly.`,
      },
      {
        title: "Password rule engine you can run anywhere.",
        body: `Pure logic, directly portable between the browser hint and the server rule: function passwordReport(s) { return { lengthOk: s.length >= 12, hasDigit: /[0-9]/.test(s), hasUpper: /[A-Z]/.test(s), common: ["password","letmein","qwerty"].some(w => s.toLowerCase().includes(w)) }; } Evaluating it: passwordReport("short") gives lengthOk false, hasDigit false, hasUpper false; passwordReport("LongPass1234") gives all three true and common false; passwordReport("Password12345") flags common true despite passing shape rules — which is why the breach screen, not shape alone, guards the gate. The UI maps each false property to one sentence of hint text shown before and after typing; the server runs the identical function, because client-evaluated strength is advisory and the rule must hold where the account is created. Node verifies all three evaluations above byte-for-byte, so the example you read here is the example that ran.`,
      },
      {
        title: "Checkout that survives a dropped connection.",
        body: `State trace through a network failure: on submit the form moves to Submitting, button reads Placing order with disabled set, and an idempotency key (generated once per checkout intent and stored with the draft) goes with the payload. The request times out — the ambiguous case, where the order may or may not have landed. Presentation: Failure state, banner reads "We could not confirm your order.

Nothing was charged if the order did not go through — your details are kept. [Check and retry]", every field intact, cart untouched. Retry resends the same idempotency key; if the first attempt actually created the order, the server returns that order instead of a duplicate. On confirmed success only: clear the form, show the order number, announce via live region "Order confirmed, number 48213".

The two failure-hiding sins are both avoided: clearing before confirmation (data loss) and silently creating a second order on retry (double charge). Completion on office-delivery addresses improved measurably when optional sections collapsed behind an explicit add-a-note control — fewer fields, same capability.`,
      },
      {
        title: "Cross-field validation through setCustomValidity.",
        body: `Rule: the return date must not precede the departure date — inexpressible in attributes, native to the Constraint API. Pattern: function syncDates() { const start = new Date(startInput.value); const end = new Date(endInput.value); if (startInput.value && endInput.value && end < start) { endInput.setCustomValidity("Return date must be on or after the departure date."); } else { endInput.setCustomValidity(""); } endError.textContent = endInput.validity.valid ? "" : endInput.validationMessage; } Attach syncDates to change events on both inputs. The custom error flows through the same machinery as native ones: checkValidity turns false, form.reportValidity surfaces it, validationMessage carries the text into the usual aria-describedby wiring, and clearing via the empty string restores validity.

Server-side, the identical comparison runs before persistence with a 422 on violation — the client version exists so the user learns instantly, the server version exists so the rule is true. One rule, two enforcements, no regex archaeology.`,
      },
      {
        title: "Settings autosave with honest per-field state.",
        body: `Design: each profile field saves on blur after a 1s debounce, optimistically showing Saving then Saved with a timestamp; failure switches the field indicator to amber "Not saved - retry" and keeps the typed value, with the error also announced politely. Whole-form save buttons disappear, which initially worries stakeholders and then deletes an entire class of support tickets ("I forgot to press save"). Traces to verify in the Network panel: exactly one request per settled edit burst, no request on blur with no change (dirty check first), and reload mid-edit restores server truth plus a toast listing restored local changes. The autosave indicator copy matters: "All changes saved" is a promise the UI may only make after the server confirms; showing it optimistically is the one dishonest moment in an otherwise honest pattern, so Saving precedes Saved always.`,
      },
      {
        title: "Optimistic like with rollback you can watch fail safely.",
        body: `Pattern in miniature: let liked = false; button.addEventListener("click", async () => { const previous = liked; liked = !liked; render(); try { await fetch("/api/like", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ liked }) }); } catch (e) { liked = previous; render(); showToast("Could not save - tap to retry"); } }); The three clauses from the concept are visible: previous value retained for reversal, failure reverts visibly with an explanation instead of silently diverging, and the next successful fetch reconciles to server truth. Extend the pattern cautiously: optimistic updates suit reversible, low-stakes state (likes, toggles, ordering); payments and destructive actions confirm first and update after. The rollback path is not error handling garnish — in production it is the path every flaky connection exercises, so rehearse it by throttling the network offline while liking.`,
      },
    ],
    exam: [
      {
        question: "Practice: why must server-side validation exist even with perfect client checks?",
        answer: `Practice solution: client code executes on a machine the client controls, so any rule enforced only there can be bypassed with a raw HTTP request. Business invariants, security properties, and referential integrity therefore live on the server or nowhere. Client validation optimises the experience — instant, localised, kind feedback — while server validation, returning precise statuses such as 422 with structured field errors, enforces the truth. The layers are complements, never substitutes.`,
      },
      {
        question: "Practice: an availability check shows available, then taken, then available while typing. What bug is that and how is it fixed structurally?",
        answer: `Practice solution: a race — out-of-order responses overwriting newer answers. Structurally: debounce 300–500ms so checks fire after typing settles; tag each check with a sequence counter and render only the latest tag's response; abort superseded requests with an AbortController to save bandwidth. The sequence guard is the correctness mechanism, abort the efficiency one; together they make stale answers impossible to display, and the server re-check decides the submit anyway.`,
      },
      {
        question: "Practice: why is a disabled submit button usually worse than an enabled one that fails validation?",
        answer: `Practice solution: disabled controls are unfocusable and unannounceable, so users — especially assistive-technology users — cannot discover why submission is impossible or what is missing. An enabled button that submits into a validation failure teaches through the summary, the field wiring, and the focus move. Disable only during the brief Submitting state (double-submit prevention) and on confirmed success, never as a standing gate on validity.`,
      },
      {
        question: "Practice: a form has novalidate set but no custom error UI. Name every loss.",
        answer: `Practice solution: the browser's localised messages, its focus-to-first-error behaviour, its screen reader announcements, and its mobile keyboard handling context all disappear, leaving silent rejection or a bare invalid stylesheet state. Users get no explanation at all, which is strictly worse than either native validation or a complete custom implementation. novalidate is a commitment to reimplement the whole contract — bubbles, summary, wiring, focus — and partial commitment is the worst option on the table.`,
      },
      {
        question: "Practice: how does an idempotency key change a retry after timeout?",
        answer: `Practice solution: without one, a timeout is ambiguous — the order may have landed — and a naive retry can duplicate the charge. With a per-intent key sent on the first attempt and resent verbatim, the server recognises the retry as the same intent and returns the original result instead of creating a second order. Generate the key once per intent (not per attempt), store it with the draft, and rotate it only when the intent itself changes, such as editing the cart contents.`,
      },
      {
        question: "Practice: what belongs in an accessible error summary, and why links as well as text?",
        answer: `Practice solution: a count, a plain-language list of each problem in field terms, and links jumping straight to the fields — inside an alert region, with focus moved to it on failure. Sighted users skim the list; screen reader users activate a link and land on the field with its label, invalid state, and described error announced together. Without jump links the summary merely announces that errors exist and sends keyboard users on a full tabbing expedition to rediscover them.`,
      },
    ],
    cheat: [
      "Native attributes first; custom rules join via setCustomValidity, never around it silently.",
      "novalidate only with a complete custom replacement: messages, summary, focus, wiring.",
      "Errors: specific, kind, adjacent, data preserved; aria-invalid plus described-by.",
      "Summary with count, list and jump links; role alert; focus lands on it.",
      "States named and visible: idle, dirty, validating, invalid, submitting, success, failure.",
      "Submit button enabled until Submitting; disabled buttons teach nothing.",
      "Async checks: debounce 300–500ms, sequence-tag responses, AbortController the rest.",
      "Autocomplete tokens are features: email, current-password, new-password, tel, one-time-code.",
      "Password: length plus breach screen via k-anonymity; allow paste; show-toggle labelled.",
      "Optimistic UI: keep previous value, revert visibly with retry, server truth wins.",
      "Autosave says Saving before Saved; drafts survive reload; loaded state announced.",
      "Server maps: 400 malformed, 409 conflict, 413 size, 415 type, 422 fields; retry keys idempotent.",
    ],
    recap: `Forms are state machines with a signature attached: native validation as the baseline, the Constraint Validation API for business rules, errors wired and summarised for every technology, async checks made race-proof, optimistic speed with honest rollback, and the server as final authority speaking precise status codes. Design the failure states as carefully as the happy path and users will trust the machine with their paperwork.`,
    code: {
      title: "Debounced availability check with race guard",
      language: "javascript",
      code: `let seq = 0;
let timer = null;
usernameInput.addEventListener("input", () => {
  const my = ++seq;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const r = await fetch("/api/check-username?u=" + encodeURIComponent(usernameInput.value));
    const data = await r.json();
    if (my === seq) {
      statusEl.textContent = data.available ? "Username available" : "That username is taken";
    }
  }, 400);
});`,
      explanation: `The sequence tag renders only the latest check, the debounce caps request rate during typing, and the live-region status announces outcomes without stealing focus. AbortController can be layered on top for bandwidth.`,
    },
    diagram: {
      title: "Form lifecycle states",
      caption: "Every transition visible to the user; data never silently dropped.",
      mermaid: `flowchart TD
  I[Idle] --> D[Dirty on edit]
  D --> V[Validating on blur]
  V -->|Invalid| E[Errors shown summary focus]
  V -->|Submitting| S[Button busy data kept]
  S -->|Success| OK[Confirmed reference]
  S -->|Failure| F[Message retry data kept]`,
    },
  },
  "web-dev-web-foundations-seo-metadata-and-structured-data": {
    intro: `Imagine your site as a library with no catalogue cards, shelved by a tireless librarian who reads every shelf label, follows every cross-reference slip, and decides what deserves a card in the public catalogue. Search engines are that librarian at planetary scale. SEO is the discipline of making the shelving legible to her: pages she can reach, understand, trust enough to file, and quote precisely when a reader asks.

Structured data is you handing her pre-written catalogue cards — this is an article, this costs this much, these are the questions answered on this page — instead of making her guess from prose. Metadata is the same courtesy extended to every other surface a link appears on: social cards, chat previews, AI answers. There is no sorcery in any of it.

There are four mechanical stages — crawl, index, rank, present — and this chapter teaches you to measure and fix each one with the same engineering honesty you would bring to an outage.`,
    prereq: `Recall HTML Semantics and Accessibility, where headings and landmarks describe page structure, and How the Web Works, where response headers and the document head travel before visible content. Carry forward one distinction: visible words persuade a person, while metadata and structured markup make claims that crawlers and sharing tools read directly. If landmarks or document structure are vague, reread HTML Semantics and Accessibility before adding machine-readable claims here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTML head | Use \`<title>\`, \`<meta description>\`, \`<link rel="canonical">\` | Inspect view-source, not just DOM |
| HTTP status | Know \`301\` permanent vs \`404\` vs \`200\` | Never return 200 for missing pages (soft 404) |
| JSON-LD | Embed valid Schema.org structured data | Check with Rich Results Test |`,
    foundations: `The funnel, stage by stage. Crawl: automated fetchers (Googlebot, Bingbot, and others) discover URLs from sitemaps, links, and past crawls; they operate under a finite crawl budget, so wasting their fetches on duplicate, infinite, or junk parameter combinations starves real content. Index: fetched pages are parsed, rendered (including running JavaScript), understood as text plus structure plus links, canonicalised (duplicate variants consolidated to one representative URL), and stored — or rejected as thin, duplicate, or blocked.

Rank: for a query, the index is scored on relevance, authority, quality, and experience signals. Present: the result is rendered as a title link, a description snippet, possibly rich features (FAQ expansions, breadcrumbs, stars), where click-through is earned or lost. The control surfaces map to stages. robots.txt, served at the domain root, instructs crawlers which paths they may fetch — it throttles crawling and saves budget but never guarantees removal from the index, because a blocked page can still be indexed from links alone without being fetched.

XML sitemaps list canonical URLs (with honest lastmod dates) and point crawlers at the pages that matter. The canonical link element declares the preferred URL among duplicates, consolidating their signals when honoured. The title element is the strongest on-page relevance and click signal; the meta description is an editable pitch for the snippet, often rewritten by the engine when it judges its own excerpt better.

Open Graph and Twitter Card tags control social sharing presentation; JSON-LD structured data (schema.org vocabulary) supplies machine-readable facts for rich results; hreflang annotations pair locale variants so users land on their language. Core Web Vitals (LCP, INP, CLS at the 75th percentile of real visits) act as experience signals that break ties among relevant equals and compound into crawl efficiency.`,
    concepts: [
      {
        title: "Tiny example first: the card catalogue and the mis-shelved book.",
        body: `A shop puts the same blender on three URLs — with a tracking parameter, with a sort parameter, and clean — and watches its search visibility dissolve: the librarian files partial catalogue cards for all three, splits her trust between them, and shows whichever card she filled first, usually the incomplete one. The entire cure is cataloguing discipline: one canonical card (the clean URL), the other two either redirect there or declare the canonical explicitly, and the sitemap lists only the card that counts. Scale that tiny example up and it is most of technical SEO: duplicates, orphans, and parameter junk are shelving problems, and they yield to inventory.

Two corollaries follow. First, discoverability is graph theory: a page reachable only by an orphan with no internal links might as well not exist, and important pages belong within a few clicks of the homepage with descriptive anchor text. Second, every URL you mint is a permanent catalogue decision — filter combinations, session parameters, and print views multiply cards, so mint sparingly and canonicalise relentlessly.

Engineers who internalise the library picture stop asking for SEO tricks and start asking the productive question: what does the librarian's card for this page say, and who wrote it — us deliberately, or her by guessing?`,
      },
      {
        title: "Crawl control: robots.txt, sitemaps, and the honest limits of both.",
        body: `robots.txt sits at the domain root and is a list of per-agent path rules — an allow or disallow for a user-agent group, plus a Sitemap directive pointing at the sitemap location. Use it to keep crawlers out of faceted-navigation jungles, search-result pages, infinite calendars, and admin paths, thereby protecting crawl budget and origin capacity. Know its three limits cold.

It cannot stop indexing: a disallowed URL that other pages link to can enter the index as a bare URL result with no content, which occasionally outranks nothing and confuses everyone; true exclusion pairs the block with a noindex directive served while the page is briefly crawlable, or with authentication. It binds only well-behaved crawlers — bots that ignore robots.txt are a server-logistics problem, solved at the edge. And it is path-based, so a mis-scoped disallow on a shared prefix (blocking /app when you meant /app-internal) can deindex a product silently; test the file with the Search Console tester before shipping.

Sitemaps complement rather than replace internal linking: generate them from canonical URLs only, keep lastmod truthful (it is a freshness hint engines verify against behaviour), split very large sitemaps, and resubmit on major restructures. Crawl budget is the economic frame: at tens of thousands of URLs, every wasted fetch is a real page crawled less often, so prune parameter spaces, return correct 404 or 410 status for dead URLs instead of soft-404 homepages, and keep response times fast enough that the crawler's patience is spent on content.

\`\`\`widget
{"kind":"csslayout","preset":"media"}
\`\`\`

**Try it.** Adjust the viewport slider and inspect how semantic markup, clean canonical URLs, and explicit media dimensions feed both crawlers and Core Web Vitals.`,
      },
      {
        title: "Canonicalisation: one topic, one URL, signals consolidated.",
        body: `Duplicates arise innocently: www and apex spellings, http and https, trailing-slash variants, tracking parameters (utm), sort and filter combinations, print and AMP versions, and paginated sequences. Each variant is a separate URL competing for the same query, diluting the authority signals (links, relevance history) that ranking runs on. The canonical link element declares the preferred representative; engines usually honour it when the variants are genuinely equivalent.

Prefer server-side 301 redirects when both URLs are under your control — a redirect is an instruction, a canonical is a strong hint, and instructions outrank hints. Canonicalise parameter variants to the parameter-free category URL where the parameters do not change the substantive content (sort order being the classic case); keep distinct canonicals where the content genuinely differs (a filtered view that is a real landing page with unique copy). Self-canonicalise every page in a paginated series — page 2 canonicalises to itself, never to page 1 — so each page can rank for its slice.

The failure mode to fear is canonicalising non-duplicates together: telling the engine two different articles are one throws away the loser's rankings entirely, and engines detect mismatched canonicals (different titles, different main content) and may ignore the declaration. Validation habit: after any template change, sample fifty URLs across types and confirm each page's canonical, sitemap entry, and internal links all name the same preferred URL. The lint is mechanical; the wins compound quarterly.`,
      },
      {
        title: "Titles and descriptions: written for the click, measured in the SERP.",
        body: `The title element does double duty: it is a relevance signal for ranking and the headline of your result in the list, where it competes for the click. Craft rules that survive contact with reality: unique per page (duplicated titles across a catalogue waste the signal and the snippet), front-load the primary topic because truncation cuts from the end, keep roughly the first 50–60 characters carrying a complete thought since longer titles are cut or rewritten mid-phrase, and place the brand last — the topic earns the click, the brand earns the recall. The meta description is a pitch, not a ranking lever engines obey blindly: around 150–160 characters stating exactly what the page delivers and for whom, matching the query intent (informational queries want the answer summarised, transactional queries want price, availability, and differentiators).

Engines rewrite descriptions when they judge theirs better matches the query or your text is boilerplate; a precise, intent-matched description is usually kept verbatim, which is the controllable outcome. Align the visible h1 with the title's promise — title, heading, and opening content telling one story is both a relevance signal and a trust signal. Measure in Search Console: impressions tell you where you are eligible, average position tells you where you stand, click-through rate per query tells you whether the snippet earns the click it qualifies for.

Title rewrites are experiments with that console as the lab: change, wait for statistical patience, compare cohorts, keep or revert.`,
      },
      {
        title: "Structured data: catalogue cards the engine can quote.",
        body: `JSON-LD is the recommended structured-data format: a script block of type application/ld+json containing schema.org entities describing the page — Article (headline, author, publication and modification dates, image), Product (name, image, offers with price, currency and availability, aggregate ratings from genuine reviews), FAQPage (question and answer pairs), BreadcrumbList (ordered position, name, item URL chain), Organization and WebSite (identity, logo, sameAs profiles), Event, Recipe, JobPosting, and others. The governing law is exact correspondence: structured data must describe content visible on the page — the FAQ answers in markup are the answers in the accordions, the prices are the prices, the ratings came from real reviews. Violations invite manual actions that can strip rich results from whole templates, and engines increasingly decline rich presentation even for valid markup, so treat eligibility as earned visibility, not entitlement.

Placement is flexible (head or body both parse), generation from the same data objects that render the visible page prevents drift, and every template ships only after passing the Rich Results Test with zero errors. The payoff when honest: FAQ expansions, breadcrumb trails, stars, and price displays occupy more result space and lift click-through substantially on eligible queries — measurable in Search Console as rich-result impressions. Microdata and RDFa remain technically supported but JSON-LD is the format engines document, test, and evolve; write JSON-LD and let templates generate it.`,
      },
      {
        title: "Social and preview metadata: the card every link becomes.",
        body: `Open Graph tags (og:title, og:description, og:image, og:type, og:url) and their Twitter Card counterparts govern what a shared link looks like in social feeds, chat applications, and increasingly AI-assisted answers. Engineering facts that bite: scrapers generally do not execute JavaScript, follow srcset, or resize — they fetch the declared image URL as-is, so og:image must be an absolute URL to a real JPEG or PNG, conventionally 1200 by 630 pixels, with the associated type and dimensions declared. Each page type gets its own generation path from the same content model that titles the page (a product's og:title ends with its price in currency, an article's carries its author), because a generic site-wide card advertises nothing.

Cache behaviour is the operational trap: platforms cache scraped cards aggressively, so a corrected title may need the platform's debugger resubmission to refresh, and changing the image URL (versioned file names) is the nuclear reset. The same metadata discipline feeds link previews inside support tools, investor decks, and documentation embeds, multiplying the value of getting it right once. Test every template in each platform's preview debugger before launch; a broken card on launch day spends its one viral moment looking like spam.

Preview metadata is honest engineering toward machines that quote you — the structured-data law applies here too: the card must describe the page it names.`,
      },
      {
        title: "Experience signals: Core Web Vitals as tiebreaker and budget.",
        body: `Since the page-experience updates, Core Web Vitals — LCP at or under 2.5 seconds, INP at or under 200 milliseconds, CLS at or under 0.1, each at the 75th percentile of real user visits collected from Chrome user data (CrUX) — participate in ranking among relevant results. The honest calibration: excellent vitals will not outrank irrelevant content, and poor vitals will not rescue a wrong answer; among equals they break ties, and they compound through two quieter channels — faster templates earn more crawl budget per day, and faster pages retain the click the snippet won. The SEO-efficient fixes are the performance chapter's fixes: preload and size the LCP image, self-host fonts with display swap and metric-matched fallbacks, defer non-critical scripts, reserve image dimensions against shift, and inline only the critical CSS.

Measurement discipline is the transferable skill: lab tools (Lighthouse, field-simulated throttling) catch regressions before release, while Search Console's Core Web Vitals report over CrUX field data tells you what real users on real networks experienced, segmented by template. Set per-template budgets in CI, alert on p75 regressions, and treat a red template as an SEO incident with the same seriousness as a broken page — because to the ranking system, functionally, it is one.`,
      },
      {
        title: "Locales, freshness, and the honesty contract.",
        body: `International sites live or die by hreflang: each locale variant declares the full set of its alternates (the reciprocal links must agree), including an x-default for unmatched locales, so engines serve French users the French page rather than splitting ranking between wrong-language landings. The classic bugs are one-directional annotations, a locale omitted from the set, and x-default pointing at a redirecting homepage — each silently mis-serves users and divides signals. Implement from one locale table generating every page's annotations programmatically; hand-written sets drift.

Freshness is the second signal discipline: sitemap lastmod values must reflect real content changes (engines learn to distrust habitual liars), stale articles should be updated with visible revision history or retired with 410s, and datePublished versus dateModified must match what the page shows. Above all sits the honesty contract: structured data mirrors visible content, reviews are genuine and unpurchased, prices are the prices, titles describe the page delivered. Deception is penalised algorithmically (spam and thin-content systems) and manually (actions that can erase a template's visibility overnight), and in the AI-overview era the same inaccuracies teach answer engines to quote competitors instead.

Build for the query, deliver what the metadata promises, and the compounding — crawl efficiency, snippet space, click-through — follows without a single trick.

> **Common traps.** Rendering empty \`<div id="root"></div>\` shells with client-fetched titles for public marketing pages, or forgetting \`<link rel="canonical">\` when query parameters (\`?utm_source=...\`) duplicate URLs.

**Quick self-check.** What is a "soft 404", and why does returning HTTP 200 for a "Product not found" page waste crawl budget?`,
      },
    ],
    worked: [
      {
        title: "Audit a product page from SERP listing to sale.",
        body: `Starting state for the blender page: title leads with the brand and truncates before the product fits, description absent so the engine excerpted navigation boilerplate, no social card, no Product structured data, LCP 4.1s on mobile from a 1.8MB hero PNG. Fixes in order: rewrite the title topic-first within display length (product name, wattage, warranty, brand last); write a 155-character description stating capacity, motor, trial, and shipping; emit Product JSON-LD generated from the same product object that renders the price box (name, image, offers with priceCurrency GBP, price, availability InStock, aggregateRating present only because 214 genuine reviews exist); add the 1200 by 630 social card with absolute URL; convert the hero to AVIF with preload and fetchpriority high. Sixty days later in Search Console: impressions up 22 percent, click-through from 1.8 to 2.9 percent, Core Web Vitals green on the template. Every fix was obvious in hindsight — the skill being trained is seeing the whole funnel, from crawler card to click, as one engineering surface.`,
      },
      {
        title: "Untangle 1,400 faceted URLs down to 340 canonicals.",
        body: `A shop generated near-identical URLs for every filter combination — colour by size by sort — until the index held 1,400 pages competing for the same queries, crawl budget burning on combinations nobody searches for. Remediation, in layers: server-side, sort parameters that merely reorder fall through a 301 to the clean category URL; the remaining facet combinations gain a canonical link to the unfiltered category where content is substantively identical; genuinely distinct landing pages (a curated collection with unique copy) keep self-canonicals; pagination beyond the thin tail returns noindex; the XML sitemap is regenerated from canonical URLs only; robots.txt disallows the pure-tracking parameter paths to save budget. Internal linking is repointed to canonical targets with descriptive anchors.

One quarter on: indexed URLs settled at 340 clean pages, average position improved by four places on money queries, crawl frequency roughly doubled. The unglamorous name for this work is canonical discipline; the revenue name for it is the preceding sentence.`,
      },
      {
        title: "Ship FAQ rich results from support content that already exists.",
        body: `Support maintains 120 real customer questions with tested answers. Implementation: the visible page renders them as disclosure accordions; beside the markup, a generated JSON-LD block (the code field below) mirrors the questions and answer texts exactly, produced from the same content records; the Rich Results Test validates zero errors; sitemap lastmod updates on each answer edit. Within weeks, 38 percent of eligible pages show FAQ expansions in results; those pages show click-through about 45 percent above plain listings, and support contacts fall because answers surface before the click.

Two disciplines made it safe: generation from one source killed drift between visible and structured text, and the answers were already the page content — nothing was written for the machine that was not written for the human first. That ordering is the honesty contract in operational form.`,
      },
      {
        title: "Remove a page from the index when robots.txt was not enough.",
        body: `Incident: a staging report URL, linked from a public forum thread, appears in search results showing its bare URL and a snippet scraped from the linking page — despite robots.txt disallowing the path. Diagnosis in one breath: robots.txt prevented fetching, not indexing; external links indexed the URL sight-unseen. Correct removal sequence: temporarily allow crawling of that path, serve the page with a noindex meta directive (or the X-Robots-Tag header), wait for recrawl confirming the drop in the coverage report, then restore the disallow if desired.

Permanent content retirement uses the same machinery plus an honest status: 410 Gone for removed resources, so the engine stops revisiting. The general law worth memorising: crawl control and index control are different levers, robots.txt works the first, noindex and authentication work the second, and confusing them is how staging systems end up in public catalogues.`,
      },
      {
        title: "Wire hreflang for three locales without the classic half-links.",
        body: `Locales: en-GB (default market), fr-CA, de-DE, plus x-default. From one locale table, every page emits the full reciprocal set: <link rel="alternate" hreflang="en-GB" href="https://example.com/en/blender"> <link rel="alternate" hreflang="fr-CA" href="https://example.com/fr-ca/blender"> <link rel="alternate" hreflang="de-DE" href="https://example.com/de/blender"> <link rel="alternate" hreflang="x-default" href="https://example.com/en/blender"> — and the French page emits the identical set including itself. Verification procedure: fetch each variant, extract the alternate links, and programmatically confirm the sets are equal and fully reciprocal; the Search Console international targeting report confirms engine acceptance.

The incident this prevents: fr-CA users landing on English pages (signals split, bounces rise, the French page ranks for nothing). Generated-from-one-table is the whole trick; the bug class dies when no human hand-assembles per-page sets.`,
      },
      {
        title: "Take a template's vitals from red to green in field data.",
        body: `Search Console flags the blog template: CLS 0.28 at p75, LCP 3.9s on mobile. Field-data forensics first, lab second: the shift sources are featured images without dimensions (box collapses, then jumps), a late ad slot resizing, and webfont swap re-flowing the nav. Fixes: emit width and height attributes from the upload pipeline's stored metadata, reserve the ad slot with an aspect-ratio box, self-host the font with display swap and size-adjusted fallback metrics.

Lab verification on throttled mobile shows CLS near zero and the deferred hero image now preloaded with fetchpriority high brings LCP under 2.5s in simulation; the verdict that counts arrives weeks later as CrUX p75 in Search Console crossing into green. Budget the wait honestly in planning: field data is a 28-day rolling window, so a template fix announces itself about a month after shipping. Teams that understand this stop declaring victory at the lab score and start managing the percentile — which is the score the ranking system reads.`,
      },
    ],
    exam: [
      {
        question: "Practice: why does robots.txt fail to guarantee a page stays out of the index?",
        answer: `Practice solution: robots.txt only instructs crawlers not to fetch; indexing can still occur from inbound links and references, producing a bare-URL result. Exclusion from the index requires noindex served on a crawlable response (meta directive or header) or authentication, followed by recrawl. The roles are distinct levers: robots.txt manages crawl budget and politeness, noindex manages index membership, and staging incidents are born from swapping them.`,
      },
      {
        question: "Practice: when does a canonical link backfire rather than help?",
        answer: `Practice solution: when the variants are not actually duplicates. Canonicalising two substantively different pages tells the engine to consolidate their signals onto one and drop the other, discarding rankings the second page earned on its own merit — and engines may ignore mismatched declarations outright. Canonical is a promise of equivalence: make it only where the content is equivalent, or use 301 redirects where one URL should simply cease to exist.`,
      },
      {
        question: "Practice: what must structured data satisfy beyond being valid JSON-LD?",
        answer: `Practice solution: correspondence. The markup must describe content visibly present on the page — FAQ answers matching the accordions, prices matching the price box, ratings from genuine reviews — because engines validate the claim against the rendered page and punish mismatch with lost rich results or manual actions. Valid syntax earns eligibility for consideration; truthful correspondence is what keeps the rich presentation, template after template.`,
      },
      {
        question: "Practice: why do engines rewrite your meta description, and how do you keep yours?",
        answer: `Practice solution: the description is a pitch the engine may replace with an excerpt it judges closer to the query — which happens when yours is boilerplate, keyword-stuffed, or intent-mismatched. A precise 150–160 character description matching the query intent and the page's opening content is usually retained verbatim. You cannot force retention; you can be the best excerpt available, which is the same skill as writing a good opening paragraph.`,
      },
      {
        question: "Practice: a page ranks first but converts badly. Which SEO stage is failing?",
        answer: `Practice solution: presentation, the fourth stage — the snippet is earning position but losing the click, or the click wins and the landing experience betrays the promise. Search Console separates the suspects: high impressions with low click-through at good positions indicts title and description; strong click-through with weak downstream metrics indicts intent match between snippet and page. Crawl and index stages are healthy by definition once the page ranks; debugging starts where the user does, in the result list.`,
      },
      {
        question: "Practice: why must Core Web Vitals be read at the 75th percentile of field data rather than a lab score?",
        answer: `Practice solution: the ranking and experience systems consume p75 real-user data (CrUX), because medians hide the slowest quarter of visits — the users on cheap phones and poor networks whose experience your reputation actually rides on. A lab score on a flagship machine over fiber is a regression detector, valuable before release; the field percentile weeks later is the verdict. Managing to the lab number alone optimises for a user who does not exist.`,
      },
    ],
    cheat: [
      "Funnel: crawl, index, rank, present — measure each stage separately.",
      "robots.txt throttles crawling; noindex removes from the index; never swap the levers.",
      "Sitemap lists canonicals only, lastmod honest; internal links do the real discovery.",
      "Canonical: one URL per topic; 301 beats hint; never canonicalise different content together.",
      "Title: unique, topic-first, complete thought inside ~60 chars, brand last.",
      "Description: ~150–160 chars of intent-matched pitch; engines rewrite boilerplate.",
      "hreflang: full reciprocal sets from one table, x-default included.",
      "JSON-LD generated from page data; must mirror visible content exactly.",
      "Social cards: absolute 1200×630 JPEG/PNG image; scrapers run no JavaScript.",
      "Pagination self-canonicalises; orphans and param jungles waste crawl budget.",
      "Vitals p75: LCP 2.5s, INP 200ms, CLS 0.1 — field data is the verdict, lab is the smoke alarm.",
      "Honesty contract: metadata promises only what the page visibly delivers.",
    ],
    recap: `SEO is catalogue engineering: crawlable and canonical pages the librarian can file once, titles and descriptions that earn the click they qualify for, structured data that mirrors the visible page exactly, locale sets generated whole, and field-measured experience fast enough to win ties. No tricks survive the honesty contract; the mechanics compound.`,
    code: {
      title: "FAQPage JSON-LD generated from the visible answers",
      language: "html",
      code: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "Do you ship internationally?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes - we ship to 40+ countries, with duties calculated at checkout."
      }
    }
  ]
}
</script>`,
      explanation: `The answer text is generated from the same record that renders the visible accordion, so markup and page cannot drift. Eligibility for FAQ rich results is earned by correspondence, not by the script block alone.`,
    },
    diagram: {
      title: "SEO funnel from crawl to click",
      caption: "Four stages, each with its own instruments and failure modes.",
      mermaid: `flowchart TD
  R[robots and sitemap permit crawl] --> C[Crawl budget spent well]
  C --> I[Index one canonical]
  I --> K[Rank relevance and experience]
  K --> S[SERP snippet earns click]
  S --> V[Page delivers the promise]`,
    },
  },
  "web-dev-web-foundations-browser-devtools-mastery": {
    intro: `Imagine investigating a building's plumbing with only a wrench and intuition — that is debugging a web page without DevTools. The browser ships a full laboratory inside itself: a live view of the document and its computed styles, a console wired to the page's runtime, a debugger that pauses time, a network observatory with a waterfall of every byte's journey, a profiler that draws the frame-by-frame timeline, and memory instruments that expose what the page refuses to forget. Seniority in web engineering is largely fluency in this laboratory.

The symptom "the page is slow" becomes, in trained hands, a named long task in a named function; "the button does nothing" becomes a swallowed 401 visible in one filter. This chapter teaches the panels as one connected instrument set — what each measures, which symptom each owns, and how traces turn arguments about performance into arithmetic.`,
    prereq: `Recall How the Web Works, where DNS, connection setup, HTTP status and rendering each fail with a different symptom, and CSS Layout and Responsive Design, where computed boxes can be inspected. The single idea to carry forward is that the browser exposes its live DOM, CSSOM, network timing and rendering work for inspection. If the layer-by-layer failure picture is vague, reread How the Web Works first.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTTP basics | Read status codes and headers | Review How the Web Works |
| DOM & CSS | Inspect computed styles and box model | Open Elements → Computed |
| Console | Read stack traces and set breakpoints | Prefer breakpoints over \`console.log\` spam |`,
    foundations: `Access is universal: F12 (or the platform equivalent), right-click then Inspect on any element, or the command menu. The panel map: Elements shows the live DOM tree with the Styles pane listing each matching rule (losers struck through with source file and line), the Computed pane giving final values per property, the box-model diagram of margin, border, padding and content, layout overlays for flex and grid, and pseudo-state forcing for hover, focus, and active. Console evaluates expressions in page context, logs at five severities plus table and group views, prints uncaught exceptions with stacks, and offers power utilities: dollar-zero for the Elements-selected node, dollar-underscore for the last expression result, copy(value) to the clipboard, monitorEvents for event streams, and queried/inspected shortcuts.

Sources is the debugger: file tree, breakpoints (plain, conditional, and logpoints that print without pausing), XHR/fetch breakpoints by URL pattern, DOM breakpoints on attribute or child changes, pause-on-exceptions, watch expressions, the call stack, stepping controls, blackboxing of vendor and minified code, snippets for reusable experiments, and workspace mapping to persist live edits. Network records every request with timing phases (queueing, DNS, connection, TLS, time-to-first-byte, download), sizes raw versus decoded, headers and payloads, status filtering, request blocking, response overriding, throttling presets plus offline simulation, cache-bypass reloads, and HAR export/import. Performance records a timeline of the main thread — scripting, style recalculation, layout, paint, compositing — flagging tasks over 50ms, forced synchronous layouts, and long handlers; Memory takes heap snapshots whose diffs expose retained garbage and detached DOM.

Application exposes storage (cookies with their flags, local and session storage, IndexedDB, Cache Storage, service workers) and clear-site-data resets for true cold loads. Lighthouse audits performance, accessibility, best practices and SEO against thresholds in CI, and the Coverage panel reports code that never executed.`,
    concepts: [
      {
        title: "Tiny example first: who wins, and why the panel knows.",
        body: `A button renders the wrong colour. In the Elements panel, selecting it shows the Styles pane: five competing background declarations, four struck through, one live — each annotated with its source file, line, and the reason the cascade crowned it (origin, layer, specificity, order). The Computed pane confirms the final painted value.

This ten-second inspection replaces the traditional twenty-minute stylesheet spelunk, and it teaches the transferable skill: about half of all "CSS bugs" are actually cascade questions with a visible answer. The second half of the panel's value is non-destructive experiment: toggle declarations off, edit values inline, force pseudo-states such as focus to inspect the focus style — every change is live and vanishes on reload, making the browser a scratchpad for hypotheses. The box-model graphic closes the loop for layout disputes: margin, border, padding and content pixel counts at a glance settle "why is this wider than that" instantly.

Mastery habit: read Computed before editing Styles, because Computed tells you what the browser believes, while Styles tells you who convinced it. That order — belief first, advocacy second — generalises to every panel in this chapter.`,
      },
      {
        title: "Console: the page's own voice, amplified.",
        body: `Beyond logging values, the Console is a REPL attached to the live page with introspection superpowers. console.table renders arrays of objects as aligned, sortable columns — instantly revealing structure and outliers in API data. The dollar shortcuts bind the panels together: dollar-zero is the element selected in Elements, dollar-one through dollar-four are recent selections, dollar-underscore the last evaluated result — so an inspection flows into a script without retyping a query. copy passes any value to the clipboard as usable JSON for a bug report. monitorEvents subscribes a function to every event of a chosen type on a node, turning "something clears my form" into a timestamped stream. Pause-on-exceptions (configured in Sources, surfaced in Console) halts execution at the throw site with full scope access — the fastest known route to "where did it throw" in minified bundles.

Structured logging discipline matters in production code you ship: keep log volume sane, gate verbose diagnostics behind flags, and prefer logpoints (below) for one-off questions in shipped code so the codebase stays clean. The trap to unlearn: sprinkling console.log as your primary debugging method leaves archaeology in the repository and teaches nothing about timing, because logs arrive after the fact while breakpoints stop the world.

\`\`\`widget
{"kind":"httplifecycle","preset":"waterfall"}
\`\`\`

**Try it.** Use the RTT waterfall to practice reading the Network panel staircase: DNS, Initial Connection, SSL, Waiting for server response (TTFB), and Content Download.`,
      },
      {
        title: "Sources: breakpoints, logpoints, and stopping time legally.",
        body: `The debugger's core idea is pausing execution at exact places with full state access, then stepping with intent. Plain breakpoints answer "what is true when this line runs". Conditional breakpoints stop only when an expression holds — pause when the user id equals the reported account, not every iteration of a hot loop.

Logpoints print a formatted expression without pausing or editing shipped source, ideal for counting invocations and watching values cross a boundary. XHR/fetch breakpoints pause when a request to a URL pattern is about to fire, proving who called an endpoint and with what arguments. DOM breakpoints pause when a node's attributes or children change, catching the rogue script that mutates your subtree.

Pause on uncaught (or all) exceptions halts at the throw inside minified vendor code. Blackboxing marks library and minified files as pass-through so stepping hops over frameworks and lands in your code; the call stack pane then navigates frames and scope variables per frame. Watch expressions pin the variables you care about across steps.

Snippets save experiments as reusable scripts; workspace mapping writes live CSS and JS edits back to local files during a session. The workflow this enables — reproduce, pause at the seam, inspect scope, step across the boundary — converts intermittent mysteries into deterministic observations, which is the whole craft of debugging stated in one sentence.`,
      },
      {
        title: "Network: the waterfall does not argue.",
        body: `The Network panel is an observatory log of transport truth: every request with its initiators (which script or element caused it), timing phases (blocked, DNS, connect, TLS, service worker start, request and response), sizes (transfer versus decoded, compressed savings visible), and full headers and payloads. Reading skills: the waterfall indent shows dependency chains — a font discovered only after a stylesheet loads; filtering by type, domain, or status isolates the failing class (status 4xx and 5xx alone answers most incident questions in seconds); the Size column exposes cache behaviour ((memory cache), (disk cache), or a 304 revalidation) without guessing. Active weapons: request blocking simulates a dead third party locally; response overriding fakes API payloads to test UI states the backend cannot yet produce; throttling to Slow 3G or a custom profile plus CPU throttling recreates your median phone instead of your fibre-connected laptop; offline mode rehearses error paths and service worker behaviour; HAR export packages the whole session — timings, headers, bodies — as evidence a support engineer can replay exactly.

The discipline this panel instils: never debate performance from memory when a waterfall exists. Queueing time indicts connection limits and priorities; long TTFB indicts the server and the path to it; long download with fast TTFB indicts payload size. Each phase owns a different fix, and the panel assigns blame before you spend an hour fixing the wrong one.`,
      },
      {
        title: "Performance traces: long tasks, forced layouts, and frame budgets.",
        body: `Recording a user flow in the Performance panel produces a timeline where the main thread's work is coloured by kind — scripting, style, layout, paint, compositing — and tasks longer than 50ms are flagged, because a single task that long can consume a frame budget whole and will surface in interaction latency. Clicking a long task reveals its exact function stack: the handler, library, or layout thrash responsible, replacing "the page janks" with a file and line. Two pathologies dominate.

Forced synchronous layout: JavaScript writes styles then reads geometry (offset dimensions, bounding client rectangles) in the same task, compelling the browser to compute layout immediately and repeatedly — visible as layout warnings chained inside handlers; the cure is batching reads and writes, or moving reads into requestAnimationFrame. Layout thrash in scroll and resize handlers is the same disease at higher frequency. Second, overlong startup work: parsing and executing megabytes of JavaScript before first paint, visible as tall scripting blocks before the first paint marker; cures are deferral, splitting, and shipping less, all measured by the trace.

The Rendering instrument panel adds paint flashing (regions repainting live), frame-rate metering, and layout-shift region display. Habit: record the exact user journey (typing, scrolling, clicking the slow button) rather than a passive page load, five to ten seconds, then read the top screenshot and the longest tasks — the trace almost always names the next fix without further hypotheses.`,
      },
      {
        title: "Memory snapshots: hunting what the page refuses to forget.",
        body: `Memory leaks in web pages rarely crash outright; they tax — a dashboard smooth at minute one stutters at minute twenty as retained objects accumulate. The heap snapshot tool answers with arithmetic: snapshot at baseline, perform the suspect interactions (navigate, filter, open and close components), snapshot again, and compare by size and by class. Detached DOM nodes — elements removed from the document but retained by JavaScript references (event listeners, registries, closures, observers never disconnected) — are the signature finding, individually small and collectively fatal.

Two side instruments: the allocations timeline and sampling profiler attributes growth to the intervals doing it, and the performance panel's memory graph plots the climb during a recorded session. Canonical causes from the field: chart libraries never destroyed on unmount, intervals and observers surviving route changes in single-page applications, global registries that append per interaction, caches keyed without eviction. Fixes follow the same grammar: destroy on unmount, disconnect observers, bound caches with WeakMap where lifetimes should follow the DOM, and clear timers in teardown.

Verification is a flat profile over an extended session — two hours in the original dashboard incident — because leaks are only proven gone at durations QA rarely reaches. Teach the team the baseline-compare ritual; it converts "the app slows down over time" from a vibe into a retained-size table with owners.`,
      },
      {
        title: "Application, Lighthouse, and Coverage: storage, budgets, and shipped-code truth.",
        body: `The Application panel is the page's filing cabinet: cookies (with HttpOnly, Secure, and SameSite flags displayed — the fastest audit of session-hardening claims), local and session storage contents, IndexedDB databases, Cache Storage entries owned by service workers, and the service worker lifecycle itself including update and bypass controls. Its highest-value button is the nuclear clear: wipe storage, caches, and workers, then reload for a genuinely cold first visit as a new user experiences it — half of "works on my machine" mysteries are warm-cache artefacts visible only from this panel. Lighthouse wraps the laboratory into scored audits (performance, accessibility, best practices, SEO) with quantified opportunities (render-blocking resources, unused JavaScript, image formats, text compression); run it in CI with budgets that fail the build on regression, because a score nobody gates is a score that drifts.

The Coverage panel closes the loop on shipping discipline: it lists scripts and styles with executed versus dead byte percentages per file, so "ship less" becomes a measured inventory — code that never runs on representative journeys is split, deferred, or deleted, not argued about. Together these three instruments answer the standing questions of web operations: what state are we keeping, what are we scoring, and what did we ship that nobody executed.`,
      },
      {
        title: "Triage order: symptom, layer, panel — in that sequence.",
        body: `DevTools fluency is mostly routing: each symptom family owns a first panel, and opening the wrong one first is the expensive mistake. Rendering wrong (layout, colour, overlap): Elements, Computed, then Styles pseudo-states. Script error or wrong behaviour: Console for the exception and stacks, Sources pause-on-exceptions to catch it at the throw, XHR breakpoints to prove the data.

Slow network or failed request: Network waterfall first, headers and initiator chain, throttled reproduction. Jank or slow interaction: Performance recording of the exact gesture, long tasks and forced layouts. Grows slower over time: Memory baseline-compare. "Works for me" disputes: Application clear-site-data plus a HAR exchange, so both parties debug the same session.

The routing table lives on the wall of good teams because incidents are the worst classroom: the panel choice is made in the first ninety seconds and determines whether the next ninety minutes are measurement or wandering. One meta-rule sits above the table: reproduce under realistic conditions (throttling, cold cache, the reported device class) before concluding anything — most DevTools heartbreak comes from diagnosing the wrong environment with great precision.

> **Common traps.** Testing performance only on a desktop M-series laptop over fiber. Always throttle Network to "Slow 4G" and CPU to "4× slowdown" in DevTools before calling a page fast.

**Quick self-check.** In the DevTools Network waterfall, what does a long green "Waiting (TTFB)" bar tell you compared to a long blue "Content Download" bar?`,
      },
    ],
    worked: [
      {
        title: "Shrink a two-second blank checkout on throttled 3G.",
        body: `Reproduction setup: Network throttling to Slow 3G, cache disabled, reload with the waterfall open. Findings stack up in initiator order: a render-blocking stylesheet arrives at 600ms; the main script (400KB) downloads until 1.4s and then executes 1.1s of main-thread work before first meaningful paint; a hero image queues behind both. Fixes, each owned by one panel's evidence: defer the application script and split the vendor bundle (Performance trace shows execution as the blocker), inline the payment form's critical CSS (the media-onload swap pattern for the full sheet), font-display swap with self-hosted woff2, and preload the hero with fetchpriority high.

Re-record: first paint from 2.0s to about 700ms in simulation, Lighthouse performance 48 to 79, low-end Android conversion up 9 percent in the following month. Every fix was read off an instrument inside an hour — the panel sequence (Network, then Performance, then Lighthouse) is the worked example of the triage table.`,
      },
      {
        title: "Catch the save button that silently swallowed 401s.",
        body: `Report: saves intermittently do nothing. Console shows no exception; the Sources pause-on-exceptions stays silent because nothing throws — the promise resolves with a failure status the code ignores. Network filter status 4xx/5xx reveals the pattern: roughly one save in fifteen returns 401 (session expired mid-edit), and the UI updates optimistically as if it succeeded.

Fix at the seam the panel exposed: intercept responses, treat 401 as session-expired — persist the draft locally, message "Session expired. Your changes are saved on this device; sign in to sync", and route to login with a return path. Add a logpoint on the catch branch for telemetry on recurrence.

The whole defect class died from one filter column, and the HAR file a support engineer captured from the reporter's browser replayed the exact exchange in staging. Lesson generalised: silent failures are network-panel diseases; the Console only sees the ones that throw.`,
      },
      {
        title: "Hunt the leak that froze a dashboard at minute twenty.",
        body: `Protocol: heap snapshot at t-zero reads 8MB; interact with filters and route changes for twenty minutes; snapshot again at 94MB. Comparison view sorted by retained size shows 4,200 detached DOM nodes retained through a registry array inside a charting wrapper that was never torn down on unmount — plus a status-poller interval from a previous view still firing. Fixes: destroy charts on unmount, disconnect observers, clear the interval in the same teardown, and bound the per-widget cache with a WeakMap keyed by the DOM node so retention follows element lifetime.

Verification: repeat the twenty-minute script; heap now plateaus, and a two-hour soak stays flat. The executive symptom ("reboot the monitor daily") traced to two teardown omissions. Note the instrument order: Performance memory graph proved the climb existed; snapshots named the retainer; only then did code change.

Skipping to code edits before the comparison would have been guessing with a profiler's blessing.`,
      },
      {
        title: "Fix a forced synchronous layout in a scroll handler.",
        body: `Before (the pattern DevTools flags inside the handler stack): onscroll = () => { box.style.width = level + "px"; const h = box.getBoundingClientRect().height; label.textContent = h; }; — write, read, write, read: every event forces a fresh layout computation before the next paint. After: batch the phase separation — perform all reads first (or cache geometry on resize), then all writes; where a read must follow a write, defer it: requestAnimationFrame(() => { const h = box.getBoundingClientRect().height; label.textContent = h; }); The trace after the fix shows the layout warnings gone and the handler under a millisecond. The rule for reviewers is quotable: never read geometry after writing styles in the same task. This one-liner of discipline, enforced in review, prevents the most common self-inflicted jank class on scroll-heavy pages.`,
      },
      {
        title: "Pinpoint a rogue mutation with a DOM breakpoint.",
        body: `Mystery: a settings panel's checkbox unchecks itself a second after users toggle it. Console logging finds nothing because the mutation is not in their code path on inspection. Procedure: set a DOM subtree-modification breakpoint on the panel node in Sources, toggle the checkbox, and execution pauses in an unrelated analytics script that rewrites a sibling attribute — which, given the framework's diffing, resets the control.

The stack plus scope view names the third party and the exact line; the fix is removing the attribute rewrite (or upgrading the analytics tag that owned it), verified by re-toggling with the breakpoint armed and watching nothing pause. DOM breakpoints are the least-known debugger feature and the only one that answers "who touched this node" directly — the when and why questions that logging guesses at. Keep the technique in the team playbook beside pause-on-exceptions; together they cover the two great unknowns of modern pages: who threw, and who mutated.`,
      },
      {
        title: "Turn a support ticket into a replayable HAR.",
        body: `Ticket: "invoice page sometimes shows old prices" with no steps. Ask the reporter (or support staff with screen-share) to reproduce once with Network recording on and export the HAR; import it in your browser and the session replays request-for-request, timings and headers intact. Inspection shows the pricing endpoint answering 200 with Cache-Control: public, max-age=86400 on an HTML-adjacent JSON fetch in the reporter's region PoP — the stale-price incident pattern from the caching chapter, reproducible only with the reporter's geography and cache state.

Without the HAR the investigation is interview theatre; with it, the header is the first thing on screen and the fix (revalidation policy plus PoP purge) ships the same day. The operational habit: every production network mystery ends with an exported session attached to the ticket, because "works in staging" is a statement about a different network until proven otherwise.`,
      },
    ],
    exam: [
      {
        question: "Practice: when does a logpoint beat console.log?",
        answer: `Practice solution: when the question is asked of shipped code you should not edit or redeploy — logpoints print formatted expressions from the debugger without pausing execution or touching source. They count invocations, watch values cross boundaries, and vanish when the session ends, leaving the repository clean. console.log remains right for code you own and are changing; logpoints are for interrogating production-shaped builds, third-party code paths, and one-off questions where the edit-rebuild cycle costs more than the answer is worth.`,
      },
      {
        question: "Practice: what does a forced synchronous layout warning tell you, and where is the fix?",
        answer: `Practice solution: JavaScript read geometry (offset sizes, bounding rectangles) after writing styles in the same task, forcing the browser to synchronously compute layout mid-script — repeated, this thrashes frames. The fix lives in the offending handler: batch all reads before all writes, cache geometry, or move the read into requestAnimationFrame. DevTools names the stack; the repair is a code-structure change, not a DevTools setting, and reviewers can enforce the no-read-after-write rule mechanically.`,
      },
      {
        question: "Practice: why offer throttling and offline simulation in the Network panel?",
        answer: `Practice solution: because development machines and offices run on fibre and localhost, while users arrive on 2G, trains, and congested cells — an environment whose latencies change which defects exist. Throttling to Slow 3G with CPU scaling recreates the median reality cheaply enough to debug inside it, and offline mode rehearses failure paths and service worker behaviour that production will otherwise improvise. No other tool puts the user's network in the room for free.`,
      },
      {
        question: "Practice: a leak report says the page slows after twenty minutes but fresh-load QA passes. Instrument and protocol?",
        answer: `Practice solution: Memory heap snapshots in baseline-compare protocol — snapshot, run the twenty-minute interaction script, snapshot, diff by retained size and class. QA passes because lifetimes that short never accumulate the retainers (detached nodes, unremoved listeners, unbounded caches). The comparison names the retaining structure and its owner; fixes are teardown discipline (destroy, disconnect, clear, bound), verified by a flat profile over an extended soak.`,
      },
      {
        question: "Practice: which panel owns 'works on my machine but not for the user' disputes, and what two artifacts settle them?",
        answer: `Practice solution: Network and Application together. Clear site data for a cold-cache reproduction (warm caches hide a whole defect class), then reproduce under throttling matching the report, and exchange a HAR file so both parties debug the identical recorded session. Most such disputes are environment differences — cache state, geography, network profile, storage residue — and the instruments exist precisely to make the environment explicit and shareable instead of anecdotal.`,
      },
      {
        question: "Practice: what is blackboxing in Sources, and what does it change about stepping?",
        answer: `Practice solution: it marks files (vendor bundles, minified libraries) as pass-through, so step-into and step-over skip their internals and land back in your code. Without it, debugging a call through a framework means single-stepping ten thousand lines of someone else's machinery. Blackboxing is configured per pattern (scripts under node_modules paths etc.) and is the difference between a usable step-through debugger and a maze on modern bundles.`,
      },
    ],
    cheat: [
      "Elements: Computed is belief, Styles is advocacy; box graphic settles size disputes.",
      "Console: table for data, dollar-zero binding, copy() for evidence, pause-on-throw.",
      "Sources: conditional breakpoints, logpoints, XHR and DOM breakpoints, blackbox vendor code.",
      "Network: waterfall phases assign blame; status filter finds failures; HAR replays sessions.",
      "Throttle before you conclude: Slow 3G plus CPU scaling is the median user, not your laptop.",
      "Performance: long tasks over 50ms; click for the stack; record the gesture, not the load.",
      "Forced layout: never read geometry after writing styles in the same task.",
      "Memory: baseline, interact, snapshot, compare — detached nodes retain through closures.",
      "Application: clear site data for true cold loads; inspect cookie flags and SW caches.",
      "Lighthouse in CI with budgets; Coverage deletes code that never ran.",
      "Triage by symptom: render→Elements, errors→Sources, transport→Network, jank→Performance, growth→Memory.",
      "Warm cache lies: reproduce cold, throttled, and on the reported profile before theorising.",
    ],
    recap: `DevTools is the web's laboratory: Elements for cascade truth, Console and Sources for execution truth, Network for transport truth, Performance for frame truth, Memory for retention truth. Fluency is routing — symptom to layer to panel — and reproducing under the user's real conditions before forming any theory.`,
    code: {
      title: "Console utilities that earn their keep",
      language: "javascript",
      code: `console.table(users);
$0;
copy(window.__lastPayload);
monitorEvents(document.querySelector("#panel"), "click");
$$(".card").length;`,
      explanation: `console.table exposes data structure at a glance, dollar-zero reuses the Elements selection, copy moves the value to the clipboard for a report, and monitorEvents streams a node's event life — small tools that retire manual inspection.`,
    },
    diagram: {
      title: "DevTools triage routing",
      caption: "Symptom to layer to panel: the first ninety seconds decide the rest.",
      mermaid: `flowchart TD
  S[Symptom reported] --> Q{Which layer?}
  Q -->|Looks wrong| E[Elements Computed Styles]
  Q -->|Behaves wrong| C[Console Sources breakpoints]
  Q -->|Loads slow or fails| N[Network waterfall HAR]
  Q -->|Janks or ages badly| P[Performance Memory]`,
    },
  },
  "web-dev-web-foundations-web-performance-fundamentals": {
    intro: `Performance is respect, measured. Every hundred milliseconds a page wastes is a user deciding whether your product values their time, and on the networks most of the world actually uses the budget is spent before your code even runs — a cold HTTPS connection alone costs several round trips of pure ceremony. Web performance engineering is the discipline of spending that budget deliberately: knowing what blocks the first paint (the critical rendering path), what deserves the network's priority (resource hints), what should not be fetched at all yet (lazy loading and splitting), and what you ship in the first place (bundling and compression), all governed by numeric budgets (Core Web Vitals at the 75th percentile of real visits) instead of vibes.

Think of the browser as a restaurant kitchen line during lunch rush: the goal is not to cook every dish faster in isolation, it is to fire the hero dish first, keep orders off the grill that are not ready to serve, and stop specialised stations from blocking the pass. This chapter walks that line station by station.`,
    prereq: `Recall How the Web Works, where a cold load pays DNS, TCP, TLS and request round trips before rendering begins, and Browser DevTools Mastery, where Network and Performance panels make those costs observable. Carry forward one idea: time to first meaningful paint is governed by the critical path of downloads and rendering work that blocks it. If that path is vague, reread How the Web Works first.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Critical path | Know CSS blocks render; sync JS blocks parse | Review How the Web Works |
| Core Web Vitals | Know LCP, INP, and CLS targets | 2.5s LCP · 200ms INP · 0.1 CLS |
| Bundling | Split routes so initial JS stays lean | Measure compressed transfer size |`,
    foundations: `The critical rendering path is the sequence that must complete before pixels: HTML bytes parse into the DOM; CSS bytes parse into the CSSOM; DOM plus CSSOM combine into the render tree; layout computes geometry; paint and composite produce pixels. Three things can stall it. Render-blocking stylesheets: the browser waits for the complete CSSOM before first paint, because painting unstyled content then repainting (flash of unstyled content) is worse than waiting briefly — even rules that turn out unused block.

Parser-blocking scripts: a classic script in the head pauses HTML parsing until fetched and executed, because script may query or mutate the DOM being built; defer scripts download in parallel and execute after parsing in document order, async scripts execute on arrival with no order guarantee, and module scripts are deferred by default. Web fonts: text using a font that has not arrived either waits invisibly (FOIT, governed by font-display: block with a short invisible period then fallback) or swaps from a fallback (font-display: swap) — with layout consequences either way. Resource hints manipulate the scheduler: preload fetches a specific resource now at high priority (fonts, the LCP image, critical chunks), prefetch fetches likely-next-navigation resources at low priority, preconnect runs DNS plus TCP plus TLS early for a known third-party origin, dns-prefetch cheapens just the DNS step, and HTTP 103 Early Hints let a CDN or server announce preloads while the origin is still computing.

Fetch priority (fetchpriority high, low, or default) nudges the browser's own scheduling, notably for images. Lazy loading defers below-fold images and iframes (loading lazy), embeds, and beyond-the-fold JavaScript via dynamic import or framework lazy wrappers; IntersectionObserver generalises the trigger to any custom behaviour. Bundling controls bytes: tree-shaking removes unreferenced exports (best with side-effect-free packages), code splitting by route and by heaviness moves bytes off the initial path, minification strips waste, and brotli compression typically beats gzip by roughly a fifth on text.

The budgets that govern the whole system — LCP at or under 2.5s, INP at or under 200ms, CLS at or under 0.1, all p75 field data — are covered in depth later in this module; here they are the reason every technique below must be measured before and after.`,
    concepts: [
      {
        title: "Tiny example first: the kitchen pass and the blocking ticket.",
        body: `A bistro kitchen fires tickets in order. One ticket — dessert for table twelve, not needed for twenty minutes — hits the grill at peak because it arrived first, and every main course waits behind it: the pass backs up, plates go out cold, reviews suffer. Every restaurant fixes this by sequencing: mains fire first, desserts later, and a ticket that cannot start yet waits off-line without blocking the station.

The critical rendering path has the identical pathology. A synchronous script at the top of the document is the dessert on the grill: it blocks parsing, blocks paint, and helps nobody see the page. A render-blocking stylesheet for the entire site is a menu printed so slowly the kitchen cannot open.

The fixes map one-to-one: defer or async scripts (fire off-line, join in order or on arrival), inline the few styles the first paint needs and load the rest after (fire the mains now, the rest of the menu next), preload the hero image (start the signature dish the moment the order lands), and split the dashboard bundle off the marketing visit (do not cook meals for diners who only came for coffee). Hold this picture and every hint, attribute, and bundler option below becomes the same sentence: the right bytes, at the right station, in the right order — because the first paint cannot wait for the last ticket.`,
      },
      {
        title: "The critical rendering path, dissected station by station.",
        body: `Read the path as a production line with three blocking points. Parsing: HTML streams in and the parser builds the DOM incrementally — it can paint progressively as soon as blocks complete, which is why streaming matters. Style: a stylesheet anywhere in the head blocks further rendering (not parsing) until its CSSOM is ready; incremental progress means a head stylesheet delays first paint even though the body below might be parsed already.

The legitimate trade is inlining only the critical CSS — the rules the above-the-fold paint needs, typically a couple of kilobytes — directly in the document, while the full stylesheet loads normally and caches aggressively; inlining everything defeats caching and inflates every navigation. Script: synchronous scripts block both parsing and paint; deferred scripts preserve document order after parsing; async scripts race; modules defer by default and also unlock modern bundling semantics. The inspector's view of all this is the Network waterfall's dependency chains plus the Performance trace's first-paint marker — the gap between navigation start and first paint is your path cost, decomposable into connection ceremony, HTML transfer, stylesheet wait, and script execution.

Two corollaries govern optimisation order: fix the longest blocking segment first (a trace names it), and expect diminishing returns — after connection reuse, critical CSS, and deferred scripts, leftover path problems are usually payload size or server time, which are different stations entirely.

\`\`\`widget
{"kind":"csslayout","preset":"pipeline"}
\`\`\`

**Try it.** Switch between animating \`transform\` and animating \`left\`/\`width\` to see how avoiding Layout and Paint keeps animations inside the 16.6 ms 60fps budget.`,
      },
      {
        title: "Resource hints and priorities: telling the browser the order of service.",
        body: `Browsers schedule fetches with heuristics; hints override them with your knowledge. preload says: this exact resource is needed by this page, fetch it now at high priority — correct for the LCP hero image, the primary webfont file, and critical script or style chunks; incorrect for below-fold media, where it steals priority from pixels the user is waiting on. The font preload trap is canonical: font preloads require the crossorigin attribute (fonts are fetched in CORS mode), otherwise the file downloads twice — once for the preload, once for the render — doubling the very cost you meant to cut. imagesrcset and imagesizes variants of preload let the hero's responsive candidates be chosen before the image element is even parsed. prefetch says the opposite tempo: low-priority fetch for a probable next navigation (the pricing page linked from every view), discarded if the network is busy and useless if the guess is wrong, so prefetch only high-probability targets. preconnect pays the DNS TCP TLS ceremony early for origins you know will be needed (the font CDN, the analytics endpoint) — one to two round trips saved per origin, wasted if the origin is never touched, so connect only to certainties. fetchpriority high on the LCP image and low on lazy galleries refines the browser's estimator with ground truth. Server-side, HTTP 103 Early Hints let the edge announce preloads while the origin application still computes the response — the hint travels in the first flush, the body later.

The meta-rule: hints are priority claims competing inside a fixed budget; spray them and the scheduler believes none of them. Audit with the waterfall: the preloaded hero should start early and finish first among its class.`,
      },
      {
        title: "Fonts without the flash or the shift.",
        body: `Web fonts tax the path twice: the font file must download (usually discovered only after CSS parses), and text must decide whether to wait or swap. font-display chooses the failure shape. swap shows fallback text immediately and swaps when the font arrives — fast paint, achievable shift when metrics differ. block hides text briefly (historically up to about three seconds) then falls back — no shift, but invisible text on slow networks, the worst outcome for LCP if the headline is text. optional avoids hiding and mostly avoids swapping, at the price of sometimes never meeting the webfont on slow connections — appropriate for decorative faces. The engineering bundle that makes swap painless: self-host in woff2, preload the one or two critical weights with crossorigin, subset to needed glyphs where licensing allows, and declare size-adjust plus ascent-override and descent-override in the fallback @font-face so the fallback metrics approximate the webfont's — then the swap changes glyphs without moving line boxes, killing the nav-height CLS that font swaps classically cause. Variable fonts cut the file count for multi-weight families.

Preloading every weight in the family is the anti-pattern: each preload is priority stolen from the hero image. Measure the result in the trace as the font swap event and in field data as CLS on text-heavy templates; fonts are small files with outsized layout consequences, which is why they earn their own station here.`,
      },
      {
        title: "Lazy loading and code splitting: bytes that wait their turn.",
        body: `The cheapest byte is the one never fetched on this page view. Images and iframes below the fold take loading lazy and fetch near their viewport moment; the LCP candidate takes the opposite treatment (eager, fetchpriority high, often preloaded) — lazy-loading the hero is the single most common performance own-goal, because the metric times exactly the fetch you deferred. JavaScript splits by the same logic with finer tools: dynamic import() loads heavy widgets (editors, charts, maps, modals) on first need; route-level splitting ships the dashboard bundle only to dashboard visitors; framework lazy wrappers defer below-fold components behind placeholders.

IntersectionObserver is the general trigger — replace skeletons with content, start analytics beacons, fetch the next page of a feed — with thresholds tuned so work begins slightly before visibility. Interaction-triggered loading (the editor on first focus, the chart library on first hover of its tab) trades a small wait at the moment of intent for total savings before it; budget that wait honestly, because INP will clock the handler that produces the spinner. The measurement oath binds every lazy decision: LCP, INP, and CLS before and after on the affected template, because lazy loading the wrong resource regresses LCP and lazy loading scripts onto the interaction path regresses INP while improving initial load — a trade that sometimes wins and must be chosen, not stumbled into.`,
      },
      {
        title: "Bundling and compression: ship less, then squeeze what remains.",
        body: `Bundle audit discipline, in order of usual yield. Kill whole libraries that the platform now provides: date libraries replaced by Intl formatting APIs, lodash-class giants cherry-picked to the three used functions or dropped for native array methods, icon fonts replaced by inline SVG sprites. Hunt duplication: mixed ESM and CommonJS copies, the same utility arriving through two dependency subtrees, polyfill bundles shipped to browsers that natively support the features (target modern browsers with a browserslist and let the build emit only the needed transforms).

Respect sideEffects flags so tree-shaking can actually drop dead exports; a package that performs side effects on import forces its whole body into every bundle that touches it. Split deliberately: vendor chunks for cache stability (they change on dependency upgrades, not feature deploys), route chunks for first-visit download, heavy-feature chunks behind dynamic import. Compress at the edge or server: brotli over gzip for text (typically 15–25 percent smaller), precompressed static assets where the platform supports it, sensible thresholds so already-compressed media is not double-processed.

Measure with bundle analysers in CI and a hard budget on the initial chunk — the build failing at a size regression is the cultural mechanism that keeps audits from being annual events. Coverage data completes the loop: if a majority of shipped JavaScript never executes on first paint for representative journeys, the bundle is a split waiting to happen, however elegant its minification.`,
      },
      {
        title: "INP and long tasks: the interaction budget is a main-thread budget.",
        body: `Interaction to Next Paint replaced first-input-delay-style metrics because it measures the whole story: from the user's tap or click until the browser paints the result, including handler execution, style, layout, and paint. The budget — at or under 200ms at p75 — is therefore a cap on any single main-thread task in the interaction path; a 300ms handler anywhere in the chain fails the user visibly even if the click itself dispatched instantly. The enemy is the long task: parsing big scripts at startup, synchronous searches over large arrays, JSON work on megabyte payloads, layout thrash in handlers.

Remedies in order. Do less: cache results, index data structures, avoid recomputing on every keystroke. Yield: break long work into chunks separated by scheduler.yield() where available (or a macrotask hop via setTimeout or requestAnimationFrame) so the browser can paint between slices and process the next input — a chunked sum over chunks of a large array, awaiting a tick between chunks, converts one 400ms task into twenty 20ms tasks and lets the spinner actually spin.

Move: truly heavy compute (image processing, large sorts, parsing) belongs in a Web Worker, off the main thread entirely, with results posted back. Defer: non-urgent work queues behind idle callbacks. The trace is the measuring instrument: find tasks over 50ms in the interaction window, read their stacks, and apply the smallest remedy that fits.

INP failures are code-shape failures, and the budget turns them into build-breaking numbers when wired into field-data alerting.`,
      },
      {
        title: "CLS prevention and the two kinds of measurement.",
        body: `Cumulative Layout Shift scores how much visible content moves unexpectedly: each shift weighs the fraction of viewport impacted and the distance moved, summed over the session. The preventions are mechanical and total: declare width and height (or aspect-ratio) for every image and video; reserve fixed-height or aspect-ratio boxes for ad slots and embeds before their contents arrive; size font fallbacks with metric overrides so swaps do not move line boxes; never inject content above existing content after load (banners inserted at the top push the page down — reserve their space or overlay them); animate with transform and opacity, which never shift layout. The measurement duality governs all optimisation claims.

Lab data (Lighthouse under simulated throttling on emulated devices) is instantaneous, reproducible, and wrong about real users — it is your regression detector and PR gate. Field data (CrUX collected from real Chrome visits, surfaced in Search Console at p75 per template) is slow (a rolling 28-day window), uncontrollable, and authoritative — it is the score engines and users experience. The workflow that respects both: gate merges on lab budgets, manage templates against field percentiles, and never declare a performance fix shipped until the field window agrees, budgeting the month of patience into the plan.

Performance culture is the sum: budgets in CI, owners per template, quarterly audits, and celebrating a 40ms win as loudly as a feature — because users decide in seconds whether the product respects them.

> **Common traps.** Lazy-loading (\`loading="lazy"\`) the above-the-fold hero LCP image! Above-the-fold hero images should use \`fetchpriority="high"\` and eager loading, never lazy loading.

**Quick self-check.** Why does adding \`loading="lazy"\` to your hero banner image actively hurt your Largest Contentful Paint (LCP)?`,
      },
    ],
    worked: [
      {
        title: "Take a product page LCP from 4.8s to 1.9s.",
        body: `Diagnosis via Performance trace and waterfall under throttling: the LCP element is a 1.8MB PNG hero (about 94 percent of it waste — an AVIF rendition at equal visual quality lands near 112KB), discovered late and queued as a normal image; a render-blocking font stylesheet delays text; a 410KB synchronous script parks the parser. Fixes in path order: convert and serve the hero through the CDN as AVIF with a WebP-and-JPEG picture fallback, preload it with imagesrcset so selection precedes parsing, mark fetchpriority high; swap the font stylesheet for a self-hosted subset woff2 with display swap, preloaded with crossorigin; defer the application script and move the below-fold review widget behind dynamic import. Re-measured under the same throttling: first paint 2.1s to 900ms, LCP 4.8s to 1.9s, Lighthouse performance 52 to 91, and a 30-day bounce reduction of 18 percent on the template. The pattern to reuse: identify the LCP element by name in the trace, attack its discovery and size before anything else, and let the waterfall — not intuition — confirm each station.`,
      },
      {
        title: "Halve the bundle without removing a feature.",
        body: `Audit output (source-map explorer) on a 780KB transferred main bundle: a full date library at 232KB, a utility library at 71KB of which three functions are used, a maximal polyfill bundle shipped to browsers that support the features natively, and two versions of an id generator arriving via different dependencies. Removals: the date library yields to Intl.DateTimeFormat and Intl.RelativeTimeFormat (zero bytes, native and localised); utilities shrink to the three imported functions from the ESM build, tree-shaken; polyfills rebuild against a modern browserslist target (94KB saved); the duplicate id package collapses to one copy via a dependency override. Result: 780KB down to 214KB transferred (118KB after brotli), time-to-interactive on a mid-tier Android from 3.1s to 1.4s, zero features touched.

The regression guard that matters more than the one-off win: a CI budget failing the build if the initial chunk exceeds 200KB, reviewed quarterly against the analyser output. Bundles regrow by default; budgets are the counter-pressure.`,
      },
      {
        title: "Break a 400ms interaction task into paintable slices.",
        body: `Runnable shape of the chunking remedy (pure logic, node-verified logic below): async function sumInChunks(values, chunkSize) { let total = 0; for (let i = 0; i < values.length; i += chunkSize) { const slice = values.slice(i, i + chunkSize); for (const v of slice) total += v; await new Promise(resolve => setTimeout(resolve, 0)); } return total; } With an array of 100,000 numbers and chunkSize 5,000: twenty slices, each a few milliseconds of arithmetic, each followed by a macrotask hop that lets the browser paint progress and accept the next input. The same accumulation synchronously (chunkSize equal to the full length) is one long task and the page freezes for its duration — the INP failure in miniature. Production version: prefer scheduler.yield() where available (it buys a yielding hint designed for exactly this), fall back to the setTimeout hop, show progress between slices so the user sees work happening, and move the computation to a Web Worker if slices stop being enough. The invariant: no single task in an interaction should approach the 200ms budget, and chunking is how long honest work stays legal.`,
      },
      {
        title: "Kill a 0.28 CLS caused by ads, images, and fonts.",
        body: `CrUX flags the blog template red. Three shift sources, each fixed at its station: the ad slot had no reserved height until the network filled it at 700ms, shoving the article down — fixed with an aspect-ratio reservation box the ad renders inside; featured images carried no dimensions because the CMS emitted none — fixed by extracting width and height at upload and emitting attributes at render, belt-and-braced with object-fit cover; the webfont swap grew the nav because fallback metrics differed — fixed with display swap plus size-adjust and ascent overrides in the @font-face declaration. Template CLS from 0.28 to 0.02, green in Search Console after the field window turns.

Total effort one day; the search dividend (crawl efficiency, snippet retention) compounds after. Layout stability rewards the same boring inventory as canonicalisation: list every late-arriving box on the template and reserve its space before its bytes exist.`,
      },
      {
        title: "Preload the font correctly — the crossorigin double-download trap.",
        body: `Symptom: the carefully preloaded font seems to download twice in the waterfall and text still swaps late. Cause: font files are fetched in CORS mode for rendering, but the preload omitted the crossorigin attribute, so the preload cache entry never matches the render fetch and the file transfers twice. Corrected head pattern: <link rel="preload" as="font" type="font/woff2" href="/fonts/inter-var.woff2" crossorigin> followed by the @font-face rule with font-display: swap and metric overrides for the fallback.

Result in the waterfall: one transfer, started at document-head priority, swap completes inside roughly one round trip of discovery — and the fallback metrics mean the swap paints new glyphs into the same line boxes. The generalisable lesson: a hint the browser cannot match to its fetch is worse than no hint, because it spends priority and bandwidth to buy nothing. Verify every preload by its waterfall entry being consumed, not merely present.`,
      },
      {
        title: "Split the dashboard out of the marketing visit.",
        body: `Coverage data on the marketing homepage shows 60 percent of the shipped JavaScript never executes there — the entire admin bundle riding along for visitors who will never log in. Remediation by route: the public site and the application become separate entry chunks with shared vendor code; the dashboard charting library (the largest single block) moves behind dynamic import triggered when its route or tab first activates. Transfer on the homepage drops by roughly two-thirds; the dashboard pays a one-time chunk fetch on first entry, prefetched after idle on repeat visits.

INP is guarded by chunking the chart initialisation itself (the previous worked example's pattern) since the import now happens near an interaction. The before/after evidence pack: coverage percentages per entry, waterfall transfer sizes, and field INP per route — splitting decisions are revisited quarterly against that pack because routes grow teeth. Ship-to-route is the bundler-era expression of the kitchen rule: cook dishes only for diners at the table.`,
      },
    ],
    exam: [
      {
        question: "Practice: why is inlining critical CSS a first-paint win but a caching liability?",
        answer: `Practice solution: inlined above-the-fold styles remove the render-blocking round trip, so the first paint happens immediately on HTML arrival. But the bytes now travel inside every HTML response and bypass the stylesheet's long-lived cache, so repeat visits pay them again. The standard resolution is both halves: inline only the small critical subset (a kilobyte or two), and load the full stylesheet as a separately cached asset that those repeat visits reuse. Inline everything and you have traded a one-time wait for a permanent tax.`,
      },
      {
        question: "Practice: when does lazy loading backfire?",
        answer: `Practice solution: when the deferred resource is the LCP candidate (the hero image fetched late delays the very metric being timed) or when lazy scripts land on the interaction path and inflate INP. Lazy-load only what the user may never reach — below-fold images, offscreen embeds, rarely opened widgets — and give the hero the opposite treatment: eager, high fetchpriority, preloaded. Measure LCP and INP before and after each change, because guessing which image is LCP is wrong often enough to matter.`,
      },
      {
        question: "Practice: what does INP capture that its predecessor metric missed?",
        answer: `Practice solution: the full journey from input to the browser painting the result — handler execution, style, layout, and paint — not merely how quickly input was first dispatched. A page could acknowledge a tap instantly and then freeze for half a second repainting, passing the old metric while feeling broken. INP is the stopwatch on the user's actual experience of responsiveness, which is why long main-thread tasks anywhere in the interaction chain are its direct cause.`,
      },
      {
        question: "Practice: why are vitals judged at the 75th percentile of field data?",
        answer: `Practice solution: averages and medians hide the slowest quarter of visits — the cheap phones, congested networks, and distant regions the score is meant to protect. The p75 is the experience of the user at the boundary of acceptable, reported from real Chrome visits (CrUX) rather than lab emulation. A green lab score on a flagship machine proves only that regressions are detectable in CI; the field percentile a month later is the verdict the ranking system and the user both read.`,
      },
      {
        question: "Practice: a preloaded font still swaps late and the waterfall shows two transfers. Diagnose.",
        answer: `Practice solution: the preload almost certainly lacks the crossorigin attribute. Fonts render in CORS mode, so a non-CORS preload creates a cache entry the render fetch cannot reuse — the file downloads twice and the render download still starts late. Add crossorigin (value anonymous is sufficient), keep the preload to critical weights only, and confirm in the waterfall that a single transfer is consumed by the render. A hint the browser cannot match is pure cost.`,
      },
      {
        question: "Practice: why chunk long work instead of merely deferring it?",
        answer: `Practice solution: deferral alone still leaves one long task whenever the work runs, and if that run sits inside an interaction it blows the INP budget and freezes paint. Chunking with yields between slices (scheduler.yield or a macrotask hop) keeps every task short, lets the browser paint progress and accept new input between slices, and preserves the total work. Truly heavy compute goes further, into a Web Worker; chunking is the remedy for work that must stay on the main thread but need not monopolise it.`,
      },
    ],
    cheat: [
      "Path: HTML to DOM, CSS to CSSOM, render tree, layout, paint, composite — find the longest block.",
      "Blockers: render-blocking CSS, parser-blocking scripts; use defer, async, modules deliberately.",
      "Hints are claims on a fixed budget: preload now-critical, prefetch likely-next, preconnect certain origins.",
      "Font preloads need crossorigin or they download twice; subset, swap, and metric-match fallbacks.",
      "Hero (LCP): eager, fetchpriority high, preloaded AVIF/WebP. Below fold: lazy. Never lazy the hero.",
      "Split by route and heaviness; dynamic import the rare widgets; tree-shake with sideEffects discipline.",
      "Brotli beats gzip on text; audit duplicates and platform-replaceable libraries annually.",
      "INP budget: no task near 200ms in interactions — chunk with yields, move heavy work to workers.",
      "CLS: dimensions or aspect-ratio on all media, reserved ad boxes, metric-matched font fallbacks.",
      "Budgets: lab gates the merge, field p75 (2.5s, 200ms, 0.1) delivers the verdict a month later.",
      "Coverage percentage is a split detector: unexecuted code on a route does not belong to that route.",
      "Measure before and after every change; an unmeasured optimisation is a hypothesis with a deploy.",
    ],
    recap: `Web performance is sequencing under a budget: an unblocked critical path, hints that spend priority on the hero and the critical font, lazy bytes for everything the first view does not need, a bundle audited and compressed to what each route executes, long tasks chunked or exiled to workers, and layout reserved before bytes arrive — all policed by lab gates now and field percentiles a month later.`,
    code: {
      title: "Critical head for a fast first paint",
      language: "html",
      code: `<link rel="preload" as="image" href="hero.avif" imagesrcset="hero-800.avif 800w, hero-1600.avif 1600w" imagesizes="(max-width: 1200px) 100vw, 1200px" fetchpriority="high">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="/fonts/inter-var.woff2" crossorigin>
<style>/* critical CSS for above the fold, ~2KB */</style>
<link rel="stylesheet" href="/main.css" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="/main.css"></noscript>
<script defer src="/app.js"></script>`,
      explanation: `The hero preload begins before parsing reaches the image, the font is fetched once in CORS mode, critical styles ride in the document, the full sheet swaps in after first paint with a noscript fallback, and the application script defers — each station of the path unblocked in order.`,
    },
    diagram: {
      title: "Critical rendering path",
      caption: "The sequence before pixels: optimise the longest blocking segment first.",
      mermaid: `flowchart LR
  H[HTML bytes] --> D[DOM parse]
  C[CSS bytes] --> O[CSSOM parse]
  D --> R[Render tree]
  O --> R
  R --> L[Layout]
  L --> P[Paint composite]
  J[Scripts can pause] -.-> D`,
    },
  },
  "web-dev-web-foundations-http-caching-and-conditional-requests": {
    intro: `Imagine a busy coat check: every guest arrives, hands over a heavy coat, and waits while staff fetch it from the back room. Now imagine the two inventions that fix the queue. First, a ticket with an expiry time — within the hour, your coat is held at the counter, retrieved instantly.

Second, a claim number stamped on the coat — when you return after the hour, staff compare numbers ("same coat?") and either hand it over in seconds or fetch the updated one from the back. HTTP caching is exactly those two inventions at planetary scale: freshness lifetimes (Cache-Control max-age) say how long a stored answer may be reused without asking, and validators (ETag, Last-Modified) make asking cheap when the lifetime lapses — a conditional request that answers 304 Not Modified costs headers only. The discipline is deciding, per response class, which invention applies: year-long tickets for fingerprinted static assets, perpetual revalidation for HTML, near-zero trust for personalised data.

Done well, your origin idles at five percent CPU while caches do the serving; done carelessly, users see yesterday's prices with total confidence.`,
    prereq: `Recall How the Web Works, where HTTP is stateless and headers such as Cache-Control and validators govern response reuse, and Web Performance Fundamentals, where saved round trips protect Core Web Vitals. The single idea to carry forward is that a cache may reuse a stored response only while its stated freshness rules allow it. If header handling is vague, reread How the Web Works before conditional requests.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTTP headers | Read request vs response headers | Review How the Web Works |
| CDN vs browser | Distinguish \`public\` shared vs \`private\` user cache | Never mark auth responses \`public\` |
| Hashing assets | Use content-hashed filenames like \`app.8f2a.js\` | Safe with \`immutable, max-age=31536000\` |`,
    foundations: `Every cache — browser memory and disk, service worker Cache Storage, shared CDN edge, reverse proxy, and (by application design, not HTTP rules) stores like Redis — answers two questions per stored response. How fresh is it? The freshness lifetime comes from Cache-Control max-age (seconds, winning over the older Expires absolute date when both appear), or s-maxage for shared caches, where s-maxage overrides max-age and is ignored by private browser caches.

The current age of a response is computed, not guessed: apparent age is the gap between the response Date header and when the cache received it, adjusted by the Age header from upstream caches and request/response delays (the Age header itself reports seconds since the response was generated at the originating shared cache; a worked instance: Date stamped 940, received at 1000, apparent age 60 seconds). If current age is below the lifetime, the response serves fresh with no origin contact. If stale, the cache may serve it anyway only under specific allowances (stale-while-revalidate, stale-if-error); otherwise it revalidates using validators — ETag with If-None-Match, or Last-Modified with If-Modified-Since — and a match earns a 304 carrying no body, whereupon the cache updates its stored headers from the 304 (Cache-Control, ETag, Expires, Vary among them) and reuses the body.

The directive vocabulary that matters: public (shared caches may store and reuse, even for authorised requests — a deliberate exception), private (browser may store, shared must not), no-cache (may store, must revalidate before every reuse — the name lies, storage is the point), no-store (store nothing, delete anything held), must-revalidate (once stale, must not serve without successful revalidation), immutable (while fresh, never revalidate — verified only safe for fingerprinted URLs), stale-while-revalidate=N (serve stale up to N seconds while refreshing in background), stale-if-error=N (serve stale on origin error within the window), and request directives clients may send (max-age, min-fresh, max-stale, no-cache). Secondary cache keys come from Vary: the values of named request headers (Accept-Encoding, Accept-Language, Origin on CORS responses) select which stored variant answers; Vary * declares the response unreusable without revalidation. Responses to requests carrying Authorization are not stored by shared caches unless the response explicitly permits it (public, s-maxage, or must-revalidate semantics) — the rule that keeps personalised data out of shared stores by default.

Heuristic freshness (when no headers exist, browsers may guess from Last-Modified) is a fallback to avoid, not a policy to rely on: explicit headers on every response class is the production standard.`,
    concepts: [
      {
        title: "Tiny example first: the coat-check ticket and the claim number.",
        body: `A product page response leaves the origin at 12:00 with Cache-Control: public, max-age=60 and ETag "v4". A visitor's browser stores body plus ticket. At 12:00:30 the same visitor reloads: ticket unexpired, body served from disk cache in milliseconds, origin untouched — freshness did the work.

At 12:01:10 the ticket has lapsed: the browser returns to the counter with the claim number, sending If-None-Match: "v4". The origin compares claim numbers: still v4, so it replies 304 with a fresh ticket and no body — revalidation did the work at header cost. The price changed at 12:00:45: claim mismatch, full 200 with new body and ETag "v5".

Two mechanisms, each covering the other's weakness: lifetimes alone go stale silently, validators alone cost a round trip every time; together, repeat views are either free (fresh) or nearly free (revalidated). Every caching policy in this chapter is choosing the ticket duration and the claim-number strength per response class — static assets get year tickets and never claim-check, HTML gets claim-check-every-visit, personal data gets tickets the shared counter must refuse.`,
      },
      {
        title: "Freshness arithmetic: lifetimes, Age, and the Expires precedence.",
        body: `Freshness is computed clock arithmetic with three inputs, and the computation is worth running by hand once (the worked example below does it in code). Lifetime: max-age beats Expires when both are present; s-maxage replaces max-age for shared caches only. Apparent age on receipt: response-received time minus the Date header value — the origin's own clock at generation.

Current age at use: apparent age plus resident time in this cache, corrected by any Age header received from an upstream cache (take the larger, then add local residence). Request directives from the client can tighten the deal (a reload sends max-age=0 and friends). Resource-directed freshness is deterministic enough to unit-test: with max-age=60, an Age header of 5 at receipt and 30 seconds of residence, current age is 35 — fresh, 25 seconds remain.

At 70 seconds of residence it is 75 — stale, revalidate. Two corollaries with operational teeth: clock skew between origin and cache shows up as negative or inflated apparent age, so Date discipline at the origin matters; and a CDN happily serving Age: 3000 on a max-age=60 response is confessing it ignored your lifetime — trust the Age header over your intentions when debugging "the purge did not work" reports. Expires survives for legacy clients; new responses speak max-age and treat Expires as a courtesy duplicate computed from the same instant.

\`\`\`widget
{"kind":"httpcache","preset":"caching"}
\`\`\`

**Try it.** Drag the object age slider past \`max-age=60\` into the \`stale-while-revalidate\` window, then past 180s and toggle ETag match to see \`304 Not Modified\` vs \`200 MISS\`.`,
      },
      {
        title: "Cache-Control directives: the whole working vocabulary.",
        body: `Directives divide into storage permission, freshness terms, and stale allowances. Storage: public permits any cache including shared (and uniquely, permits shared storage of authorised responses — use knowingly); private confines storage to the browser (per-user data's home); no-store forbids storage everywhere and mandates deleting held copies (credentials, one-time secrets, financial statements under strict threat models). Freshness: max-age=N is the browser ticket; s-maxage=N is the shared-cache ticket, overriding max-age at the CDN while browsers keep their shorter ticket — the standard decoupling for semi-dynamic pages; no-cache means store freely but revalidate before every reuse (strongest freshness guarantee compatible with speed — the HTML default); must-revalidate removes the stale-serving discretions caches otherwise enjoy when disconnected or erroring; immutable (RFC 8246) promises the URL content will never change, so while fresh even a hard reload reuses without revalidation — safe only where the URL itself is content-addressed.

Stale allowances (RFC 5861): stale-while-revalidate=N serves stale instantly and refreshes asynchronously inside the window, trading silent bounded staleness for latency; stale-if-error=N serves stale when revalidation or fetching fails, the deploy-shield that keeps pages alive through origin hiccups. Request-side directives mirror from the client: max-age=0 forces end-to-end revalidation, min-fresh demands remaining lifetime, max-stale tolerates staleness. Assemble policies per response class — fingerprinted assets public with year max-age and immutable; HTML no-cache with ETag; shared catalogues short public max-age with longer s-maxage; personalised API private with max-age=0 and ETag; secrets no-store — and write the table down, because cache policy made implicitly gets made accidentally by the next framework default.`,
      },
      {
        title: "Validators: ETags strong and weak, Last-Modified, and precedence.",
        body: `A validator identifies a selected representation's version so a cache can ask "unchanged?" cheaply. A strong ETag asserts byte-identity: the tag changes if any byte of the representation changes, and strong tags unlock Range requests and If-Range(partial content resumes only against the identical bytes). A weak ETag (prefixed W/) asserts semantic equivalence — same meaning, possibly different whitespace or encoding — sufficient for cache validation under weak comparison (GET/HEAD If-None-Match), insufficient where strong comparison is required (If-Match preconditions, If-Range).

Generation is the server's responsibility: hash of the canonical body (normalise key order and whitespace first, or equivalent JSON mints different tags and wastes the revalidation), a monotonic version counter incremented on any response-visible change, or a content hash for static assets. Last-Modified is the older instrument: an HTTP date, one-second granularity, compared via If-Modified-Since — adequate for files that change rarely, treacherous when writes within the same second or clock skew produce false "unchanged" answers. Conditional precedence when several headers arrive together follows a fixed order — If-Match first, then If-Unmodified-Since (ignored if If-Match present), then If-None-Match, then If-Modified-Since (ignored if If-None-Match present, for the methods where both apply), then If-Range — detail that matters when building the server handler, because evaluating conditions in the wrong order returns confidently wrong statuses.

If-None-Match takes a list of tags or star (any current representation matches): for GET and HEAD a match yields 304; for other methods a match yields 412 Precondition Failed, since demanding "only if absent" against an existing resource must refuse the write.`,
      },
      {
        title: "Conditional requests work two jobs: validation and lost-update prevention.",
        body: `The same validators serve cache freshness and optimistic concurrency — one mechanism, two intents, and conflating them is a rich source of API bugs. Job one, validation: client sends If-None-Match with the stored tag on GET; match produces 304 with no body (the client reuses its stored representation; a hand-rolled API client must not try to parse a body that is not there); mismatch produces 200 with the new representation and tag. Job two, preconditions: client sends If-Match with the tag it based its edit on, on a PATCH or PUT; the server applies the change only if the current representation still carries that exact strong tag — mismatch produces 412, and the client reloads, shows the newer state, and lets the user re-apply their intent on fresh facts.

Weak tags never satisfy If-Match (strong comparison), which is why write paths need strong validators even when reads tolerate weak ones. The atomicity clause is non-negotiable: the version check must live inside the same atomic update as the write (the database filter carries the version predicate), because checking in application code and writing afterwards reopens the race between the two statements. A version field in the JSON body can achieve the same semantics by hand, but HTTP preconditions are the standard vocabulary, intermediaries understand them, and caches and clients already speak the headers.

Design both jobs together per resource: strong versioned ETag on every representation, If-None-Match handling for reads, If-Match enforcement for writes, conditional DELETE (If-Match on DELETE) for guarded removal.`,
      },
      {
        title: "Shared caches, CDNs, and the cache key: who may serve whom.",
        body: `HTTP caching layers run from the user's browser outward: browser private cache, service worker caches (programmatic, Cache API — HTTP rules apply only where the worker respects them), shared CDN edge caches, reverse-proxy caches, and behind them application stores such as Redis, which obey your invalidation code rather than Cache-Control at all. Shared layers are where money and danger both live. The decoupling recipe: s-maxage gives the CDN a long ticket while browsers keep a short one; stale-while-revalidate lets the edge answer instantly and refresh behind the scenes; stale-if-error keeps the site up through origin deploys; surrogate keys or tags let a CMS edit purge exactly the product pages it touched instead of waiting out TTLs.

The cache key is method plus URI (query string included — it is part of the URI, which is why tracking parameters fragment caches) plus the secondary key from Vary. Vary: Accept-Encoding selects compressed variants; Vary: Accept-Language, Vary: Origin (for CORS vary-by-origin), and Vary: Cookie (dangerous: explodes variants per user and often means the response should simply be private) each multiply stored entries. Vary: * declares unresolvable variance — practical effect, uncacheable — and almost always indicates a misunderstood intent to be replaced by the named header or removed.

Authorisation is the final guardrail: shared caches must not store responses to authorised requests unless the response explicitly opts in with public, s-maxage, or must-revalidate — so a personalised endpoint that forgets Cache-Control defaults to safety at shared layers while still risking browser-side staleness, which is why private and no-store remain explicit duties.`,
      },
      {
        title: "Invalidation strategy: fingerprints, purges, and the HTML rule.",
        body: `There are exactly three honest invalidation strategies, and every production system composes them. Fingerprinting: make the URL a function of the content (content hash in the filename at build time), cache those URLs immutably for a year, and let invalidation be automatic — new content, new URL, old entries orphaned harmlessly. This requires build tooling that rewrites references, and it requires the HTML (or manifest) that references the fingerprints to itself stay fresh, so fingerprints and revalidation compose rather than compete.

Purging: content change triggers explicit eviction at the shared layer (purge by URL, by tag or surrogate key, or a full cache flush reserved for incidents), wired into the CMS or deploy pipeline so freshness waits for the webhook, not the TTL. Short TTLs: accept bounded staleness where the domain tolerates it — 60 seconds of product-page age is invisible to shoppers and caps every failure mode from bad deploys to missed purges. The forbidden pattern is the fourth, implicit one: mutable URL, changed content, long max-age — users served confidently wrong prices, images, or scripts for the ticket duration, the incident shape that recurs weekly across the industry.

The HTML rule sits above all three: HTML is the manifest naming every fingerprinted asset and bootstrapping the application, so it carries no-cache with an ETag (or at most tens of seconds), never a year ticket; caching the manifest long while assets rotate beneath it strands users on asset URLs that may no longer exist. Write the per-class policy table into the codebase as configuration plus tests asserting headers on representative endpoints — cache policy treated as code, reviewed like code, because users experience it as correctness.`,
      },
      {
        title: "Debugging cache in the wild: sizes, Ages, and cold truths.",
        body: `The debugging ritual starts in the Network panel's Size column, which confesses hit type per request: (memory cache) and (disk cache) for fresh private hits, 304 for revalidated hits, an actual byte count for origin or edge fetches. Headers view shows the lifetime actually granted, the Age a shared cache reports, and vendor truth-tellers such as X-Cache HIT or MISS at the edge. curl -I reads raw response headers in two seconds — the fastest sanity instrument in the kit and the one that catches framework defaults lying about intentions. Service workers add a layer HTTP headers cannot describe: the Application panel's Cache Storage shows worker-owned entries, and the classic haunting — server fixed, users still see the old app — is the worker serving its stale cache until its script updates; the drill is unregister plus clear storage, then reload.

Purge verification is empirical: after any purge, fetch from several edge geographies and read Age and X-Cache; Age still counting from the old generation means the purge has not propagated to that PoP, whatever the API returned. The testing corollary: retain a header-assertion test per response class in CI (assets immutable-long, HTML no-cache, API private, secrets no-store), because cache regressions are silent — no error page announces them, users just quietly bend.

> **Common traps.** Setting \`Cache-Control: public, max-age=3600\` on an authenticated endpoint or forgetting \`Vary: Accept-Encoding\` — a CDN can serve User A's private JSON response to User B!

**Quick self-check.** What is the difference between \`Cache-Control: no-cache\` and \`Cache-Control: no-store\`? (Hint: one still caches and revalidates!)`,
      },
    ],
    worked: [
      {
        title: "Cut origin bandwidth with a written per-class policy.",
        body: `Starting state: a shop serves every image, stylesheet, and script unconditionally from origin — 900 requests per second at peak, monthly egress around three thousand dollars. Policy table applied: fingerprinted assets (build already hashes filenames) get public, max-age=31536000, immutable; HTML gets no-cache with ETag so revalidation answers 304 at header cost; catalogue JSON gets public with s-maxage=3600 and surrogate-key purge on CMS edit; personalised account JSON gets private, max-age=0 with ETag; the CDN edge takes stale-while-revalidate=30 and stale-if-error=600 on catalogue pages. Results measured over the following month: origin requests 900 to 55 per second, egress down roughly 94 percent, p95 time-to-first-byte 800ms to 180ms.

No hardware changed; the afternoon's work was writing the table and asserting it in tests. The transferable artefact is the table itself — four response classes, four tickets — which new endpoints are then classified into by review rather than by framework default.`,
      },
      {
        title: "Diagnose yesterday's prices: the long ticket on mutable HTML.",
        body: `Incident trace: customers report wrong prices for a day after a repricing deploy; engineering first blames client caches generally, which wastes the first hour. curl -I on the pricing page returns Cache-Control: public, max-age=86400 — set months earlier by a header-rewrite rule that treated HTML like an image. Every browser and the CDN faithfully held the old page for its full day ticket; the deploy changed content the caches were paid to ignore. Resolution sequence: hotfix the header rule (HTML to no-cache with ETag revalidation), purge the CDN by tag, bump the asset fingerprints through a normal deploy so the new HTML references fresh scripts, and monitor Age headers across PoPs until values agree with the new generation.

Prevention, written into the postmortem: header assertions per response class in the integration suite, plus a release checklist item verified by curl from two geographies. The incident class is always the same sentence — mutable content, long ticket — and the cure is always the policy table applied to the manifest first.`,
      },
      {
        title: "Run the freshness arithmetic in code you can test.",
        body: `Runnable logic (verified values follow): function freshness(maxAge, ageAtReceipt, residenceSeconds) { const current = ageAtReceipt + residenceSeconds; return { currentAge: current, fresh: current < maxAge, remaining: maxAge - current }; } Call it for the ticket: max-age 60, Age header at receipt 5, residence 30: currentAge 35, fresh true, remaining 25 — reuse without asking. Residence 70: currentAge 75, fresh false, remaining negative 15 — stale, revalidate with If-None-Match. The Expires variant replaces max-age with (expiresTime minus dateTime) in seconds, and max-age wins when both exist.

Two operational readings: a shared cache reporting Age 3000 against max-age 60 is serving three-thousand-second-old content in plain violation — the header is a confession to act on, not trivia; and apparent-age skew (origin clock behind cache clock) inflates every current-age computation until tickets expire early, a harmless-looking symptom whose cure is clock discipline at the origin. Unit-test the policy function per response class; cache bugs are arithmetic bugs with users attached.`,
      },
      {
        title: "Use If-Match to stop two admins overwriting each other.",
        body: `Trace the lost-update scenario end to end. Both admins fetch the product and receive ETag "product-123-v7" with the representation. Admin A patches the price with If-Match: "product-123-v7"; the server's atomic update filters on id and version 7, succeeds, and the representation becomes v8.

Admin B, still composing a rename against v7, patches with If-Match: "product-123-v7"; strong comparison against the current v8 fails and the server returns 412 Precondition Failed with the current representation in the error body. B's client reloads v8, reapplies the rename on fresh facts, and submits against v8 successfully. Contrast the unguarded version: B's write lands on top of A's price change with B's stale copy of the price included, silently reverting A — the classic lost update.

Implementation notes that make it real: the version predicate must be inside the database update filter (check-then-write in application code reopens the race), weak tags never satisfy If-Match so write paths mint strong tags, and the product of a 412 is a user-visible conflict dialog, not a silent retry loop. The GET-side twin: a reader revalidating with If-None-Match "product-123-v7" against v8 receives the full 200 — same conditional grammar, opposite intent, both correct.`,
      },
      {
        title: "Serve a personalised homepage fast with an edge ticket mix.",
        body: `Composition: mostly-static editorial modules (shareable) blended with a per-user For You strip (private). Edge policy on the page shell: s-maxage=60 to the CDN, stale-while-revalidate=30, stale-if-error=600; the personalised strip is a separate private, no-cache API call the browser makes itself, so no shared cache ever sees per-user data. Behaviour: first hit per PoP renders and caches the shell; the next minute serves it from edge in milliseconds; at expiry the edge serves stale while revalidating in the background — users never stall; origin failure within ten minutes serves the stale shell rather than an error.

Measured: perceived latency 1200ms to 140ms, personalisation freshness bounded by the strip's own call (instant), origin traffic down about 85 percent. The design lesson is decomposition: split responses along their sharing boundary, give each fragment its own ticket, and never let one Cache-Control header try to describe two trust classes at once.`,
      },
      {
        title: "Resume a video download safely with Range and If-Range.",
        body: `Media streaming makes conditional logic concrete. The client requests a byte range: Range: bytes=1048576-2097151 on the clip URL. A range-capable server answers 206 Partial Content with Content-Range bytes 1048576-2097151/8388608 — chunk two of eight megabytes — letting players seek and downloads resume across connections.

The danger: between chunk one and chunk two the file was re-encoded, and concatenating ranges from two versions corrupts the result. If-Range prevents it: the client sends If-Range with the strong ETag from chunk one; if the current representation still carries that tag, the server honours the range; if the tag moved, the server ignores the range and sends the full current representation (200), and the client restarts cleanly. Unsatisfiable ranges (start beyond the resource) answer 416 with Content-Range expressing the complete length, which clients use to learn the true size.

Weak tags never satisfy If-Range (strong comparison required), one more reason media pipelines mint strong content-hash ETags. Range plus validators is the same machinery as the rest of this chapter — identity first, then partial reuse — applied to bytes instead of pages.`,
      },
    ],
    exam: [
      {
        question: "Practice: why is a year-long immutable ticket safe only for fingerprinted URLs?",
        answer: `Practice solution: the URL is the cache key, so the ticket asserts the cached bytes belong to that name for the duration. Fingerprinting makes the name a function of the content — when bytes change, the URL changes, and stale entries simply become unreferenced. At a mutable URL the same ticket makes the cache a liar: changed content stays invisible until expiry, and immutable forbids even revalidation, leaving no recovery short of renaming the resource the world links to.`,
      },
      {
        question: "Practice: no-cache still hits the cache — explain why that is the best freshness deal available for HTML.",
        answer: `Practice solution: no-cache permits storage but requires revalidation before reuse. The browser keeps the body locally and asks the origin with If-None-Match on every load; unchanged costs a header-only 304 and instant local rendering, changed costs the new body. Storage gives the speed, revalidation gives the freshness, and unlike a short max-age there is no staleness window at all — which is why HTML, the manifest, lives here permanently.`,
      },
      {
        question: "Practice: what does Vary-star do to a production response, and what is the repair?",
        answer: `Practice solution: Vary * declares dependence on unbounded request variance, which no cache can key — the practical effect is that shared caches cannot reuse the response and private caches must revalidate aggressively, silently disabling the cache the header was meant to describe. The repair is naming the actual varying header (Accept-Encoding, Accept-Language, Origin) or removing Vary when nothing varies. It usually arrives from a misunderstood intent to vary on everything, and the fix is to find the one real axis of variance.`,
      },
      {
        question: "Practice: a client sends If-Match with a weak tag on a PATCH. What must the server do?",
        answer: `Practice solution: refuse with 412 Precondition Failed. If-Match requires strong comparison — byte-identical representation — and a weak tag (semantically equivalent) can never satisfy it, by specification. Weak tags exist for cache validation under weak comparison on reads. The write path must therefore mint strong ETags (version counters or content hashes); a server accepting weak If-Match matches has a lost-update hole wearing correct-looking headers.`,
      },
      {
        question: "Practice: s-maxage is set to 3600 and max-age to 60. Who sees which lifetime, and why is that the standard decoupling?",
        answer: `Practice solution: browsers (private caches) honour max-age=60 and revalidate after a minute; shared caches honour s-maxage=3600, overriding max-age, and serve from the edge for the hour — with stale-while-revalidate often layered on top. The split lets semi-dynamic pages be instantly fresh at the edge where most requests land, while any individual browser still revalidates promptly, bounding both origin load and per-user staleness. s-maxage is ignored by private caches by design, which is the mechanism that makes the decoupling safe.`,
      },
      {
        question: "Practice: why must HTML never carry the year ticket even though its assets do?",
        answer: `Practice solution: HTML is the manifest — it names the fingerprinted asset URLs, the current script versions, and the bootstrap data. A long ticket on the manifest strands users on old asset names (possibly already evicted) and freezes every behavioural fix the deploy intended to ship. Assets earn immutability from their content-addressed URLs; the HTML earns it never — it gets no-cache with ETag revalidation, and fingerprints do the long-term work beneath it.`,
      },
    ],
    cheat: [
      "Two inventions: freshness ticket (max-age) for free reuse, claim number (ETag) for cheap revalidation.",
      "Fingerprinted assets: public, max-age=31536000, immutable — URL is content, ticket is safe.",
      "HTML: no-cache + ETag — stored, revalidated every load, usually answered 304.",
      "Personalised: private (browser only); secrets and credentials: no-store, store nothing.",
      "s-maxage overrides max-age at shared caches only; browsers ignore it — decouple edge from browser.",
      "stale-while-revalidate serves stale while refreshing; stale-if-error survives origin failure.",
      "Strong ETag = byte-identical (ranges, If-Match); weak W/ = semantically equivalent (reads only).",
      "If-None-Match match on GET gives 304; If-Match mismatch on write gives 412 — same grammar, two jobs.",
      "Version check must be inside the atomic update filter, or the race survives the headers.",
      "Cache key = method + URI + Vary-selected headers; Vary-star effectively disables reuse.",
      "Authorised responses: shared caches store only with explicit public/s-maxage/must-revalidate opt-in.",
      "Debug by confession: Size column hit type, Age header magnitude, curl your own headers.",
    ],
    recap: `HTTP caching is ticket-and-claim-number engineering across layers: freshness lifetimes computed against Age, validators making revalidation nearly free, directives declaring per response class who may store and reuse, conditional requests doubling as lost-update protection, and invalidation by fingerprint, purge, or bounded TTL — with HTML, the manifest, revalidated always. The cheapest byte remains the one never sent; the claim number is how you know you may skip sending it.`,
    code: {
      title: "Header recipes per response class",
      language: "http",
      code: `// fingerprinted asset (content-hashed filename)
HTTP/1.1 200 OK
Cache-Control: public, max-age=31536000, immutable
ETag: "9f2b3a1c"
Content-Encoding: br

// HTML document (revalidate always)
HTTP/1.1 200 OK
Cache-Control: no-cache
ETag: "home-v812"
Content-Type: text/html; charset=utf-8

// personalised API (browser only, claim-check)
HTTP/1.1 200 OK
Cache-Control: private, no-cache
ETag: "acct-4471-v3"
Content-Type: application/json`,
      explanation: `Same origin, three tickets: the asset never revalidates, the HTML revalidates every load and usually collects a 304, and the account data is confined to the private cache with a strong tag ready for conditional writes.`,
    },
    diagram: {
      title: "Cache decision flow per request",
      caption: "Fresh? Revalidate? Serve stale? Every cache answers in this order.",
      mermaid: `flowchart TD
  R[Request arrives] --> F{Fresh within ticket?}
  F -->|Yes| H[Serve stored body]
  F -->|No stale allowed?| W[Serve stale refresh behind]
  F -->|No| V{Validator matches?}
  V -->|Yes 304| U[Update headers reuse body]
  V -->|No 200| O[Fetch new body and tag]
  W --> V`,
    },
  },
  "web-dev-web-foundations-content-security-policy-and-security-headers": {
    intro: `Imagine a nightclub with one bouncer who knows every regular by face, versus a guest-list club where entry requires your name on tonight's list — rewritten fresh each evening, impossible to photocopy from last night. Content Security Policy is the guest-list version of browser security: every response carries a signed invitation naming exactly which origins may supply its scripts, styles, images, connections, and frames, and scripts arriving without the night's credential are turned away at the door even if they are already inside the building (injected by an XSS flaw). The companion security headers extend the same idea to transport (HSTS), framing (frame-ancestors), data leakage (Referrer-Policy), powerful features (Permissions-Policy), and origin isolation (COOP and COEP). This chapter is deliberately exact about directive semantics — fallbacks, strict-dynamic, nonce lifecycles, report-only rollout — because CSP fails in the interesting ways only when its contract is half-known: an unsafe-inline here nullifies the guest list, a static nonce shared across responses is a photocopied list, and a policy flipped to enforcing without a reporting phase bricks production on an unknown inline script.`,
    prereq: `Recall How the Web Works, where an origin combines scheme, host and port, CORS lets a browser enforce reading rules, and response headers form the HTTP control panel. The single idea to carry forward is that the browser acts as its own enforcement point for rules delivered in headers. If origin or header mechanics are vague, reread How the Web Works first, then treat CSP as another browser-enforced header contract.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Same-Origin Policy | Origin = scheme + host + port | Different port = different origin |
| XSS basics | Know injected \`<script>\` runs with page privileges | Escape untrusted HTML |
| HTTPS / HSTS | Enforce TLS on every request | Use \`Strict-Transport-Security\` |`,
    foundations: `A Content Security Policy is delivered per response, either as the Content-Security-Policy response header (enforcing), the Content-Security-Policy-Report-Only header (observe and report, block nothing), or a meta element early in the document (with restrictions below). The policy is a semicolon-separated list of directives; each directive names a fetch or enforcement category and a source list. default-src is the fallback for categories that do not set their own directive — set it to 'self' or 'none' and then loosen per category, never the reverse. The principal fetch directives: script-src (JavaScript, including inline by default), script-src-elem and script-src-attr (the Level 3 split of external scripts versus inline event-handler attributes such as onclick), style-src with its elem/attr split, img-src, font-src, media-src, connect-src (fetch, XMLHttpRequest, WebSocket, EventSource, and sendBeacon destinations — a frequent outage when analytics or APIs are forgotten), frame-src (embedded frames; child-src is its deprecated predecessor that also covers workers), worker-src (falls back through child-src then script-src then default-src), manifest-src, prefetch-src, and object-src for plugin content (set 'none' — legacy plugin vectors should be dead).

Non-fetch directives behave differently and several ignore default-src entirely: base-uri (constrains the base element, preventing base-tag hijack of relative URLs; 'none' or 'self'), form-action (where forms may submit; does not fall back to default-src), frame-ancestors (which origins may embed this page in a frame; does not fall back, which is why default-src 'none' alone does not stop framing), sandbox (applies browsing-context restrictions without a frame), upgrade-insecure-requests (rewrites http subresource and navigation targets to https), and block-all-mixed-content (historical; largely superseded by automatic mixed-content upgrading). Reporting: the report-to directive names a reporting group defined by the Report-To response header (the modern Reporting API endpoint group), while report-uri is the legacy single-endpoint form; reports arrive as JSON describing the violated directive, blocked URL, and document. Source expressions: 'self' (same origin — scheme, host, and port must all match), 'none' (matches nothing; combining 'none' with other sources voids the combination per spec, so 'none' stands alone), explicit host sources (scheme optional chains, and subdomain wildcards such as *.example.com match subdomains at any depth but not the apex), scheme sources (https:, data:, blob:), keywords 'unsafe-inline', 'unsafe-eval', 'strict-dynamic', and 'unsafe-hashes' (with hashes for inline event handlers and javascript: URLs), nonce sources (the word nonce- followed by a base64 value, in single quotes), and hash sources (the algorithm name sha256- followed by a base64 digest, in single quotes; sha384 and sha512 likewise) computed over the exact bytes of an inline block.

Multiple enforcing policy headers on one response intersect: a load must satisfy every policy, which is why frameworks and proxies must coordinate rather than append.`,
    concepts: [
      {
        title: "Tiny example first: the guest list, the photocopy, and the bouncer's blind spot.",
        body: `Tiny example: the club door policy reads "scripts from our own domain, plus one named DJ service". An attacker who finds a hole in the guest-book (an XSS flaw in a comment field) slips a malicious inline script onto tonight's list page. Under an allowlist-only policy the bouncer waves it in — it arrived inline, and inline was permitted wholesale.

Under tonight's nonce policy the header carries a random credential printed only in tonight's legitimate inline script tags; the attacker's injected script, written before tonight's credential existed, carries no matching nonce and is refused at execution, even though it sits inside a trusted page. Two failure shapes define the discipline. The photocopied list: if the club reuses the same nonce for a month (static build-time nonce), the attacker reads one page, copies its credential, and forges tonight's entries forever — nonces must be per-response, unpredictable, and never served from a shared cache.

The blind spot: the bouncer trusts anything the named DJ service plays, so a compromised or overly permissive allowed origin (a JSONP endpoint that echoes caller-chosen code, a script host with user uploads) inherits the trust — allowlists are attack surface, and strict-dynamic (next concept) exists to shrink exactly this blind spot. CSP is defence in depth with explicit semantics, not a talisman: it converts many XSS payloads into visible violations, and it fails completely when its keywords are chosen carelessly.`,
      },
      {
        title: "Directive map and fallback rules: what default-src does not cover.",
        body: `Fallback is where half-known CSP goes wrong, so learn the exceptions as law. Most fetch directives fall back to default-src when absent: script-src, style-src, img-src, font-src, media-src, connect-src, frame-src, object-src, manifest-src. The exceptions never fall back: frame-ancestors (default-src 'none' does not deny being framed — you must set frame-ancestors explicitly), base-uri, form-action, and sandbox behave as independent switches; a policy of default-src 'none' with no frame-ancestors still permits any site to iframe you, a fact that has shipped to production more than once. worker-src has its own chain (child-src superseded, then script-src, then default-src), so setting only script-src silently governs workers too — convenient until a worker is blocked by a script policy written without it in mind. source matching precision matters: 'self' means scheme plus host plus port, so an https page listing 'self' does not thereby allow http://same-host or the same host on a custom port; a bare host source such as example.com matches that host on any scheme and port (depending on context) and never means its subdomains — *.example.com is required for those, and it excludes the apex itself.

Scheme sources are broader than they look: img-src https: allows every https image on the internet, appropriate for user-generated imagery pipelines fronted by other controls, reckless for script-src under any circumstances. 'none' combined with other expressions is void — the spec treats a lone 'none' as the assertion, so write 'none' alone. And policies delivered via meta element cannot use frame-ancestors, report-to, report-uri, or sandbox enforcement (meta policies apply only to content after the element and ignore those directives), which is why framing protection is always a header's job regardless of where the rest of the policy lives.

\`\`\`widget
{"kind":"httpcache","preset":"csp"}
\`\`\`

**Try it.** Toggle \`script-src 'nonce-...'\` and \`frame-ancestors 'none'\` to see how strict CSP blocks injected XSS scripts and clickjacking iframes even if an HTML injection slips past.`,
      },
      {
        title: "script-src in depth: nonces, hashes, strict-dynamic.",
        body: `Nonce mechanics, exactly: the server generates a fresh unpredictable value per response (at least 128 bits — 16 random bytes, base64-encoded to 24 characters, is the usual floor), emits it in the policy as a nonce source (the word nonce- followed by the value, in single quotes) and in each legitimate inline script element as its nonce attribute. The browser executes an inline script only when the attribute matches the policy nonce for that response. The lifecycle rules are the security: unique per response (a nonce reused across responses is a static credential any reader can copy), never from a shared cache (a CDN-cached page replays one nonce to every visitor — nonced HTML must be private or uncacheable at shared layers, or the nonce must be injected per-edge-response), and unpredictable (sequential counters are guessable and worthless).

Note the browser hides nonce values from the script.nonce IDL property while getAttribute("nonce") still reveals them in the DOM — defence against script-based exfiltration of the credential, not a secrecy guarantee against anyone who can view source; the protection comes from freshness, not hiding. Hash mechanics suit only fully static inline blocks: the sha256- source carrying the base64 digest of the exact bytes — one changed space, newline, or build timestamp invalidates the hash and silently blocks the script; hashes are right for immutable bootstrap snippets and wrong for anything templated per deployment. strict-dynamic is the modern trust model: when 'strict-dynamic' appears in script-src alongside a nonce or hash, host allowlists and 'unsafe-inline' in that directive are ignored, and trust propagates — a script loaded by a trusted (nonced or hashed) script inherits the ability to load further scripts, while scripts from allowlisted hosts loaded by untrusted inline code do not gain that propagation. That propagation is precisely why hash-and-host mixes on sites like large search properties can allowlist nothing: trust chains from the root nonced scripts, and an attacker-supplied script element (no nonce) cannot bootstrap the chain.

Two neighbouring keywords complete the map: 'unsafe-eval' permits eval, Function construction, and string-to-code compilation (needed by some legacy frameworks and template compilers; 'wasm-unsafe-eval' is the narrower sibling that permits WebAssembly compilation without opening eval) — and 'unsafe-hashes' extends hash matching to inline event-handler attributes and javascript: URLs under script-src-attr, without which hashed handler code is blocked regardless. The production target shape: script-src 'self' 'strict-dynamic' 'nonce-...' plus 'unsafe-eval' only where a named dependency provably requires it, journailed with an expiry.`,
      },
      {
        title: "The non-script directives that close whole attack or outage classes.",
        body: `object-src 'none' kills plugin-content vectors (Flash-era embeds, PDF-in-object tricks on old engines) at zero cost to modern sites — include it in every policy; content in generic elements such as embed and object is simply refused. base-uri 'self' (or 'none' where no base element is used) prevents base-tag injection from rewriting every relative URL — including form targets and script paths — on pages that accept any HTML anywhere. form-action confines form submission destinations (form-action 'self', or a named payment endpoint), blunting form-hijack exfiltration where an injected form posts credentials elsewhere; it does not fall back to default-src, so set it explicitly. connect-src deserves its own incident memory: it governs fetch, XMLHttpRequest, WebSocket, EventSource, and beacon destinations, and forgetting the analytics or error-reporting origin there is the most common report-only discovery of week one — enumerate every outbound endpoint, including vendor beacons added by tag managers since the policy was drafted. img-src and media-src/data allowances deserve equal enumeration: product imagery hosts, avatar services, blob: media for uploads and canvas exports. upgrade-insecure-requests rewrites http subresources to https at the browser, a cheap mixed-content posture upgrade even before every URL in templates is fixed. frame-src versus embedding others: the frame directive controls what your page may embed (payments iframes, video players), while frame-ancestors controls the reverse direction entirely — professional confusion between the pair is common, and both usually need explicit values on any page that embeds or is embedded. sandbox, applied via header or attribute, strips scripts, same-origin privileges, popups, and modals from a framed context — the right tool for user-content previews and third-party embeds you render.`,
      },
      {
        title: "Rollout: report-only, measured reports, then enforce — never the reverse.",
        body: `The rollout protocol exists because every real site contains unknown inline scripts and third-party surprises, and enforcing blind guarantees an outage retro. Phase one: inventory current behaviour by shipping the same policy as Content-Security-Policy-Report-Only, with report-to naming a Reporting API group defined in the Report-To header (legacy report-uri to a single endpoint as fallback). Phase two: collect for at least one full traffic cycle (two to four weeks for most properties), ingesting violation reports that name the effective directive, blocked URL or inline indicator, and disposition (report-only violations carry disposition "report", as opposed to "enforce").

Triage in classes: legitimate inline scripts needing nonces, third-party endpoints needing allowlist entries with owners and expiry dates, extension noise (chrome-extension and moz-extension blocked URLs from user add-ons, safely ignored), and genuine injections (the phase sometimes catches a live XSS before any user reports it — treat personalised or token-bearing URLs in reports as sensitive, strip query strings at ingestion, and sample rather than hoard, since reports are an attack surface for log injection and privacy alike). Phase three: fix each legitimate class — nonce the inline scripts (framework integrations exist for major stacks), allowlist the named hosts under script-src with strict-dynamic doing the propagation work, remove the dead widgets. Phase four: flip to enforcing behind a flag or staged rollout, keeping report-only reporting alive indefinitely (run both headers) so next quarter's vendor addition is caught by telemetry before it becomes a user-visible breakage.

Graduation criterion: zero unexplained legitimate violations across a full cycle, every allowlist entry owned and dated. Skipping phase one is how CSP becomes the team's reason to disable CSP forever after the first self-inflicted outage.`,
      },
      {
        title: "The header family: framing, transport, referrer, permissions.",
        body: `frame-ancestors 'none' (nobody may frame this page) or 'self' defeats clickjacking — invisible-overlay attacks where a victim's click lands on your genuine button — because the browser refuses the embedding before any script runs; the legacy X-Frame-Options DENY or SAMEORIGIN header covers ancient engines, and when both frame-ancestors and X-Frame-Options are present, modern browsers honour frame-ancestors and ignore the legacy header, so send both during transition and retire the old one once telemetry says the fleet has moved. ALLOW-FROM is deprecated and must never be written. Strict-Transport-Security is HTTPS enforcement with memory: max-age=N (seconds the browser must refuse plain-HTTP access to this host and auto-upgrade any http attempt), optionally includeSubDomains (all subdomains inherit — every subdomain must be HTTPS-ready first, or mail and legacy hosts break) and the preload token (which by itself does nothing in the header — it is a declaration of eligibility for submission to the browsers built-in preload lists; the list inclusion is the irreversible act, requiring two-year max-age, includeSubDomains, and HTTPS on the apex redirecting correctly, with removal taking browser release cycles).

HSTS works only on responses received over a secure transport (a first-visit http response claiming HSTS is ignored — the trust-on-first-use gap preload exists to close), and max-age=0 deletes the stored policy, the emergency brake. Referrer-Policy governs the Referer header sent on navigations and subresource fetches: no-referrer sends nothing ever; same-origin sends the full URL only same-origin; strict-origin-when-cross-origin (the sane default most browsers now apply even absent the header) sends origin-only cross-origin and nothing downgrading https to http; unsafe-url sends everything everywhere, including tokens in query strings to third parties — reserved for deliberate analytics integrations. Permissions-Policy (successor to the deprecated Feature-Policy) denies powerful features by default policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=() — empty allowlists mean "nobody, not even self", while self and named origins grant narrowly; a compromised script then cannot request the camera your app never uses.`,
      },
      {
        title: "Cross-origin isolation: COOP, COEP, and CORP as a system.",
        body: `Cross-Origin-Opener-Policy: same-origin severs the window.opener channel to cross-origin pages (no script on the other site can navigate, script, or read your window handle) and blocks your page from accidentally adopting opener relationships. Cross-Origin-Embedder-Policy: require-corp demands that every subresource your page loads — images, scripts, fonts, frames — explicitly opt in to embedding, via a Cross-Origin-Resource-Policy header from its origin or via CORS mode; resources failing the check are simply blocked. Together (over HTTPS) they put the origin into cross-origin isolation, unlocking SharedArrayBuffer and restoring high-resolution timer fidelity — capabilities WebAssembly SIMD-and-threads workloads and serious media tooling require.

The softer alternative, COEP: credentialless, loads cross-origin subresources without their opt-in but strips credentials from those requests — a pragmatic bridge for third-party embeds that cannot be reconfigured. CORP on your own resources (same-origin, same-site, or cross-origin values) tells other origins whether they may embed them, completing the triangle. The operational cost is the lesson: require-corp turns latent third-party misconfiguration into visible breakage — font CDNs, analytics pixels, and embed widgets that lack CORP or CORS stop loading, which is why isolation is rolled out in report-only COEP (require-corp reports violations without blocking in supporting browsers) with a third-party inventory, exactly like CSP itself.

Isolation also interacts with popups and OAuth flows (same-origin-allow-popups exists for popup-based auth), so decide per surface, not by blanket. Set the pair on the surfaces that need the capabilities; recognise it as an architecture decision with vendor-management consequences, not a free header.`,
      },
      {
        title: "Complementary controls and honest limits: nosniff, cookies, trusted types.",
        body: `X-Content-Type-Options: nosniff (its only value) forbids MIME sniffing: a resource served as image/png will not be executed as script even if its bytes look like JavaScript, and stylesheets and scripts must carry correct registered types or refuse to load — upload pipelines that serve user files same-origin need nosniff plus content-disposition and, ideally, a separate file-serving domain. Session cookies complete the browser-enforced posture: HttpOnly keeps document.cookie from reading the session (blunting token theft via XSS, though never the XSS action itself), Secure confines to HTTPS, SameSite Lax or Strict governs cross-site sending (the CSRF-relevant default — Lax admits top-level safe navigations, Strict admits nothing cross-site), bounded expiry, and the __Host- prefix (Secure set, no Domain attribute, path /) making the cookie unforgeable by subdomains. Trusted Types is CSP's DOM-side partner: require-trusted-types-for 'script' plus a trusted-types policy allowlist makes innerHTML-class sinks refuse raw strings, forcing values through named creation policies — the direct counter to DOM-XSS gadget chains that CSP alone passes because the script was legitimately yours.

The honest limits, stated once: CSP does not fix injection (output encoding and sanitisation do), does not stop requests your allowed endpoints permit (data exfiltration to an allowlisted analytics host sails through), does not stop clickjacking by itself, and does not survive 'unsafe-inline' in script-src, which permits every inline payload ever — at which point the policy is theatre with better paperwork. Defence in depth means each layer assumes the others can fail: encode output, authorise server-side, set the headers, and report on violations forever.

> **Common traps.** Adding \`'unsafe-inline'\` to \`script-src\` to silence CSP errors — that single keyword completely disables CSP's protection against inline XSS injection.

**Quick self-check.** Why is a per-request cryptographic \`nonce\` with \`'strict-dynamic'\` stronger than allowlisting CDN domains in \`script-src\`?`,
      },
    ],
    worked: [
      {
        title: "Ship the nonce pipeline for a server-rendered app.",
        body: `Minting logic (Node, runnable semantics): const crypto = require("crypto"); function mintNonce() { return crypto.randomBytes(16).toString("base64"); } — 16 random bytes give 128 bits of entropy and a 24-character base64 token (with padding). Per response: const nonce = mintNonce(); set the header Content-Security-Policy to the assembled string built by concatenation, with 'nonce-' plus the value placed inside script-src alongside strict-dynamic; render every legitimate inline block with a nonce attribute carrying the same value, including framework hydration bootstraps — missed blocks are exactly what report-only exists to enumerate first. Guardrails in the same change: responses carrying nonces get Cache-Control: private (or no-store where sensitivity warrants) so no shared cache replays the credential; the templating layer asserts at build time that no inline script lacks the nonce placeholder; a head-CSP unit test fails the build if a static nonce literal appears in source.

Roll out report-only for three weeks (the inventory phase surfaced one vendor inline snippet, removed, and one legacy onclick handler, migrated to addEventListener), then enforce with strict-dynamic and an empty host allowlist for scripts — the trust chain does the work the allowlist used to. Zero user breakage, and the first blocked-injection report arrived in week five from a fuzzing run the team was paid to conduct — the guest list working as advertised.`,
      },
      {
        title: "Roll out CSP on a legacy SPA without breaking the quarter.",
        body: `Inventory first: bundled application code (self), a font CSS and font files from a CDN, a payments library from its provider domain, an analytics beacon, and one inline boot snippet. Report-only policy v1: default-src 'self'; script-src 'self' with the boot nonce placeholder and strict-dynamic, style-src 'self' 'unsafe-inline' (justified on the record: a legacy library injects styles at runtime; style injection risk accepted short-term with an expiry date), font-src named CDN, connect-src self plus the payment and analytics hosts enumerated, img-src self data: and the image CDN, frame-ancestors 'none', object-src 'none', base-uri 'none', form-action 'self', with report-to an owned endpoint. Twenty-one days of reports surface four classes: an analytics edge function on a new subdomain (allowlisted under connect-src with an owner), a payments iframe needing frame-src (added, payments provider only), a settings-page JSONP call (removed — it was executing caller-chosen callbacks, the exact blind-spot shape strict-dynamic now makes untrustworthy), and the legacy inline handler (rewritten).

Enforcing ships behind a flag the following sprint; report-only continues in parallel permanently. The lesson the team wired into process: every new vendor tag triggers a CSP diff review, because tag managers change what loads without changing what anyone reviewed.`,
      },
      {
        title: "Fix a clickjacked settings page in forty minutes.",
        body: `Red team demonstrates: attacker page frames the account settings route at near-zero opacity; a victim clicking what looks like a game button clicks Delete account, confirmed by a dialog the real page renders inside the invisible frame. Fix stack: frame-ancestors 'none' on the CSP (and the enforcement header at the edge so every route including error pages carries it), legacy X-Frame-Options DENY alongside during transition, and a lengthier audit of confirmation flows (payment, deletion, consent grants) pinned to fetch the header in tests. Verification is empirical: attempt the framing from a test origin, confirm the browser refuses the embed and the console logs the refusal; confirm the frame-ancestors value on every route class with curl including the 404 page, since error documents framed silently are the usual residue. The headers cost an hour total; the blast radius before them was account takeover through one genuine button, which is the correct mental exchange rate for header work.`,
      },
      {
        title: "Earn HSTS preload eligibility instead of declaring it.",
        body: `Readiness checklist executed over a year before submission: apex, www, api, and docs all terminate HTTPS with automated valid certificates; HTTP to HTTPS redirects preserve path and query; Strict-Transport-Security: max-age=63072000; includeSubDomains deployed for a full year with zero subdomain breakage incidents (one forgotten marketing subdomain serving http was migrated first — the usual landmine) ; the response on the apex redirect itself carries HSTS. Only then submit to the preload lists, understanding the lock-in: listed domains are forced HTTPS by the browser before any network contact, so certificate expiry becomes a total outage rather than a warning, renewal automation must be boringly reliable, and removal from lists takes months of release cycles. Verification after inclusion (about six weeks later): the domain shows as a static HSTS entry in browser internals, and first-visit requests never touch the wire in plaintext. Preload is the right destination for mature properties and a trap for properties whose certificate story is still manual — the header's includeSubDomains token forced the audit that made submission safe, which is preload's hidden gift even for teams that never submit.`,
      },
      {
        title: "Cross-origin isolation breaks a font; credentialless or CORP fixes it.",
        body: `Enabling COOP same-origin plus COEP require-corp for a WebAssembly editor surface: editor loads, third-party font fails with a COEP violation in the console and reports — the font origin serves no CORP header and the stylesheet fetch is not in CORS mode. Decision tree with three honest branches: (1) self-host the font and serve it same-origin (best when licensing permits; the asset never crosses origins); (2) add the CDN's CORP or CORS support if the vendor offers it; (3) switch this surface to COEP credentialless, which loads the font without credentials and without the opt-in, accepting slightly weaker isolation for the embedding surface. The team chose self-hosting for the font and credentialless for one legacy analytics widget that could not be reconfigured, documenting both.

Rollout ran COEP in its report-only form first (require-corp with reporting) to enumerate every offending embed before enforcement — the same discipline as CSP, because it is the same shape of change: a policy whose violations must be inventoried before they are blocked. Verification: the editor's SharedArrayBuffer probe succeeds, the console is violation-free, and the widget inventory lives in the runbook.`,
      },
      {
        title: "Triage CSP reports like an incident queue, not a log firehose.",
        body: `Report intake rules written down at rollout: parse both legacy report-uri JSON and Reporting API batches; strip query strings and fragments from document and blocked URLs at ingestion (tokens ride URLs, reports are retained data); bucket by effective-directive plus blocked host; drop extension schemes (chrome-extension, moz-extension) as browser-add-on noise; alert only on novel buckets or volume spikes above baseline, never per-event. A representative week's triage: bucket script-src-elem inline with your own document — a newly deployed vendor snippet, nonced within the day via the tag-manager change process; bucket connect-src to an unknown host — red-team probe or genuine injection, escalated same-day by the novel-bucket rule; bucket img-src data — a canvas export feature missed in inventory, allowlisted under data: with a comment. Sampling is set at the endpoint (the Reporting API supports sampling for high-volume properties) so a misbehaving page cannot mail-bomb the collector. The review ritual that closes the loop: monthly, the bucket list is read aloud in the security review with owners and expiries — CSP reports are a standing inventory of what actually loads on your origins, which makes them, used properly, the best third-party audit you already own.`,
      },
    ],
    exam: [
      {
        question: "Practice: why is a static build-time nonce nearly as bad as no nonce?",
        answer: `Practice solution: a nonce's value is its unpredictability per response. A static nonce is printed in every page to every visitor; an attacker who can inject one script anywhere can read any page, copy the credential, and put it on their payload, after which the browser admits their script as trusted. Freshness per response (128-plus random bits, never shared-cached) is the mechanism; the attribute syntax is merely its delivery. The same logic kills sequential counters — guessable credentials are public credentials.`,
      },
      {
        question: "Practice: with script-src containing 'strict-dynamic', a nonce, and a host allowlist, which controls loading?",
        answer: `Practice solution: the nonce and hashes control it, and trust propagates from nonced or hashed scripts to scripts they load. The host allowlist and any 'unsafe-inline' in the same directive are ignored under the specification's strict-dynamic semantics — the browser does not fall back to checking origins once a trusted script is the loader. That is the point: an attacker script without the nonce cannot bootstrap trust by loading from an allowlisted host, and allowed-host compromise stops being automatic script trust.`,
      },
      {
        question: "Practice: your policy is default-src 'none' and the security scanner still frames your page. Why?",
        answer: `Practice solution: frame-ancestors does not fall back to default-src. The 'none' default restricts fetches your page makes; being embedded is governed solely by frame-ancestors (plus legacy X-Frame-Options for old engines). Add frame-ancestors 'none' or 'self' explicitly. The same non-fallback family includes base-uri and form-action — each independent switch must be set on its own. (And note frame-ancestors cannot be delivered by meta element at all; it must arrive as a header.)`,
      },
      {
        question: "Practice: two enforcing CSP headers reach the browser. How are they combined, and why does it surprise teams?",
        answer: `Practice solution: they intersect — a load must satisfy every policy simultaneously, so the stricter result in any category wins and a resource allowed by one header but blocked by the other is blocked. Teams are surprised because proxies, frameworks, and CDNs each append their own header believing in last-one-wins. Coordinate to exactly one enforcing policy per response (plus the parallel report-only one), assemble it in one place in code, and test the composed header in CI.`,
      },
      {
        question: "Practice: what does the preload token in an HSTS header actually do?",
        answer: `Practice solution: nothing in the browser by itself. It declares eligibility for the browser vendors built-in preload lists; only submission and inclusion in those lists make the domain HTTPS-forced before first contact. Shipping preload without submitting is a harmless declaration; submitting without a year of includeSubDomains stability, universal HTTPS, and boringly reliable certificate automation is a one-way door into hard outages. The token is an application form, not a switch.`,
      },
      {
        question: "Practice: COEP require-corp suddenly blocks every third-party embed. What is the semantics, and what are the two sanctioned escapes?",
        answer: `Practice solution: require-corp refuses any cross-origin subresource that neither carries a CORP opt-in from its origin nor is fetched in CORS mode — fonts, pixels, and widgets lacking both simply fail. The escapes are to make the resource opt in (self-host it, or have the vendor serve CORP/CORS) or to relax this surface to COEP credentialless, which loads non-opted-in resources while stripping their credentials. Rolling require-corp in its report-only form first enumerates the offenders before users meet them.`,
      },
    ],
    cheat: [
      "default-src 'self' (or 'none'), then loosen per directive — never loosen the default.",
      "Non-fallbacks: frame-ancestors, base-uri, form-action, sandbox — set each explicitly.",
      "Nonce: 128+ bits fresh per response, attribute-matching, never shared-cached or reused.",
      "Hashes bind exact bytes; any whitespace edit silently blocks — static bootstraps only.",
      "strict-dynamic: nonce/hash trust propagates; host lists and unsafe-inline ignored beside it.",
      "object-src 'none', base-uri 'none', form-action 'self' in every serious policy.",
      "connect-src is the forgotten outage: enumerate analytics, APIs, websockets, beacons.",
      "Rollout: Report-Only plus report-to, triage weeks, then enforce; keep reporting forever.",
      "Multiple enforcing headers intersect — assemble exactly one policy in one place.",
      "frame-ancestors header (never meta) beats clickjacking; X-Frame-Options is legacy cover.",
      "HSTS: max-age 63072000 includeSubDomains; preload list is a one-way door — earn it first.",
      "COOP same-origin + COEP require-corp isolate the origin; credentialless is the softer bridge.",
    ],
    recap: `Security headers are the browser's guest list and padlocks: a CSP where nonces are minted fresh per response, strict-dynamic propagates trust from them, fallbacks are understood rather than assumed, and rollout is report-first; frame-ancestors and HSTS sealing framing and transport; referrer and permissions policies shrinking leakage and capability; COOP and COEP isolating the origin — each layer assuming the others can fail, and reports flowing forever so the next vendor surprise is telemetry, not an outage.`,
    code: {
      title: "Minimal production header set",
      language: "http",
      code: `Content-Security-Policy: default-src 'self'; script-src 'self' 'strict-dynamic' 'nonce-{per-response-value}'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data: https://images.example-cdn.com; connect-src 'self' https://api.example.com; font-src 'self' https://fonts.gstatic.com; style-src 'self' https://fonts.googleapis.com; report-to csp-endpoint
Report-To: {"group":"csp-endpoint","max_age":10886400,"endpoints":[{"url":"https://example.com/csp-reports"}]}
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'strict-dynamic' 'nonce-{per-response-value}'; report-to csp-endpoint
Strict-Transport-Security: max-age=63072000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Cross-Origin-Opener-Policy: same-origin`,
      explanation: `One enforcing policy assembled in one place, strict-dynamic over a per-response nonce, the non-fallback directives set explicitly, a parallel report-only policy for permanent telemetry, and the transport, framing, referrer, and feature headers beside it.`,
    },
    diagram: {
      title: "Defence in depth at the response seam",
      caption: "Each header assumes the others can fail; reports watch the seams.",
      mermaid: `flowchart TD
  R[Every response] --> CSP[Script trust by nonce]
  R --> FA[Frame ancestors no embedding]
  R --> HS[HSTS transport locked]
  R --> PP[Permissions features denied]
  CSP --> REP[Reports triaged forever]`,
    },
  },
  "web-dev-web-foundations-responsive-images-and-media-optimization": {
    intro: `Media is where good intentions go to die of bandwidth: the marketing hero authored for a 4K monitor at two megabytes ships obediently to a phone on a 3G train connection, and the page waits. Responsive images are the discipline of sending each screen exactly the rendition it can use — no larger than its display size times its pixel density, in a format it can decode, at the moment it scrolls into relevance, inside a box whose space was reserved before the first byte arrived. Think of it as a print shop with a good negative archive: one master image, and a darkroom that produces the precise print — this size, this paper, this finish — for each order, on demand, without ever touching the negative.

A CDN image pipeline is that darkroom. This chapter covers srcset and sizes selection arithmetic, picture-based format and art-direction negotiation, LCP treatment for hero media, aspect-ratio reservation that kills layout shift, transformation pipelines, and video hygiene from poster frames to adaptive streaming.`,
    prereq: `Recall CSS Layout and Responsive Design, where viewport widths, media conditions and CSS pixels determine displayed size, and Web Performance Fundamentals, where the largest contentful paint image dominates perceived load. The single idea to carry forward is that display width in CSS pixels need not match file width in image pixels. If CSS pixel sizing is vague, reread CSS Layout and Responsive Design before candidate selection arithmetic here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTML img | Use \`alt\`, \`width\`, \`height\`, and \`loading\` | Always reserve aspect ratio |
| Formats | Know AVIF/WebP beat PNG/JPEG for photos | Use SVG for crisp icons/logos |
| CLS | Prevent layout jumps while images decode | Set \`width\` and \`height\` attributes |`,
    foundations: `Four mechanisms compose the system. Selection by size: an image element lists candidate files in srcset with width descriptors (the numbers are the intrinsic widths of each candidate file, in pixels) and a sizes attribute mapping media conditions to the CSS width the image will occupy — the browser computes the needed candidate as display width multiplied by device pixel ratio and picks the smallest candidate at least that large (or the largest available when nothing is large enough). Selection by format and art direction: the picture element tries source children in document order — by declared type support (image/avif, then image/webp), by media condition (a square crop for narrow viewports, a wide crop for wide ones), or by either combined — and falls back to its contained image element when no source matches; format negotiation changes which file, art direction changes which crop, and srcset alone can do neither.

Timing: loading lazy defers fetching until the image approaches the viewport (everything below the fold), while the LCP candidate loads eager with fetchpriority high and usually a preload link carrying imagesrcset so selection begins before the element is parsed. Space reservation: width and height attributes matching the intrinsic ratio (modern browsers derive an aspect-ratio from them before any bytes arrive) or an explicit CSS aspect-ratio guarantee the layout box from first paint, eliminating media-driven cumulative layout shift; object-fit (cover, contain, fill, none) and object-position then decide how the image fills or crops within that box. Delivery infrastructure: CDN transformation services accept parameters in the URL (width, quality, format auto-negotiation from the Accept header, DPR, smart crop modes) and produce cached renditions at the edge from one stored original, with signed URLs where bandwidth abuse must be prevented.

Modern codecs set the format ladder: AVIF typically delivers half or less of JPEG bytes at equal perceived quality, WebP roughly a quarter to a third less than JPEG, JPEG remains the universal fallback, and social scrapers accept only widely supported formats at fixed dimensions, which is why sharing images follow their own stricter rules.`,
    concepts: [
      {
        title: "Tiny example first: the print shop and the kitchen-sink order.",
        body: `A customer orders one 8 by 10 print. The lazy shop prints the 24 by 36 master negative onto photo paper, folds all four corners, and hands over a poster the customer must trim at home — wasteful, slow, and faintly insulting. The good shop consults the order (8 by 10, matte) and prints exactly that from the archive negative: right size, right paper, nothing wasted.

Responsive images are the good shop. The order slip is sizes: "on a phone it occupies the full width; on desktop, an 800px column". The archive is srcset: renditions at 400, 800, 1200, and 1600 pixels. The printer's rule is the browser's: needed pixels equal display width times pixel ratio — a 380 CSS pixel slot on a 2x phone needs 760 image pixels, so the 800 candidate goes to press.

Nobody downloads the 1600 master to a phone, and nobody upsamples the 400 to a desktop. Misreading this tiny example is the source of nearly every oversized-image incident: treating srcset numbers as display sizes (they are file widths), omitting sizes (the browser then guesses the slot, usually as full viewport width, and overselects), or authoring the master enormous and letting physics sort it out (physics sends the master). The darkroom — CDN transforms — industrialises the good shop so no human ever hand-crops a rendition again.`,
      },
      {
        title: "srcset and sizes: selection arithmetic the browser performs for you.",
        body: `Width descriptors (400w, 800w) state each candidate file's intrinsic width; they describe the files, not the layout. The sizes attribute is a media-condition list ending in a default length — (max-width: 640px) 100vw, (max-width: 1200px) 80vw, 1200px is the canonical shape — evaluated in order, first matching condition wins, the bare final length being the implicit else. The browser then multiplies the resulting CSS width by the device pixel ratio (1 for standard displays, 2 or 3 for retina-class) and selects the smallest candidate at least that large, or the largest when all candidates fall short.

The arithmetic is verifiable in a few lines (worked example below): candidates 400/800/1200/1600 at a 380px slot and 2x density need 760, so 800 ships; the same slot at 1x density needs 380, so 400 ships; a 1200px slot at 2x needs 2400, so 1600 (the largest) ships slightly soft rather than upscaled. Density descriptors (1x, 2x) are the older alternative for fixed-size slots (icons, avatars) where display width never changes; width descriptors serve fluid slots where it does. Candidate count: four to six spanning your real breakpoints is the practical band — finer granularity trades cache fragmentation (each candidate is a separate edge object) against marginal bytes.

Verify selection empirically in the Network panel at several viewport widths and densities; the panel shows which candidate actually transferred, and guesses lose to measurements every time. The failure when sizes is missing deserves repetition: without it the browser assumes a default slot size and commonly downloads the largest candidate for a thumbnail — the exact waste sizes exists to prevent.

\`\`\`widget
{"kind":"csslayout","preset":"media"}
\`\`\`

**Try it.** Drag the viewport slider from 360px mobile to 1440px desktop to see how \`srcset\` + \`sizes\` picks a 22 KB AVIF instead of shipping a 118 KB desktop file to phones.`,
      },
      {
        title: "picture: format negotiation and art direction, not just resolution.",
        body: `The picture element wraps the selection problem srcset cannot express. Its source children are tried in document order; the first whose type the browser supports (and whose media condition, if present, matches) wins, and each source may carry its own srcset and sizes. Two distinct jobs live here.

Format negotiation: an AVIF source first, then WebP, then the contained JPEG image as universal fallback — browsers that understand AVIF never download the others, and the image element at the end guarantees delivery everywhere including text-only and ancient clients. Art direction: media conditions select different crops — a tight square crop under 600px where a wide landscape would shrink the subject to illegibility, the wide crop above it — which is a content decision (what the image is) rather than a resolution decision (how many pixels of it). Preloading a picture hero uses imagesrcset and imagesizes on the preload link so the browser picks the candidate before parsing reaches the element.

Two boundaries: social and chat scrapers ignore picture entirely (they take the declared og:image), so sharing renditions are generated separately; and picture inside a CMS needs the renditions as first-class generated assets, which the CDN pipeline below produces by parameter rather than by editorial hand. Accessibility rides along unchanged — the alt text lives on the final image element and applies whichever source won.`,
      },
      {
        title: "Reserve the box: aspect ratio as layout-shift prevention.",
        body: `Layout shift from media happens because the browser lays out the page before image bytes arrive, and without known dimensions the box starts at zero height and grows on arrival, pushing everything below it. The reservation mechanisms, in order of robustness: width and height attributes in markup matching the intrinsic pixel dimensions (every modern browser converts the pair into a default aspect-ratio, reserving correctly sized space even in pure HTML, no CSS required); an explicit CSS aspect-ratio on the image or its container (the tool for containers, embeds, and cropped display boxes whose ratio differs from the file's); and min-height fallbacks for legacy paths. The pipeline implication is the important part: dimensions must be known at render time, which for uploads means extracting them at ingest (image metadata tooling reads width, height, and format on upload and stores them), and for generated renditions means the transform service declaring output dimensions the template emits.

Display cropping is orthogonal and controlled by object-fit: cover fills the reserved box by cropping (thumbnails, heroes with declared ratios), contain fits the whole image inside with letterboxing (product shots in uniform tiles), fill stretches (almost never correct), none keeps natural size; object-position picks the focal point for cover crops so faces survive. Video follows the same law with a poster frame: declared dimensions or an aspect-ratio wrapper (16/9 canonical) so the player box exists before metadata loads. Background images reserve nothing by nature, which is why meaningful media belongs in image elements with alt text and backgrounds are reserved for decoration.

A template whose media CLS is measurable has an inventory problem: list every late-box and reserve it.`,
      },
      {
        title: "CDN transformation pipelines: one original, every rendition.",
        body: `The pipeline principle: store the master once, derive renditions by URL parameters at request time, cache derivatives at the edge, and let no human choose sizes by hand ever again. A transformation URL names the operation in its query or path — width, height, crop mode and gravity, quality, format auto (negotiate AVIF/WebP/JPEG from the request Accept header), device-pixel-ratio scaling, progressive interlacing for JPEG, even face-aware cropping — and the service returns the derived bytes with long cache lifetimes, since the URL including parameters is effectively content-addressed by the transformation. Signed URLs (HMAC over the path and expiry) prevent strangers from minting expensive transformations against your bandwidth budget, the standard guardrail on paid pipelines.

Invalidation is by purge (of the original, cascaded to derivatives) or by versioning the master path. The operational wins compound: editorial staff upload one master of any reasonable size and the pipeline guarantees no phone ever receives it raw; a site-wide quality change is a parameter change, not a reprocessing project; new breakpoints need no new assets, just new sizes values referencing the same transformation service. Quality tuning has a well-worn sweet spot — around 75–80 for photographic JPEG/WebP quality factors, lower for AVIF at equal perception — verified visually per content class rather than by folklore.

The pipeline also owns the format ladder centrally, so the day a better codec becomes safe, the migration is a configuration change. Treat media delivery as infrastructure with an owner, a budget, and a runbook, not as a folder of uploads.`,
      },
      {
        title: "Video and audio hygiene: posters, muted loops, and adaptive delivery.",
        body: `Video is images with a bitrate problem, governed by the same reserve-then-fit law plus delivery tiers. Decorative loops: muted, playsinline, loop, autoplay permitted (browsers block autoplay with sound, and users riot besides), compressed hard because the content is texture — 720p maximum for backgrounds, constant-rate-factor quality tuned until artefacts vanish at viewing distance (CRF values around 28–30 for typical encoders), audio stripped entirely, a poster frame declared so the box and the LCP candidate exist before any video byte moves, fetched after first paint or on intersection so the loop never competes with the hero content. Respecting reduced motion replaces the loop with its static poster — a decorative video that ignores the media query is an accessibility defect with a bandwidth bill attached.

Functional and long-form video belongs to adaptive streaming (HLS or DASH via a streaming provider): the player fetches segment renditions matched to measured throughput, so a viewer on 1.5 Mbps receives a watchable stream instead of a spinner in front of a 4K progressive file. Audio follows: modern codecs at conversational bitrates, captions as WebVTT always (accessibility law, SEO surface, and the reality that most social video is watched muted), transcripts for podcasts (searchable, skimmable, quotable). The inventory question for any page: does this video earn its bytes on this template, at this size, for every visitor class — and if the honest answer is poster-only for the first paint, the loop earns its keep only after the content it decorates is usable.`,
      },
      {
        title: "Sharing images are their own species: og:image and its rules.",
        body: `The image a crawler or chat client fetches for your link preview follows stricter rules than any in-page image: absolute URL (relative og:image values fail scrapers outright), a universally decoded format (JPEG or PNG — AVIF and WebP support in scrapers is unreliable), conventional dimensions (1200 by 630 pixels for the large card, declared with og:image:width and type), and generation from the same content model that titles the page, per template: a product card gets its price in og:title, an article gets its author, a documentation page gets its product name. Scrapers neither execute JavaScript nor honour srcset, picture, or responsive candidates — the pipeline must therefore emit the single sharing rendition deliberately, usually via the same CDN transforms with a fixed parameter set and a versioned filename. Platform caches of scraped cards are aggressive and long-lived: fixing a title may require resubmitting through the platform debugger, and changing the image URL itself is the reliable reset.

Test every template in each major platform preview debugger before launch; a broken card on launch day spends its one viral moment looking like spam. The same rendition discipline serves unfurls in docs, support tools, and investor decks. Preview metadata is honest engineering toward machines that quote you: the card must describe the page it names, with a real image at the promised aspect, or the shared moment advertises the wrong product.`,
      },
      {
        title: "Measuring media: candidate audits and template budgets.",
        body: `Media optimisation without measurement decays into folklore within a quarter. The audit instruments: the Network panel per template showing which candidate transferred at which viewport (compare served pixels against display slot times density — served should rarely exceed that product by more than a modest factor); field data per template (LCP element identity and CLS contributions separated in the performance summaries, attributing shift to ad slots, galleries, or fonts); and source inventories (the percent of shipped media bytes belonging to the largest twenty assets, which is where optimisation effort belongs). The guardrails that keep gains: a CI check that renders templates at key viewports and fails when served image pixels exceed display need by a set factor (the worked example gives the predicate), upload-time dimension and format enforcement at the pipeline (masters above a size ceiling are transcoded on ingest, never stored raw), and per-template media budgets (total image bytes on first load) reviewed like bundle budgets.

The failure this prevents is slow regrowth: editors and templates add one oversized hero at a time, each locally reasonable, until the median article page carries megabytes again — the exact regression the budget exists to catch. Quarterly, re-run the AVIF conversion audit on the top assets; codec and pipeline economics move, and yesterday's fine rendition is tomorrow's waste. Media, like JavaScript, is a budget with an owner or it is a leak with a delay.

> **Common traps.** Omitting \`sizes\` when using width descriptors (\`480w\`, \`960w\`) in \`srcset\` — the browser defaults to \`100vw\` and downloads oversized images for small grid cards.

**Quick self-check.** Why should an icon use inline SVG while a photograph uses \`<picture>\` with AVIF/WebP and explicit \`width\`/\`height\`?`,
      },
    ],
    worked: [
      {
        title: "Reproduce the browser's candidate choice in runnable logic.",
        body: `Selection predicate, pure and node-verifiable: function pickCandidate(widths, displayCssPx, dpr) { const need = displayCssPx * dpr; const fits = widths.filter(w => w >= need).sort((a, b) => a - b); return fits.length ? fits[0] : Math.max(...widths); } With candidates 400, 800, 1200, 1600: pickCandidate(widths, 380, 2) needs 760 and returns 800; at 1x density the 380 slot needs 380 and returns 400; a 1200px desktop slot at 2x needs 2400 and returns 1600, the largest, because the browser never upscales beyond what exists. That last case is also the authoring signal: if desktop 2x slots routinely exhaust your candidates, the rendition set needs a 2400 master or the slot needs a design cap. The worked-example discipline transfers directly: encode the guardrail as servedPixels at most display times density times tolerance, and any rendition violating it fails the template audit with the offending URL attached.`,
      },
      {
        title: "Convert a blog's media library and watch LCP halve.",
        body: `Audit: median article page transfers 2.4MB of images; mobile LCP 3.9s with the featured image as the largest element. Intervention at the pipeline, deliberately not at the editorial desk: front the uploads with a transformation CDN (auto format from Accept, width parameters matching the template's slot sizes, quality tuned per class), rewrite image URLs through the template, mark the featured image eager with fetchpriority high and preload its candidate set, declare dimensions from stored upload metadata. Editorial workflow unchanged — no plugin risk, rollback is one configuration toggle.

Three months of field data later: image bytes down about 68 percent on the template, LCP 3.9s to 1.7s at p75, bounce rate down 22 percent. The highest-return quarter in the site's performance history was a URL parameter change plus a preload — media infrastructure compounding quietly while features shipped elsewhere.`,
      },
      {
        title: "Kill a 0.31 gallery CLS at the upload pipeline.",
        body: `Product galleries: marketing uploads at random aspect ratios, templates emit dimension-less images, the gallery box collapses then jumps taller as each photo lands — CLS 0.31, support tickets describing the page as broken. Fix at the platform level, not per page: ingest extracts intrinsic width and height (standard image metadata tooling) and stores them with the asset; rendering emits the attributes; the gallery container adds aspect-ratio 1/1 with object-fit contain for the tile cells themselves, so mixed-ratio masters sit uniform inside reserved squares. Re-audit: CLS 0.04, tickets stop, and nobody notices the fix — the correct phenomenology for layout stability. The generalisable rule: dimensions are ingest data, not template luck; any pipeline that stores files without their geometry will re-derive this incident per template.`,
      },
      {
        title: "Turn a 14MB hero video into an 840KB loop nobody can tell apart.",
        body: `Design delivers a 1080p, 14MB autoplay background. The transformation pass: re-encode to 720p, strip audio (the track was ambient anyway — and autoplay with sound is blocked regardless), constant-rate-factor around 30, ten-second seamless loop, delivered as WebM with MP4 fallback at about 840KB total. Page integration: a poster frame declared with dimensions (the poster is the LCP candidate, painted instantly), the video element fetching only after first paint via IntersectionObserver, muted and playsinline set, and prefers-reduced-motion yielding the static poster permanently.

Data saved per visit: roughly 13MB; design signs off because at background viewing distance the compression is undetectable; engineering stops dreading the hero request in every incident review. The audit question that produced the outcome: what does this video cost, per visit, per megabyte of perceived value — and the poster-first, fetch-later structure is how decorative video pays rent.`,
      },
      {
        title: "Art-direct one hero with picture across breakpoints.",
        body: `Requirement: the wide landscape hero that sings on desktop crushes the subject (a person, right of frame) into illegibility on phones. Solution in the picture element: <picture> <source media="(max-width: 600px)" srcset="hero-square-600.avif 600w, hero-square-900.avif 900w" sizes="100vw" type="image/avif"> <source srcset="hero-wide-1200.avif 1200w, hero-wide-2000.avif 2000w" sizes="(max-width: 1200px) 100vw, 1200px" type="image/avif"> <source srcset="hero-wide-1200.webp 1200w, hero-wide-2000.webp 2000w" sizes="(max-width: 1200px) 100vw, 1200px" type="image/webp"> <img src="hero-wide-1200.jpg" srcset="hero-wide-1200.jpg 1200w, hero-wide-2000.jpg 2000w" sizes="(max-width: 1200px) 100vw, 1200px" width="2000" height="1125" fetchpriority="high" alt="Portrait of the maker beside the finished piece"> </picture>. Mechanics to notice: sources test in order, so the narrow art-directed crop wins on phones before the wide AVIF is considered; within a source, srcset and sizes negotiate resolution; type ordering gives AVIF to engines that read it; the final JPEG guarantees the floor.

Add the preload link with fetchpriority high for the LCP benefit. One element, three decisions — crop, format, resolution — each delegated to the mechanism built for it.`,
      },
      {
        title: "Guard templates with an overserved-image CI predicate.",
        body: `Predicate, pure logic: function overserved(displayCssPx, dpr, servedPx, tolerance) { return servedPx > displayCssPx * dpr * tolerance; } With tolerance 1.5: a 380px slot at 2x density allows 1140 served pixels; a 1600 candidate there flags true (1600 exceeds 1140 — the template forgot sizes and the browser overselected), while the correct 800 flags false. The CI harness renders each key template at 375, 768, and 1440 widths with density simulation, records transferred image widths from the network log, and fails the build listing any image overserved beyond tolerance — with the URL, slot, and served width in the failure message. The same harness asserts every content image carries dimensions (CLS guard), the LCP image is never lazy, and total first-load media bytes sit inside the template budget.

Budgets fail builds; intentions fail quarterly reviews. The predicate above is the entire enforcement kernel — twelve tokens of arithmetic standing between the team and slow regrowth.`,
      },
    ],
    exam: [
      {
        question: "Practice: why does sizes exist when srcset already lists widths?",
        answer: `Practice solution: srcset enumerates what files exist; only sizes tells the browser how wide the image will be displayed at each viewport, letting it compute need (display width times pixel ratio) and choose exactly. Without sizes the browser assumes a default slot — commonly the full viewport width — and downloads candidates wildly larger than a thumbnail needs. srcset without sizes is a parts catalogue with no order slip; the pair together is the print-shop contract this chapter opened with.`,
      },
      {
        question: "Practice: when is picture preferable to a res-only srcset on a plain image element?",
        answer: `Practice solution: when the rendition must change kind, not just size — format negotiation (AVIF, then WebP, then JPEG fallback in declared order) or art direction (a square phone crop versus a wide desktop crop via media conditions). srcset on one image varies resolution of a single crop in a single format; picture changes what the image is per browser and per viewport. If only pixel counts differ, plain srcset plus sizes is the simpler correct tool.`,
      },
      {
        question: "Practice: why must the LCP hero never be lazy-loaded, and what is its full treatment?",
        answer: `Practice solution: lazy defers the fetch until near the viewport, but the LCP element is the near-viewport content the metric times — deferring it delays LCP by construction. The hero treatment is the opposite stack: eager loading, fetchpriority high, a preload link with the responsive candidate set so selection precedes parsing, dimensions declared so the box is reserved, and format negotiation via picture. Lazy belongs to everything the user may never scroll to; the hero is the one image guaranteed to be needed now.`,
      },
      {
        question: "Practice: what human error class does a CDN transformation pipeline eliminate permanently?",
        answer: `Practice solution: rendition discipline by hand — the wrong size, format, or quality reaching a device because an editor uploaded a master and hoped. With one stored original and parameterised derivatives negotiated from the Accept header at the edge, no upload can overserve a phone again; the organisation stops depending on optional human discipline and depends instead on deterministic infrastructure with its own budget and runbook. The failures that remain are configuration choices, visible and reversible in one place.`,
      },
      {
        question: "Practice: a gallery page is CLS-red. Name the three reservations to audit first.",
        answer: `Practice solution: first, intrinsic dimensions on every image (width and height attributes or container aspect-ratio) so boxes exist before bytes; second, object-fit and object-position inside uniform tile boxes so mixed-ratio masters crop predictably instead of resizing tiles; third, the late-arriving non-image boxes on the same template (ad slots, embeds, font swaps) that share the shift budget. Fixing dimensions at ingest (stored metadata emitted at render) removes the whole class, which is why the pipeline, not the template, is the durable fix location.`,
      },
      {
        question: "Practice: why do sharing images ignore the whole responsive apparatus?",
        answer: `Practice solution: scrapers fetch the single declared og:image URL as-is — no JavaScript, no srcset evaluation, no picture negotiation, no resizing. The sharing rendition must therefore be generated deliberately: absolute URL, JPEG or PNG, 1200 by 630, versioned filename, per-template content. Teams that reuse the in-page AVIF hero as the og:image discover blank cards in feeds; the preview debugger per platform is the verification ritual, and the versioned URL is the cache-reset mechanism when cards change.`,
      },
    ],
    cheat: [
      "sizes is the order slip: condition to display width; srcset lists file widths; browser does the rest.",
      "Need = display width × density; smallest candidate at least that large, else the largest available.",
      "picture tries sources in order: type for format (AVIF, WebP, JPEG), media for art direction.",
      "Hero: eager, fetchpriority high, preloaded candidates — never lazy the LCP image.",
      "Below fold: loading lazy. Everything else earns its bytes by being needed now.",
      "Reserve space: width/height attributes or aspect-ratio, extracted at ingest, emitted at render.",
      "object-fit cover crops to the box, contain letterboxes; position picks the focal point.",
      "CDN transforms: one master, URL parameters for size quality format, signed where abuse matters.",
      "Video: poster first, muted loops at 720p CRF ~30, reduced-motion gets the still, long-form streams.",
      "og:image: absolute 1200×630 JPEG/PNG, scraper-proof, versioned for cache resets.",
      "Audit served versus need per template; CI fails overserved images beyond tolerance.",
      "Media budgets per template like JS budgets — regrowth is the default, budgets are the counter-pressure.",
    ],
    recap: `Responsive media is the print shop industrialised: sizes states the slot, srcset lists the archivo renditions, picture negotiates format and crop, the hero loads first at high priority, every box reserves its space before its bytes, a CDN darkroom derives renditions from one master, and budgets in CI keep the whole arrangement from regrowing into megabytes again. Right bytes, right screen, right moment, reserved box.`,
    code: {
      title: "Production-grade responsive hero",
      language: "html",
      code: `<picture>
  <source srcset="hero-800.avif 800w, hero-1600.avif 1600w" sizes="(max-width: 1200px) 100vw, 1200px" type="image/avif">
  <source srcset="hero-800.webp 800w, hero-1600.webp 1600w" sizes="(max-width: 1200px) 100vw, 1200px" type="image/webp">
  <img src="hero-1200.jpg"
       srcset="hero-800.jpg 800w, hero-1200.jpg 1200w, hero-1600.jpg 1600w"
       sizes="(max-width: 1200px) 100vw, 1200px"
       width="1600" height="900"
       fetchpriority="high"
       alt="The finished piece on the workshop bench">
</picture>`,
      explanation: `Format negotiation (AVIF, then WebP, then JPEG), resolution selection (srcset with sizes), reserved space (declared dimensions for zero shift), and LCP priority (fetchpriority high) — the complete hero recipe in one element.`,
    },
    diagram: {
      title: "Responsive image decision chain",
      caption: "Format first, then crop, then resolution — always inside a reserved box.",
      mermaid: `flowchart TD
  P[picture element] --> T{Format supported?}
  T -->|AVIF| A[AVIF source]
  T -->|WebP| W[WebP source]
  T -->|Else| J[JPEG fallback img]
  A --> S[srcset plus sizes picks pixels]
  W --> S
  J --> S
  S --> B[Reserved aspect box 16 to 9]`,
    },
  },
  "web-dev-web-foundations-browser-storage-in-depth-cookies-web-storage-and-indexeddb": {
    intro: `Imagine a coat-check ticket. The cloakroom attendant does not need the coat itself to return it; the ticket is a small claim the holder presents, and the attendant matches claim to garment. Browser storage is a set of such claims with different rules. A cookie is a ticket the browser hands to the server on every relevant request without being asked.

Web Storage is a notebook left in a desk drawer on this device, readable only by pages from the same origin. IndexedDB is a filing cabinet with labelled drawers, locks during writes, and room for structured records too large for the notebook. The formal names arrive second because the engineering problem comes first: HTTP forgets each request, devices lose connectivity, and pages must remember preferences, drafts and offline queues without exposing secrets.

By the end you will choose among cookies, Web Storage and IndexedDB by who reads the data, how long it lives, how much there is, and what happens when storage is refused, full or cleared.`,
    prereq: `Recall How the Web Works, where HTTP is stateless, an origin combines scheme, host and port, and Set-Cookie plants client state that later requests send back. Carry forward one idea: state survives between requests only because the browser stores something and returns it under stated rules. If origin or Set-Cookie handling is vague, reread How the Web Works first. This chapter compares those return rules across cookies, Web Storage and IndexedDB.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Origins | Storage is partitioned per origin | Subdomains do not share \`localStorage\` |
| Cookies | Know \`HttpOnly\`, \`Secure\`, \`SameSite\` flags | Cookies travel on every matching request |
| Async I/O | Avoid blocking the main thread | \`localStorage\` is synchronous; IndexedDB is async |`,
    foundations: `An origin is the ordered triple (scheme, host, port), written scheme://host:port with the default port omitted when it matches the scheme, so https://shop.example.com and https://shop.example.com:443 name the same origin while http://shop.example.com does not. Storage is partitioned by origin: a script may read stores belonging to its own origin and is refused stores belonging to another. Persistence describes lifetime: session storage dies with the tab session, persistent storage survives browser restarts until explicitly cleared or evicted under storage pressure, and a cookie lifetime is set by Max-Age in seconds or Expires as a date, with neither meaning a session cookie that dies when the browser session ends.

A cookie is a name=value pair plus attributes: Domain and Path bound where it is sent, Secure permits sending only over HTTPS, HttpOnly hides it from script, and SameSite=Lax, Strict or None governs cross-site sending. Web Storage exposes localStorage and sessionStorage as synchronous string-to-string maps keyed by name, where the stored value is always text. IndexedDB organises data as databases containing object stores, each record addressed by a key, with indexes over chosen fields, versioned schema upgrades, and transactions whose mode is readonly or readwrite.

Assumptions: script already running in the origin is trusted to read any non-HttpOnly store, capacity is finite and may be reduced without notice, and structured cloning can carry dates and nested objects but not functions. Edge cases include storage access throwing in restricted contexts, quota refusal on writes, and third-party contexts receiving partitioned or blocked access.`,
    concepts: [
      {
        title: "Cookies are sent automatically, so each attribute is a boundary on disclosure.",
        body: `Tiny example first: a response carries Set-Cookie: session=abc123; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600. Read it as a travelling ticket. The name and value identify the session to the server. Path=/ says the ticket is presented on requests for this origin from the root path downward.

Secure says present it only over HTTPS, so a plain HTTP request never carries it. HttpOnly says script may not read the value, so injected script cannot copy the ticket elsewhere. SameSite=Lax permits sending on top-level cross-site GET navigations but withholds it on most cross-site POST requests, which blunts one common forgery route.

Max-Age=3600 gives the ticket a life of 3600 seconds from receipt. The derivation is direct: because the browser attaches matching cookies without application code asking each time, every attribute narrows where, when or to whom that automatic presentation happens. Two traps follow.

HttpOnly stops reading, not acting: malicious script that cannot read a session ticket can still cause the browser to send it by making requests from the page, so authorization still belongs on the server. And a cookie value is not encrypted by being a cookie; TLS protects it in transit, while the value itself should preferably be an opaque identifier for server-side session state rather than data trusted on return.`,
      },
      {
        title: "Web Storage is a synchronous string map, and its synchrony is convenience and cost together.",
        body: `Tiny example first: localStorage.setItem("theme", "dark") followed by localStorage.getItem("theme") returns dark on the next line, in the same task, with no waiting for a reply. Formally, localStorage and sessionStorage are Storage objects belonging to one origin. getItem(key) returns the stored string or null when the key is absent. setItem(key, value) converts value to a string and stores it under key, replacing any previous value. removeItem(key) deletes one entry and clear() deletes all entries for that origin and store. localStorage persists across browser restarts; sessionStorage lasts for the tab session and is copied when a tab is duplicated in some browsers, which matters for effects that should not leak into the copy. The derivation of its limits comes from the same two properties.

Text-only storage means an object written without JSON.stringify becomes the unhelpful string [object Object], and every structured value needs explicit encoding and decoding discipline. Synchronous access means a large read or write occupies the main thread, the thread that also runs scripts and rendering updates, so big values stall interaction. Quota refusal arrives as an exception rather than a quiet partial write, so writes need handling.

The trap is treating a desk notebook as a safe: any script running in the origin can read localStorage, so a secret placed there is readable by every script the page loads, present and future.

\`\`\`widget
{"kind":"httpcache","preset":"storage"}
\`\`\`

**Try it.** Compare HttpOnly Cookies, \`localStorage\`, and \`IndexedDB\` across capacity, automatic HTTP transmission, and XSS readability before storing any session token.`,
      },
      {
        title: "IndexedDB transactions make related records change together or not at all.",
        body: `Tiny example first: an offline outbox must delete a queued order and record its acknowledgement in the same change, or a crash between the two steps resurrects a completed order on the next launch. IndexedDB answers with a transaction: a set of operations on named object stores that commit together when every request succeeds and roll back together when one fails. Formally, opening a database takes a version number; an upgrade event is the moment to create object stores and indexes.

A transaction is created for one or more stores with mode readonly or readwrite. Inside it, add writes a new record and fails on a duplicate key, put writes or replaces, get reads by key, and an index lets get read by a chosen field such as updatedAt. Requests complete asynchronously and fire events, and the transaction commits when its requests finish without error.

The derivation explains the trap that catches beginners: work placed inside the transaction belongs to it, but waiting on unrelated network or timer work between requests can let the transaction finish first, after which further use raises an inactive-transaction error. Atomicity therefore requires that all related writes be issued promptly while the transaction is active, normally in the same turn of control flow. Opening a fresh transaction per record surrenders atomicity back, however tidy the code looks.`,
      },
      {
        title: "Choosing a store follows from reader, lifetime, size and failure mode in that order.",
        body: `Ask the four questions in order and the store usually chooses itself. First, who reads it? If the server must receive the value on a request without page script fetching it separately, only a cookie qualifies, and its size and flags then constrain what may go in it.

If page script on this device reads it, Web Storage or IndexedDB qualifies and the server sees nothing until script sends data deliberately. Second, how long must it live? A tab-scoped draft points to sessionStorage, a durable preference on one device points to localStorage or IndexedDB, and a copied tab or a closed browser must not resurrect what the lifetime forbids.

Third, how much and what shape? Small text fits Web Storage; structured records, larger payloads and field-based lookup point to IndexedDB; cookies hold small values because they travel on requests. Fourth, how does it fail? A cookie can be withheld by SameSite rules, Web Storage can refuse synchronously under quota, and IndexedDB can be evicted under pressure, so the chosen store needs a stated failure behaviour.

The derivation is elimination, not preference: each question removes stores that cannot meet it. The trap is choosing by familiarity, for example parking an offline queue in localStorage because the API looks simpler, then discovering synchronous blocking and text encoding at exactly the scale the queue grows to.`,
      },
      {
        title: "Storage disappearance is usually eviction, partitioning or refusal, each with a different remedy.",
        body: `Mental model first: disappearance feels mysterious only when the three mechanisms are merged into one. Eviction is the browser reclaiming space under storage pressure, deleting data for origins it judges expendable. Partitioning is separation by context: storage belonging to a top-level site is not the same store seen inside a cross-site embedded frame, and third-party contexts may get a partitioned store or none at all until permission is granted through the storage-access mechanisms the browser offers.

Refusal happens at the moment of use: a restricted context, a private browsing mode in some browsers, disabled site data, or a full quota makes a write throw, and a read can throw where access itself is blocked. The formal remedy follows the mechanism. Eviction calls for treating the server as the source of truth for important data, requesting persistent storage through navigator.storage.persist() where appropriate and rehydrating gracefully when the answer is no.

Partitioning calls for designing the embedded experience around the host site rules rather than assuming shared identity. Refusal calls for a feature test, typically writing and removing a probe key inside a try block, then falling back to in-memory state with an honest message. The trap is retrying the identical write after each kind of failure as if persistence were a network hiccup; repetition does not change which mechanism refused you.

> **Common traps.** Storing long-lived JWT access tokens in \`localStorage\`. Any single XSS bug or compromised third-party analytics script can read \`localStorage\` in one line and exfiltrate every user's token.

**Quick self-check.** Why do \`HttpOnly; Secure; SameSite=Lax\` cookies protect session IDs better than \`localStorage\` against XSS?`,
      },
    ],
    worked: [
      {
        title: "Assign a preference, a sign-in session and an offline queue to three different stores.",
        body: `Requirement: remember a dark theme on this device, keep a user signed in, and hold order mutations made while offline until the server accepts them. Step 1, reader test. The theme is read only by page script on this device and never needs to travel, so Web Storage qualifies and a cookie would waste bytes on every request carrying a preference the server ignores.

Step 2, sign-in. The server must recognise the user on ordinary requests without script copying a token into headers, so a cookie is required. The response sets Set-Cookie: session=sess_7f2; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800. HttpOnly keeps page script from reading the identifier, Secure confines it to HTTPS, Lax limits cross-site POST sending, and the session record lives server-side.

Step 3, offline queue. Mutations are structured, grow beyond a preference, are written in related groups and must survive restarts, so IndexedDB qualifies. Each queued mutation becomes a record in an outbox store written inside one readwrite transaction per user action.

Step 4, failure behaviour. Theme loss degrades to a default. Session expiry returns a 401 response that routes to sign-in. Queue writes that throw quota errors surface a visible unsaved state. Wrong assignments fail predictably: the session identifier in localStorage is readable by every script in the origin, the queue in Web Storage blocks the main thread as it grows, and the theme as a cookie is sent to the server forever for no benefit.`,
      },
      {
        title: "Write two outbox records atomically and prove the transaction rules.",
        body: `Goal: enqueue an order creation and its payment note so both persist or neither does. Step 1, open version 1 of database shop-offline. In the upgrade event, create object store outbox with keyPath id and an index named byStatus over field status, because the queue later reads pending records by status rather than by identifier.

Step 2, start one transaction: const tx = db.transaction("outbox", "readwrite"); const store = tx.objectStore("outbox");. Step 3, issue both writes against that store in the same turn: store.put({id: "op-1", kind: "order.create", status: "pending", body: order}); and store.put({id: "op-2", kind: "payment.note", status: "pending", body: note}); Step 4, observe completion on tx.oncomplete, and treat tx.onerror or an aborted transaction as proof that neither record was half-kept. Step 5, read back with store.index("byStatus").getAll("pending") to confirm exactly the records the sync step needs.

Intermediate check: if the second put fails on a constraint, the first put rolls back with the transaction, which is the property the design bought. The broken variant opens one transaction, awaits a network call, then tries another write and meets an inactive transaction, because unrelated waiting allowed the first transaction to commit. Keeping related writes together in time is part of the atomicity contract, not a style preference.`,
      },
      {
        title: "Diagnose a draft that survives top-level visits and vanishes in an embedded frame.",
        body: `Symptom: a checkout draft saved in localStorage reappears when the shop is opened directly, yet the embedded checkout inside a partner page always starts empty. Work by mechanism. Step 1, identity of the store: Web Storage is partitioned by origin and embedding context, so the framed page does not read the same localStorage partition as the top-level shop even when the same code runs.

Step 2, probe honestly: wrap a setItem and removeItem probe key in a try block on load and record whether the write threw, because refusal and partitioning produce similar symptoms with different remedies. Step 3, check the failure channel: if the probe succeeds in the frame but getItem returns null, the store exists and is empty, pointing at partitioning rather than refusal. Step 4, choose the remedy that matches: either accept a frame-local draft with same-session behaviour, request storage access through the browser permission path where the embedded experience genuinely needs shared state, or move the draft to the server keyed by the existing session cookie and let each context fetch it.

The wrong remedy is enlarging the local value or saving more often, since repetition cannot merge two partitions. Step 5, verify: reload top-level and embedded contexts separately and confirm each reads the store its design promises.`,
      },
    ],
    exam: [
      {
        question: "Practice: a team stores the access token in localStorage because fetch calls can attach it as a header. An auditor objects. Who is right, and what is the replacement?",
        answer: `Practice solution: the auditor is right. Any script running in the origin can read localStorage, so one successful script injection converts storage convenience into token theft, and the thief can replay the token until it expires. Moving the token to sessionStorage fails the same test, with a shorter lifetime as its only improvement.

Storing a scrambled copy in localStorage also fails, because the unscrambling code ships in the same origin and the thief reads both. The replacement is an HttpOnly, Secure, SameSite cookie carrying an opaque session identifier, where authorization decisions happen server-side and page script never needs to read the credential. The trade-off is real: cookie requests rely on browser sending rules, so cross-site designs must set SameSite=None with Secure deliberately and keep server-side CSRF and origin checks in place.`,
      },
      {
        question: "Practice: an offline editor keeps pending changes in localStorage. As documents grow, typing stutters and writes begin throwing. Diagnose and redesign.",
        answer: `Practice solution: two properties of Web Storage have matured into defects. Values grew large and structured, yet every access is synchronous, so serialising big text on each keystroke blocks the main thread that typing depends on. Text-only storage also forces a full JSON encode of the whole pending state per write, and quota refusal arrives as an exception once the store fills.

The redesign moves pending changes to IndexedDB, where records are written asynchronously in readwrite transactions, structured values are stored without hand encoding, and only the changed record is written. A debounced save, a visible saved or unsaved indicator, and a quota-error path that offers export or server sync complete the design. Keeping localStorage for a small last-opened-document preference remains correct; the error was scale and shape, not the existence of Web Storage.`,
      },
      {
        question: "Practice: sign-in works on direct visits, but the session cookie is missing on cross-site POST requests back from a payment provider. A developer proposes removing SameSite entirely. Evaluate.",
        answer: `Practice solution: the missing cookie is SameSite=Lax doing its stated job, because Lax withholds cookies on cross-site POST even though it permits top-level GET navigations. Removing SameSite is the wrong repair in two ways: the default behaviour in modern browsers moves toward Lax anyway, and stripping the attribute also strips the forgery protection the design relied on, while Secure is still required for a None value to be accepted. The deliberate repair is SameSite=None; Secure on that one cookie, paired with server-side validation of the returning request, or a re-authentication step after return so no cross-site cookie is needed at all.

Wrong approaches fail for mechanism reasons: adding the session identifier to a visible URL leaks it into history and logs, and reading it from localStorage exposes it to page script. Name the rule that withheld the cookie, then change that rule narrowly.`,
      },
    ],
    cheat: [
      "Origin = scheme, host, port; every store is partitioned by origin and embedding context.",
      "Cookie: browser sends it automatically; Path, Domain, Secure, HttpOnly, SameSite, Max-Age bound that sending.",
      "HttpOnly hides a value from script; it does not stop script from causing browser-sent requests.",
      "Web Storage: synchronous string map; localStorage persists, sessionStorage dies with the tab session.",
      "Objects in Web Storage become text; encode with JSON deliberately or store structured data elsewhere.",
      "IndexedDB: databases, object stores, keys, indexes, versioned upgrades, readonly or readwrite transactions.",
      "Related writes belong in one active transaction; unrelated awaits inside it risk an inactive transaction.",
      "Choose by reader first, then lifetime, then size and shape, then stated failure behaviour.",
      "Disappearance means eviction, partitioning or refusal; probe, then remedy the mechanism you found.",
      "Important data keeps a server source of truth; browser storage is a cache with manners, not a vault.",
    ],
    recap: `Browser storage is three different bargains. Cookies travel automatically and therefore carry security attributes as boundaries. Web Storage keeps small text synchronously on one device. IndexedDB holds structured records asynchronously under transactional rules.

Choosing well means naming the reader, the lifetime, the size and the failure behaviour before naming the API, and treating disappearance as a diagnosable mechanism rather than bad luck.`,
    code: {
      title: "One sign-in response, three stores each doing its own job",
      language: "text",
      code: `HTTP/1.1 200 OK
Set-Cookie: session=sess_7f2; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800

localStorage.setItem("theme", "dark");
const theme = localStorage.getItem("theme");

const tx = db.transaction("outbox", "readwrite");
tx.objectStore("outbox").put({ id: "op-1", kind: "order.create", status: "pending" });`,
      explanation: `The cookie carries the session the server must see, Web Storage carries a small device preference, and IndexedDB carries a structured offline record inside a readwrite transaction. Each store is present because its reader and lifetime demanded it.`,
    },
    diagram: {
      title: "Choosing the right browser storage mechanism",
      caption: "Match sensitivity, size, and server visibility before picking a store.",
      mermaid: `flowchart TD
  D[Data to store] --> S{Auth / Secret?}
  S -- Yes --> C[HttpOnly + Secure + SameSite Cookie]
  S -- No --> L{Large or Offline Queue?}
  L -- Yes --> IDB[IndexedDB async transactions]
  L -- No --> LS[localStorage / sessionStorage]`,
    },
  },
  "web-dev-web-foundations-fetch-streaming-and-abortcontroller-in-practice": {
    intro: `Imagine ordering food in a restaurant where the waiter returns almost at once with a photograph of your ticket. The kitchen has accepted the order, yet no dish has reached the table. Fetch works the same way, and confusing ticket acceptance with dinner served causes real defects.

The promise returned by fetch resolves when response headers arrive, while the body may still be travelling in chunks. A page that treats resolution as completion shows a spinner long after the server answered, downloads a whole file before showing the first line, or believes a timed-out request stopped consuming bandwidth when it merely stopped being watched. This chapter separates headers from body, reads streamed responses chunk by chunk without losing records at chunk boundaries, cancels work with AbortController and AbortSignal, and retries only operations that can safely happen twice.

By the end you will build request code whose loading states, timeouts and cancellations describe what the network is actually doing.`,
    prereq: `Recall How the Web Works, where an HTTP response carries a status line, headers, a blank line and an optional body, and Browser DevTools Mastery, where the Network panel separates waiting for headers from receiving data. Carry forward one idea: headers announce what kind of body follows, and the body itself arrives over time. If request and response shape is vague, reread How the Web Works first. This chapter turns that arrival over time into code.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Promises | Use \`async\`/\`await\` and \`try\`/\`catch\` | Remember \`fetch\` only rejects on network failure |
| HTTP status | Check \`res.ok\` before calling \`res.json()\` | 404 and 500 do NOT reject \`fetch\`! |
| Streams | Read chunks via \`res.body.getReader()\` | Use \`TextDecoder({ stream: true })\` |`,
    foundations: `Formally, fetch(input, init) returns a Promise that resolves to a Response object. input names the destination as a string, a URL, or a Request object. init is an options object whose fields include method (the HTTP method, defaulting to GET), headers (request control information), body (the request payload where the method permits one), signal (an AbortSignal described below), credentials (whether cookies and authorization material travel), mode and cache (how the request may interact with origins and caches), and redirect (how redirects are followed). A Response exposes status (the numeric HTTP status), ok (true exactly when status is between 200 and 299), headers, url, and body. body is a ReadableStream of Uint8Array chunks, meaning Uint8Array is the platform byte array type, or null when the response carries no body, as with status 204. Consumption methods text(), json(), arrayBuffer(), blob() and formData() read the body to completion, and each locks the body for a single consumer; calling clone() before reading is the supported way to obtain two independent reads.

An AbortController owns an AbortSignal: signal.aborted reports whether abort was requested, signal.reason carries the reason supplied or a default error, and an abort event fires on the signal when cancellation happens. Assumptions: network errors reject the promise, but HTTP error statuses such as 404 and 500 resolve normally and must be inspected through status; chunk boundaries carry no meaning; and a cancelled signal affects pending and future reads. Edge cases include bodies disturbed by an earlier read, gzip or chunked transfer removing any reliable length expectation, and abort arriving after headers but during body delivery.`,
    concepts: [
      {
        title: "A resolved fetch promise means headers arrived, and the body is still arriving.",
        body: `Tiny example first: fetch("/report") resolves and response.status reads 200, yet response.text() remains pending for four more seconds while the report downloads. Nothing is stuck; two different events happened. Formally, the promise settling means the response head, meaning status line plus headers, reached the browser and passed redirect and CORS checks.

The body is a stream thereafter. text(), json() and the other consumption methods wait for the final chunk before resolving, because a text value cannot be known until its last character arrives and a JSON object cannot be parsed from a prefix. The derivation gives a design lever. If the interface needs the first result early, read the stream and process values as complete units emerge.

If it needs the whole document, awaiting text() is correct and the loading state should say downloading rather than waiting for the server. The trap is a timeout implemented as Promise.race between the fetch and a timer: the race settles, the display unblocks, and the underlying request continues holding a connection and bandwidth. Racing changes what the interface observes, not what the network does.

Cancellation requires the signal mechanism of the next concepts. A second trap is reading status late: a fast 429 with Retry-After arrives as headers while a slow 200 body is still streaming, so status-driven decisions belong on the resolved Response before body consumption begins.`,
      },
      {
        title: "Stream chunks are arbitrary byte ranges, so correct code buffers across boundaries.",
        body: `Tiny example first: a server writes three JSON lines as one network flow, and the browser delivers a first chunk ending halfway through the second line, inside a multibyte character representing an accented letter. Treating that chunk as a record corrupts the line and can corrupt the character. Formally, a ReadableStream delivers Uint8Array values whose sizes reflect sender flushing, network packetisation and browser buffering, none of which align with application records.

TextDecoder is the bridge from bytes to characters, and calling decode(value, {stream: true}) tells the decoder that more bytes for an unfinished character may follow, so incomplete sequences are held rather than replaced with errors. The derivation dictates the pattern: maintain a string buffer, append each decoded piece, extract only complete lines or records, and keep the remainder for the next chunk. At end of stream, flush the decoder with decode() called without arguments and process whatever complete remainder remains. newline-delimited JSON and server-sent events both obey this discipline, differing in framing.

The trap variants are consistent: parsing every chunk as JSON fails intermittently depending on packet timing, which is why the defect hides in testing and appears under load. Using chunk.length as a character count fails for multibyte text. And forgetting the final flush silently drops a last character split across the boundary.

Buffer, frame, then parse: order of operations is the whole lesson.

\`\`\`widget
{"kind":"httplifecycle","preset":"fetch"}
\`\`\`

**Try it.** Compare streaming chunks against firing \`AbortController.abort()\` to see how cancelling stale search requests eliminates out-of-order UI race conditions.`,
      },
      {
        title: "AbortController makes cancellation observable at every await point, and timeout is one abort source among several.",
        body: `Tiny example first: a search box fires a request per keystroke. The user types four characters quickly and four requests travel, while only the fourth result matters. Formally, new AbortController() creates a controller whose signal property can be passed as init.signal to fetch.

Calling controller.abort(reason) sets signal.aborted, stores reason as signal.reason, and fires an abort event. A fetch in flight rejects when its signal aborts, a body read in progress rejects as well, and a fetch started with an already-aborted signal rejects without network activity. Modern browsers also provide AbortSignal.timeout(milliseconds), which returns a signal that aborts itself after the interval, and AbortSignal.any(signals), which aborts when any supplied signal aborts, both where supported with a manual controller as the portable pattern.

The derivation is about propagation: because the same signal object can be handed to fetch, to stream readers and to other asynchronous operations, one abort decision reaches every await point that understands signals. Timeout then becomes composition rather than rivalry: create a controller, schedule abort after a budget, clear that timer when work completes, and classify the outcome through signal.reason. The traps are naming and leakage.

Catching every rejection as a network failure misreports deliberate cancellation as an error. Aborting without clearing timers or listeners leaves the abandoned request racing the replacement, so the stale result can overwrite fresh state unless sequence numbers also guard the state update.`,
      },
      {
        title: "Retries are safe only for idempotent operations, and backoff buys the server time to recover.",
        body: `Mental model first: retrying a read is asking the same question again. Retrying a payment submission without protection is asking the kitchen to cook the same order a second time because the waiter coughed. Formally, a method is idempotent when repeating it has the same effect as performing it once: GET, PUT and DELETE carry that property by HTTP definition, while POST generally does not.

A retry policy therefore has three parts. Classification decides which failures are retryable: network errors, 408, 429 and 5xx responses are candidates, while other 4xx responses describe a request the server understood and refused, which repetition will not fix. Pacing decides when attempts occur: exponential backoff waits a base interval multiplied by powers of two per attempt, for example 200 ms, then 400 ms, then 800 ms, optionally with jitter, spreading many clients out in time.

Server guidance overrides pacing when present: a 429 response may carry Retry-After, and waiting shorter than that instruction invites another refusal. Idempotency keys complete the model for operations that must be submitted once: the client generates one key per user action, sends it unchanged on every retry of that action, and the server recognises a repeated key instead of executing twice. The trap is a blind retry loop around everything, which converts a struggling server into a collapsed one and converts flaky networks into duplicate charges.`,
      },
      {
        title: "Download progress can be counted from a stream, while upload progress in fetch needs a different honesty.",
        body: `Tiny example first: a 20 megabyte file streams in 64 kilobyte chunks. After 160 chunks the reader has delivered roughly 10 megabytes, and that count is a measurement because the code itself received those bytes. Formally, download progress is computable when a total exists: count bytes delivered by the reader, read the expected total from Content-Length when the header is present and trustworthy for the decoded body, and render received divided by total.

When the total is absent, as with chunked transfer, or when compression alters byte counts between wire and decoded body, the honest indicator is indeterminate motion. Upload is asymmetric in fetch. Counting bytes handed to a request stream body, where streaming request bodies are supported through a duplex option, measures what the browser accepted for sending, not what the server received, and support for streaming request bodies varies by browser.

The older XMLHttpRequest exposes upload progress events, which is why upload-heavy features historically kept it. The derivation is epistemic: progress means evidence about transfer, and each direction supplies evidence at a different point. The trap is inventing precision: a bar that creeps from a presumed total while the real total is unknown teaches users to distrust every later number on the page.

Show measured bytes, show totals only when known, and label acceptance into the send queue as sending rather than received.

> **Common traps.** Assuming \`fetch()\` throws on HTTP 404 or 500! \`fetch()\` resolves normally for any HTTP status; you must check \`if (!res.ok) throw ...\` and attach \`AbortSignal.timeout()\` so hung servers cannot stall your UI forever.

**Quick self-check.** A user types \`"r"\`, then \`"re"\`, then \`"react"\`. The first request takes 900 ms and the third takes 80 ms. Without \`AbortController\`, what appears on screen?`,
      },
    ],
    worked: [
      {
        title: "Stream newline-delimited results into a list as complete lines arrive.",
        body: `Requirement: a search endpoint streams one JSON object per line, and the interface should show each result as it completes rather than waiting for the full body. Step 1, start the request with a signal held by the component: const response = await fetch("/search?q=boots", {signal}); Step 2, check response.ok before touching the body, because an error status resolves normally and its body is an error document rather than results. Step 3, obtain const reader = response.body.getReader(); and a decoder, new TextDecoder().

Step 4, loop: const step = await reader.read(); when step.done is true, flush the decoder by appending decoder.decode() and process any final buffered line. Step 5, for each chunk, append decoder.decode(step.value, {stream: true}) to a buffer variable, then repeatedly take the text before a newline character, remove it from the buffer, parse it with JSON.parse and append the object to the results state. Step 6, when the reader finishes, verify the buffer holds no unparsed remainder beyond whitespace.

Intermediate failure made visible: if a chunk ends inside a line, no parse is attempted for that fragment and the line completes on a later chunk, which is the buffering rule doing its work. Cancelling the search aborts the signal, the pending read rejects, and the catch block distinguishes an abort from a network failure before touching state.`,
      },
      {
        title: "Add a timeout and three paced retries to a catalogue read, with the arithmetic shown.",
        body: `Requirement: GET /catalogue may fail transiently on mobile networks. Total user wait should stay bounded and the server should not receive a burst. Step 1, classify before looping: retry only network rejections, status 408, status 429 and status 500 or above; stop at once on other 4xx responses because repetition cannot repair a malformed or unauthorised request.

Step 2, set per-attempt timeouts with a controller per attempt and clear each timer on completion, so attempt one spends at most 3000 ms in flight. Step 3, pace retries with exponential backoff from base 250 ms: after attempt one waits 250 ms, after attempt two waits 500 ms, after attempt three waits 1000 ms, giving scheduled waits of 250, 500 and 1000 ms before attempts two, three and four, plus a random jitter between 0 and 100 ms added per wait so many clients do not retry in lockstep. Step 4, honour Retry-After on 429 responses by waiting at least the stated seconds even when that exceeds the computed backoff.

Step 5, stop after the third retry and surface the last failure with its status. Verification arithmetic: worst-case added waiting from pacing is 1750 ms before jitter, and per-attempt timeouts bound flight time per try, so the interface can state a truthful deadline. The absence of a POST in this example is deliberate: the same loop around order submission would require an idempotency key generated once per checkout action and resent unchanged.`,
      },
      {
        title: "Cancel stale searches so a slow earlier response cannot overwrite a fresh one.",
        body: `Requirement: typing in a search box issues requests continuously, and results must always describe the latest visible query. Step 1, keep two pieces of state in the component: activeController holding the current AbortController, and latestId, a counter incremented for every issued search. Step 2, on each new query, call activeController.abort() when one exists, create a fresh controller, increment latestId and capture its value as myId.

Step 3, issue fetch with the fresh signal, then await the body. Step 4, before writing results to state, compare myId with latestId; write only when equal, because equality proves no newer search was issued while this one travelled. Step 5, in the catch block, check whether the rejection came from abort, using signal.aborted or the error name AbortError, and return silently in that case rather than showing a failure banner for a cancellation the interface itself requested.

Step 6, on unmount, abort the active controller so the request does not outlive the component. Why both mechanisms appear: abort saves bandwidth and connection use, while the counter closes the remaining race where a response completed before the abort landed but its state write happens afterwards. The wrong approach, checking timestamps on arrival or trusting whichever promise resolves last, fails exactly when networks reorder responses, which is the condition the design exists for.`,
      },
    ],
    exam: [
      {
        question: "Practice: a dashboard spinner runs for nine seconds although the Network panel shows response headers in 180 ms. The team proposes shortening the timeout to two seconds. Explain the defect and the correct fixes.",
        answer: `Practice solution: the team is timing the wrong event. Headers arrived quickly and the promise resolved; the nine seconds are body delivery, awaited through text() or json() before any state update. Shortening the timeout makes matters worse in two ways: abandoning the display wait does not stop the download, and a two-second budget applied to the whole operation kills transfers that were progressing normally.

Correct fixes follow from the event separation. Stream the body and render complete records as they arrive when the format allows, or keep awaiting the full body while labelling the state as downloading and reporting measured progress. If a deadline is still required, implement it with AbortController so expiry actually cancels the transfer, and classify the abort separately from network failure.

Wrong approaches fail because they treat observation as control: only a signal changes what the network is doing.`,
      },
      {
        question: "Practice: checkout retries order submission automatically on any failure. Some customers are charged twice while others see an error although their order succeeded. Diagnose and redesign.",
        answer: `Practice solution: POST is not idempotent, so automatic retry repeats a money-moving operation, and a response lost in transit creates the worst ambiguity: the server may have completed the order while the client reasonably believes it failed. Retrying blindly converts that ambiguity into duplicates, while refusing to retry converts it into missing orders. The redesign generates one idempotency key per checkout attempt, stores it with the pending submission, and sends the identical key on every retry of that same action.

The server records the key with the completed order and returns the original result when the key recurs, instead of executing again. Classification still applies: retry transient failures with paced backoff, stop on definitive refusals, and let the customer reconcile ambiguous outcomes by querying order status with the same key. Suppressing the error message or removing retries treats symptoms; the missing piece is a server-recognised identity for one user action.`,
      },
      {
        question: "Practice: a type-ahead shows results for an earlier query after the user has typed a longer one, even though requests are sent in order. Find the race and fix it completely.",
        answer: `Practice solution: sending in order does not imply completion in order, because each request travels its own network path and the earlier, larger result set can finish after the smaller later one. Since the interface renders whichever promise resolves last, the stale response wins the display. Cancel-only fixes are incomplete: aborting the earlier request usually prevents its arrival, yet a response that completed before the abort signal landed can still write state afterwards.

The complete fix pairs both mechanisms. Abort the previous controller whenever a new search is issued, saving bandwidth, and stamp each search with an increasing sequence number captured at issue time, writing state only when the captured number still equals the latest issued number. Catch blocks must treat the deliberate abort as silent cancellation rather than an error to display.

Debouncing alone reduces how often the race can occur and never removes the ordering hazard, so it is a complement, not the repair.`,
      },
    ],
    cheat: [
      "fetch resolves at headers; text(), json() and friends resolve at the final body chunk.",
      "HTTP error statuses resolve normally; check response.ok and status before reading the body.",
      "The body allows one consumer; call clone() before reading if two reads are truly required.",
      "Chunks are arbitrary bytes: TextDecoder with stream true, buffer, frame complete records, then parse.",
      "AbortController.abort(reason) reaches fetch and body reads; signal.reason distinguishes cancel from failure.",
      "Timeout is a controller plus a cleared timer, or AbortSignal.timeout where supported; a race cancels nothing.",
      "Guard state with a sequence number as well as abort, since a finished response can still write late.",
      "Retry reads and idempotent writes freely; retry POST only with one stable idempotency key per user action.",
      "Pace retries: exponential backoff with jitter, honour Retry-After, classify retryable statuses first.",
      "Report measured progress only; unknown totals get an indeterminate indicator, never invented percentages.",
    ],
    recap: `Fetch separates the announcement from the delivery. Headers resolve the promise and carry status decisions, the body streams in meaningless chunks that buffering and decoding turn into records, and AbortController with its signal makes cancellation and timeouts act on the network itself. Retries belong only to operations protected against duplication, paced so recovery has time to happen. That separation decides loading copy, timeout authority and retry safety in every design that follows.`,
    code: {
      title: "Streamed newline-delimited JSON with buffering and abort",
      language: "javascript",
      code: `async function streamResults(query, signal, onResult) {
  const response = await fetch("/search?q=" + encodeURIComponent(query), { signal });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  function drain() {
    let cut = buffer.indexOf("\\n");
    while (cut >= 0) {
      const line = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 1);
      if (line.trim()) onResult(JSON.parse(line));
      cut = buffer.indexOf("\\n");
    }
  }
  for (;;) {
    const step = await reader.read();
    if (step.done) break;
    buffer += decoder.decode(step.value, { stream: true });
    drain();
  }
  buffer += decoder.decode();
  drain();
}`,
      explanation: `Headers are checked before the body is touched, bytes are decoded with stream true so split characters survive, and only complete newline-terminated lines are parsed. Aborting the supplied signal rejects the pending read.`,
    },
    diagram: {
      title: "Fetch lifecycle with AbortController and streaming",
      caption: "Cancel superseded calls, check res.ok, and stream chunks incrementally.",
      mermaid: `flowchart LR
  A[Abort previous controller] --> B[fetch with signal + timeout]
  B --> C{res.ok?}
  C -- No --> E[Throw typed HTTP error]
  C -- Yes --> S[Stream res.body reader chunks]`,
    },
  },
  "web-dev-web-foundations-the-rendering-pipeline-in-depth-layout-paint-and-compositing": {
    intro: `Imagine a theatre production where one department moves chairs, another paints the backdrop, and a third operates the follow spot. The audience sees one scene, yet no department redoes the work of the others, and a moved chair does not force a repaint. Browser rendering is that backstage discipline applied to every frame.

A style change may require only new pixels, a geometry change requires rebuilding the layout of affected boxes, and a transform may require neither, because finished layers can be repositioned by the graphics processor. When code forces the browser to rebuild geometry after every measurement, or asks layout itself to animate sixty times a second, the audience sees the seams as stutter. This chapter makes each stage precise, prices a change by the earliest stage it invalidates, and turns jank, meaning visible judder when a frame misses its deadline, into a named stage that overran.`,
    prereq: `Recall How the Web Works, where parsing HTML builds a DOM, CSS builds a CSSOM, and the combined result passes through layout, paint and compositing, and CSS Layout and Responsive Design, where boxes receive width, height and position. Carry forward one idea: geometry exists because layout computed it from styled boxes. If the DOM and CSSOM stages are vague, reread How the Web Works first. This chapter slows that pipeline down until each stage can be priced.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| DOM & CSSOM | Combine into the Render Tree | Review How the Web Works |
| 60fps budget | 1000 ms / 60 = 16.6 ms per frame | 120Hz screens have only 8.3 ms |
| Forced sync layout | Reading \`offsetHeight\` after writing styles | Batch DOM reads before DOM writes |`,
    foundations: `The pipeline has five stages. Style recalculation matches selectors against the DOM, applies cascade and inheritance, and produces computed styles: final property values per element. Layout, also called reflow, walks the boxes generated from styled visible elements and computes geometry for each box: x and y position plus width and height.

Paint turns box borders, backgrounds, text and images into drawing instructions grouped into paint chunks and rasterised, meaning converted into actual pixels, usually into tiles. Compositing hands the GPU, the graphics processor, layer textures and draws the frame for the display refresh. Invalidation connects the stages: a change marks styles dirty, boxes needing layout dirty, or regions needing paint dirty, and a later stage is rebuilt only when an earlier stage it depends on was invalidated.

Reading geometry after a write can force early work out of order: a read of offsetWidth or getBoundingClientRect while layout is dirty triggers a forced synchronous layout, meaning layout completed immediately on the main thread before the read can answer. Two quantities price the work. At a 60 Hz display the frame interval is 1000 divided by 60, about 16.7 ms, shared across main-thread work and compositing for that frame.

A layer backing store, meaning its pixel texture, costs approximately width multiplied by height multiplied by DPR multiplied by DPR multiplied by 4 bytes per pixel, where DPR is device pixel ratio, the count of physical pixels per CSS pixel. Assumptions: only visible generated boxes are laid out, an element with display none generates none, and browsers choose layer boundaries by their own heuristics under memory limits.`,
    concepts: [
      {
        title: "A change costs from the earliest stage it invalidates, and later stages inherit that cost.",
        body: `Tiny example first: changing a heading colour from black to navy leaves every box exactly where it was, while changing the heading font size moves the following paragraph and possibly the footer. Formally, the pipeline is a dependency chain. Computed styles determine which boxes exist and what their properties are.

Layout consumes styles and produces geometry. Paint consumes geometry and styles and produces pixels. Compositing consumes painted layers and produces the displayed frame. A value change therefore invalidates downstream stages from the first stage whose output it alters.

Colour alters paint input only, so layout results are reused and new pixels are produced in the affected region. Font size alters layout input, so affected boxes are repositioned, their paint regions move, and compositing receives different layer content. A transform alters neither layout geometry nor painted content in the common case, so compositing can reposition an existing texture.

The derivation explains why invalidation scope matters as much as stage: layout rebuilds affected subtrees and reflows following content, while CSS containment can declare a subtree independent of outside changes, limiting how far layout must travel. The trap is whole-page thinking. A one-line colour change in a large document is not a whole-page cost, and a width change on an early block can be.

Price the change by naming its earliest altered output, then by how much content that output feeds.`,
      },
      {
        title: "Reading geometry between writes forces layout early, and repeating the pair multiplies the work.",
        body: `Tiny example first: a loop over one hundred cards reads each card width to set its height, alternating read, write, read, write. The browser finishes a full layout before the first read answers, the write dirties layout again, and the second read forces another. Formally, a geometry read such as offsetWidth, clientWidth, scrollHeight or getBoundingClientRect requires current layout values.

If any preceding DOM or style write left layout dirty, the browser performs forced synchronous layout on the main thread and style recalculation as needed before returning numbers. Layout thrashing is the name for the resulting pattern: repeated forced layouts caused by interleaving reads and writes. The derivation is arithmetic.

One hundred interleaved pairs can demand up to one hundred layout passes in a single task, while the same work reorganised into one read phase that snapshots every measurement followed by one write phase requires at most one layout pass before the reads and none during writes. The optimisation is therefore structural, not micro-level: separate the phases. Reading computed style after a class change can force style recalculation the same way, so grouping reads helps there too.

The trap is believing a read is a passive peek at values that are always current for free. Values are current because the browser paid to make them current at the moment of asking.

\`\`\`widget
{"kind":"csslayout","preset":"pipeline"}
\`\`\`

**Try it.** Toggle \`transform: translateX()\` vs \`left\`/\`width\` to see which pipeline stages (Layout, Paint, Composite) fire per frame.`,
      },
      {
        title: "Transform and opacity can skip layout and paint, while geometry properties pay for both every frame.",
        body: `Tiny example first: slide a notification by animating top from minus 80 pixels to 16 pixels, then by animating transform translateY with the same endpoints. The visible motion matches, while the invalidated stages diverge completely. Formally, top, left, width, height, margin and padding are layout inputs: changing them moves or resizes boxes, invokes layout for affected content, and produces new paint in old and new regions.

Colour, background colour and border colour are paint inputs: pixels change while geometry is reused. Transform values such as translate, scale and rotate describe how a finished box is rendered relative to its laid-out position, and opacity describes blending strength. Where the element has its own composited layer, the browser can apply a new transform or opacity during compositing from existing textures, with no layout pass and no repaint.

The derivation follows from what each property describes. A width is a claim about other boxes, since siblings flow around it. A transform is a claim about presentation of one finished box. Boundary honesty matters: the first frame still needs layout and paint, a property change that also alters content forces repaint, and effects such as large filters or shadows can require raster work even on transformed elements.

The trap is treating transform as magic speed. It removes invalidation stages; it does not remove the cost of creating the texture being transformed.`,
      },
      {
        title: "A compositor layer buys cheap motion with memory, so promotion is a budget decision.",
        body: `Tiny example first: a card of 400 by 300 CSS pixels on a display with DPR 2 needs a backing store of 800 by 600 physical pixels. At roughly four bytes per pixel that texture is about 1.9 megabytes, computed as 400 times 300 times 2 times 2 times 4, before any neighbouring layers are counted. Formally, a layer is an independently stored texture that the compositor can draw transformed or faded while the main thread does other work or nothing at all.

Browsers create layers by heuristic for elements with 3D transforms, certain animations, will-change hints and other conditions, and they may rasterise a large layer in tiles rather than one bitmap. The derivation exposes the trade. Repositioning a texture is cheap at frame time, which buys smoothness for transform and opacity animation.

Creating, rasterising and retaining the texture is not cheap, which charges memory and first-paint time, and retaining many large layers forces the browser to evict and recreate textures under memory pressure, returning the stutter the promotion was meant to prevent. The will-change property declares that the author expects will-change: transform, for example, to benefit from an early layer, and it is a lease to be taken briefly around an animation and released afterwards. The trap is permanent promotion of a whole list because one card animates.`,
      },
      {
        title: "Jank names a frame that missed its deadline, and timelines identify which stage overran.",
        body: `Mental model first: a train timetable promises arrivals every 16.7 milliseconds at a 60 Hz display, since 1000 divided by 60 is about 16.7. A frame that finishes its work after the display asked for the next image leaves the previous image standing too long, and the eye reads that repetition as judder. Formally, each frame budgets main-thread scripting, style recalculation, layout and paint, plus compositor work, inside one display interval.

Missing the interval does not usually lose the frame; the displayed image repeats and later motion arrives in uneven steps, which is jank. The derivation directs diagnosis by stage. A Performance panel recording, meaning the browser timeline of tasks and rendering events, separates long script tasks from forced layouts, shows paint durations and areas, and reveals whether the compositor was starved of completed work.

Script-heavy timelines need task splitting or less work. Layout-heavy timelines need invalidation and read/write discipline. Paint-heavy timelines need smaller painted regions, cheaper effects or layer staging. The traps are two misattributions. Blaming JavaScript for every stall ignores paint of huge blurred shadows that runs while script is idle.

Blaming the GPU ignores a main thread blocked by forced layouts, because the compositor cannot draw frames it never received. The professional habit is to name the stage with evidence from the recording, then change the property or pattern that stage consumes.

> **Common traps.** Reading \`el.offsetHeight\` inside a loop right after mutating \`el.style.width\` forces synchronous Layout ("layout thrashing") on every iteration, turning a 2 ms update into a 200 ms freeze.

**Quick self-check.** Why can \`transform\` and \`opacity\` animate smoothly at 60fps even while the main JavaScript thread is temporarily busy?`,
      },
    ],
    worked: [
      {
        title: "Batch one hundred card measurements into one read phase and one write phase.",
        body: `Problem: a dashboard sets every card height to match the tallest card in its row. The original loop measured a card, wrote its height, measured the next card, and repeated for 120 cards. Step 1, name the defect: each write invalidates layout, so each subsequent measurement forces a synchronous layout, giving up to 120 layout passes inside one task.

Step 2, restructure into phases. Read phase: for each card, read offsetHeight and clientHeight values into a plain array, performing every geometry read while no writes have yet dirtied layout in this task. Step 3, compute the row maximum from the array in ordinary JavaScript, which performs no browser geometry work.

Step 4, write phase: set every card height from the computed maximum, then set any dependent class flags. Step 5, verify in a Performance recording: forced layout events collapse from a stream following every read to at most one layout when the browser next renders. Intermediate correctness check: because writes were deferred until all reads finished, every measurement describes the same pre-change layout, which is exactly the layout the maximum was meant to describe.

The tempting micro-fix, caching measurements between events without separating phases, fails when a write in the same task changes thecached geometry. Phase separation is the invariant that makes the cache honest.`,
      },
      {
        title: "Convert a sliding toast from top animation to transform without changing its resting layout.",
        body: `Requirement: a toast enters from above the viewport corner and rests 16 pixels from the top, animating over 240 milliseconds. Step 1, lay the toast out at its resting position in normal flow, so layout, paint and surrounding content are computed once, correctly. Step 2, express the hidden and shown states as transforms: hidden uses transform translateY(-160px) with opacity 0, shown uses transform translateY(0) with opacity 1, numbers chosen larger than the toast height so the hidden state clears the visible corner.

Step 3, animate those values with a CSS transition or WAAPI effect, which the browser can apply at compositing time from the toast layer in the common case. Step 4, compare invalidation per frame. The top-based version changed a layout input sixty times per second, forcing geometry and paint for the toast region each frame and risking movement of anything flowing after it.

The transform version changes presentation of a finished texture, so siblings keep their laid-out positions and paint is not rebuilt per frame. Step 5, handle exit by reversing the same property values, then remove the element after the finished event. Boundary checks: the toast still pays its first layout and paint, its shadow is part of the painted texture, and if the toast contained a continuously updating timer the content paint would still occur, now for a content reason rather than a geometry reason.`,
      },
      {
        title: "Diagnose scroll stutter that survives every JavaScript optimisation.",
        body: `Symptom: a long page stutters during scroll while interactions feel responsive, and profiling shows little script time. Step 1, reject the nearest label and record evidence instead: open a Performance recording during the scroll gesture. Step 2, read the timeline by stage.

Long tasks are short, forced layouts are absent, but paint events repeatedly take a large share of frames while the compositor waits for new tiles. Step 3, inspect what is being painted: a full-width decorative band carries an enormous blurred box-shadow and a fixed background attachment effect, so scrolling repaints a huge region with expensive blur computation each frame. Step 4, apply stage-matched remedies.

Clip and shrink the painted region by reducing shadow spread and blur radius to what the design visibly needs, replace the decorative effect with a pre-rendered gradient where the design allows, and consider CSS containment on the band so its invalidation does not spread. Step 5, re-record the identical gesture and compare paint time per frame rather than impressions. Result pattern: script time unchanged, paint cost collapses, scroll smooths.

The counterfactual is instructive: adding will-change hints or splitting JavaScript tasks would have spent effort on stages the recording cleared. Evidence placed the cost in paint, so paint is where the fix belonged, and the before and after recording is the proof.`,
      },
    ],
    exam: [
      {
        question: "Practice: forty cards animate width on hover and the frame rate collapses. A developer adds will-change: width and a 3D transform to every card. Why does the stutter remain?",
        answer: `Practice solution: promotion changes compositing, but width is a layout input, so every animation frame still invalidates layout for the card and the siblings flowing after it, then repaints old and new regions. will-change: width is not a compositor property, so the hint creates layers without removing the layout passes, and permanent 3D promotion on forty cards adds forty backing stores to the memory budget, risking texture evictions that add visible hitches of their own. The repair removes width from the animation: reserve the final footprint in layout, then animate transform scaleX or opacity for the perceived growth, accepting that true layout width stays constant during motion. Where the end size must affect siblings after motion completes, apply the width change once at the end as a single layout event. Wrong approaches fail because they upgrade the wrong stage; the recording would show layout and paint dominating while compositing waits idle.`,
      },
      {
        question: "Practice: a scroll handler reads getBoundingClientRect, toggles a class based on the result, then reads again for the next element. Replace it with a correct structure.",
        answer: `Practice solution: the handler interleaves reads and writes, so the class toggle dirties layout and the next read forces synchronous layout, once per element per scroll event. The correct structure separates phases and schedules them once per frame. On scroll, request a single animation frame callback if none is pending, a callback the browser runs before the next paint.

Inside that callback, read every needed rectangle first and store the numbers, then apply all class toggles in a separate write loop. Measurements that cannot change during scroll, such as element offsets relative to a stable container, can be cached and invalidated on resize instead of being read per frame. Making the listener passive helps the browser scroll without waiting for touch handling, and it deserves doing, but passivity does not remove forced layouts.

The defect is read-write interleaving; only phase separation removes it, and the recording verifies it by the disappearance of forced layout events.`,
      },
      {
        question: "Practice: a list animates transform smoothly in isolation, yet adding will-change: transform to every row makes long lists stutter worse. Explain and fix.",
        answer: `Practice solution: each promoted row owns a backing store texture several times the row pixel area at device scale, so promoting hundreds of rows multiplies memory until the browser evicts textures under pressure. Evicted rows must be re-rasterised before display, which inserts paint work into animation frames, the opposite of the intended effect, and the permanent hint keeps the expensive state alive after the animation ends. The fix treats layers as a leased budget: apply the hint to the actively animating row shortly before motion and remove it when the animation finishes, keep the animating layer as small as the visual effect allows, and let non-animating rows composite from ordinary painted content.

Sizing honesty helps too: overflow such as wide shadows inflates backing stores, so visual effects should be clipped to the size actually needed. More promotion is not more smoothness past the memory limit; the timeline shows rasterisation returning during frames that were supposed to be texture repositioning.`,
      },
    ],
    cheat: [
      "Pipeline: style recalculation, layout geometry, paint pixels, compositor draws the frame.",
      "Price a change by its earliest invalidated stage, then by the size of the affected subtree.",
      "Colour changes paint; width, top and margin changes pay layout plus paint; transform can skip both.",
      "Geometry reads on dirty layout force synchronous layout; interleaved read-write loops are layout thrashing.",
      "Batch phases: snapshot every measurement first, compute, then perform every write.",
      "Opacity and transform animate from existing textures where the browser composites the element.",
      "Layer memory is roughly width times height times DPR squared times 4 bytes; count layers as a budget.",
      "will-change is a short lease around expected animation, released when the animation ends.",
      "At 60 Hz the frame interval is about 16.7 ms across script, rendering and compositing work.",
      "Diagnose jank by stage in a Performance recording: script, layout, paint, or compositor starvation.",
    ],
    recap: `Rendering is a dependency chain priced by invalidation. Styles feed layout geometry, geometry feeds paint, and paint feeds compositor textures, so reusing upstream results is the whole economy. Forced synchronous layout and animating layout properties spend that economy per measurement and per frame, while transforms spend textures instead. Record the timeline, name the overrunning stage, and change what that stage consumes.`,
    code: {
      title: "Measure once, then write once: the batched pattern",
      language: "javascript",
      code: `function equaliseRows(rows) {
  const heights = rows.map(function (row) {
    return row.getBoundingClientRect().height;
  });
  const tallest = Math.max.apply(null, heights.concat(0));
  rows.forEach(function (row) {
    row.style.minHeight = tallest + "px";
  });
}

// Schedule equalisation for a frame boundary when reacting to scroll or resize:
let queued = false;
function scheduleEqualise(rows) {
  if (queued) return;
  queued = true;
  requestAnimationFrame(function () {
    queued = false;
    equaliseRows(rows);
  });
}`,
      explanation: `Every measurement is read while layout is still clean, the maximum is computed from plain numbers, and all writes land afterwards. requestAnimationFrame coalesces repeated scroll or resize signals into one frame of work.`,
    },
    diagram: {
      title: "Browser 60fps pixel pipeline",
      caption: "Transform and opacity skip Layout and Paint, staying on the GPU compositor.",
      mermaid: `flowchart LR
  JS[JS / Style] --> L[Layout Reflow]
  L --> P[Paint Pixels]
  P --> C[GPU Composite]
  JS -- transform / opacity --> C`,
    },
  },
  "web-dev-web-foundations-web-animation-apis-waapi-and-view-transitions": {
    intro: `Imagine a stagehand who can only press a fixed cue button. Pressing it plays the lights a preset way, and interrupting the cue midway means waiting, restarting or abandoning the scene. CSS animations and transitions often work like that cue button: the stylesheet declares the motion, and script toggles a class and hopes.

The Web Animations API, abbreviated WAAPI, hands script the cue sheet itself. An animation becomes a live object that can be paused, reversed, sought and inspected, while view transitions add a second talent: photographing the page before and after a change so the browser can cross-fade or morph between the two states. This chapter builds animations as controllable state, prices timing with delay, duration, iteration and fill rules, and coordinates shared-element motion when a list item becomes a detail view.

By the end you will choose deliberately among a CSS declaration, an element.animate call and a view transition.`,
    prereq: `Recall CSS Architecture and Motion, where transitions interpolate between two values and keyframes declare multi-step motion, and CSS Layout and Responsive Design, where transform and opacity move or fade a finished box. Carry forward one idea: a declared animation has keyframes, a duration and an easing even when script did not write it. If keyframes or easing are vague, reread CSS Architecture and Motion first. This chapter exposes that same motion as objects script can control.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Render pipeline | Animate compositor properties only | Review Rendering Pipeline in Depth |
| CSS keyframes | Understand duration, easing, and fill-mode | Keep UI transitions 150–300 ms |
| Reduced motion | Respect \`prefers-reduced-motion: reduce\` | Provide instant state fallback |`,
    foundations: `WAAPI centres on element.animate(keyframes, options), which creates an animation on an element and returns an Animation object. Each entry of keyframes is a keyframe: a set of property values, an optional offset between 0 and 1 marking its position in the effect, and optional per-keyframe easing and composite settings. Offsets omitted are distributed in order between specified neighbours. options is the timing model: duration in milliseconds, delay and endDelay in milliseconds, iterations as a count or Infinity, iterationStart as the starting fraction of the first iteration, direction as normal, reverse, alternate or alternate-reverse, easing as a named curve, a cubic-bezier(x1, y1, x2, y2) curve where x values shape elapsed-time mapping and y values shape output progress, or a steps(count) curve, fill as none, backwards, forwards or both, and composite as replace, add or accumulate.

The Animation object exposes playState, meaning idle, pending, running, paused or finished; currentTime, the current position in milliseconds within the effect including delay phases; playbackRate, where a negative value plays backward; and promises and events for finishing and cancellation. Animations run against a timeline, normally the document timeline, a monotonic clock shared by the page. View transitions extend the model between DOM states: document.startViewTransition(updateCallback) captures an old snapshot, runs the callback that changes the DOM, captures a new snapshot, and animates pseudo-elements such as ::view-transition-old(name) and ::view-transition-new(name), where name is the value of an element view-transition-name property, unique within one snapshot.

Assumptions: snapshot pairing is by name, unnamed content falls back to a root cross-fade, and unsupported environments must still receive the underlying DOM change immediately. Edge cases include a callback that throws, duplicate snapshot names, and users requesting reduced motion.`,
    concepts: [
      {
        title: "WAAPI turns a declared animation into a live object script can control.",
        body: `Tiny example first: const enter = card.animate([{opacity: 0, transform: "translateY(8px)"}, {opacity: 1, transform: "translateY(0px)"}], {duration: 240, easing: "ease-out"}); The return value is not a receipt; it is the animation itself, retained in a variable. Formally, element.animate builds a KeyframeEffect from the supplied keyframes and timing, attaches it to the element under the document timeline, starts it, and returns the Animation object wrapping that effect. Through the object, script reads playState, seeks with currentTime, pauses, reverses by applying a negative playbackRate, cancels, and awaits the finished promise or listens for the finish event.

CSS animations and transitions create equivalent underlying effects, but the stylesheet surface offers no handle for seeking or reversal at an arbitrary moment. The derivation is a change of ownership: motion stops being a side effect of a class change and becomes state with a lifetime script manages explicitly. That ownership buys sequenced choreography, direction changes on user input and cleanup at a chosen instant.

The trap is creating the effect and discarding the handle, then toggling classes to steer it, which reinstates cue-button control with extra steps. A second trap is assuming the returned object implies the effect is visible immediately: delay, fill mode and a paused playState all decide whether any keyframe value applies yet, which is the timing algebra of the next concept.`,
      },
      {
        title: "Delay, iterations and fill decide where an effect sits before and after it runs.",
        body: `Tiny example first: an effect with delay 200, duration 300 and iterations 3 occupies a timeline span computed as delay plus iterations multiplied by duration, which is 200 plus 900, ending at 1100 milliseconds from its start. Formally, an effect has three phases. Before its active interval, during any delay, it applies a value only when fill includes backwards or both, applying the first keyframe.

During the active interval, iterations repeat the keyframe span, with direction transforming each pass and iterationStart offsetting where the first pass begins. After the active interval plus endDelay, it applies a value only when fill includes forwards or both, holding the final keyframe. currentTime advances through all phases, so seeking to a time before the delay is meaningful only when a backwards fill supplies the displayed value. The derivation explains the classic staggered fade-in: items waiting in their delay phases must already show the first keyframe with opacity 0, which fill backwards provides, while fill none would show each item fully visible until its turn arrived.

The trap pair is symmetrical. Assuming finished means invisible forgets that fill none returns the element to its underlying style the moment the effect ends. Assuming fill forwards is harmless forgets that an applying animation value overrides ordinary declarations indefinitely, so later stylesheet changes appear ineffective.

\`\`\`widget
{"kind":"designtokens","preset":"motion"}
\`\`\`

**Try it.** Test snappy ease-out vs linear timing and note how \`document.startViewTransition()\` snapshots old and new states for smooth cross-fades.`,
      },
      {
        title: "Composite mode decides how overlapping effects combine instead of silently replacing each other.",
        body: `Tiny example first: a card fades in through an entrance animation while a hover animation also sets opacity. Under the default composite setting, replace, the later effect replaces the underlying opacity value while it applies, and removing it reveals whatever the entrance effect currently contributes. Formally, animations applying to one element form a stack ordered by creation and timeline rules, and each effect carries a composite operation per property. replace substitutes the effect value for the accumulated value beneath it. add adds the effect value to the value beneath, which for transform concatenates the transform lists and for opacity adds numbers the browser then clamps in rendering. accumulate behaves like add for repeated-keyframe construction within one effect.

The derivation is about intent at overlap time. Entrance motion, hover feedback and a shake correction are three different claims about one property, and replace encodes priority by recency, while add encodes simultaneous contribution. Choosing wrong produces familiar symptoms: a hover fade that erases entrance progress, or a shake that drifts the card permanently because added translations were never separately owned.

The trap is removing the top effect to debug and concluding the lower effect never ran, when replace merely hid it while the top applied. Managing composite deliberately, usually replace for state-like properties such as opacity levels and add only where contributions genuinely compose, keeps each effect independently removable.`,
      },
      {
        title: "View transitions morph the elements that keep their name from one snapshot to the next.",
        body: `Tiny example first: a product list shows a thumbnail, and following its link swaps the list for a detail page. Assigning view-transition-name: hero to the thumbnail in the list and the same name to the large image in the detail view tells the browser these two snapshots are one continuing element. Formally, document.startViewTransition(callback) captures the current page as the old snapshot image, runs callback to perform the DOM change, captures the new page, builds a pseudo-element tree for the transition, and animates it over a default duration the page can restyle.

For each name, the group pseudo-element animates position and size between the old and new boxes, while the old and new pseudo-elements cross-fade their captured images. Content without a name participates in the root group cross-fade. The derivation is identity preservation under a DOM swap: because the real elements are replaced, continuity must be declared by name, and the browser animates pictures of the states rather than the live elements.

The traps follow from uniqueness. Two elements sharing one name in a snapshot make pairing invalid and the transition falls back or skips for that content. Naming only the destination element pairs with nothing and produces a fade where a morph was expected. Restyling the pseudo-elements with author CSS is supported and expected, while assuming the live elements themselves animate leads to debugging the wrong objects.`,
      },
      {
        title: "Interruptible motion respects input and reduced-motion requests instead of forcing completion.",
        body: `Mental model first: a drawer that must finish sliding before it can slide back feels broken, even when each frame is cheap. Motion quality is as much about response to interruption as about frame cost. Formally, WAAPI objects support pause(), play(), reverse(), finish(), cancel() and direct currentTime seeking, with playbackRate controlling speed and direction, so a running effect can change course at its current position rather than restarting.

The finished promise resolves on completion and rejects on cancellation, which makes cleanup code path-sensitive: settle handlers must handle both outcomes. View transitions expose a similar contract through their updateCallbackDone, ready and finished promises, and any of them failing indicates a skipped or interrupted transition the page should tolerate by leaving the new DOM in place. Reduced motion enters through the matchMedia("(prefers-reduced-motion: reduce)") query, which reflects a user operating-system preference for less animation; honest implementations check it and substitute an immediate state change or a brief opacity-only change where the design allows.

The derivation is consent over time: a user who acts during an animation has issued a newer instruction, and the older effect should yield to it through the controls the API provides. The trap is locking interaction until a finished promise settles, or gating only CSS motion while script-driven WAAPI effects run at full duration for the same user.

> **Common traps.** Calling \`document.startViewTransition()\` without feature-detecting (\`if (!document.startViewTransition)\`) breaks older browsers instead of degrading cleanly to an instant DOM update.

**Quick self-check.** What advantage does \`element.animate()\` (WAAPI) have over \`requestAnimationFrame\` loops for moving a drawer?`,
      },
    ],
    worked: [
      {
        title: "Stagger a list entrance with delay arithmetic and a fill that hides waiting items.",
        body: `Requirement: six rows fade and rise one after another, each taking 260 milliseconds, starting every 70 milliseconds. Step 1, compute each row delay from its index: row zero waits 0 milliseconds, row one waits 70, row two waits 140, and row five waits 350, by the formula index multiplied by 70. Step 2, create each effect with keyframes from opacity 0 and translateY(10px) to opacity 1 and translateY(0px), options duration 260, delay from the formula, easing ease-out, and fill backwards.

Step 3, verify phases. During its delay, a waiting row applies the first keyframe through the backwards fill, so it sits invisible at its starting offset instead of flashing fully formed. During its 260 millisecond active interval it interpolates to the resting state.

After finishing, fill backwards alone does not hold the last keyframe, so the row returns to its underlying style, which already declares opacity 1 and no transform, and the visual result is continuous. Step 4, clean up on finish by cancelling each animation, which removes retained effects whose work is done. Step 5, gate the whole entrance: when matchMedia reports reduced motion, skip creation and show the rows immediately.

The broken variant omits fill backwards and exhibits a parade of fully visible rows extinguishing themselves one by one as their delays expire, a defect the phase model predicts exactly from the options chosen.`,
      },
      {
        title: "Reverse a navigation drawer midway through its slide from a single toggle.",
        body: `Requirement: one button opens and closes a drawer sliding over 280 milliseconds, and pressing the button during motion reverses direction from the current position rather than restarting. Step 1, create one persistent effect when the drawer mounts: const drawerAnim = drawer.animate([{transform: "translateX(-100%)"}, {transform: "translateX(0px)"}], {duration: 280, easing: "ease-out", fill: "both"}); Keep the handle in a variable owned by the component. Step 2, pause it immediately and seek to time zero with currentTime set to 0, so the closed state is the applied first keyframe and no motion has run.

Step 3, on toggle, read playState and currentTime: when opening, set playbackRate to 1 and call play(); when closing, set playbackRate to -1 and call play(), which continues backward from the current position because currentTime is preserved. Step 4, handle the finished promise with settlement branches: finishing at the open end sets underlying closed or open bookkeeping, finishing at the closed end does the same in reverse, and cancellation rejection is treated as an explicit reset rather than an error banner. Step 5, on unmount, cancel the animation so no effect survives the component.

The wrong implementation calls animate again on every press, stacking a second effect whose replace composite hides the first and restarts motion from an endpoint, producing the jump the requirement forbids. One object, one currentTime, reversible direction: that is the WAAPI pattern.`,
      },
      {
        title: "Turn a list item into a detail view with a guarded, named view transition.",
        body: `Requirement: selecting a product replaces the list with a detail panel, morphing the product image and keeping the rest as a cross-fade. Step 1, before navigation, ensure exactly one element carries the identity: set the selected thumbnail style viewTransitionName to "product-hero" and clear that name from any previously selected thumbnail, because uniqueness within the snapshot is a precondition. Step 2, decide support and preference: proceed with a transition only when document.startViewTransition exists and the reduced-motion query does not match; otherwise perform the DOM swap directly and finish.

Step 3, run const transition = document.startViewTransition(function () { renderDetail(product); });, where renderDetail replaces list markup with detail markup and the detail image element carries viewTransitionName "product-hero" in the new DOM. Step 4, style the pseudo-elements: the group for product-hero animates box position and size between snapshots, and the old and new images cross-fade, while the root group cross-fades the remaining content. Step 5, observe transition.finished with a catch branch that accepts a skipped transition and leaves the detail view standing, since the callback already applied the correct DOM.

Verification: select two products in succession and confirm rectangles travel from the clicked thumbnail rather than from a fixed corner. A manual clone-and-animate imitation fails this test at the edges, because snapshot pairing by name moves the actual visual content; animating a free-floating copy requires reimplementing snapshot capture, resize behaviour and interruption handling that the API already owns.`,
      },
    ],
    exam: [
      {
        question: "Practice: three panels must enter in sequence, and pressing the same button during the sequence must reverse everything smoothly. Class-based CSS delays were proposed. Evaluate and design the WAAPI version.",
        answer: `Practice solution: class delays compute waiting from a fixed start, so reversing midway would require stylesheet state the page cannot seek, and each panel would finish or restart from an endpoint rather than retreating from its current position. The design instead creates one Animation object per panel at setup, paused at time zero with a backwards fill where hiding during waits is required. Playback starts panel one and chains the next start from the first animation finished promise, or schedules positive delays when no interruption requirement exists; the promise chain is what honours sequence under change, because completion events, not timers, release each step.

Reversal sets a negative playbackRate on every started animation and plays them, so each currentTime retreats from its present position. Settlement handlers distinguish finish, reached at either end depending on direction, from cancellation rejection, and completion bookkeeping keys off currentTime rather than assuming a direction. Timers and classes can imitate ordering on the happy path; they cannot express midpoint reversal, which is the requirement that decides the tool.`,
      },
      {
        question: "Practice: an entrance fade looks correct, then the element flashes back to its pre-animation appearance at the end. A developer re-triggers the animation on a timer to hide the flash. Diagnose and fix properly.",
        answer: `Practice solution: the flash is fill semantics announcing themselves. With fill none, the effect applies values only during its active interval, and afterward the element returns to underlying style values, which apparently describe the pre-animation appearance. Retriggering restarts the active interval and oscillates, trading one visible defect for a loop.

The direct fix is fill forwards, or both when a delay also needs the first keyframe applied, so the final keyframe continues to apply after finishing. That fix carries a stated cost: an applying animation value outranks ordinary declarations, so later stylesheet changes to the same property will seem ineffective while the finished effect lives. The complete pattern therefore pairs fill forwards during display with a cleanup decision: commitStyles transfers the final values into the element inline style when the style must persist, after which the animation can be cancelled, or retain the finished effect when nothing later needs that property.

Wrong approaches fail by fighting the phase model; setting the end state in underlying CSS from the beginning also works, because then fill none returns to an identical appearance, provided entrance-only styling truly has no other consumer.`,
      },
      {
        question: "Practice: a view transition morphs a thumbnail into a wrong image from another card, and a colleague proposes hand-animating a cloned image instead. Explain the likely cause and the correct repair.",
        answer: `Practice solution: snapshot pairing is by view-transition-name, and a wrong-image morph means the name found a partner its owner did not intend. The usual causes are a duplicated name left on a previous card, or a name assigned in the destination markup to a generic hero slot rather than to the selected product image, so the browser pairs the old snapshot with whichever element legitimately carries that unique name in the new snapshot. The repair enforces uniqueness as an invariant at selection time: clear the name from every element except the chosen source thumbnail before starting the transition, assign the same name to the matching destination image inside the update callback render, and remove or reassign names when the detail view closes.

The clone proposal fails on ownership grounds: snapshots already capture the before and after visuals, resize behaviour and interruption semantics, while a hand-rolled clone must reproduce all three and typically diverges during scroll, resize or rapid reselection. Name discipline is the mechanism; policing it at the moment of selection is the fix.`,
      },
    ],
    cheat: [
      "element.animate(keyframes, options) returns a live Animation: playState, currentTime, playbackRate.",
      "Timing span is delay plus iterations times duration, plus endDelay; phases are before, active, after.",
      "fill backwards applies the first keyframe during delay; fill forwards holds the last after finishing.",
      "An applying animation outranks normal declarations; commitStyles or cancel when the effect must release.",
      "composite replace overrides values beneath; add accumulates contributions; manage overlaps deliberately.",
      "Reverse with negative playbackRate from currentTime; never stack a fresh effect per press.",
      "The finished promise resolves on finish and rejects on cancel; handle both settlements.",
      "document.startViewTransition(callback) snapshots old, runs callback, snapshots new, then animates pseudos.",
      "view-transition-name pairs old and new elements; names must be unique within each snapshot.",
      "Gate motion on prefers-reduced-motion and feature support; the DOM change must happen regardless.",
    ],
    recap: `WAAPI and view transitions make motion owned state. An Animation object exposes its timeline position, direction and settlement, so script can pause, reverse and clean up effects that CSS classes can only trigger. Timing options decide the before and after phases through fill rules, composite mode governs overlapping effects, and named snapshots carry element identity across DOM changes. Control, compositing and interruption are the design surface.`,
    code: {
      title: "One reversible drawer animation and one guarded detail transition",
      language: "javascript",
      code: `const drawerAnim = drawer.animate(
  [{ transform: "translateX(-100%)" }, { transform: "translateX(0px)" }],
  { duration: 280, easing: "ease-out", fill: "both" }
);
drawerAnim.pause();
drawerAnim.currentTime = 0;

function toggleDrawer(open) {
  drawerAnim.playbackRate = open ? 1 : -1;
  drawerAnim.play();
}

function showDetail(product) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce) {
    renderDetail(product);
    return;
  }
  document.startViewTransition(function () { renderDetail(product); });
}`,
      explanation: `The drawer effect is created once, paused at time zero, then played forward or backward from its preserved currentTime. The detail swap runs inside a view transition only when the API exists and reduced motion is not requested, with an immediate render as the fallback.`,
    },
    diagram: {
      title: "View Transitions API frame lifecycle",
      caption: "Snapshot old pixels → mutate DOM → snapshot new pixels → GPU-animate between pseudo-elements.",
      mermaid: `flowchart LR
  A[Capture old snapshot] --> B[Run DOM update callback]
  B --> C[Capture new snapshot]
  C --> D[Animate ::view-transition-old & new on GPU]`,
    },
  },
};
